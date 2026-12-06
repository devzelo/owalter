import { Hono } from "hono";
import { setCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import type { Types } from "mongoose";
import {
  resendVerificationInputSchema,
  signupInputSchema,
  verifyEmailInputSchema,
  type AuthResponse,
  type OkResponse,
} from "@owalter/contracts";
import { TherapistProfile, User, hashPassword, verifyAgainstDummy, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { inBackground } from "../lib/background.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { consumeCode, issueCode } from "./one-time-code.js";
import { roleForUserType } from "./roles.js";
import { SESSION_COOKIE, createSession, sessionCookieOptions } from "./session.js";
import { validationHook } from "./validation.js";
import { practiceDetails } from "../content/practice.js";

export const SIGNUP_RULES = {
  codeMinutes: 30,
  /** Sign-ups and resends per IP per hour, and per email address per hour. */
  requestsPerIp: 10,
  requestsPerAccount: 5,
  /** Failed confirmations per IP per 15 min, across accounts. */
  failuresPerIp: 20,
} as const;

/** Statuses an admin set. Signing up again or confirming never clears them. */
const BLOCKED_STATUSES = ["rejected", "suspended"];

/** One answer for a wrong code and a wrong password, so neither can be tested alone. */
const INVALID_CONFIRMATION = "That code or password isn't right. Check both, or request a new code.";

/**
 * Public sign-up, with email verification.
 *
 * The answer never reveals whether an address is registered, because on a
 * healthcare site that alone can expose someone as a patient. A taken address
 * gets a "you already have an account" email instead, and the response is the
 * same either way.
 *
 * An unverified account has proven nothing, so a new sign-up simply replaces
 * it: nobody can squat on an address by signing up first. Confirming takes the
 * emailed code *and* the password, so whoever replaced it last can't inherit
 * the account when the owner types in their code.
 */
export function signupRoutes(env: Env, mailer: Mailer, hasher: Hasher) {
  const r = new Hono<AppEnv>();

  /** Counts a sign-up or resend against the limits shared by both. */
  const throttle = (ip: string, account: string) =>
    limiter.reserve([
      { key: `signup:ip:${ip}`, max: SIGNUP_RULES.requestsPerIp, windowSeconds: 60 * 60 },
      { key: `signup:acct:${account}`, max: SIGNUP_RULES.requestsPerAccount, windowSeconds: 60 * 60 },
    ]);

  r.post("/", zValidator("json", signupInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    const account = hasher.emailHandle(input.email);
    // Only the disciplines the practice offers (Practice details; client feedback 2026-12-03, 1.10).
    if (input.role === "therapist" && input.discipline && !(await practiceDetails()).practice.disciplines.includes(input.discipline)) {
      fail(400, "invalid_input", "The practice doesn't offer that discipline at the moment.");
    }
    if (input.role === "patient" && !env.patientDataEnabled) {
      fail(
        403,
        "patient_data_disabled",
        "Patient accounts aren't open yet. Please contact the practice to book an appointment.",
      );
    }
    const { blocked, firstRefusal } = await throttle(c.get("ip"), account);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "auth.signup", outcome: "denied", meta: { reason: "rate_limited", account } });
      }
      fail(429, "rate_limited", "Too many attempts. Please wait a while and try again.");
    }

    // Hash up front, so a taken address takes as long to answer as a new one.
    const password = await hashPassword(input.password);

    // Only an unconfirmed account the admins haven't blocked can be replaced.
    // The filter does the checking, so a confirmation landing at the same
    // moment can't be overwritten: the update then misses, the insert hits
    // the unique email index, and the address counts as taken.
    let user: { _id: Types.ObjectId } | null = null;
    try {
      user = await User.findOneAndUpdate(
        { email: input.email, isVerified: false, status: { $nin: BLOCKED_STATUSES } },
        {
          $set: {
            name: input.name,
            phoneNumber: input.phone,
            gender: input.gender,
            password,
            userType: input.role === "therapist" ? "doctor" : "patient",
            status: "pending",
            isVerified: false,
            // Restarts the 7-day clock: unconfirmed accounts are deleted after it.
            unverifiedSince: new Date(),
            termsAcceptedAt: new Date(),
          },
        },
        { upsert: true, new: true },
      )
        .select("_id")
        .lean();
    } catch (err) {
      if ((err as { code?: number }).code !== 11000) throw err;
    }

    // The rest differs between a new and a taken address, so it runs after
    // the response: the time to answer can't tell them apart.
    const created = user;
    inBackground("signup", async () => {
      if (!created) {
        sendNotice(mailer, input.email, NOTICES.accountExists());
        await audit(c, { action: "auth.signup", outcome: "failure", meta: { reason: "email_taken", account } });
        return;
      }
      const userId = created._id;
      if (input.role === "therapist") {
        await TherapistProfile.updateOne(
          { userId },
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
        await TherapistProfile.deleteOne({ userId });
      }

      const code = await issueCode(hasher, userId, "email_verification", SIGNUP_RULES.codeMinutes);
      sendNotice(mailer, input.email, NOTICES.verifyEmailCode(code, SIGNUP_RULES.codeMinutes));
      await audit(c, { action: "auth.signup", outcome: "success", actorId: String(userId) });
    });

    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/verify", zValidator("json", verifyEmailInputSchema, validationHook), async (c) => {
    const { email, code, password } = c.req.valid("json");
    const ip = c.get("ip");
    const tries = [{ key: `signup:try:ip:${ip}`, max: SIGNUP_RULES.failuresPerIp, windowSeconds: 15 * 60 }];

    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "auth.verify_email", outcome: "denied", meta: { reason: "rate_limited" } });
      }
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const reject = async (reason: string, actorId?: string) => {
      await audit(c, { action: "auth.verify_email", outcome: "failure", actorId, meta: { reason } });
      fail(400, "invalid_code", INVALID_CONFIRMATION);
    };

    const user = await User.findOne({ email }).select("+password name email userType isVerified status").lean();
    const passwordOk = user?.password ? await verifyPassword(password, user.password) : await verifyAgainstDummy(password);
    const role = user ? roleForUserType(user.userType) : null;
    if (!user || !role || user.isVerified || BLOCKED_STATUSES.includes(user.status ?? "")) {
      return reject("no_pending_account");
    }
    const userId = String(user._id);
    // A wrong password leaves the code alone: the owner may still need it.
    if (!passwordOk) return reject("bad_password", userId);

    const result = await consumeCode(hasher, user._id, "email_verification", code);
    if (result !== "ok") return reject(result, userId);

    const pendingApproval = role === "therapist";
    const confirmed = await User.updateOne(
      { _id: user._id, isVerified: false, status: { $nin: BLOCKED_STATUSES } },
      {
        $set: { isVerified: true, status: pendingApproval ? "pending" : "approved", isOnboarded: !pendingApproval },
        $unset: { unverifiedSince: 1 },
      },
    );
    // An admin blocked the account in the moment between the checks above and here.
    if (confirmed.modifiedCount !== 1) return reject("no_pending_account", userId);
    await limiter.release(tries);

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
    const account = hasher.emailHandle(email);
    const { blocked, firstRefusal } = await throttle(c.get("ip"), account);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "auth.verify_resend", outcome: "denied", meta: { reason: "rate_limited", account } });
      }
      fail(
        429,
        "rate_limited",
        "Too many requests. Any code we've already emailed still works until it expires; otherwise please wait an hour.",
      );
    }
    const user = await User.findOne({ email, isVerified: false, status: { $nin: BLOCKED_STATUSES } })
      .select("_id")
      .lean();
    inBackground("verify_resend", async () => {
      if (user) {
        const code = await issueCode(hasher, user._id, "email_verification", SIGNUP_RULES.codeMinutes);
        sendNotice(mailer, email, NOTICES.verifyEmailCode(code, SIGNUP_RULES.codeMinutes));
        await audit(c, { action: "auth.verify_resend", outcome: "success", actorId: String(user._id) });
      } else {
        await audit(c, { action: "auth.verify_resend", outcome: "failure", meta: { reason: "no_pending_account", account } });
      }
    });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
