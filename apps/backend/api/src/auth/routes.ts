import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import { loginInputSchema, type AuthResponse } from "@owalter/contracts";
import { User, verifyAgainstDummy, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { emailHandle } from "../lib/identifiers.js";
import * as limiter from "../lib/rate-limit.js";
import { requireSession } from "./middleware.js";
import { roleForUserType } from "./roles.js";
import { SESSION_COOKIE, createSession, revokeSession, sessionCookieOptions } from "./session.js";
import { validationHook } from "./validation.js";

/** Failed attempts allowed per account+IP, and per IP across all accounts. */
export const LOGIN_LIMITS = {
  perAccount: 5,
  perIp: 30,
  windowSeconds: 15 * 60,
} as const;

const INVALID_CREDENTIALS = "That email and password don't match. Please try again.";

export function authRoutes(env: Env) {
  const r = new Hono<AppEnv>();

  r.post(
    "/login",
    zValidator("json", loginInputSchema, validationHook),
    async (c) => {
      const { email, password, portal } = c.req.valid("json");
      const ip = c.get("ip");
      const accountKey = `login:acct:${emailHandle(email)}:${ip}`;
      const ipKey = `login:ip:${ip}`;

      const [accountFails, ipFails] = await Promise.all([
        limiter.count(accountKey),
        limiter.count(ipKey),
      ]);
      if (accountFails >= LOGIN_LIMITS.perAccount || ipFails >= LOGIN_LIMITS.perIp) {
        await audit(c, {
          action: "auth.login",
          outcome: "denied",
          meta: { reason: "rate_limited", account: emailHandle(email) },
        });
        fail(429, "rate_limited", "Too many sign-in attempts. Please wait 15 minutes and try again.");
      }

      const user = await User.findOne({ email })
        .select("+password name email userType status isVerified")
        .lean();
      const ok = user?.password
        ? await verifyPassword(password, user.password)
        : await verifyAgainstDummy(password);

      if (!user || !ok) {
        await Promise.all([
          limiter.increment(accountKey, LOGIN_LIMITS.windowSeconds),
          limiter.increment(ipKey, LOGIN_LIMITS.windowSeconds),
        ]);
        await audit(c, {
          action: "auth.login",
          outcome: "failure",
          actorId: user ? String(user._id) : undefined,
          meta: user ? { reason: "bad_password" } : { reason: "unknown_account", account: emailHandle(email) },
        });
        fail(401, "invalid_credentials", INVALID_CREDENTIALS);
      }

      const userId = String(user._id);
      const role = roleForUserType(user.userType);
      if (!role || user.status === "rejected" || user.status === "suspended") {
        await audit(c, {
          action: "auth.login",
          outcome: "denied",
          actorId: userId,
          meta: { reason: role ? `account_${user.status}` : "no_web_role" },
        });
        fail(403, "account_disabled", "This account can't sign in. Please contact the practice.");
      }
      // Past the password check, so this reveals nothing to someone guessing.
      if (!user.isVerified) {
        await audit(c, { action: "auth.login", outcome: "denied", actorId: userId, meta: { reason: "email_unverified" } });
        fail(403, "email_unverified", "Please confirm your email first. We can send you a new code.");
      }
      // Likewise: naming the right tab reveals nothing new.
      if (portal && portal !== role) {
        await audit(c, {
          action: "auth.login",
          outcome: "denied",
          actorId: userId,
          actorRole: role,
          meta: { reason: "wrong_portal", portal },
        });
        fail(
          403,
          "wrong_portal",
          role === "therapist"
            ? "This is a therapist account. Use the Therapist tab to sign in."
            : "This is a patient account. Use the Patient tab to sign in.",
        );
      }

      await limiter.reset(accountKey);
      const token = await createSession({
        userId,
        role,
        ip,
        userAgent: c.req.header("user-agent"),
        maxHours: env.SESSION_MAX_HOURS,
      });
      setCookie(c, SESSION_COOKIE, token, sessionCookieOptions(env, env.SESSION_MAX_HOURS));
      await audit(c, { action: "auth.login", outcome: "success", actorId: userId, actorRole: role });

      const body: AuthResponse = {
        user: {
          id: userId,
          name: user.name ?? "",
          email: user.email,
          role,
          ...(role === "therapist" && user.status === "pending" ? { pendingApproval: true } : {}),
        },
      };
      return c.json(body);
    },
  );

  r.post("/logout", async (c) => {
    const token = getCookie(c, SESSION_COOKIE);
    if (token) {
      await revokeSession(token);
      if (c.get("user")) await audit(c, { action: "auth.logout", outcome: "success" });
    }
    deleteCookie(c, SESSION_COOKIE, { path: "/", domain: env.COOKIE_DOMAIN });
    return c.body(null, 204);
  });

  r.get("/me", requireSession, (c) => {
    const body: AuthResponse = { user: c.get("user")! };
    return c.json(body);
  });

  return r;
}
