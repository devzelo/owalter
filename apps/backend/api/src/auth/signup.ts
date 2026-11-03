import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import {
  resendVerificationInputSchema,
  signupInputSchema,
  verifyEmailInputSchema,
  type AuthResponse,
  type OkResponse,
} from "@owalter/contracts";
import { TherapistProfile, User, hashPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { emailHandle } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { consumeCode, issueCode } from "./one-time-code.js";
import { roleForUserType } from "./roles.js";
import { SESSION_COOKIE, createSession, sessionCookieOptions } from "./session.js";
import { validationHook } from "./validation.js";

export const SIGNUP_RULES = {
  codeMinutes: 30,
  /** Sign-ups and resends per IP per hour, and per email address per hour. */
  requestsPerIp: 10,
  requestsPerAccount: 5,
  /** Wrong codes per IP per 15 min, across accounts. */
  failuresPerIp: 20,
} as const;

const INVALID_CODE = "That code is invalid or has expired. Request a new one.";

/**
 * Public sign-up, with email verification.
 *
 * The answer never reveals whether an address is registered, because on a
 * healthcare site that alone can expose someone as a patient. A taken address
 * gets a "you already have an account" email instead, and the response is the
 * same either way.
 *
 * An unverified account has proven nothing, so a new sign-up simply replaces
 * it. Nobody can squat on an address by signing up first with their own
 * password.
 */
export function signupRoutes(env: Env, mailer: Mailer) {
  const r = new Hono<AppEnv>();

  /** Counts this request against the limits; refuses once they're used up. */
  const throttle = async (ip: string, email: string) => {
    const ipKey = `signup:ip:${ip}`;
    const accountKey = `signup:acct:${emailHandle(email)}`;
    const [ipCount, accountCount] = await Promise.all([limiter.count(ipKey), limiter.count(accountKey)]);
    if (ipCount >= SIGNUP_RULES.requestsPerIp || accountCount >= SIGNUP_RULES.requestsPerAccount) {
      return false;
    }
    await Promise.all([limiter.increment(ipKey, 60 * 60), limiter.increment(accountKey, 60 * 60)]);
    return true;
  };

  r.post("/", zValidator("json", signupInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    if (!(await throttle(c.get("ip"), input.email))) {
      await audit(c, {
        action: "auth.signup",
        outcome: "denied",
        meta: { reason: "rate_limited", account: emailHandle(input.email) },
      });
      fail(429, "rate_limited", "Too many attempts. Please wait a while and try again.");
    }

    // Hash up front, so a taken address takes as long to answer as a new one.
    const password = await hashPassword(input.password);
    const existing = await User.findOne({ email: input.email }).select("isVerified").lean();

    if (existing?.isVerified) {
      sendNotice(mailer, input.email, NOTICES.accountExists());
      await audit(c, {
        action: "auth.signup",
        outcome: "failure",
        meta: { reason: "email_taken", account: emailHandle(input.email) },
      });
    } else {
      const user = await User.findOneAndUpdate(
        { email: input.email },
        {
          $set: {
            name: input.name,
            phoneNumber: input.phone,
            gender: input.gender,
            password,
            userType: input.role === "therapist" ? "doctor" : "patient",
            status: "pending",
            isVerified: false,
            termsAcceptedAt: new Date(),
          },
        },
        { upsert: true, new: true },
      ).lean();
      if (!user) fail(500, "internal", "Something went wrong. Please try again.");

      if (input.role === "therapist") {
        await TherapistProfile.updateOne(
          { userId: user._id },
          {
            $set: {
              discipline: input.discipline ?? "",
              registrationNumber: input.registrationNumber ?? "",
              title: input.discipline ?? "",
            },
          },
          { upsert: true },
        );
      } else {
        await TherapistProfile.deleteOne({ userId: user._id });
      }

      const code = await issueCode(user._id, "email_verification", SIGNUP_RULES.codeMinutes);
      sendNotice(mailer, input.email, NOTICES.verifyEmailCode(code, SIGNUP_RULES.codeMinutes));
      await audit(c, { action: "auth.signup", outcome: "success", actorId: String(user._id) });
    }

    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/verify", zValidator("json", verifyEmailInputSchema, validationHook), async (c) => {
    const { email, code } = c.req.valid("json");
    const ip = c.get("ip");
    const ipKey = `signup:try:ip:${ip}`;

    if ((await limiter.count(ipKey)) >= SIGNUP_RULES.failuresPerIp) {
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const rejectCode = async (reason: string, actorId?: string) => {
      await limiter.increment(ipKey, 15 * 60);
      await audit(c, { action: "auth.verify_email", outcome: "failure", actorId, meta: { reason } });
      fail(400, "invalid_code", INVALID_CODE);
    };

    const user = await User.findOne({ email }).select("name email userType isVerified").lean();
    const role = user ? roleForUserType(user.userType) : null;
    if (!user || !role || user.isVerified) return rejectCode("no_pending_account");
    const userId = String(user._id);

    const result = await consumeCode(user._id, "email_verification", code);
    if (result !== "ok") return rejectCode(result, userId);

    const pendingApproval = role === "therapist";
    await User.updateOne(
      { _id: user._id },
      { $set: { isVerified: true, status: pendingApproval ? "pending" : "approved", isOnboarded: !pendingApproval } },
    );
    const token = await createSession({
      userId,
      role,
      ip,
      userAgent: c.req.header("user-agent"),
      maxHours: env.SESSION_MAX_HOURS,
    });
    setCookie(c, SESSION_COOKIE, token, sessionCookieOptions(env, env.SESSION_MAX_HOURS));
    await audit(c, { action: "auth.verify_email", outcome: "success", actorId: userId, actorRole: role });

    const body: AuthResponse = {
      user: {
        id: userId,
        name: user.name ?? "",
        email: user.email,
        role,
        ...(pendingApproval ? { pendingApproval } : {}),
      },
    };
    return c.json(body);
  });

  r.post("/resend", zValidator("json", resendVerificationInputSchema, validationHook), async (c) => {
    const { email } = c.req.valid("json");
    if (!(await throttle(c.get("ip"), email))) {
      fail(429, "rate_limited", "Too many requests. Please wait a while and try again.");
    }
    const user = await User.findOne({ email }).select("isVerified").lean();
    if (user && !user.isVerified) {
      const code = await issueCode(user._id, "email_verification", SIGNUP_RULES.codeMinutes);
      sendNotice(mailer, email, NOTICES.verifyEmailCode(code, SIGNUP_RULES.codeMinutes));
    }
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
