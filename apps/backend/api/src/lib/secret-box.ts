import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type SecretBox = {
  seal(plain: string): string;
  open(sealed: string): string;
  /** True when the value was sealed with the previous key and should be re-sealed. */
  needsReseal(sealed: string): boolean;
};

const toKey = (keyBase64: string) => {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("Secret-box key must be 32 bytes");
  return key;
};

function openWith(key: Buffer, sealed: string) {
  const [version, iv, tag, data] = sealed.split(":");
  if (version !== "v1" || !iv || !tag || !data) throw new Error("Unrecognised sealed value");
  const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
  decipher.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
}

/**
 * AES-256-GCM for small secrets stored in the database (TOTP secrets, and
 * sealed clinical free text). The key comes from the environment (the client's
 * secrets manager in production), so a database dump alone reveals nothing.
 * Format: `v1:<iv>:<tag>:<ciphertext>`, each base64.
 *
 * To rotate the key, deploy with the new key plus the old one as `previousKey`:
 * both open, only the new one seals, and `npm run mfa:rotate` re-seals what's
 * stored. Then drop the previous key.
 */
export function createSecretBox(keyBase64: string, previousKeyBase64?: string): SecretBox {
  const key = toKey(keyBase64);
  const previous = previousKeyBase64 ? toKey(previousKeyBase64) : null;

  return {
    seal(plain) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64"))).join(":");
    },
    open(sealed) {
      try {
        return openWith(key, sealed);
      } catch (err) {
        if (!previous) throw err;
        return openWith(previous, sealed);
      }
    },
    needsReseal(sealed) {
      try {
        openWith(key, sealed);
        return false;
      } catch {
        return previous !== null;
      }
    },
  };
}
