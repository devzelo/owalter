import { createHash, randomBytes } from "node:crypto";
import mongoose from "mongoose";
import { roleSchema, type Role } from "@owalter/contracts";
import { WebSession } from "@owalter/db";

import type { Env } from "../env.js";

/** Patient/therapist portal session. */
export const SESSION_COOKIE = "ow_session";
/** Admin portal session: a separate cookie, so the two can never stand in for each other. */
export const ADMIN_SESSION_COOKIE = "ow_admin_session";

export function sessionCookieOptions(env: Env, maxHours: number) {
  return {
    httpOnly: true,
    secure: env.NODE_ENV === "production",
    sameSite: "Lax" as const,
    path: "/",
    domain: env.COOKIE_DOMAIN,
    maxAge: maxHours * 3600,
  };
}

/** Touch `lastSeenAt` at most this often, to keep writes down on busy pages. */
const TOUCH_INTERVAL_MS = 60_000;

export function hashToken(token: string) {
  return createHash("sha256").update(token).digest("hex");
}

/** Creates a session and returns the raw token for the cookie. Only its hash is stored. */
export async function createSession(opts: {
  userId: string;
  role: Role;
  ip: string;
  userAgent?: string;
  maxHours: number;
}) {
  const token = randomBytes(32).toString("base64url");
  const now = new Date();
  await WebSession.create({
    tokenHash: hashToken(token),
    userId: new mongoose.Types.ObjectId(opts.userId),
    role: opts.role,
    ip: opts.ip,
    userAgent: opts.userAgent?.slice(0, 200),
    lastSeenAt: now,
    expiresAt: new Date(now.getTime() + opts.maxHours * 3_600_000),
  });
  return token;
}

/**
 * Returns the live session for a token, or null. Enforces both the absolute
 * expiry and the idle timeout itself (the TTL index only sweeps about once a
 * minute), deletes dead sessions, and slides the idle window.
 */
export async function resolveSession(token: string, idleMinutes: number) {
  const session = await WebSession.findOne({ tokenHash: hashToken(token) }).lean();
  if (!session) return null;

  const now = Date.now();
  const idleExpired = session.lastSeenAt.getTime() + idleMinutes * 60_000 <= now;
  if (session.expiresAt.getTime() <= now || idleExpired) {
    await WebSession.deleteOne({ _id: session._id });
    return null;
  }
  if (now - session.lastSeenAt.getTime() > TOUCH_INTERVAL_MS) {
    await WebSession.updateOne({ _id: session._id }, { $set: { lastSeenAt: new Date(now) } });
  }
  return { userId: String(session.userId), role: roleSchema.parse(session.role) };
}

export async function revokeSession(token: string) {
  await WebSession.deleteOne({ tokenHash: hashToken(token) });
}

/** Signs a user out everywhere (e.g. account suspended, password changed). */
export async function revokeAllSessions(userId: string) {
  await WebSession.deleteMany({ userId: new mongoose.Types.ObjectId(userId) });
}
