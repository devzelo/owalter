import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  AUDIT_EXPORT_LIMIT,
  AUDIT_PAGE,
  auditExportQuerySchema,
  auditQuerySchema,
  type AuditEntry,
  type AuditExportResponse,
  type AuditResponse,
} from "@owalter/contracts";
import { AuditLog, type AuditLogDoc } from "@owalter/db";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";

type Row = AuditLogDoc & { _id: mongoose.Types.ObjectId };

/** The longest period one export covers: the whole retention window. */
const MAX_EXPORT_DAYS = 400;

const toEntry = (r: Row): AuditEntry => ({
  id: String(r._id),
  at: r.at.toISOString(),
  action: r.action,
  outcome: r.outcome,
  actorId: r.actorId ?? null,
  actorRole: r.actorRole ?? null,
  targetType: r.targetType ?? null,
  targetId: r.targetId ?? null,
  ip: r.ip ?? null,
  requestId: r.requestId ?? null,
  meta: (r.meta as AuditEntry["meta"]) ?? null,
});

/** The filters both the viewer and the export accept, as a MongoDB query. */
function filterFor(q: { actorId?: string; targetId?: string; action?: string; outcome?: string; from?: string; to?: string }) {
  const filter: Record<string, unknown> = {};
  if (q.actorId) filter.actorId = q.actorId;
  if (q.targetId) filter.targetId = q.targetId;
  // A name ending in "." is a prefix ("admin." for every admin action); the
  // pattern allows only letters, "_" and ".", and "." is escaped.
  if (q.action) filter.action = q.action.endsWith(".") ? new RegExp(`^${q.action.replace(/\./g, "\\.")}`) : q.action;
  if (q.outcome) filter.outcome = q.outcome;
  if (q.from || q.to) {
    filter.at = { ...(q.from ? { $gte: new Date(q.from) } : {}), ...(q.to ? { $lt: new Date(q.to) } : {}) };
  }
  return filter;
}

/**
 * The audit log, for the practice (Agreement §11.1, BAA §8.4): sign-ins,
 * admin actions and access to patient records, newest first, with an export
 * for its own records or an investigation. Read-only: nothing here changes or
 * removes an entry. Viewing and exporting are themselves audited.
 */
export function adminAuditRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", zValidator("query", auditQuerySchema, validationHook), async (c) => {
    const { before, ...filters } = c.req.valid("query");
    const filter = filterFor(filters);
    if (before) {
      const [ms, id] = before.split("_") as [string, string];
      const at = new Date(Number(ms));
      filter.$or = [{ at: { $lt: at } }, { at, _id: { $lt: new mongoose.Types.ObjectId(id) } }];
    }
    const rows = (await AuditLog.find(filter)
      .sort({ at: -1, _id: -1 })
      .limit(AUDIT_PAGE + 1)
      .lean()) as Row[];
    const page = rows.slice(0, AUDIT_PAGE);
    const oldest = page.at(-1);

    // Only the first page of a search is recorded, not every "load older".
    if (!before) await audit(c, { action: "admin.audit_view", outcome: "success", meta: { filtered: Object.keys(filters).length > 0 } });
    const body: AuditResponse = {
      entries: page.map(toEntry),
      olderCursor: rows.length > AUDIT_PAGE && oldest ? `${oldest.at.getTime()}_${String(oldest._id)}` : null,
    };
    return c.json(body);
  });

  r.get("/export", zValidator("query", auditExportQuerySchema, validationHook), async (c) => {
    const q = c.req.valid("query");
    const from = new Date(q.from);
    const to = new Date(q.to);
    if (to <= from) fail(400, "invalid_input", "The end date must be after the start date.");
    if (to.getTime() - from.getTime() > MAX_EXPORT_DAYS * 86_400_000) {
      fail(400, "invalid_input", `Export at most ${MAX_EXPORT_DAYS} days at a time.`);
    }
    const rows = (await AuditLog.find(filterFor(q))
      .sort({ at: -1, _id: -1 })
      .limit(AUDIT_EXPORT_LIMIT + 1)
      .lean()) as Row[];
    const truncated = rows.length > AUDIT_EXPORT_LIMIT;
    const entries = rows.slice(0, AUDIT_EXPORT_LIMIT).map(toEntry);

    await audit(c, {
      action: "admin.audit_export",
      outcome: "success",
      meta: { from: q.from, to: q.to, count: entries.length, truncated },
    });
    const body: AuditExportResponse = { entries, truncated };
    return c.json(body);
  });

  return r;
}
