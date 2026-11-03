import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

export type SecretBox = {
  seal(plain: string): string;
  open(sealed: string): string;
};

/**
 * AES-256-GCM for small secrets stored in the database (admin TOTP secrets).
 * The key comes from the environment (the client's secrets manager in
 * production), so a database dump alone can't defeat MFA.
 * Format: `v1:<iv>:<tag>:<ciphertext>`, each base64.
 */
export function createSecretBox(keyBase64: string): SecretBox {
  const key = Buffer.from(keyBase64, "base64");
  if (key.length !== 32) throw new Error("Secret-box key must be 32 bytes");

  return {
    seal(plain) {
      const iv = randomBytes(12);
      const cipher = createCipheriv("aes-256-gcm", key, iv);
      const data = Buffer.concat([cipher.update(plain, "utf8"), cipher.final()]);
      return ["v1", iv, cipher.getAuthTag(), data].map((p) => (typeof p === "string" ? p : p.toString("base64"))).join(":");
    },
    open(sealed) {
      const [version, iv, tag, data] = sealed.split(":");
      if (version !== "v1" || !iv || !tag || !data) throw new Error("Unrecognised sealed value");
      const decipher = createDecipheriv("aes-256-gcm", key, Buffer.from(iv, "base64"));
      decipher.setAuthTag(Buffer.from(tag, "base64"));
      return Buffer.concat([decipher.update(Buffer.from(data, "base64")), decipher.final()]).toString("utf8");
    },
  };
}
