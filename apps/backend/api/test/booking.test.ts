import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import {
  APPOINTMENT_HISTORY_PAGE,
  DELETED_ACCOUNT_ID,
  DELETED_ACCOUNT_NAME,
  MAX_OPEN_REQUESTS,
  adminDeleteUserResponseSchema,
  adminUserExportSchema,
  adminUsersResponseSchema,
  apiErrorSchema,
  appointmentResponseSchema,
  appointmentsResponseSchema,
  authResponseSchema,
  publicBookingResponseSchema,
  slotsResponseSchema,
  therapistProfileResponseSchema,
  therapistsResponseSchema,
  type TherapistProfileInput,
} from "@owalter/contracts";
import {
  AdminUser,
  Appointment,
  AuditLog,
  OneTimeCode,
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
import { BOOKING_CHANGES_PER_HOUR } from "../src/appointments/routes.js";
import { backgroundSettled } from "../src/lib/background.js";
import { PUBLIC_READS_PER_IP } from "../src/public/routes.js";
import { MIN_LEAD_MINUTES, cellsFor, slotsForDate } from "../src/appointments/slots.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import type { MailMessage } from "../src/lib/mailer.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const box = createSecretBox(env.MFA_ENCRYPTION_KEY);
const PASSWORD = "Synthetic-Pass-1";
const ZONE = "America/New_York";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let patientCookie: string;
let otherPatientCookie: string;
let therapistCookie: string;
let therapistId: string;

const send = (method: string, path: string, body?: unknown, cookie?: string) =>
  app.request(path, {
    method,
    headers: {
      // Like the browser: admin calls come from the admin app's origin.
      origin: /^\/(auth\/)?admin(\/|$)/.test(path) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const post = (path: string, body?: unknown, cookie?: string) => send("POST", path, body, cookie);
const get = (path: string, cookie?: string) => send("GET", path, undefined, cookie);
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name = "ow_session") => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : null;
};

/** Next weekday at a clinic-local time: always inside the seeded hours and ahead of the lead time. */
function clinicTime(hour: number, minute = 0, weekdaysAhead = 2) {
  let date = DateTime.now().setZone(ZONE).startOf("day");
  for (let left = weekdaysAhead; left > 0; ) {
    date = date.plus({ days: 1 });
    if (date.weekday <= 5) left--;
  }
  return date.set({ hour, minute }).toUTC().toISO()!;
}

async function createUser(email: string, userType: "patient" | "doctor", status = "approved", name = "Synthetic Person") {
  return User.create({ name, email, password: await hashPassword(PASSWORD), userType, status, isVerified: true });
}

async function login(email: string, password = PASSWORD) {
  const res = await post("/auth/login", { email, password });
  expect(res.status).toBe(200);
  return cookieFrom(res)!;
}

const book = (startsAt: string, cookie = patientCookie, serviceId = "in-person-45", reason = "Synthetic knee pain") =>
  post("/appointments", { therapistId, serviceId, startsAt, reason }, cookie);

beforeAll(async () => {
  memory = await startMemoryDb("test-booking");
  await connectDb(memory.uri("owalter-test-3"));
  await Promise.all(
    [AuditLog, RateLimit, WebSession, OneTimeCode, AdminUser, User, TherapistProfile, Appointment].map((m) => m.init()),
  );
  await createUser("patient@example.com", "patient");
  await createUser("other@example.com", "patient");
  const therapist = await createUser("doc@example.com", "doctor", "approved", "Dr. Synthetic");
  therapistId = String(therapist._id);
  await TherapistProfile.create({
    userId: therapist._id,
    title: "Physical Therapist",
    location: "Synthetic Clinic",
    registrationNumber: "SECRET-REG-1",
    timeZone: ZONE,
    availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" })),
    services: [
      { id: "in-person-45", type: "in_person", durationMinutes: 45, priceCents: 9500, active: true },
      { id: "video-30", type: "video", durationMinutes: 30, priceCents: 7000, active: true },
      { id: "retired", type: "assessment", durationMinutes: 60, priceCents: 13000, active: false },
    ],
  });
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box });
  patientCookie = await login("patient@example.com");
  otherPatientCookie = await login("other@example.com");
  therapistCookie = await login("doc@example.com");
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([Appointment.deleteMany({}), AuditLog.deleteMany({}), RateLimit.deleteMany({}), OneTimeCode.deleteMany({})]);
});

describe("slot calculation", () => {
  const availability = [{ day: 1, from: "09:00", to: "11:00" }];
  // Monday 2 March 2026, 05:00 New York.
  const now = new Date("2026-03-02T10:00:00Z");

  it("offers starts that fit inside the window, in the therapist's zone", () => {
    const slots = slotsForDate({ date: "2026-03-02", timeZone: ZONE, availability, durationMinutes: 45, busy: [], now });
    expect(slots.map((s) => DateTime.fromISO(s, { zone: ZONE }).toFormat("HH:mm"))).toEqual(["09:00", "09:30", "10:00"]);
  });

  it("skips times that overlap an existing appointment", () => {
    // Busy 09:00–09:30 local (14:00–14:30 UTC, EST).
    const busy = [{ startsAt: new Date("2026-03-02T14:00:00Z"), endsAt: new Date("2026-03-02T14:30:00Z") }];
    const slots = slotsForDate({ date: "2026-03-02", timeZone: ZONE, availability, durationMinutes: 45, busy, now });
    expect(slots.map((s) => DateTime.fromISO(s, { zone: ZONE }).toFormat("HH:mm"))).toEqual(["09:30", "10:00"]);
  });

  it(`hides anything within ${MIN_LEAD_MINUTES} minutes of now`, () => {
    const soon = new Date("2026-03-02T14:20:00Z"); // 09:20 local
    const slots = slotsForDate({ date: "2026-03-02", timeZone: ZONE, availability, durationMinutes: 45, busy: [], now: soon });
    expect(slots.map((s) => DateTime.fromISO(s, { zone: ZONE }).toFormat("HH:mm"))).toEqual([]);
  });

  it("keeps clinic hours across a daylight-saving change", () => {
    const sunday = [{ day: 0, from: "09:00", to: "10:00" }];
    const before = new Date("2026-03-01T00:00:00Z");
    const [winter] = slotsForDate({ date: "2026-03-01", timeZone: ZONE, availability: sunday, durationMinutes: 60, busy: [], now: before });
    const [summer] = slotsForDate({ date: "2026-03-08", timeZone: ZONE, availability: sunday, durationMinutes: 60, busy: [], now: before });
    expect(winter).toBe("2026-03-01T14:00:00.000Z"); // UTC-5
    expect(summer).toBe("2026-03-08T13:00:00.000Z"); // UTC-4, clocks changed that morning
  });

  it("lists every 15-minute cell an appointment occupies", () => {
    expect(cellsFor(new Date("2026-03-02T14:00:00Z"), 45)).toHaveLength(3);
    expect(cellsFor(new Date("2026-03-02T14:00:00Z"), 50)).toHaveLength(4);
  });
});

describe("directory", () => {
  it("lists bookable therapists with a next-available time and no private fields", async () => {
    const res = await get("/therapists", patientCookie);
    const { therapists } = therapistsResponseSchema.parse(await res.json());
    expect(therapists).toHaveLength(1);
    expect(therapists[0]!.nextAvailableAt).not.toBeNull();
    expect(therapists[0]!.services.map((s) => s.id)).toEqual(["in-person-45", "video-30"]);
    expect(JSON.stringify(therapists)).not.toContain("SECRET-REG-1");
  });

  it("requires a session", async () => {
    expect((await get("/therapists")).status).toBe(401);
  });

  it("hides therapists who aren't approved or have nothing to book", async () => {
    const pending = await createUser("pending@example.com", "doctor", "pending");
    await TherapistProfile.create({
      userId: pending._id,
      availability: [{ day: 1, from: "09:00", to: "17:00" }],
      services: [{ id: "a", type: "video", durationMinutes: 30, priceCents: 1, active: true }],
    });
    const empty = await createUser("empty@example.com", "doctor");
    await TherapistProfile.create({ userId: empty._id });
    const res = await get("/therapists", patientCookie);
    const { therapists } = therapistsResponseSchema.parse(await res.json());
    expect(therapists.map((t) => t.id)).toEqual([therapistId]);
    await User.deleteMany({ email: { $in: ["pending@example.com", "empty@example.com"] } });
    await TherapistProfile.deleteMany({ userId: { $in: [pending._id, empty._id] } });
  });
});

describe("public booking widget", () => {
  const anon = (path: string, method = "GET") => app.request(path, { method, headers: { origin: ORIGIN } });

  it("lists bookable therapists and services to anyone, without private fields", async () => {
    const body = publicBookingResponseSchema.parse(await (await anon("/public/booking")).json());
    expect(body.open).toBe(true);
    expect(body.therapists.map((t) => t.id)).toEqual([therapistId]);
    expect(body.therapists[0]!.services.map((s) => s.id)).toEqual(["in-person-45", "video-30"]); // not the retired one
    expect(JSON.stringify(body)).not.toMatch(/SECRET-REG-1|availability|email/);
  });

  it("shows real open times, the same as signed-in patients see", async () => {
    const date = DateTime.fromISO(clinicTime(10), { zone: ZONE }).toISODate();
    const q = `serviceId=in-person-45&from=${date}&days=1`;
    const pub = slotsResponseSchema.parse(await (await anon(`/public/therapists/${therapistId}/slots?${q}`)).json());
    const signedIn = slotsResponseSchema.parse(await (await get(`/therapists/${therapistId}/slots?${q}`, patientCookie)).json());
    expect(pub.days[0]!.slots.length).toBeGreaterThan(0);
    expect(pub).toEqual(signedIn);
    expect((await anon(`/public/therapists/${therapistId}/slots?serviceId=retired`)).status).toBe(404);
  });

  it("leaves out therapists who aren't taking new patients", async () => {
    await TherapistProfile.updateOne({ userId: therapistId }, { acceptingPatients: false });
    const body = publicBookingResponseSchema.parse(await (await anon("/public/booking")).json());
    expect(body.therapists).toEqual([]);
    expect((await anon(`/public/therapists/${therapistId}/slots?serviceId=in-person-45`)).status).toBe(404);
    await TherapistProfile.updateOne({ userId: therapistId }, { acceptingPatients: true });
  });

  it("says when booking is closed (BAA §9.4), so the site offers a call instead", async () => {
    const closed = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, PATIENT_DATA_ENABLED: "false" }));
    const body = publicBookingResponseSchema.parse(await (await closed.request("/public/booking")).json());
    expect(body.open).toBe(false);
  });

  it("opens reads only, and nothing outside the prefix", async () => {
    expect((await anon("/public/booking", "POST")).status).toBe(401);
    expect((await anon("/public/../appointments")).status).toBe(401);
    expect((await anon("/publicity")).status).toBe(401);
  });

  it(`limits each IP to ${PUBLIC_READS_PER_IP} reads per 15 minutes`, async () => {
    await RateLimit.create({ key: "public:ip:unknown", count: PUBLIC_READS_PER_IP, expiresAt: new Date(Date.now() + 60_000) });
    expect((await anon("/public/booking")).status).toBe(429);
  });
});

describe("booking", () => {
  it("creates a request at the server's price, and notifies without details", async () => {
    const res = await book(clinicTime(10));
    expect(res.status).toBe(201);
    const { appointment } = appointmentResponseSchema.parse(await res.json());
    expect(appointment).toMatchObject({
      status: "requested",
      priceCents: 9500,
      durationMinutes: 45,
      location: "Synthetic Clinic",
      reason: "Synthetic knee pain",
    });
    expect(appointment.therapist.name).toBe("Dr. Synthetic");
    // Stored sealed: a copy of the database doesn't reveal it.
    const stored = await Appointment.collection.findOne({});
    expect(JSON.stringify(stored)).not.toContain("knee");
    expect(stored?.reasonEnc).toMatch(/^v1:/);
    await new Promise((r) => setTimeout(r, 10));
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.to).toBe("doc@example.com");
    expect(JSON.stringify(outbox[0])).not.toContain("knee");
  });

  it("ignores a price sent by the client", async () => {
    const res = await post(
      "/appointments",
      { therapistId, serviceId: "in-person-45", startsAt: clinicTime(10), priceCents: 1 },
      patientCookie,
    );
    expect(appointmentResponseSchema.parse(await res.json()).appointment.priceCents).toBe(9500);
  });

  it("never logs the patient's reason", async () => {
    await book(clinicTime(10));
    const rows = await AuditLog.find({}).lean();
    expect(rows.map((r) => r.action)).toContain("appointment.create");
    expect(JSON.stringify(rows)).not.toContain("Synthetic knee pain");
  });

  it("refuses times outside the therapist's hours", async () => {
    const res = await book(clinicTime(20));
    expect(await errorOf(res)).toMatchObject({ code: "slot_unavailable" });
  });

  it("refuses retired services and past times", async () => {
    expect((await book(clinicTime(10), patientCookie, "retired")).status).toBe(404);
    expect((await book("2020-01-06T15:00:00.000Z")).status).toBe(409);
  });

  it("refuses an overlapping booking by another patient", async () => {
    expect((await book(clinicTime(10))).status).toBe(201);
    // 10:30 overlaps the 45-minute session starting at 10:00.
    const res = await book(clinicTime(10, 30), otherPatientCookie);
    expect(await errorOf(res)).toMatchObject({ code: "slot_unavailable" });
  });

  it("lets only one of many simultaneous bookings win", async () => {
    const startsAt = clinicTime(11);
    const results = await Promise.all(
      Array.from({ length: 8 }, (_, i) => book(startsAt, i % 2 ? patientCookie : otherPatientCookie)),
    );
    expect(results.filter((r) => r.status === 201)).toHaveLength(1);
    expect(results.filter((r) => r.status === 409)).toHaveLength(7);
    expect(await Appointment.countDocuments({ active: true })).toBe(1);
  });

  it("stops a patient booking two therapists at the same time", async () => {
    const second = await createUser("doc2@example.com", "doctor", "approved", "Dr. Second");
    await TherapistProfile.create({
      userId: second._id,
      timeZone: ZONE,
      availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" })),
      services: [{ id: "s", type: "video", durationMinutes: 30, priceCents: 5000, active: true }],
    });
    expect((await book(clinicTime(10))).status).toBe(201);
    const res = await post(
      "/appointments",
      { therapistId: String(second._id), serviceId: "s", startsAt: clinicTime(10) },
      patientCookie,
    );
    expect(await errorOf(res)).toEqual({
      code: "slot_unavailable",
      message: "You already have an appointment at that time.",
    });
    await TherapistProfile.deleteOne({ userId: second._id });
    await User.deleteOne({ _id: second._id });
  });

  it("takes the slot off the picker once booked, and gives it back on cancel", async () => {
    const startsAt = clinicTime(14);
    const date = DateTime.fromISO(startsAt, { zone: ZONE }).toISODate();
    const open = async () => {
      const res = await get(`/therapists/${therapistId}/slots?serviceId=in-person-45&from=${date}&days=1`, patientCookie);
      return slotsResponseSchema.parse(await res.json()).days[0]!.slots;
    };
    expect(await open()).toContain(startsAt);
    const { appointment } = appointmentResponseSchema.parse(await (await book(startsAt)).json());
    expect(await open()).not.toContain(appointment.startsAt);
    await post(`/appointments/${appointment.id}/cancel`, undefined, patientCookie);
    expect(await open()).toContain(appointment.startsAt);
    // …and it's bookable again: the index only covers live appointments.
    expect((await book(startsAt, otherPatientCookie)).status).toBe(201);
  });
});

describe("appointment access", () => {
  let id: string;
  beforeEach(async () => {
    const res = await book(clinicTime(10));
    id = appointmentResponseSchema.parse(await res.json()).appointment.id;
  });

  it("shows each person only their own appointments", async () => {
    const mine = appointmentsResponseSchema.parse(await (await get("/appointments", patientCookie)).json());
    const theirs = appointmentsResponseSchema.parse(await (await get("/appointments", otherPatientCookie)).json());
    const doctor = appointmentsResponseSchema.parse(await (await get("/appointments", therapistCookie)).json());
    expect(mine.appointments.map((a) => a.id)).toEqual([id]);
    expect(theirs.appointments).toEqual([]);
    expect(doctor.appointments.map((a) => a.id)).toEqual([id]);
  });

  it("answers 404, not 403, for someone else's appointment", async () => {
    expect((await post(`/appointments/${id}/cancel`, undefined, otherPatientCookie)).status).toBe(404);
    const stillThere = await Appointment.findById(id).lean();
    expect(stillThere?.status).toBe("requested");
  });

  it("answers 404 for a malformed id instead of crashing", async () => {
    expect((await post("/appointments/not-an-id/cancel", undefined, patientCookie)).status).toBe(404);
  });

  it("keeps therapist actions from patients", async () => {
    expect((await post(`/appointments/${id}/confirm`, undefined, patientCookie)).status).toBe(403);
    expect((await post(`/appointments/${id}/decline`, undefined, patientCookie)).status).toBe(403);
    expect((await post(`/appointments/${id}/complete`, undefined, patientCookie)).status).toBe(403);
  });

  it("keeps booking from therapists and strangers", async () => {
    expect((await book(clinicTime(12), therapistCookie)).status).toBe(403);
    expect((await post("/appointments", { therapistId, serviceId: "video-30", startsAt: clinicTime(12) })).status).toBe(401);
  });

  it("audits a therapist reading appointments", async () => {
    await get("/appointments", therapistCookie);
    const row = await AuditLog.findOne({ action: "appointment.list" }).lean();
    expect(row?.actorRole).toBe("therapist");
  });

  it("walks through confirm, and refuses a second confirm", async () => {
    const res = await post(`/appointments/${id}/confirm`, { startsAt: clinicTime(10) }, therapistCookie);
    expect(appointmentResponseSchema.parse(await res.json()).appointment.status).toBe("confirmed");
    const again = await post(`/appointments/${id}/confirm`, { startsAt: clinicTime(10) }, therapistCookie);
    expect(await errorOf(again)).toMatchObject({ code: "invalid_state" });
  });

  it("won't confirm a time the therapist wasn't shown", async () => {
    // The patient moves the request while the therapist is looking at 10:00.
    await post(`/appointments/${id}/reschedule`, { startsAt: clinicTime(15) }, patientCookie);
    const stale = await post(`/appointments/${id}/confirm`, { startsAt: clinicTime(10) }, therapistCookie);
    expect(await errorOf(stale)).toMatchObject({ code: "invalid_state" });
    expect((await Appointment.findById(id).lean())?.status).toBe("requested");
  });

  it("never marks a session held on its own", async () => {
    await post(`/appointments/${id}/confirm`, { startsAt: clinicTime(10) }, therapistCookie);
    const weekAgo = Date.now() - 7 * 86_400_000;
    await Appointment.updateOne({ _id: id }, { $set: { startsAt: new Date(weekAgo), endsAt: new Date(weekAgo + 45 * 60_000) } });
    const { appointments } = appointmentsResponseSchema.parse(await (await get("/appointments", therapistCookie)).json());
    expect(appointments[0]).toMatchObject({ id, status: "confirmed" });
  });

  it("frees the slot when a request is declined", async () => {
    const res = await post(`/appointments/${id}/decline`, undefined, therapistCookie);
    expect(appointmentResponseSchema.parse(await res.json()).appointment.status).toBe("declined");
    expect((await book(clinicTime(10), otherPatientCookie)).status).toBe(201);
  });

  it("records who cancelled", async () => {
    const res = await post(`/appointments/${id}/cancel`, undefined, therapistCookie);
    expect(appointmentResponseSchema.parse(await res.json()).appointment).toMatchObject({
      status: "cancelled",
      cancelledBy: "therapist",
    });
  });

  it("sends a patient's reschedule back for confirmation, but not a therapist's", async () => {
    expect((await post(`/appointments/${id}/confirm`, { startsAt: clinicTime(10) }, therapistCookie)).status).toBe(200);
    const byPatient = await post(`/appointments/${id}/reschedule`, { startsAt: clinicTime(15) }, patientCookie);
    expect(appointmentResponseSchema.parse(await byPatient.json()).appointment.status).toBe("requested");
    const byTherapist = await post(`/appointments/${id}/reschedule`, { startsAt: clinicTime(16) }, therapistCookie);
    expect(appointmentResponseSchema.parse(await byTherapist.json()).appointment.status).toBe("confirmed");
  });

  it("can reschedule onto its own time slightly later, but not onto someone else's", async () => {
    // 10:00 → 10:30 overlaps itself: allowed.
    const nudge = await post(`/appointments/${id}/reschedule`, { startsAt: clinicTime(10, 30) }, patientCookie);
    expect(nudge.status).toBe(200);
    expect((await book(clinicTime(13), otherPatientCookie)).status).toBe(201);
    const clash = await post(`/appointments/${id}/reschedule`, { startsAt: clinicTime(13) }, patientCookie);
    expect(await errorOf(clash)).toMatchObject({ code: "slot_unavailable" });
  });

  it("expires a request nobody answered once its time passes", async () => {
    await Appointment.updateOne({ _id: id }, { $set: { startsAt: new Date(Date.now() - 3_600_000) } });
    const { appointments } = appointmentsResponseSchema.parse(await (await get("/appointments", patientCookie)).json());
    expect(appointments[0]).toMatchObject({ status: "cancelled", cancelledBy: null });
  });
});

describe("appointment lists", () => {
  /** Past appointments written straight to the database, one a day going back. */
  async function history(count: number) {
    const patient = await User.findOne({ email: "patient@example.com" }).lean();
    await Appointment.insertMany(
      Array.from({ length: count }, (_, i) => {
        const startsAt = new Date(Date.now() - (i + 1) * 86_400_000);
        return {
          patientId: patient!._id,
          therapistId,
          serviceId: "in-person-45",
          serviceType: "in_person",
          durationMinutes: 45,
          priceCents: 9500,
          startsAt,
          endsAt: new Date(startsAt.getTime() + 45 * 60_000),
          slotKeys: [],
          active: false,
          status: "completed",
        };
      }),
    );
  }
  const list = async (cookie: string, before?: string) =>
    appointmentsResponseSchema.parse(
      await (await get(`/appointments${before ? `?before=${before}` : ""}`, cookie)).json(),
    );

  it("always includes every upcoming appointment, however long the history", async () => {
    await history(APPOINTMENT_HISTORY_PAGE + 30);
    const upcoming = appointmentResponseSchema.parse(await (await book(clinicTime(10))).json()).appointment;
    const first = await list(therapistCookie);
    expect(first.appointments.at(-1)!.id).toBe(upcoming.id);
    expect(first.appointments).toHaveLength(APPOINTMENT_HISTORY_PAGE + 1);
    expect(first.olderCursor).not.toBeNull();
  });

  it("pages through history newest first, without gaps or repeats", async () => {
    await history(APPOINTMENT_HISTORY_PAGE + 30);
    const first = await list(patientCookie);
    const second = await list(patientCookie, first.olderCursor!);
    expect(second.appointments).toHaveLength(30);
    expect(second.olderCursor).toBeNull();
    const ids = [...second.appointments, ...first.appointments].map((a) => a.id);
    expect(new Set(ids).size).toBe(APPOINTMENT_HISTORY_PAGE + 30);
    const starts = [...second.appointments, ...first.appointments].map((a) => a.startsAt);
    expect(starts).toEqual([...starts].sort());
  });

  it("rejects a malformed cursor", async () => {
    expect((await get("/appointments?before=garbage", patientCookie)).status).toBe(400);
  });
});

describe("booking limits", () => {
  it(`keeps the ${MAX_OPEN_REQUESTS}-request cap even against parallel requests`, async () => {
    const results = await Promise.all(Array.from({ length: 8 }, (_, i) => book(clinicTime(9 + i))));
    expect(results.filter((r) => r.status === 201)).toHaveLength(MAX_OPEN_REQUESTS);
    expect(await Appointment.countDocuments({ status: "requested" })).toBe(MAX_OPEN_REQUESTS);
  });

  it("won't move an appointment onto a time the patient already has booked", async () => {
    const second = await createUser("doc3@example.com", "doctor", "approved", "Dr. Third");
    await TherapistProfile.create({
      userId: second._id,
      timeZone: ZONE,
      availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" })),
      services: [{ id: "s", type: "video", durationMinutes: 30, priceCents: 5000, active: true }],
    });
    try {
      expect((await book(clinicTime(10))).status).toBe(201);
      const other = await post("/appointments", { therapistId: String(second._id), serviceId: "s", startsAt: clinicTime(12) }, patientCookie);
      const { appointment } = appointmentResponseSchema.parse(await other.json());
      // Free on the second therapist's calendar, but the patient is already booked at 10:00.
      const moved = await post(`/appointments/${appointment.id}/reschedule`, { startsAt: clinicTime(10) }, patientCookie);
      expect(await errorOf(moved)).toEqual({ code: "slot_unavailable", message: "You already have an appointment at that time." });
    } finally {
      await TherapistProfile.deleteOne({ userId: second._id });
      await User.deleteOne({ _id: second._id });
    }
  });

  it(`caps a patient at ${MAX_OPEN_REQUESTS} unanswered requests`, async () => {
    for (let i = 0; i < MAX_OPEN_REQUESTS; i++) {
      expect((await book(clinicTime(9 + i))).status).toBe(201);
    }
    const res = await book(clinicTime(15));
    expect(await errorOf(res)).toMatchObject({ code: "invalid_state" });
    expect((await book(clinicTime(15), otherPatientCookie)).status).toBe(201);
  });

  it(`allows ${BOOKING_CHANGES_PER_HOUR} bookings and moves per hour`, async () => {
    const patient = await User.findOne({ email: "patient@example.com" }).lean();
    await RateLimit.create({
      key: `appointments:change:${patient!._id}`,
      count: BOOKING_CHANGES_PER_HOUR,
      expiresAt: new Date(Date.now() + 3_600_000),
    });
    expect(await errorOf(await book(clinicTime(10)))).toMatchObject({ code: "rate_limited" });
  });

  it("refuses impossible dates instead of failing", async () => {
    const res = await get(`/therapists/${therapistId}/slots?serviceId=in-person-45&from=2026-02-30`, patientCookie);
    expect(res.status).toBe(400);
  });

  it("offers no times for a retired service", async () => {
    expect((await get(`/therapists/${therapistId}/slots?serviceId=retired`, patientCookie)).status).toBe(404);
  });

  it("keeps booking closed while patient data is off (BAA §9.4)", async () => {
    const closed = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, PATIENT_DATA_ENABLED: "false" }));
    const res = await closed.request("/appointments", {
      method: "POST",
      headers: { origin: ORIGIN, "content-type": "application/json", cookie: patientCookie },
      body: JSON.stringify({ therapistId, serviceId: "in-person-45", startsAt: clinicTime(10) }),
    });
    expect(await errorOf(res)).toMatchObject({ code: "patient_data_disabled" });
    expect(await Appointment.countDocuments()).toBe(0);
  });
});

describe("sign-up", () => {
  const form = {
    role: "patient",
    name: "New Synthetic",
    email: "new@example.com",
    phone: "(954) 555-0100",
    gender: "undisclosed",
    password: "New-Synthetic-Pass-1",
    acceptTerms: true,
  };
  const codeFromMail = () => outbox.at(-1)?.text.match(/\b(\d{6})\b/)?.[1];
  /** Sign-up finishes its work after the response; wait for it. */
  const settle = () => backgroundSettled();

  beforeEach(async () => {
    await User.deleteMany({ email: { $in: ["new@example.com", "newdoc@example.com"] } });
  });

  it("verifies by emailed code and password, then signs the patient in", async () => {
    expect((await post("/auth/signup", form)).status).toBe(200);
    await settle();
    expect(outbox[0]!.to).toBe(form.email);
    // Unconfirmed accounts carry the field the 7-day expiry index works on.
    expect((await User.findOne({ email: form.email }).lean())?.unverifiedSince).toBeInstanceOf(Date);

    // Unconfirmed: the same answer as a wrong password, so it can't reveal who's registered.
    const blocked = await post("/auth/login", { email: form.email, password: form.password });
    expect(await errorOf(blocked)).toMatchObject({ code: "invalid_credentials" });

    const res = await post("/auth/signup/verify", { email: form.email, code: codeFromMail(), password: form.password });
    expect(authResponseSchema.parse(await res.json()).user).toMatchObject({ email: form.email, role: "patient" });
    const cookie = cookieFrom(res);
    expect((await get("/auth/me", cookie!)).status).toBe(200);
    const confirmed = await User.findOne({ email: form.email }).lean();
    expect(confirmed?.status).toBe("approved");
    expect(confirmed?.unverifiedSince).toBeUndefined();
  });

  it("won't confirm with the code alone: the password must match too", async () => {
    await post("/auth/signup", form);
    await settle();
    const code = codeFromMail()!;
    const wrongPassword = await post("/auth/signup/verify", { email: form.email, code, password: "Not-The-Password-1" });
    expect(await errorOf(wrongPassword)).toMatchObject({ code: "invalid_code" });
    // A wrong password doesn't burn the code: the owner can still use it.
    const right = await post("/auth/signup/verify", { email: form.email, code, password: form.password });
    expect(right.status).toBe(200);
  });

  it("doesn't let whoever signed up last inherit the owner's confirmation", async () => {
    await post("/auth/signup", form); // the owner
    await settle();
    const ownersCode = codeFromMail()!;
    await post("/auth/signup", { ...form, password: "Squatters-Pass-1" }); // someone else, same address
    await settle();
    // The owner types the code from their first email with their own password: refused,
    // because the stored password is now the squatter's. Nobody ends up confirmed.
    expect((await post("/auth/signup/verify", { email: form.email, code: ownersCode, password: form.password })).status).toBe(400);
    expect((await User.findOne({ email: form.email }).lean())?.isVerified).toBe(false);
    // The squatter can't confirm without the code, which only reached the owner's inbox.
    const guess = ownersCode === "000000" ? "111111" : "000000";
    expect((await post("/auth/signup/verify", { email: form.email, code: guess, password: "Squatters-Pass-1" })).status).toBe(400);
  });

  it("keeps earlier codes working after a resend", async () => {
    await post("/auth/signup", form);
    await settle();
    const first = codeFromMail()!;
    await post("/auth/signup/resend", { email: form.email });
    await settle();
    expect(outbox).toHaveLength(2);
    expect((await post("/auth/signup/verify", { email: form.email, code: first, password: form.password })).status).toBe(200);
  });

  it("never revives an account an admin blocked", async () => {
    await post("/auth/signup", form);
    await settle();
    const code = codeFromMail()!;
    await User.updateOne({ email: form.email }, { $set: { status: "suspended" } });

    expect((await post("/auth/signup/verify", { email: form.email, code, password: form.password })).status).toBe(400);
    expect((await post("/auth/signup", { ...form, password: "Another-Pass-123" })).status).toBe(200);
    await settle();
    expect(outbox.at(-1)!.subject).toContain("already have");
    const after = await User.findOne({ email: form.email }).select("+password status isVerified").lean();
    expect(after).toMatchObject({ status: "suspended", isVerified: false });
  });

  it("keeps patient sign-up closed while patient data is off (BAA §9.4)", async () => {
    const closed = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, PATIENT_DATA_ENABLED: "false" }), {
      mailer: { send: async (m) => void outbox.push(m) },
    });
    const signup = (body: unknown) =>
      closed.request("/auth/signup", {
        method: "POST",
        headers: { origin: ORIGIN, "content-type": "application/json" },
        body: JSON.stringify(body),
      });
    const refused = await signup(form);
    expect(refused.status).toBe(403);
    expect(await errorOf(refused)).toMatchObject({ code: "patient_data_disabled" });
    expect(await User.countDocuments({ email: form.email })).toBe(0);
    // Therapists hold no patient data, so they can still apply.
    const therapist = await signup({ ...form, role: "therapist", email: "newdoc@example.com", discipline: "Physical Therapy", registrationNumber: "REG-9" });
    expect(therapist.status).toBe(200);
    await settle();
    const created = await User.findOne({ email: "newdoc@example.com" }).lean();
    await TherapistProfile.deleteOne({ userId: created!._id });
  });

  it("answers the same for a taken address, emails its owner, and changes nothing", async () => {
    const before = await User.findOne({ email: "patient@example.com" }).select("+password name").lean();
    const res = await post("/auth/signup", { ...form, email: "patient@example.com", name: "Attacker" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    await settle();
    expect(outbox[0]!.subject).toContain("already have");
    const after = await User.findOne({ email: "patient@example.com" }).select("+password name").lean();
    expect(after?.password).toBe(before?.password);
    expect(after?.name).toBe(before?.name);
  });

  it("lets the real owner take over an unverified address", async () => {
    await post("/auth/signup", { ...form, password: "Squatters-Pass-1" });
    await post("/auth/signup", { ...form, password: "Real-Owners-Pass-1" });
    await settle();
    const verified = await post("/auth/signup/verify", { email: form.email, code: codeFromMail(), password: "Real-Owners-Pass-1" });
    expect(verified.status).toBe(200);
    expect((await post("/auth/login", { email: form.email, password: "Squatters-Pass-1" })).status).toBe(401);
    expect((await post("/auth/login", { email: form.email, password: "Real-Owners-Pass-1" })).status).toBe(200);
  });

  it("requires terms, a strong password, and therapist credentials", async () => {
    expect(await errorOf(await post("/auth/signup", { ...form, acceptTerms: false }))).toMatchObject({
      message: "Please accept the terms to continue",
    });
    expect(await errorOf(await post("/auth/signup", { ...form, password: "short" }))).toMatchObject({
      message: "Use at least 10 characters",
    });
    expect(await errorOf(await post("/auth/signup", { ...form, role: "therapist" }))).toMatchObject({
      message: "Select your discipline",
    });
  });

  it("rejects a wrong code", async () => {
    await post("/auth/signup", form);
    await settle();
    const wrong = codeFromMail() === "000000" ? "111111" : "000000";
    expect(
      await errorOf(await post("/auth/signup/verify", { email: form.email, code: wrong, password: form.password })),
    ).toMatchObject({ code: "invalid_code" });
  });

  it("keeps a new therapist pending and off the directory until an admin approves", async () => {
    await post("/auth/signup", {
      ...form,
      role: "therapist",
      email: "newdoc@example.com",
      discipline: "Physical Therapy",
      registrationNumber: "REG-123",
    });
    await settle();
    const verified = await post("/auth/signup/verify", {
      email: "newdoc@example.com",
      code: codeFromMail(),
      password: form.password,
    });
    expect(authResponseSchema.parse(await verified.json()).user).toMatchObject({
      role: "therapist",
      pendingApproval: true,
    });
    const cookie = cookieFrom(verified)!;

    const profile: TherapistProfileInput = {
      title: "PT",
      bio: "",
      location: "Somewhere",
      languages: ["English"],
      focusAreas: [],
      experienceYears: 3,
      education: "",
      timeZone: ZONE,
      acceptingPatients: true,
      availability: [{ day: 1, from: "09:00", to: "17:00" }],
      services: [{ id: "s1", type: "video", durationMinutes: 30, priceCents: 5000, active: true }],
    };
    const saved = await send("PUT", "/therapist/profile", profile, cookie);
    expect(therapistProfileResponseSchema.parse(await saved.json()).profile.discipline).toBe("Physical Therapy");

    const directory = async () =>
      therapistsResponseSchema.parse(await (await get("/therapists", patientCookie)).json()).therapists.map((t) => t.name);
    expect(await directory()).not.toContain(form.name);

    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
    const adminLogin = await post("/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
    const adminCookie = cookieFrom(adminLogin, "ow_admin_session")!;
    const list = adminUsersResponseSchema.parse(await (await get("/admin/users?status=pending", adminCookie)).json());
    const pending = list.users.find((u) => u.email === "newdoc@example.com")!;
    expect(pending).toMatchObject({ role: "therapist", discipline: "Physical Therapy", registrationNumber: "REG-123" });
    expect(list.pendingTherapists).toBeGreaterThan(0);

    expect((await post(`/admin/users/${pending.id}/status`, { status: "approved" }, adminCookie)).status).toBe(200);
    await settle();
    expect(outbox.at(-1)!.subject).toContain("approved");
    expect(await directory()).toContain(form.name);
    await TherapistProfile.deleteOne({ userId: pending.id });
  });
});

describe("admin user management", () => {
  async function adminCookie() {
    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
    const res = await post("/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
    return cookieFrom(res, "ow_admin_session")!;
  }

  it("is closed to portal users", async () => {
    expect((await get("/admin/users", patientCookie)).status).toBe(401);
    expect((await get("/admin/users", therapistCookie)).status).toBe(401);
    expect((await get("/admin/users")).status).toBe(401);
  });

  it("searches literally, without regular-expression injection", async () => {
    const cookie = await adminCookie();
    const hit = adminUsersResponseSchema.parse(await (await get("/admin/users?q=patient%40example", cookie)).json());
    expect(hit.users.map((u) => u.email)).toEqual(["patient@example.com"]);
    const none = adminUsersResponseSchema.parse(await (await get(`/admin/users?q=${encodeURIComponent(".*")}`, cookie)).json());
    expect(none.users).toEqual([]);
  });

  it("suspending ends the person's sessions at once, and it's audited", async () => {
    const victim = await createUser("suspend-me@example.com", "patient");
    const session = await login("suspend-me@example.com");
    expect((await get("/auth/me", session)).status).toBe(200);

    const cookie = await adminCookie();
    expect((await post(`/admin/users/${victim._id}/status`, { status: "suspended" }, cookie)).status).toBe(200);
    expect((await get("/auth/me", session)).status).toBe(401);
    expect(await errorOf(await post("/auth/login", { email: "suspend-me@example.com", password: PASSWORD }))).toMatchObject({
      code: "account_disabled",
    });
    const row = await AuditLog.findOne({ action: "admin.user_status" }).lean();
    expect(row).toMatchObject({ targetId: String(victim._id), meta: { to: "suspended" } });

    expect((await post(`/admin/users/${victim._id}/status`, { status: "approved" }, cookie)).status).toBe(200);
    expect((await post("/auth/login", { email: "suspend-me@example.com", password: PASSWORD })).status).toBe(200);
    await User.deleteOne({ _id: victim._id });
  });

  it("suspending a therapist cancels their future appointments and tells the patients", async () => {
    const booked = appointmentResponseSchema.parse(await (await book(clinicTime(10))).json()).appointment;
    const cookie = await adminCookie();
    outbox.length = 0;
    expect((await post(`/admin/users/${therapistId}/status`, { status: "suspended" }, cookie)).status).toBe(200);
    try {
      expect(await Appointment.findById(booked.id).lean()).toMatchObject({ status: "cancelled", active: false, cancelledBy: "practice" });
      await new Promise((r) => setTimeout(r, 10));
      expect(outbox.map((m) => m.to)).toContain("patient@example.com");
      expect(JSON.stringify(outbox)).not.toContain("knee");
      const row = await AuditLog.findOne({ action: "admin.user_status" }).lean();
      expect(row?.meta).toMatchObject({ to: "suspended", cancelledAppointments: 1 });
    } finally {
      expect((await post(`/admin/users/${therapistId}/status`, { status: "approved" }, cookie)).status).toBe(200);
      therapistCookie = await login("doc@example.com");
    }
  });

  it("won't move an appointment onto a suspended therapist's calendar", async () => {
    const booked = appointmentResponseSchema.parse(await (await book(clinicTime(10))).json()).appointment;
    await User.updateOne({ _id: therapistId }, { $set: { status: "suspended" } });
    try {
      const res = await post(`/appointments/${booked.id}/reschedule`, { startsAt: clinicTime(11) }, patientCookie);
      expect(await errorOf(res)).toMatchObject({ code: "invalid_state" });
    } finally {
      await User.updateOne({ _id: therapistId }, { $set: { status: "approved" } });
    }
  });

  describe("export and deletion", () => {
    const dataBox = createSecretBox(env.DATA_ENCRYPTION_KEY);
    const weekAgo = () => new Date(Date.now() - 7 * 86_400_000);
    /** A past session written straight to the database. */
    const pastVisit = (patientId: unknown, therapist: unknown, reason: string) => {
      const startsAt = weekAgo();
      return Appointment.create({
        patientId,
        therapistId: therapist,
        serviceId: "in-person-45",
        serviceType: "in_person",
        durationMinutes: 45,
        priceCents: 9500,
        startsAt,
        endsAt: new Date(startsAt.getTime() + 45 * 60_000),
        slotKeys: [],
        active: false,
        status: "completed",
        reasonEnc: dataBox.seal(reason),
      });
    };

    it("exports everything held about a person, with their reasons readable, and audits it", async () => {
      await book(clinicTime(10));
      const patient = await User.findOne({ email: "patient@example.com" }).lean();
      const cookie = await adminCookie();
      const body = adminUserExportSchema.parse(await (await get(`/admin/users/${patient!._id}/export`, cookie)).json());
      expect(body.account).toMatchObject({ email: "patient@example.com", role: "patient", status: "approved" });
      expect(body.appointments.map((a) => a.reason)).toContain("Synthetic knee pain");
      expect(JSON.stringify(body)).not.toMatch(/"password"|totp/i);
      expect(await AuditLog.countDocuments({ action: "admin.user_export", targetId: String(patient!._id) })).toBe(1);

      // The therapist's export lists the same appointment, without the patient's reason (QA S3).
      const doc = await User.findOne({ email: "doc@example.com" }).lean();
      const theirs = adminUserExportSchema.parse(await (await get(`/admin/users/${doc!._id}/export`, cookie)).json());
      expect(theirs.appointments.length).toBeGreaterThan(0);
      expect(theirs.appointments.every((a) => a.reason === "")).toBe(true);
      expect(JSON.stringify(theirs)).not.toContain("Synthetic knee pain");
      expect((await get(`/admin/users/${patient!._id}/export`, patientCookie)).status).toBe(401);
    });

    it("deletes a patient only once suspended and confirmed, and leaves nothing that identifies them", async () => {
      const leaving = await createUser("leaving@example.com", "patient", "approved", "Leaving Synthetic");
      const theirSession = await login("leaving@example.com");
      expect((await book(clinicTime(11), theirSession)).status).toBe(201);
      await pastVisit(leaving._id, therapistId, "Old synthetic visit");
      const cookie = await adminCookie();
      const url = `/admin/users/${leaving._id}/delete`;

      expect(await errorOf(await post(url, { confirmEmail: "leaving@example.com" }, cookie))).toMatchObject({ code: "invalid_state" });
      await post(`/admin/users/${leaving._id}/status`, { status: "suspended" }, cookie);
      expect(await errorOf(await post(url, { confirmEmail: "someone-else@example.com" }, cookie))).toMatchObject({ code: "invalid_input" });

      const res = await post(url, { confirmEmail: "leaving@example.com" }, cookie);
      expect(adminDeleteUserResponseSchema.parse(await res.json()).appointments).toMatchObject({ mode: "anonymise", anonymised: 2 });

      expect(await User.exists({ _id: leaving._id })).toBeNull();
      expect(await WebSession.countDocuments({ userId: leaving._id })).toBe(0);
      expect(await Appointment.countDocuments({ patientId: leaving._id })).toBe(0);
      const kept = await Appointment.find({ patientId: DELETED_ACCOUNT_ID }).lean();
      expect(kept).toHaveLength(2);
      expect(kept.every((a) => !a.reasonEnc && !a.active)).toBe(true);
      // The therapist's records keep their shape, pointing at nobody.
      const { appointments } = appointmentsResponseSchema.parse(await (await get("/appointments", therapistCookie)).json());
      expect(appointments.filter((a) => a.patient.id === DELETED_ACCOUNT_ID).map((a) => a.patient.name)).toEqual([
        DELETED_ACCOUNT_NAME,
        DELETED_ACCOUNT_NAME,
      ]);
      expect(await AuditLog.countDocuments({ action: "admin.user_delete", targetId: String(leaving._id) })).toBe(1);
    });

    it("removes the patient's history instead when the retention rule says so", async () => {
      const strict = createApp(
        loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN, DELETED_ACCOUNT_APPOINTMENTS: "delete" }),
        { mailer: { send: async (m) => void outbox.push(m) } },
      );
      const leaving = await createUser("leaving2@example.com", "patient", "suspended");
      await pastVisit(leaving._id, therapistId, "Another synthetic visit");
      const res = await strict.request(`/admin/users/${leaving._id}/delete`, {
        method: "POST",
        headers: { origin: ADMIN_ORIGIN, "content-type": "application/json", cookie: await adminCookie() },
        body: JSON.stringify({ confirmEmail: "leaving2@example.com" }),
      });
      expect(adminDeleteUserResponseSchema.parse(await res.json()).appointments).toMatchObject({ mode: "delete", removed: 1 });
      expect(await Appointment.countDocuments({ patientId: { $in: [leaving._id, DELETED_ACCOUNT_ID] } })).toBe(0);
    });

    it("never removes other patients' records when a therapist is deleted", async () => {
      const leavingDoc = await createUser("leaving-doc@example.com", "doctor", "rejected", "Dr. Leaving");
      const patient = await User.findOne({ email: "patient@example.com" }).lean();
      await pastVisit(patient!._id, leavingDoc._id, "Visit with a therapist who left");
      const res = await post(`/admin/users/${leavingDoc._id}/delete`, { confirmEmail: "leaving-doc@example.com" }, await adminCookie());
      expect(res.status).toBe(200);
      const { appointments } = appointmentsResponseSchema.parse(await (await get("/appointments", patientCookie)).json());
      const visit = appointments.find((a) => a.reason === "Visit with a therapist who left");
      expect(visit?.therapist).toMatchObject({ id: DELETED_ACCOUNT_ID, name: DELETED_ACCOUNT_NAME });
    });
  });

  it("won't approve an account whose email isn't confirmed", async () => {
    const unverified = await User.create({ name: "U", email: "unverified@example.com", userType: "doctor", status: "pending", isVerified: false });
    const cookie = await adminCookie();
    const res = await post(`/admin/users/${unverified._id}/status`, { status: "approved" }, cookie);
    expect(await errorOf(res)).toMatchObject({ code: "invalid_state" });
    await User.deleteOne({ _id: unverified._id });
  });
});
