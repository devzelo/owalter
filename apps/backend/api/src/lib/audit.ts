import type { Context } from "hono";
import { AuditLog } from "@owalter/db";
import type { AppEnv } from "../types.js";

export type AuditEntry = {
  /** Dotted verb, e.g. `auth.login`, `auth.logout`, `access.denied`. */
  action: string;
  outcome: "success" | "failure" | "denied";
  /** Defaults to the signed-in user, if any. */
  actorId?: string;
  actorRole?: string;
  targetType?: string;
  targetId?: string;
  /** Identifiers and reason codes only. Never PHI (BAA §8.4). */
  meta?: Record<string, string | number | boolean>;
};

/**
 * Writes one audit entry. A failed write is logged loudly but doesn't fail
 * the request, so an audit outage can't lock every user out.
 */
export async function audit(c: Context<AppEnv>, entry: AuditEntry) {
  const user = c.get("user");
  try {
    await AuditLog.create({
      action: entry.action,
      outcome: entry.outcome,
      actorId: entry.actorId ?? user?.id,
      actorRole: entry.actorRole ?? user?.role,
      targetType: entry.targetType,
      targetId: entry.targetId,
      ip: c.get("ip"),
      userAgent: c.req.header("user-agent")?.slice(0, 200),
      requestId: c.get("requestId"),
      meta: entry.meta,
    });
  } catch (err) {
    console.error(
      `[audit] write failed for ${entry.action} (request ${c.get("requestId")}): ${(err as Error).name}`,
    );
  }
}
