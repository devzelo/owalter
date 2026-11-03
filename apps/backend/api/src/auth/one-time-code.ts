import { createHash, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import type { Types } from "mongoose";
import { OneTimeCode } from "@owalter/db";

export type CodePurpose = "password_reset" | "email_verification";

/** Wrong guesses allowed before the code is burnt. */
export const MAX_CODE_ATTEMPTS = 5;

const hashCode = (code: string, salt: string) =>
  createHash("sha256").update(`${salt}:${code}`).digest("hex");

/** Creates (or replaces) the user's code for this purpose and returns it for emailing. */
export async function issueCode(userId: Types.ObjectId, purpose: CodePurpose, ttlMinutes: number) {
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  const salt = randomBytes(16).toString("hex");
  await OneTimeCode.updateOne(
    { userId, purpose },
    {
      $set: {
        codeHash: hashCode(code, salt),
        salt,
        attempts: 0,
        expiresAt: new Date(Date.now() + ttlMinutes * 60_000),
      },
    },
    { upsert: true },
  );
  return code;
}

export type CodeResult = "ok" | "no_live_code" | "too_many_attempts" | "wrong_code";

/** Checks a code. The attempt is counted first, atomically, so parallel guesses can't exceed the cap. */
export async function consumeCode(
  userId: Types.ObjectId,
  purpose: CodePurpose,
  code: string,
): Promise<CodeResult> {
  const pending = await OneTimeCode.findOneAndUpdate(
    { userId, purpose, expiresAt: { $gt: new Date() } },
    { $inc: { attempts: 1 } },
    { new: true },
  ).lean();
  if (!pending) return "no_live_code";
  if (pending.attempts > MAX_CODE_ATTEMPTS) {
    await OneTimeCode.deleteOne({ _id: pending._id });
    return "too_many_attempts";
  }
  const expected = Buffer.from(pending.codeHash, "hex");
  const given = Buffer.from(hashCode(code, pending.salt), "hex");
  if (!timingSafeEqual(expected, given)) return "wrong_code";
  await OneTimeCode.deleteOne({ _id: pending._id });
  return "ok";
}
