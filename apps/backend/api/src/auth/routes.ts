import { Hono } from "hono";
import { getCookie, setCookie, deleteCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import { loginInputSchema, type AuthResponse } from "@owalter/contracts";
import { User, verifyAgainstDummy, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";
import { claimTotpStep } from "./mfa.js";
import { requireSession } from "./middleware.js";
import { roleForUserType } from "./roles.js";
import { SESSION_COOKIE, createSession, revokeSession, sessionCookieOptions } from "./session.js";
import { verifyTotp } from "./totp.js";
import { validationHook } from "./validation.js";

/**
 * Failed attempts allowed per account from one IP, per account from all IPs
 * (so guessing spread across many addresses still stops), and per IP across
 * all accounts.
 */
export const LOGIN_LIMITS = {
  perAccountIp: 5,
  perAccount: 20,
  perIp: 30,
  windowSeconds: 15 * 60,
  /** Wrong authenticator codes per account from all IPs, for accounts with two-step sign-in. */
  codeFailuresPerAccount: 10,
  codeWindowSeconds: 60 * 60,
} as const;

const INVALID_CREDENTIALS = "That email and password don't match. Please try again.";
const TOO_MANY = "Too many sign-in attempts. Please wait and try again.";

export function authRoutes(env: Env, hasher: Hasher, box: SecretBox) {
  const r = new Hono<AppEnv>();

  r.post(
    "/login",
    zValidator("json", loginInputSchema, validationHook),
    async (c) => {
      const { email, password, portal, code } = c.req.valid("json");
      const ip = c.get("ip");
      const account = hasher.emailHandle(email);
      const { windowSeconds } = LOGIN_LIMITS;
      const pairKey = `login:acct:${account}:${ip}`;
      const codeKey = `login:code:${account}`;
      const limits: limiter.Limit[] = [
        { key: pairKey, max: LOGIN_LIMITS.perAccountIp, windowSeconds },
        { key: `login:acct:${account}`, max: LOGIN_LIMITS.perAccount, windowSeconds },
        { key: `login:ip:${ip}`, max: LOGIN_LIMITS.perIp, windowSeconds },
      ];

      // Counted before the password check, so parallel guesses can't race past
      // the limit; handed back below once the password turns out to be right.
      const { blocked, firstRefusal } = await limiter.reserve(limits);
      if (blocked) {
        if (firstRefusal) {
          await audit(c, { action: "auth.login", outcome: "denied", meta: { reason: "rate_limited", account } });
        }
        fail(429, "rate_limited", "Too many sign-in attempts. Please wait 15 minutes and try again.");
      }
      // Only someone with the password can use up the code limit, so it's
      // checked before the password and refused whatever the password: the
      // refusal can't tell a guesser that a password was right.
      if ((await limiter.count(codeKey)) >= LOGIN_LIMITS.codeFailuresPerAccount) {
        await audit(c, { action: "auth.login", outcome: "denied", meta: { reason: "code_limit", account } });
        fail(429, "rate_limited", TOO_MANY);
      }

      const user = await User.findOne({ email })
        .select("+password +totpSecretEnc +totpLastStep name email userType status isVerified mfaEnabledAt")
        .lean();
      const ok = user?.password
        ? await verifyPassword(password, user.password)
        : await verifyAgainstDummy(password);

      // An unconfirmed account gets the same answer as a wrong password, and
      // counts against the limits like one. Otherwise signing up with someone's
      // address and then signing in would show whether they already have an
      // account (a "confirm first" reply would mean they don't).
      if (!user || !ok || !user.isVerified) {
        await audit(c, {
          action: "auth.login",
          outcome: "failure",
          actorId: user ? String(user._id) : undefined,
          meta: !user ? { reason: "unknown_account", account } : { reason: ok ? "email_unverified" : "bad_password" },
        });
        fail(401, "invalid_credentials", INVALID_CREDENTIALS);
      }
      await limiter.release(limits);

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
      // Past the password check, so naming the right tab reveals nothing new.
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

      // Two-step sign-in. The password was right, so asking for the code
      // reveals nothing a guesser could use.
      if (user.mfaEnabledAt && user.totpSecretEnc) {
        if (!code) fail(401, "mfa_required", "Enter the 6-digit code from your authenticator app.");
        if ((await limiter.hit(codeKey, LOGIN_LIMITS.codeWindowSeconds)) > LOGIN_LIMITS.codeFailuresPerAccount) {
          fail(429, "rate_limited", TOO_MANY);
        }
        const step = verifyTotp(box.open(user.totpSecretEnc), code, user.totpLastStep ?? 0);
        if (step === null || !(await claimTotpStep(user._id, step))) {
          await audit(c, { action: "auth.login", outcome: "failure", actorId: userId, actorRole: role, meta: { reason: "bad_code" } });
          fail(401, "invalid_code", "That code isn't right. Check your authenticator app and try again.");
        }
        await limiter.refund(codeKey);
      }

      await limiter.reset(pairKey);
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
    deleteCookie(c, SESSION_COOKIE, { path: "/" });
    return c.body(null, 204);
  });

  r.get("/me", requireSession, (c) => {
    const body: AuthResponse = { user: c.get("user")! };
    return c.json(body);
  });

  return r;
}
