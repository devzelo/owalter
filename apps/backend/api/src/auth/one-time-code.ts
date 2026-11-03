import { randomInt, timingSafeEqual } from "node:crypto";
import type { Types } from "mongoose";
import { OneTimeCode } from "@owalter/db";
import type { Hasher } from "../lib/identifiers.js";

export type CodePurpose = "password_reset" | "email_verification";

/** Wrong guesses allowed, across all of a user's live codes, before they're burnt. */
export const MAX_CODE_ATTEMPTS = 5;

/** Codes kept per user and purpose: the newest few all work until they expire. */
export const MAX_LIVE_CODES = 3;

/** Adds a code for this user and purpose, keeping the newest few, and returns it for emailing. */
export async function issueCode(hasher: Hasher, userId: Types.ObjectId, purpose: CodePurpose, ttlMinutes: number) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const now = Date.now();
  const expiresAt = new Date(now + ttlMinutes * 60_000);
  // A row whose codes have all expired starts over, attempts included.
  await OneTimeCode.deleteOne({ userId, purpose, expiresAt: { $lte: new Date(now) } });
  await OneTimeCode.updateOne(
    { userId, purpose },
    {
      $push: { codes: { $each: [{ hash: hasher.code(String(userId), purpose, code), expiresAt }], $slice: -MAX_LIVE_CODES } },
      $set: { expiresAt },
      $setOnInsert: { attempts: 0 },
    },
    { upsert: true },
  );
  return code;
}

export type CodeResult = "ok" | "no_live_code" | "too_many_attempts" | "wrong_code";

/**
 * Checks a code. The attempt is counted first, atomically, so parallel guesses
 * can't exceed the cap; a right code is then claimed by deleting the row, so
 * only one of two parallel requests carrying it succeeds.
 */
export async function consumeCode(
  hasher: Hasher,
  userId: Types.ObjectId,
  purpose: CodePurpose,
  code: string,
): Promise<CodeResult> {
  const now = new Date();
  const pending = await OneTimeCode.findOneAndUpdate(
    { userId, purpose, expiresAt: { $gt: now } },
    { $inc: { attempts: 1 } },
    { new: true },
  ).lean();
  if (!pending) return "no_live_code";
  if (pending.attempts > MAX_CODE_ATTEMPTS) {
    await OneTimeCode.deleteOne({ _id: pending._id });
    return "too_many_attempts";
  }
  const given = Buffer.from(hasher.code(String(userId), purpose, code), "hex");
  const matches = pending.codes.filter(
    (c) => c.expiresAt > now && timingSafeEqual(Buffer.from(c.hash, "hex"), given),
  );
  if (matches.length === 0) return "wrong_code";
  const claimed = await OneTimeCode.findOneAndDelete({ _id: pending._id }).lean();
  return claimed ? "ok" : "no_live_code";
}
