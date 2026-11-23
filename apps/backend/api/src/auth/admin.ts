import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import { adminChangePasswordInputSchema, adminLoginInputSchema, type AuthResponse, type OkResponse } from "@owalter/contracts";
import { AdminUser, WebSession, hashPassword, verifyAgainstDummy, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";
import { requireRole } from "./middleware.js";
import { ADMIN_SESSION_COOKIE, createSession, hashToken, revokeSession, sessionCookieOptions } from "./session.js";
import { verifyTotp } from "./totp.js";
import { validationHook } from "./validation.js";

export const ADMIN_LOGIN_LIMITS = {
  /** Failed sign-ins per account from one IP, and per IP across accounts. */
  perAccountIp: 5,
  perIp: 20,
  windowSeconds: 15 * 60,
  /**
   * Wrong authenticator codes per account from all IPs. Only someone who
   * already has the password can use these up, so it stops a stolen password
   * from being paired with codes guessed from many addresses. Past it, the
   * answer is the same 401 as a wrong password.
   */
  codeFailuresPerAccount: 10,
  codeWindowSeconds: 60 * 60,
} as const;

/** Wrong current passwords or codes when an admin changes their password, per account. */
export const ADMIN_PASSWORD_CHANGE_LIMITS = { failures: 5, windowSeconds: 15 * 60 } as const;

/** One message for every failure, so it never says which of the three factors was wrong. */
const INVALID = "Email, password or authenticator code is incorrect.";
const TOO_MANY = "Too many sign-in attempts. Please wait and try again.";

/**
 * Admin sign-in: password **and** authenticator code, every time — MFA is
 * on by default for admin accounts (Development Agreement §11.1).
 */
export function adminAuthRoutes(env: Env, box: SecretBox, hasher: Hasher, mailer: Mailer) {
  const r = new Hono<AppEnv>();

  r.post("/login", zValidator("json", adminLoginInputSchema, validationHook), async (c) => {
    const { email, password, code } = c.req.valid("json");
    const ip = c.get("ip");
    const account = hasher.emailHandle(email);
    const { windowSeconds } = ADMIN_LOGIN_LIMITS;
    const pairKey = `adminlogin:acct:${account}:${ip}`;
    const ipKey = `adminlogin:ip:${ip}`;
    const codeKey = `adminlogin:code:${account}`;

    const { blocked, firstRefusal } = await limiter.reserve([
      { key: pairKey, max: ADMIN_LOGIN_LIMITS.perAccountIp, windowSeconds },
      { key: ipKey, max: ADMIN_LOGIN_LIMITS.perIp, windowSeconds },
    ]);
    if (blocked) {
      if (firstRefusal) {
        await audit(c, { action: "admin.login", outcome: "denied", meta: { reason: "rate_limited", account } });
      }
      fail(429, "rate_limited", TOO_MANY);
    }

    const admin = await AdminUser.findOne({ email })
      .select("+password +totpSecretEnc +totpLastStep name email status")
      .lean();
    const passwordOk = admin
      ? await verifyPassword(password, admin.password)
      : await verifyAgainstDummy(password);

    const reject = async (reason: string) => {
      await audit(c, {
        action: "admin.login",
        outcome: "failure",
        actorId: admin ? String(admin._id) : undefined,
        actorRole: admin ? "admin" : undefined,
        meta: admin ? { reason } : { reason, account },
      });
      fail(401, "invalid_credentials", INVALID);
    };

    if (!admin) return reject("unknown_account");
    if (!passwordOk) return reject("bad_password");
    // The password was right: from here on, a wrong code counts per account.
    // Over the limit, even the right code gets the same 401 as everything
    // else, so the limit can't be watched to learn that a password is right.
    // (Admin sign-in has no account-wide password limit: the code is still
    // needed, and strangers shouldn't be able to lock the admins out.)
    if ((await limiter.hit(codeKey, ADMIN_LOGIN_LIMITS.codeWindowSeconds)) > ADMIN_LOGIN_LIMITS.codeFailuresPerAccount) {
      return reject("code_limit");
    }
    const step = verifyTotp(box.open(admin.totpSecretEnc), code, admin.totpLastStep ?? 0);
    if (step === null) return reject("bad_code");

    const adminId = String(admin._id);
    if (admin.status !== "active") {
      await audit(c, { action: "admin.login", outcome: "denied", actorId: adminId, actorRole: "admin", meta: { reason: "suspended" } });
      fail(403, "account_disabled", "This admin account is suspended.");
    }

    // Claim the code's time step atomically: a replayed code — even one racing
    // this request — finds the step already used and fails.
    const claimed = await AdminUser.updateOne(
      { _id: admin._id, $or: [{ totpLastStep: { $lt: step } }, { totpLastStep: { $exists: false } }] },
      { $set: { totpLastStep: step, lastLoginAt: new Date() } },
    );
    if (claimed.modifiedCount !== 1) return reject("code_reused");

    await Promise.all([limiter.reset(pairKey), limiter.refund(ipKey), limiter.refund(codeKey)]);
    const token = await createSession({
      userId: adminId,
      role: "admin",
      ip,
      userAgent: c.req.header("user-agent"),
      maxHours: env.ADMIN_SESSION_MAX_HOURS,
    });
    setCookie(c, ADMIN_SESSION_COOKIE, token, sessionCookieOptions(env, env.ADMIN_SESSION_MAX_HOURS));
    await audit(c, { action: "admin.login", outcome: "success", actorId: adminId, actorRole: "admin" });

    const body: AuthResponse = { user: { id: adminId, name: admin.name, email: admin.email, role: "admin" } };
    return c.json(body);
  });

  r.post("/logout", async (c) => {
    const token = getCookie(c, ADMIN_SESSION_COOKIE);
    if (token) {
      await revokeSession(token);
      if (c.get("user")) await audit(c, { action: "admin.logout", outcome: "success" });
    }
    deleteCookie(c, ADMIN_SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  });

  /**
   * An admin changes their own password (QA S2): the current password and an
   * authenticator code, as at sign-in. Every other browser signed in to the
   * account is signed out, and the admin is emailed a notice.
   */
  r.post("/password", requireRole("admin"), zValidator("json", adminChangePasswordInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const { currentPassword, newPassword, code } = c.req.valid("json");
    const tries = [{ key: `adminpw:${viewer.id}`, max: ADMIN_PASSWORD_CHANGE_LIMITS.failures, windowSeconds: ADMIN_PASSWORD_CHANGE_LIMITS.windowSeconds }];
    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "admin.password_change", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }

    const WRONG = "That isn't your current password, or the code didn't match. Please try again.";
    const admin = await AdminUser.findById(viewer.id).select("+password +totpSecretEnc +totpLastStep email").lean();
    if (!admin || !(await verifyPassword(currentPassword, admin.password))) {
      await audit(c, { action: "admin.password_change", outcome: "failure", meta: { reason: "bad_password" } });
      fail(400, "invalid_credentials", WRONG);
    }
    const step = verifyTotp(box.open(admin.totpSecretEnc), code, admin.totpLastStep ?? 0);
    if (step === null) {
      await audit(c, { action: "admin.password_change", outcome: "failure", meta: { reason: "bad_code" } });
      fail(400, "invalid_credentials", WRONG);
    }
    // The code's time step is claimed with the change, so it can't be replayed.
    const changed = await AdminUser.updateOne(
      { _id: admin._id, $or: [{ totpLastStep: { $lt: step } }, { totpLastStep: { $exists: false } }] },
      { $set: { totpLastStep: step, password: await hashPassword(newPassword) } },
    );
    if (changed.modifiedCount !== 1) {
      await audit(c, { action: "admin.password_change", outcome: "failure", meta: { reason: "code_reused" } });
      fail(400, "invalid_credentials", "That code was already used. Wait for the next one and try again.");
    }
    await limiter.release(tries);

    const current = getCookie(c, ADMIN_SESSION_COOKIE);
    const { deletedCount } = await WebSession.deleteMany({ userId: admin._id, tokenHash: { $ne: current ? hashToken(current) : "" } });
    await audit(c, { action: "admin.password_change", outcome: "success", meta: { signedOut: deletedCount } });
    sendNotice(mailer, admin.email, NOTICES.adminPasswordChanged());
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.get("/me", requireRole("admin"), (c) => {
    const body: AuthResponse = { user: c.get("user")! };
    return c.json(body);
  });

  return r;
}
