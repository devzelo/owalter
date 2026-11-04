import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  forgotPasswordInputSchema,
  resetPasswordInputSchema,
  type OkResponse,
} from "@owalter/contracts";
import mongoose from "mongoose";
import { User, hashPassword } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { inBackground } from "../lib/background.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { notifyAccount } from "../notifications/notify.js";
import { MAX_CODE_ATTEMPTS, MAX_LIVE_CODES, consumeCode, issueCode } from "./one-time-code.js";
import { roleForUserType } from "./roles.js";
import { revokeAllSessions } from "./session.js";
import { validationHook } from "./validation.js";

export const RESET_RULES = {
  codeMinutes: 15,
  maxCodeAttempts: MAX_CODE_ATTEMPTS,
  /** Earlier codes keep working, so a stranger requesting more can't cancel yours. */
  liveCodes: MAX_LIVE_CODES,
  /** Code requests per IP per 15 min, and per account per hour. */
  requestsPerIp: 10,
  requestsPerAccount: 3,
  /** Wrong codes per IP per 15 min, across accounts. */
  failuresPerIp: 20,
} as const;

const INVALID_CODE = "That code is invalid or has expired. Request a new one.";

/** Self-service password reset for patients and therapists. Ends all their web sessions. */
export function passwordRoutes(mailer: Mailer, hasher: Hasher) {
  const r = new Hono<AppEnv>();

  r.post("/forgot", zValidator("json", forgotPasswordInputSchema, validationHook), async (c) => {
    const { email } = c.req.valid("json");
    const ip = c.get("ip");
    const account = hasher.emailHandle(email);

    const { blocked, firstRefusal } = await limiter.reserve([
      { key: `pwreset:req:ip:${ip}`, max: RESET_RULES.requestsPerIp, windowSeconds: 15 * 60 },
      { key: `pwreset:req:acct:${account}`, max: RESET_RULES.requestsPerAccount, windowSeconds: 60 * 60 },
    ]);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "auth.password_reset_request", outcome: "denied", meta: { reason: "rate_limited", account } });
      }
      fail(
        429,
        "rate_limited",
        "Too many requests. Any code we've already emailed still works until it expires; otherwise please wait an hour.",
      );
    }

    const user = await User.findOne({ email }).select("email userType status isVerified").lean();
    const eligible =
      user?.email &&
      user.isVerified &&
      roleForUserType(user.userType) &&
      user.status !== "rejected" &&
      user.status !== "suspended";
    // Issuing a code is extra work only a real account gets, so it runs after
    // the response, and the time to answer is the same either way.
    inBackground("password_reset_request", async () => {
      if (eligible) {
        const code = await issueCode(hasher, user._id, "password_reset", RESET_RULES.codeMinutes);
        sendNotice(mailer, user.email, NOTICES.passwordResetCode(code, RESET_RULES.codeMinutes));
        await audit(c, { action: "auth.password_reset_request", outcome: "success", actorId: String(user._id) });
      } else {
        await audit(c, {
          action: "auth.password_reset_request",
          outcome: "failure",
          meta: { reason: "no_eligible_account", account },
        });
      }
    });

    // Identical answer either way: no account enumeration.
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/reset", zValidator("json", resetPasswordInputSchema, validationHook), async (c) => {
    const { email, code, password } = c.req.valid("json");
    const tries = [{ key: `pwreset:try:ip:${c.get("ip")}`, max: RESET_RULES.failuresPerIp, windowSeconds: 15 * 60 }];

    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "auth.password_reset", outcome: "denied", meta: { reason: "rate_limited" } });
      }
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const rejectCode = async (reason: string, actorId?: string) => {
      await audit(c, { action: "auth.password_reset", outcome: "failure", actorId, meta: { reason } });
      fail(400, "invalid_code", INVALID_CODE);
    };

    // An unknown address is checked against an id nobody has, so it does the
    // same database work as a real one and takes as long to refuse.
    const user = await User.findOne({ email }).select("_id").lean();
    const result = await consumeCode(hasher, user?._id ?? new mongoose.Types.ObjectId(), "password_reset", code);
    if (!user) return rejectCode("no_account");
    const userId = String(user._id);
    if (result !== "ok") return rejectCode(result, userId);
    await limiter.release(tries);

    await User.updateOne({ _id: user._id }, { $set: { password: await hashPassword(password) } });
    await revokeAllSessions(userId);
    await audit(c, { action: "auth.password_reset", outcome: "success", actorId: userId });
    await notifyAccount(userId, "account.password_changed");

    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
