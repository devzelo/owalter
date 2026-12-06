import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import {
  NOTIFICATIONS_PAGE,
  apiErrorSchema,
  appointmentResponseSchema,
  notificationsResponseSchema,
  notificationsUnreadResponseSchema,
} from "@owalter/contracts";
import {
  AdminUser,
  Appointment,
  AuditLog,
  Notification,
  RateLimit,
  TherapistProfile,
  User,
  WebSession,
  connectDb,
  disconnectDb,
  hashPassword,
} from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import type { MailMessage } from "../src/lib/mailer.js";
import { createSecretBox } from "../src/lib/secret-box.js";
import { createTestVisitTypes } from "./visit-types.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const ZONE = "America/New_York";
const PASSWORD = "Notify-Synthetic-1";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };

// Synthetic people only (BAA §9.1).
const PATIENT = "notify.patient@example.com";
const OTHER_PATIENT = "notify.other@example.com";
const DOC = "notify.doc@example.com";

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let therapistId: string;
let patientId: string;
let patient: string;
let otherPatient: string;
let doc: string;

const send = (method: string, path: string, body?: unknown, cookie?: string) =>
  app.request(path, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(path) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name = "ow_session") => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : "";
};
const settle = () => new Promise((r) => setTimeout(r, 10));
async function signIn(email: string, password = PASSWORD) {
  const res = await send("POST", "/auth/login", { email, password });
  expect(res.status).toBe(200);
  return cookieFrom(res);
}
const feed = async (cookie: string, q = "") => notificationsResponseSchema.parse(await (await send("GET", `/notifications${q}`, undefined, cookie)).json());
const unread = async (cookie: string) => notificationsUnreadResponseSchema.parse(await (await send("GET", "/notifications/unread", undefined, cookie)).json()).unread;

/** Next weekday at a clinic-local hour, inside the seeded hours and ahead of the lead time. */
function clinicTime(hour: number, weekdaysAhead = 2) {
  let date = DateTime.now().setZone(ZONE).startOf("day");
  for (let left = weekdaysAhead; left > 0; ) {
    date = date.plus({ days: 1 });
    if (date.weekday <= 5) left--;
  }
  return date.set({ hour }).toUTC().toISO()!;
}
async function book(hour: number, cookie = patient) {
  const res = await send("POST", "/appointments", { therapistId, serviceId: "in-person-45", startsAt: clinicTime(hour), reason: "Synthetic stiff neck" }, cookie);
  expect(res.status).toBe(201);
  return appointmentResponseSchema.parse(await res.json()).appointment;
}

beforeAll(async () => {
  memory = await startMemoryDb("test-notifications");
  await connectDb(memory.uri("owalter-test-notifications"));
  await createTestVisitTypes();
  await Promise.all([AuditLog, RateLimit, WebSession, User, AdminUser, TherapistProfile, Appointment, Notification].map((m) => m.init()));
  const make = (email: string, name: string, userType: "patient" | "doctor") =>
    hashPassword(PASSWORD).then((password) => User.create({ name, email, password, userType, status: "approved", isVerified: true }));
  patientId = String((await make(PATIENT, "Avery Synthetic", "patient"))._id);
  await make(OTHER_PATIENT, "Blake Synthetic", "patient");
  const therapist = await make(DOC, "Dr. Notify Synthetic", "doctor");
  therapistId = String(therapist._id);
  await TherapistProfile.create({
    userId: therapist._id,
    title: "Physical Therapist",
    location: "Synthetic Clinic",
    timeZone: ZONE,
    availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" })),
    visitTypeIds: ["in-person-45"],
  });
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Appointment.deleteMany({}), Notification.deleteMany({})]);
  await User.updateMany({}, { $set: { status: "approved" }, $unset: { notificationPrefs: 1 } });
  [patient, otherPatient, doc] = [await signIn(PATIENT), await signIn(OTHER_PATIENT), await signIn(DOC)];
});

describe("notifications (plan §6.2)", () => {
  it("tell the other side of each appointment change, as it is now", async () => {
    const a = await book(10);
    let theirs = await feed(doc);
    expect(theirs.unread).toBe(1);
    expect(theirs.notifications).toMatchObject([
      { event: "appointment.requested", by: "patient", read: false, appointment: { id: a.id, status: "requested", with: "Avery Synthetic" } },
    ]);
    expect((await feed(patient)).notifications).toHaveLength(0);

    // The patient moves it: the old line shows the new time, and a new one says it moved.
    const moved = clinicTime(14);
    expect((await send("POST", `/appointments/${a.id}/reschedule`, { startsAt: moved }, patient)).status).toBe(200);
    theirs = await feed(doc);
    expect(theirs.notifications.map((n) => n.event)).toEqual(["appointment.moved", "appointment.requested"]);
    expect(theirs.notifications.every((n) => n.appointment?.startsAt === new Date(moved).toISOString())).toBe(true);

    expect((await send("POST", `/appointments/${a.id}/confirm`, { startsAt: moved }, doc)).status).toBe(200);
    const mine = await feed(patient);
    expect(mine.notifications).toMatchObject([{ event: "appointment.confirmed", by: "therapist", appointment: { status: "confirmed", with: "Dr. Notify Synthetic" } }]);

    expect((await send("POST", `/appointments/${a.id}/cancel`, undefined, patient)).status).toBe(200);
    expect((await feed(doc)).notifications[0]).toMatchObject({ event: "appointment.cancelled", by: "patient", appointment: { status: "cancelled" } });

    const b = await book(11);
    expect((await send("POST", `/appointments/${b.id}/decline`, undefined, doc)).status).toBe(200);
    expect((await feed(patient)).notifications[0]).toMatchObject({ event: "appointment.declined", by: "therapist" });
  });

  it("store no names, times or reasons", async () => {
    await book(10);
    const row = await Notification.findOne({ userId: therapistId }).lean();
    expect(Object.keys(row!).sort()).toEqual(["__v", "_id", "appointmentId", "by", "createdAt", "event", "readAt", "userId"]);
    expect(JSON.stringify(row)).not.toMatch(/Avery|stiff neck/);
  });

  it("arrive in the app even with appointment emails off", async () => {
    expect((await send("PUT", "/account", { notifications: { appointmentEmails: false } }, doc)).status).toBe(200);
    await book(10);
    await settle();
    expect(outbox.filter((m) => m.to === DOC)).toHaveLength(0);
    expect(await unread(doc)).toBe(1);
  });

  it("mark read one at a time or all at once, only your own", async () => {
    await book(10);
    await book(11);
    const [first] = (await feed(doc)).notifications;
    expect(await unread(doc)).toBe(2);
    expect((await send("POST", `/notifications/${first!.id}/read`, undefined, doc)).status).toBe(200);
    expect((await send("POST", `/notifications/${first!.id}/read`, undefined, doc)).status).toBe(200); // again: still fine
    expect(await unread(doc)).toBe(1);
    expect((await feed(doc, "?unread=1")).notifications).toHaveLength(1);

    // Someone else's is not found, and stays unread.
    const [second] = (await feed(doc, "?unread=1")).notifications;
    const notMine = await send("POST", `/notifications/${second!.id}/read`, undefined, patient);
    expect(notMine.status).toBe(404);
    expect((await errorOf(notMine)).code).toBe("not_found");
    expect((await send("POST", "/notifications/not-an-id/read", undefined, doc)).status).toBe(404);
    expect(await unread(doc)).toBe(1);

    expect((await send("POST", "/notifications/read-all", undefined, doc)).status).toBe(200);
    expect(await unread(doc)).toBe(0);
  });

  it("page newest first", async () => {
    const userId = patientId;
    await Notification.insertMany(Array.from({ length: NOTIFICATIONS_PAGE + 5 }, () => ({ userId, event: "account.mfa_on" })));
    const first = await feed(patient);
    expect(first.notifications).toHaveLength(NOTIFICATIONS_PAGE);
    expect(first.unread).toBe(NOTIFICATIONS_PAGE + 5);
    expect(first.nextBefore).toBe(first.notifications.at(-1)!.id);
    const second = await feed(patient, `?before=${first.nextBefore}`);
    expect(second.notifications).toHaveLength(5);
    expect(second.nextBefore).toBeNull();
    expect(new Set([...first.notifications, ...second.notifications].map((n) => n.id)).size).toBe(NOTIFICATIONS_PAGE + 5);
    expect((await send("GET", "/notifications?before=nope", undefined, patient)).status).toBe(400);
  });

  it("never show an appointment the reader isn't part of", async () => {
    const theirs = await book(10, otherPatient);
    await Notification.create({ userId: patientId, event: "appointment.confirmed", by: "therapist", appointmentId: theirs.id });
    expect((await feed(patient)).notifications[0]).toMatchObject({ event: "appointment.confirmed", appointment: null });
  });

  it("audit reading the feed, but not the bell's count", async () => {
    await book(10);
    await unread(doc);
    expect(await AuditLog.countDocuments({ action: "notification.list" })).toBe(0);
    await feed(doc);
    expect(await AuditLog.countDocuments({ action: "notification.list", actorId: therapistId })).toBe(1);
  });

  it("need a patient or therapist session", async () => {
    for (const [method, path] of [["GET", "/notifications"], ["GET", "/notifications/unread"], ["POST", "/notifications/read-all"]] as const) {
      expect((await send(method, path)).status).toBe(401);
    }
  });

  it("cover the account too: a changed password, a removed authenticator, an approval", async () => {
    expect((await send("POST", "/account/password", { currentPassword: PASSWORD, newPassword: "Notify-Synthetic-2" }, patient)).status).toBe(200);
    expect((await feed(patient)).notifications[0]).toMatchObject({ event: "account.password_changed", by: null, appointment: null });
    await User.updateOne({ email: PATIENT }, { $set: { password: await hashPassword(PASSWORD) } });

    const admin = cookieFrom(
      await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
      "ow_admin_session",
    );
    await User.updateOne({ email: DOC }, { $set: { mfaEnabledAt: new Date(), totpSecretEnc: "sealed-synthetic" } });
    expect((await send("POST", `/admin/users/${therapistId}/mfa-reset`, undefined, admin)).status).toBe(200);
    await User.updateOne({ email: DOC }, { $set: { status: "pending" } });
    expect((await send("POST", `/admin/users/${therapistId}/status`, { status: "approved" }, admin)).status).toBe(200);
    const theirs = await Notification.find({ userId: therapistId }).sort({ _id: 1 }).lean();
    expect(theirs.map((n) => n.event)).toEqual(["account.mfa_removed", "account.approved"]);
    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  });

  it("say the practice cancelled when a therapist is suspended, one line per appointment", async () => {
    await book(10);
    await book(13);
    const admin = cookieFrom(
      await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
      "ow_admin_session",
    );
    expect((await send("POST", `/admin/users/${therapistId}/status`, { status: "suspended" }, admin)).status).toBe(200);
    await settle();
    const lines = (await feed(patient)).notifications;
    expect(lines.map((n) => [n.event, n.by])).toEqual([["appointment.cancelled", "practice"], ["appointment.cancelled", "practice"]]);
    // One email for the two, as before.
    expect(outbox.filter((m) => m.to === PATIENT)).toHaveLength(1);
    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  });
});
