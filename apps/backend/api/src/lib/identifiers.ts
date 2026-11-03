import { createHash } from "node:crypto";

/**
 * Short, non-reversible handle for an email address. Used in rate-limit keys
 * and audit rows, so neither ever holds the address itself.
 */
export function emailHandle(email: string) {
  return createHash("sha256").update(email).digest("hex").slice(0, 16);
}
