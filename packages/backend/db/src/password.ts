import { randomUUID } from "node:crypto";
import bcrypt from "bcryptjs";

/* bcrypt, cost 10 — also what the mobile backend writes, so accounts can be
   merged later without forcing password resets. bcryptjs verifies hashes from
   the native `bcrypt` package. */
const COST = 10;

export function hashPassword(plain: string) {
  return bcrypt.hash(plain, COST);
}

export function verifyPassword(plain: string, hash: string) {
  return bcrypt.compare(plain, hash);
}

let dummyHash: Promise<string> | undefined;

/**
 * Burns the same bcrypt work as a real check. Called when the email doesn't
 * exist, so a miss takes as long as a wrong password and response timing
 * can't reveal which accounts exist. Always resolves false.
 */
export async function verifyAgainstDummy(plain: string) {
  dummyHash ??= bcrypt.hash(randomUUID(), COST);
  await bcrypt.compare(plain, await dummyHash);
  return false;
}
