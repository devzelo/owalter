import { createHmac } from "node:crypto";

export type Hasher = {
  /**
   * Short, non-reversible handle for an email address. Used in rate-limit keys
   * and audit rows, so neither ever holds the address itself.
   */
  emailHandle(email: string): string;
  /** Hash of an emailed one-time code, bound to its account and purpose. */
  code(userId: string, purpose: string, code: string): string;
};

/**
 * Keyed with `HMAC_KEY`: without the key, a copy of the database can't turn a
 * handle back into an address by hashing a list of emails, or recover a
 * 6-digit code by trying all million.
 */
export function createHasher(keyBase64: string): Hasher {
  const key = Buffer.from(keyBase64, "base64");
  const mac = (label: string, value: string) => createHmac("sha256", key).update(`${label}\0${value}`).digest("hex");
  return {
    emailHandle: (email) => mac("email", email).slice(0, 16),
    code: (userId, purpose, code) => mac(`code:${purpose}`, `${userId}:${code}`),
  };
}
