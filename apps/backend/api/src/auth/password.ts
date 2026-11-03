import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  forgotPasswordInputSchema,
  resetPasswordInputSchema,
  type OkResponse,
} from "@owalter/contracts";
import { User, hashPassword } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { emailHandle } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { MAX_CODE_ATTEMPTS, consumeCode, issueCode } from "./one-time-code.js";
import { roleForUserType } from "./roles.js";
import { revokeAllSessions } from "./session.js";
import { validationHook } from "./validation.js";

export const RESET_RULES = {
  codeMinutes: 15,
  maxCodeAttempts: MAX_CODE_ATTEMPTS,
  /** Code requests per IP per 15 min, and per account per hour. */
  requestsPerIp: 10,
  requestsPerAccount: 3,
  /** Wrong codes per IP per 15 min, across accounts. */
  failuresPerIp: 20,
} as const;

const INVALID_CODE = "That code is invalid or has expired. Request a new one.";

/** Self-service password reset for patients and therapists. Ends all their web sessions. */
export function passwordRoutes(mailer: Mailer) {
  const r = new Hono<AppEnv>();

  r.post("/forgot", zValidator("json", forgotPasswordInputSchema, validationHook), async (c) => {
    const { email } = c.req.valid("json");
    const ip = c.get("ip");
    const ipKey = `pwreset:req:ip:${ip}`;
    const accountKey = `pwreset:req:acct:${emailHandle(email)}`;

    const [ipCount, accountCount] = await Promise.all([limiter.count(ipKey), limiter.count(accountKey)]);
    if (ipCount >= RESET_RULES.requestsPerIp || accountCount >= RESET_RULES.requestsPerAccount) {
      await audit(c, {
        action: "auth.password_reset_request",
        outcome: "denied",
        meta: { reason: "rate_limited", account: emailHandle(email) },
      });
      fail(429, "rate_limited", "Too many requests. Please wait a while and try again.");
    }
    await Promise.all([limiter.increment(ipKey, 15 * 60), limiter.increment(accountKey, 60 * 60)]);

    const user = await User.findOne({ email }).select("email userType status isVerified").lean();
    const eligible =
      user?.email &&
      user.isVerified &&
      roleForUserType(user.userType) &&
      user.status !== "rejected" &&
      user.status !== "suspended";
    if (eligible) {
      const code = await issueCode(user._id, "password_reset", RESET_RULES.codeMinutes);
      sendNotice(mailer, user.email, NOTICES.passwordResetCode(code, RESET_RULES.codeMinutes));
      await audit(c, { action: "auth.password_reset_request", outcome: "success", actorId: String(user._id) });
    } else {
      await audit(c, {
        action: "auth.password_reset_request",
        outcome: "failure",
        meta: { reason: "no_eligible_account", account: emailHandle(email) },
      });
    }

    // Identical answer either way: no account enumeration.
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/reset", zValidator("json", resetPasswordInputSchema, validationHook), async (c) => {
    const { email, code, password } = c.req.valid("json");
    const ipKey = `pwreset:try:ip:${c.get("ip")}`;

    if ((await limiter.count(ipKey)) >= RESET_RULES.failuresPerIp) {
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const rejectCode = async (reason: string, actorId?: string) => {
      await limiter.increment(ipKey, 15 * 60);
      await audit(c, { action: "auth.password_reset", outcome: "failure", actorId, meta: { reason } });
      fail(400, "invalid_code", INVALID_CODE);
    };

    const user = await User.findOne({ email }).select("_id").lean();
    if (!user) return rejectCode("no_account");
    const userId = String(user._id);

    const result = await consumeCode(user._id, "password_reset", code);
    if (result !== "ok") return rejectCode(result, userId);

    await User.updateOne({ _id: user._id }, { $set: { password: await hashPassword(password) } });
    await revokeAllSessions(userId);
    await audit(c, { action: "auth.password_reset", outcome: "success", actorId: userId });

    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
