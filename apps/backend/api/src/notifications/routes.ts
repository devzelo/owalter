import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  DELETED_ACCOUNT_ID,
  DELETED_ACCOUNT_NAME,
  NOTIFICATIONS_PAGE,
  notificationEventSchema,
  notificationsQuerySchema,
  type NotificationsResponse,
  type NotificationsUnreadResponse,
  type OkResponse,
  type PortalNotification,
} from "@owalter/contracts";
import { Appointment, Notification, User } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";

/**
 * A patient's or therapist's own notifications (plan §6.2), newest first.
 *
 * The bell polls `/unread`, a bare count, so polling writes nothing to the
 * audit log and carries nothing about anyone. The feed itself shows names
 * and times, so reading it is audited like the appointment list.
 */
export function notificationRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("patient", "therapist"));

  r.get("/unread", async (c) => {
    const body: NotificationsUnreadResponse = {
      unread: await Notification.countDocuments({ userId: c.get("user")!.id, readAt: null }),
    };
    return c.json(body);
  });

  r.get("/", zValidator("query", notificationsQuerySchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const { before, unread } = c.req.valid("query");
    const mine = { userId: viewer.id, ...(unread ? { readAt: null } : {}) };
    const rows = await Notification.find({ ...mine, ...(before ? { _id: { $lt: before } } : {}) })
      .sort({ _id: -1 })
      .limit(NOTIFICATIONS_PAGE + 1)
      .lean();
    const page = rows.slice(0, NOTIFICATIONS_PAGE);

    // Each appointment as it is now, and only one the viewer is part of.
    const ids = [...new Set(page.flatMap((n) => (n.appointmentId ? [String(n.appointmentId)] : [])))];
    const appointments = ids.length
      ? await Appointment.find({ _id: { $in: ids }, $or: [{ patientId: viewer.id }, { therapistId: viewer.id }] })
          .select("startsAt status patientId therapistId")
          .lean()
      : [];
    const otherOf = (a: (typeof appointments)[number]) => String(viewer.role === "patient" ? a.therapistId : a.patientId);
    const people = await User.find({ _id: { $in: [...new Set(appointments.map(otherOf))].filter((id) => id !== DELETED_ACCOUNT_ID) } })
      .select("name")
      .lean();
    const names = new Map(people.map((p) => [String(p._id), p.name ?? ""]));
    const byId = new Map(appointments.map((a) => [String(a._id), a]));

    const notifications: PortalNotification[] = page.flatMap((n) => {
      const event = notificationEventSchema.safeParse(n.event);
      if (!event.success) return [];
      const a = n.appointmentId ? byId.get(String(n.appointmentId)) : undefined;
      const other = a ? otherOf(a) : "";
      return [
        {
          id: String(n._id),
          event: event.data,
          by: (n.by as PortalNotification["by"]) ?? null,
          createdAt: (n.createdAt ?? new Date()).toISOString(),
          read: Boolean(n.readAt),
          appointment: a
            ? {
                id: String(a._id),
                startsAt: a.startsAt.toISOString(),
                status: a.status as NonNullable<PortalNotification["appointment"]>["status"],
                with: other === DELETED_ACCOUNT_ID ? DELETED_ACCOUNT_NAME : (names.get(other) ?? ""),
              }
            : null,
        },
      ];
    });

    await audit(c, { action: "notification.list", outcome: "success", meta: { count: notifications.length } });
    const body: NotificationsResponse = {
      notifications,
      unread: await Notification.countDocuments({ userId: viewer.id, readAt: null }),
      nextBefore: rows.length > NOTIFICATIONS_PAGE ? String(page.at(-1)!._id) : null,
    };
    return c.json(body);
  });

  r.post("/read-all", async (c) => {
    await Notification.updateMany({ userId: c.get("user")!.id, readAt: null }, { $set: { readAt: new Date() } });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/:id/read", async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Notification not found.");
    // Someone else's simply isn't found. Already read is fine: the click did what it should.
    const mine = { _id: id, userId: c.get("user")!.id };
    if (!(await Notification.exists(mine))) fail(404, "not_found", "Notification not found.");
    await Notification.updateOne({ ...mine, readAt: null }, { $set: { readAt: new Date() } });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
