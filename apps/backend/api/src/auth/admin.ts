import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import { adminLoginInputSchema, type AuthResponse } from "@owalter/contracts";
import { AdminUser, verifyAgainstDummy, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { emailHandle } from "../lib/identifiers.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";
import { requireRole } from "./middleware.js";
import { ADMIN_SESSION_COOKIE, createSession, revokeSession, sessionCookieOptions } from "./session.js";
import { verifyTotp } from "./totp.js";
import { validationHook } from "./validation.js";

export const ADMIN_LOGIN_LIMITS = { perAccount: 5, perIp: 20, windowSeconds: 15 * 60 } as const;

/** One message for every failure, so it never says which of the three factors was wrong. */
const INVALID = "Email, password or authenticator code is incorrect.";

/**
 * Admin sign-in: password **and** authenticator code, every time — MFA is
 * on by default for admin accounts (Development Agreement §11.1).
 */
export function adminAuthRoutes(env: Env, box: SecretBox) {
  const r = new Hono<AppEnv>();

  r.post("/login", zValidator("json", adminLoginInputSchema, validationHook), async (c) => {
    const { email, password, code } = c.req.valid("json");
    const ip = c.get("ip");
    const accountKey = `adminlogin:acct:${emailHandle(email)}:${ip}`;
    const ipKey = `adminlogin:ip:${ip}`;

    const [accountFails, ipFails] = await Promise.all([limiter.count(accountKey), limiter.count(ipKey)]);
    if (accountFails >= ADMIN_LOGIN_LIMITS.perAccount || ipFails >= ADMIN_LOGIN_LIMITS.perIp) {
      await audit(c, {
        action: "admin.login",
        outcome: "denied",
        meta: { reason: "rate_limited", account: emailHandle(email) },
      });
      fail(429, "rate_limited", "Too many sign-in attempts. Please wait 15 minutes and try again.");
    }

    const admin = await AdminUser.findOne({ email })
      .select("+password +totpSecretEnc +totpLastStep name email status")
      .lean();
    const passwordOk = admin
      ? await verifyPassword(password, admin.password)
      : await verifyAgainstDummy(password);
    const step =
      admin && passwordOk ? verifyTotp(box.open(admin.totpSecretEnc), code, admin.totpLastStep ?? 0) : null;

    const reject = async (reason: string) => {
      await Promise.all([
        limiter.increment(accountKey, ADMIN_LOGIN_LIMITS.windowSeconds),
        limiter.increment(ipKey, ADMIN_LOGIN_LIMITS.windowSeconds),
      ]);
      await audit(c, {
        action: "admin.login",
        outcome: "failure",
        actorId: admin ? String(admin._id) : undefined,
        actorRole: admin ? "admin" : undefined,
        meta: admin ? { reason } : { reason, account: emailHandle(email) },
      });
      fail(401, "invalid_credentials", INVALID);
    };

    if (!admin) return reject("unknown_account");
    if (!passwordOk) return reject("bad_password");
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

    await limiter.reset(accountKey);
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
    deleteCookie(c, ADMIN_SESSION_COOKIE, { path: "/", domain: env.COOKIE_DOMAIN });
    return c.body(null, 204);
  });

  r.get("/me", requireRole("admin"), (c) => {
    const body: AuthResponse = { user: c.get("user")! };
    return c.json(body);
  });

  return r;
}
