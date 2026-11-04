import type { Types } from "mongoose";
import type { NotificationEvent } from "@owalter/contracts";
import { Notification } from "@owalter/db";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice, wantsAppointmentEmails } from "../lib/notices.js";

type Id = Types.ObjectId | string;
type Actor = "patient" | "therapist" | "practice";

/** Someone to tell about an appointment, loaded with `email notificationPrefs`. */
export type Recipient = {
  _id: Id;
  email?: string | null;
  notificationPrefs?: { appointmentEmails?: boolean | null } | null;
};

/**
 * Puts a line in each person's feed (plan §6.2). A failed write is logged,
 * not thrown: the change it reports has already happened, and the request
 * mustn't look as if it failed.
 */
export async function recordNotifications(
  entries: { userId: Id; event: NotificationEvent; by?: Actor; appointmentId?: Id }[],
) {
  if (entries.length === 0) return;
  try {
    await Notification.insertMany(
      entries.map((e) => ({ userId: e.userId, event: e.event, by: e.by ?? null, appointmentId: e.appointmentId ?? null })),
    );
  } catch (err) {
    console.error(`[notifications] write failed for ${entries[0]!.event}: ${(err as Error).name}`);
  }
}

/**
 * Appointments changed: a line in each person's feed for each one, and the
 * notice-only email to those who want it, once per person however many
 * appointments it covers.
 */
export async function notifyAppointment(
  mailer: Mailer,
  items: { to: Recipient; appointmentId: Id }[],
  event: NotificationEvent,
  by: Actor,
) {
  await recordNotifications(items.map((i) => ({ userId: i.to._id, event, by, appointmentId: i.appointmentId })));
  const emailed = new Set<string>();
  for (const { to } of items) {
    const key = String(to._id);
    if (emailed.has(key) || !to.email || !wantsAppointmentEmails(to)) continue;
    emailed.add(key);
    sendNotice(mailer, to.email, NOTICES.appointmentUpdate());
  }
}

/** Something about the account itself. Its email, if any, is sent by the caller: security notices always go. */
export const notifyAccount = (userId: Id, event: NotificationEvent) => recordNotifications([{ userId, event }]);
