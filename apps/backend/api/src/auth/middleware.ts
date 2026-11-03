import { getCookie, deleteCookie } from "hono/cookie";
import { createMiddleware } from "hono/factory";
import type { Role, SessionUser } from "@owalter/contracts";
import { AdminUser, User } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { roleForUserType } from "./roles.js";
import { ADMIN_SESSION_COOKIE, SESSION_COOKIE, resolveSession, revokeSession } from "./session.js";

/** Admin-portal routes. They read only the admin cookie; every other route reads only the portal cookie. */
export function isAdminPath(path: string) {
  return /^\/(auth\/)?admin(\/|$)/.test(path);
}

type LiveSession = { userId: string; role: Role };

async function loadPortalUser(session: LiveSession): Promise<SessionUser | null> {
  if (session.role === "admin") return null;
  const user = await User.findById(session.userId).select("name email userType status isVerified").lean();
  const role = user ? roleForUserType(user.userType) : null;
  if (!user || !role || !user.isVerified || user.status === "rejected" || user.status === "suspended") {
    return null;
  }
  return {
    id: String(user._id),
    name: user.name ?? "",
    email: user.email,
    role,
    ...(role === "therapist" && user.status === "pending" ? { pendingApproval: true } : {}),
  };
}

async function loadAdminUser(session: LiveSession): Promise<SessionUser | null> {
  if (session.role !== "admin") return null;
  const admin = await AdminUser.findById(session.userId).select("name email status").lean();
  if (!admin || admin.status !== "active") return null;
  return { id: String(admin._id), name: admin.name, email: admin.email, role: "admin" };
}

/**
 * Attaches `user` when the request carries a live session. Never rejects on
 * its own; routes opt in with `requireSession` / `requireRole`.
 *
 * The account is re-read on every request, so a suspended account or a
 * changed role takes effect immediately.
 */
export function loadSession(env: Env) {
  return createMiddleware<AppEnv>(async (c, next) => {
    c.set("user", undefined);
    const admin = isAdminPath(c.req.path);
    const cookie = admin ? ADMIN_SESSION_COOKIE : SESSION_COOKIE;
    const token = getCookie(c, cookie);
    if (token) {
      const idle = admin ? env.ADMIN_SESSION_IDLE_MINUTES : env.SESSION_IDLE_MINUTES;
      const session = await resolveSession(token, idle);
      const user = session ? await (admin ? loadAdminUser : loadPortalUser)(session) : null;
      if (user) {
        c.set("user", user);
      } else {
        if (session) await revokeSession(token);
        deleteCookie(c, cookie, { path: "/", domain: env.COOKIE_DOMAIN });
      }
    }
    await next();
  });
}

export const requireSession = createMiddleware<AppEnv>(async (c, next) => {
  if (!c.get("user")) fail(401, "unauthenticated", "Please sign in to continue.");
  await next();
});

/** Deny-by-default role gate. Every refusal is audited. */
export function requireRole(...roles: Role[]) {
  return createMiddleware<AppEnv>(async (c, next) => {
    const user = c.get("user");
    if (!user) fail(401, "unauthenticated", "Please sign in to continue.");
    if (!roles.includes(user.role)) {
      await audit(c, {
        action: "access.denied",
        outcome: "denied",
        meta: { path: c.req.routePath, required: roles.join(",") },
      });
      fail(403, "forbidden", "You don't have access to this.");
    }
    await next();
  });
}
