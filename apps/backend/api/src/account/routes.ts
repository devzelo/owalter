import { Hono, type Context } from "hono";
import { getCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  GENDERS,
  accountUpdateInputSchema,
  changePasswordInputSchema,
  emailChangeConfirmInputSchema,
  emailChangeStartInputSchema,
  type Account,
  type AccountResponse,
  type AccountSessionsResponse,
  type OkResponse,
  type RevokeSessionsResponse,
} from "@owalter/contracts";
import { User, WebSession, hashPassword, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { notifyAccount } from "../notifications/notify.js";
import { requireRole } from "../auth/middleware.js";
import { roleForUserType } from "../auth/roles.js";
import { SESSION_COOKIE, hashToken } from "../auth/session.js";
import { validationHook } from "../auth/validation.js";
import { consumeCode, issueCode } from "../auth/one-time-code.js";
import type { Hasher } from "../lib/identifiers.js";

/** Wrong current passwords allowed per account while changing it. */
export const PASSWORD_CHANGE_LIMITS = { failures: 5, windowSeconds: 15 * 60 } as const;

/** "Chrome on Windows": enough to recognise a browser, from its user agent alone. */
export function deviceLabel(ua = "") {
  const browser = /Edg\//.test(ua)
    ? "Edge"
    : /OPR\/|Opera/.test(ua)
      ? "Opera"
      : /Firefox\/|FxiOS\//.test(ua)
        ? "Firefox"
        : /Chrome\/|CriOS\//.test(ua)
          ? "Chrome"
          : /Safari\//.test(ua)
            ? "Safari"
            : null;
  const os = /iPhone|iPad|iPod/.test(ua)
    ? "iOS"
    : /Android/.test(ua)
      ? "Android"
      : /Windows/.test(ua)
        ? "Windows"
        : /CrOS/.test(ua)
          ? "ChromeOS"
          : /Mac OS X|Macintosh/.test(ua)
            ? "macOS"
            : /Linux/.test(ua)
              ? "Linux"
              : null;
  if (browser && os) return `${browser} on ${os}`;
  return browser ?? os ?? "Unknown browser";
}

const ACCOUNT_FIELDS = "name email phoneNumber gender userType createdAt mfaEnabledAt notificationPrefs";

/**
 * A patient's or therapist's own account (plan §6.1): contact details, email
 * choices, a password change and the browsers signed in to it. Each change is
 * audited by field name only; a changed password is emailed as a notice and
 * signs every other browser out.
 */
/** Changing the sign-in email: code lifetime, and codes sent per account per hour. */
export const EMAIL_CHANGE_RULES = { codeMinutes: 30, sendsPerHour: 5 } as const;

export function accountRoutes(env: Env, mailer: Mailer, hasher: Hasher) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("patient", "therapist"));

  const load = async (id: string): Promise<Account> => {
    const user = await User.findById(id).select(ACCOUNT_FIELDS).lean();
    const role = user ? roleForUserType(user.userType) : null;
    if (!user || (role !== "patient" && role !== "therapist")) fail(404, "not_found", "We couldn't find your account.");
    return {
      name: user.name ?? "",
      email: user.email,
      phone: user.phoneNumber ?? "",
      gender: (GENDERS as readonly string[]).includes(user.gender ?? "") ? (user.gender as Account["gender"]) : null,
      role,
      memberSince: (user.createdAt ?? new Date()).toISOString(),
      mfaEnabled: Boolean(user.mfaEnabledAt),
      notifications: {
        appointmentEmails: user.notificationPrefs?.appointmentEmails !== false,
        messageEmails: user.notificationPrefs?.messageEmails !== false,
      },
    };
  };

  /** The hash of the cookie this request came with: the session it's using. */
  const currentHash = (c: Context<AppEnv>) => {
    const token = getCookie(c, SESSION_COOKIE);
    return token ? hashToken(token) : "";
  };

  r.get("/", async (c) => {
    const body: AccountResponse = { account: await load(c.get("user")!.id) };
    return c.json(body);
  });

  r.put("/", zValidator("json", accountUpdateInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const input = c.req.valid("json");
    const $set: Record<string, string | boolean> = {};
    if (input.name !== undefined) $set.name = input.name;
    if (input.phone !== undefined) $set.phoneNumber = input.phone;
    if (input.gender !== undefined) $set.gender = input.gender;
    for (const [key, on] of Object.entries(input.notifications ?? {})) {
      if (on !== undefined) $set[`notificationPrefs.${key}`] = on;
    }
    await User.updateOne({ _id: viewer.id }, { $set });
    // Which fields changed, never what they changed to (BAA §8.4).
    await audit(c, {
      action: "account.update",
      outcome: "success",
      targetType: "user",
      targetId: viewer.id,
      meta: { fields: Object.keys(input).filter((k) => input[k as keyof typeof input] !== undefined).join(",") },
    });
    const body: AccountResponse = { account: await load(viewer.id) };
    return c.json(body);
  });

  /**
   * Changing the email someone signs in with (plan 6.1). Their current password,
   * then a code sent to the new address (bound to it) proves the address is
   * theirs. An address that already has an account gets a notice instead of a
   * code, and the answer here is the same either way.
   */
  r.post("/email", zValidator("json", emailChangeStartInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const { newEmail, currentPassword } = c.req.valid("json");
    // Wrong passwords share the password-change allowance.
    const tries = [{ key: `pwchange:${viewer.id}`, max: PASSWORD_CHANGE_LIMITS.failures, windowSeconds: PASSWORD_CHANGE_LIMITS.windowSeconds }];
    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "account.email_change", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }
    const user = await User.findById(viewer.id).select("+password email").lean();
    if (!user?.password || !(await verifyPassword(currentPassword, user.password))) {
      await audit(c, { action: "account.email_change", outcome: "failure", meta: { reason: "bad_password" } });
      fail(400, "invalid_credentials", "That isn't your current password. Please try again.");
    }
    await limiter.release(tries);
    if (newEmail === user.email) fail(400, "invalid_input", "That's already the email you sign in with.");

    const sends = await limiter.reserve([{ key: `emailchange:${viewer.id}`, max: EMAIL_CHANGE_RULES.sendsPerHour, windowSeconds: 3600 }]);
    if (sends.blocked) fail(429, "rate_limited", "Too many codes asked for. Please wait an hour and try again.");
    if (await User.exists({ email: newEmail })) {
      sendNotice(mailer, newEmail, NOTICES.emailChangeInUse());
    } else {
      const code = await issueCode(hasher, user._id, "email_change", EMAIL_CHANGE_RULES.codeMinutes, newEmail);
      sendNotice(mailer, newEmail, NOTICES.emailChangeCode(code, EMAIL_CHANGE_RULES.codeMinutes));
    }
    await audit(c, { action: "account.email_change", outcome: "success", meta: { step: "code_sent" } });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/email/confirm", zValidator("json", emailChangeConfirmInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const { newEmail, code } = c.req.valid("json");
    const userId = new mongoose.Types.ObjectId(viewer.id);
    const result = await consumeCode(hasher, userId, "email_change", code, newEmail);
    if (result !== "ok") {
      await audit(c, { action: "account.email_change", outcome: "failure", meta: { reason: result } });
      fail(
        400,
        "invalid_input",
        result === "too_many_attempts" ? "Too many wrong codes. Ask for a new one." : "That code didn't work. Check the newest email, or ask for a new code.",
      );
    }
    const before = await User.findById(userId).select("email").lean();
    if (!before) fail(404, "not_found", "Account not found.");
    try {
      await User.updateOne({ _id: userId }, { $set: { email: newEmail, isVerified: true } });
    } catch (err) {
      // Taken between the code and now: say so without saying by whom.
      if ((err as { code?: number }).code === 11000) fail(409, "invalid_state", "That address can't be used now. Try a different one.");
      throw err;
    }
    // Whoever knew the old address may be signed in somewhere: only this browser stays.
    const { deletedCount } = await WebSession.deleteMany({ userId, tokenHash: { $ne: currentHash(c) } });
    sendNotice(mailer, before.email, NOTICES.emailChanged());
    await audit(c, { action: "account.email_change", outcome: "success", meta: { step: "changed", signedOut: deletedCount } });
    const body: AccountResponse = { account: await load(viewer.id) };
    return c.json(body);
  });

  r.post("/password", zValidator("json", changePasswordInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const { currentPassword, newPassword } = c.req.valid("json");
    const tries = [{ key: `pwchange:${viewer.id}`, max: PASSWORD_CHANGE_LIMITS.failures, windowSeconds: PASSWORD_CHANGE_LIMITS.windowSeconds }];
    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "account.password_change", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const user = await User.findById(viewer.id).select("+password").lean();
    if (!user?.password || !(await verifyPassword(currentPassword, user.password))) {
      await audit(c, { action: "account.password_change", outcome: "failure", meta: { reason: "bad_password" } });
      fail(400, "invalid_credentials", "That isn't your current password. Please try again.");
    }
    await limiter.release(tries);

    await User.updateOne({ _id: user._id }, { $set: { password: await hashPassword(newPassword) } });
    // Whoever had the old password may be signed in somewhere: only this browser stays.
    const { deletedCount } = await WebSession.deleteMany({ userId: user._id, tokenHash: { $ne: currentHash(c) } });
    await audit(c, { action: "account.password_change", outcome: "success", meta: { signedOut: deletedCount } });
    sendNotice(mailer, viewer.email, NOTICES.passwordChanged());
    await notifyAccount(viewer.id, "account.password_changed");
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.get("/sessions", async (c) => {
    const viewer = c.get("user")!;
    const now = Date.now();
    const mine = currentHash(c);
    const rows = await WebSession.find({ userId: viewer.id }).sort({ lastSeenAt: -1 }).lean();
    // Expired and idle sessions can linger until the TTL sweep; they can't sign anyone in, so they aren't shown.
    const live = rows.filter(
      (s) => s.expiresAt.getTime() > now && s.lastSeenAt.getTime() + env.SESSION_IDLE_MINUTES * 60_000 > now,
    );
    const body: AccountSessionsResponse = {
      sessions: live.map((s) => ({
        id: String(s._id),
        device: deviceLabel(s.userAgent ?? ""),
        ip: s.ip ?? "",
        signedInAt: (s.createdAt ?? s.lastSeenAt).toISOString(),
        lastSeenAt: s.lastSeenAt.toISOString(),
        current: s.tokenHash === mine,
      })),
    };
    return c.json(body);
  });

  r.post("/sessions/:id/revoke", async (c) => {
    const viewer = c.get("user")!;
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "That session has already ended.");
    const session = await WebSession.findOne({ _id: id, userId: viewer.id }).select("tokenHash").lean();
    if (!session) fail(404, "not_found", "That session has already ended.");
    if (session.tokenHash === currentHash(c)) fail(409, "invalid_state", "That's this browser. Use Logout to sign out here.");
    await WebSession.deleteOne({ _id: session._id });
    await audit(c, { action: "account.session_revoke", outcome: "success", targetType: "session", targetId: id });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/sessions/revoke-others", async (c) => {
    const viewer = c.get("user")!;
    const { deletedCount } = await WebSession.deleteMany({ userId: viewer.id, tokenHash: { $ne: currentHash(c) } });
    await audit(c, { action: "account.session_revoke_others", outcome: "success", meta: { signedOut: deletedCount } });
    const body: RevokeSessionsResponse = { revoked: deletedCount };
    return c.json(body);
  });

  return r;
}
