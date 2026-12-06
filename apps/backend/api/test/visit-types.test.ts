import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import mongoose from "mongoose";
import {
  VISIT_TYPE_DEFAULTS,
  apiErrorSchema,
  appointmentResponseSchema,
  publicBookingResponseSchema,
  therapistProfileResponseSchema,
  visitTypeResponseSchema,
  visitTypesResponseSchema,
  type VisitTypeInput,
} from "@owalter/contracts";
import { AdminUser, Appointment, AuditLog, RateLimit, TherapistProfile, User, VisitType, WebSession, connectDb, disconnectDb, hashPassword } from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { MIGRATIONS } from "../src/db/migrations.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const app = createApp(env, { mailer: { send: async () => undefined } });
const PASSWORD = "Synthetic-Pass-1";
const ZONE = "America/New_York";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const HOURS = [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" }));

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let admin = "";
let patient = "";
let doctor = "";
let doctorId = "";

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
const cookieOf = (res: Response, name: string) => (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=[^;]+`))![0];
const login = async (email: string) => cookieOf(await send("POST", "/auth/login", { email, password: PASSWORD }), "ow_session");

/** Two weekdays ahead, at a local hour inside the seeded hours. */
function localTime(hour: number) {
  let date = DateTime.now().setZone(ZONE).startOf("day");
  for (let left = 2; left > 0; ) {
    date = date.plus({ days: 1 });
    if (date.weekday <= 5) left--;
  }
  return date.set({ hour }).toUTC().toISO()!;
}

const HOME: VisitTypeInput = { ...VISIT_TYPE_DEFAULTS[0]! };
const create = async (input: VisitTypeInput) => {
  const res = await send("POST", "/admin/visit-types", input, admin);
  expect(res.status).toBe(201);
  return visitTypeResponseSchema.parse(await res.json()).visitType;
};

beforeAll(async () => {
  memory = await startMemoryDb("test-visit-types");
  await connectDb(memory.uri("owalter-test-visit-types"));
  await Promise.all([AuditLog, RateLimit, WebSession, AdminUser, User, TherapistProfile, Appointment, VisitType].map((m) => m.init()));
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
  await User.create({ name: "Synthetic Patient", email: "patient@example.com", password: await hashPassword(PASSWORD), userType: "patient", status: "approved", isVerified: true });
  const doc = await User.create({ name: "Dr. Synthetic", email: "doc@example.com", password: await hashPassword(PASSWORD), userType: "doctor", status: "approved", isVerified: true });
  doctorId = String(doc._id);
  patient = await login("patient@example.com");
  doctor = await login("doc@example.com");
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([VisitType.deleteMany({}), Appointment.deleteMany({}), AuditLog.deleteMany({}), TherapistProfile.deleteMany({}), RateLimit.deleteMany({})]);
  await TherapistProfile.create({ userId: doctorId, title: "Physical Therapist", timeZone: ZONE, availability: HOURS });
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = cookieOf(res, "ow_admin_session");
});

describe("visit types in the admin portal (client feedback 2026-12-03, 2.1-2.2)", () => {
  it("adds, edits, reorders and switches off visit types, each change audited", async () => {
    const home = await create(HOME);
    const video = await create({ ...VISIT_TYPE_DEFAULTS[1]! });
    expect(home).toMatchObject({ name: "In-home visit", mode: "home_visit", durationMinutes: 60, priceCents: 20000, priceFrom: false, order: 0 });
    expect(video).toMatchObject({ name: "Video assessment", mode: "video", priceCents: 7000, priceFrom: true, order: 1 });

    const edited = await send("PUT", `/admin/visit-types/${video.id}`, { ...VISIT_TYPE_DEFAULTS[1]!, durationMinutes: 45, priceCents: 9000 }, admin);
    expect(visitTypeResponseSchema.parse(await edited.json()).visitType).toMatchObject({ durationMinutes: 45, priceCents: 9000 });

    const reordered = await send("PUT", "/admin/visit-types/order", { ids: [video.id, home.id] }, admin);
    expect(visitTypesResponseSchema.parse(await reordered.json()).visitTypes.map((v) => v.name)).toEqual(["Video assessment", "In-home visit"]);

    await send("PUT", `/admin/visit-types/${video.id}`, { ...VISIT_TYPE_DEFAULTS[1]!, active: false }, admin);
    const all = visitTypesResponseSchema.parse(await (await send("GET", "/admin/visit-types", undefined, admin)).json()).visitTypes;
    expect(all.map((v) => [v.name, v.active])).toEqual([["Video assessment", false], ["In-home visit", true]]);

    const actions = (await AuditLog.find({ action: /^admin\.visit_type_/ }).lean()).map((a) => a.action);
    expect(actions.sort()).toEqual(["admin.visit_type_create", "admin.visit_type_create", "admin.visit_type_reorder", "admin.visit_type_update", "admin.visit_type_update"]);
  });

  it("refuses a home visit under 60 minutes, odd lengths, and anyone who isn't an admin", async () => {
    const short = await send("POST", "/admin/visit-types", { ...HOME, durationMinutes: 45 }, admin);
    expect(short.status).toBe(400);
    expect((await errorOf(short)).message).toMatch(/60 minutes or more/);
    expect((await send("POST", "/admin/visit-types", { ...HOME, durationMinutes: 70 }, admin)).status).toBe(400);
    expect((await send("POST", "/admin/visit-types", HOME, doctor)).status).toBe(401);
    expect((await send("GET", "/admin/visit-types", undefined, patient)).status).toBe(401);
    expect(await VisitType.countDocuments()).toBe(0);
  });

  it("offers a new visit type at once when the practice has one provider", async () => {
    const home = await create(HOME);
    const profile = await TherapistProfile.findOne({ userId: doctorId }).lean();
    expect(profile?.visitTypeIds).toEqual([home.id]);
  });
});

describe("booking follows the practice's visit types", () => {
  it("lists them with the therapist, at the practice's name, length and price", async () => {
    const home = await create(HOME);
    const body = publicBookingResponseSchema.parse(await (await send("GET", "/public/booking")).json());
    expect(body.therapists[0]!.services).toEqual([
      { id: home.id, type: "home_visit", name: "In-home visit", durationMinutes: 60, priceCents: 20000, active: true },
    ]);
  });

  it("books at the visit type's price, and stops offering one the practice switches off", async () => {
    const home = await create(HOME);
    const res = await send("POST", "/appointments", { therapistId: doctorId, serviceId: home.id, startsAt: localTime(10) }, patient);
    expect(res.status).toBe(201);
    const { appointment } = appointmentResponseSchema.parse(await res.json());
    expect(appointment).toMatchObject({ serviceName: "In-home visit", durationMinutes: 60, priceCents: 20000, location: "Patient's home" });

    // A later price change doesn't rewrite the booking.
    await send("PUT", `/admin/visit-types/${home.id}`, { ...HOME, priceCents: 25000 }, admin);
    expect((await Appointment.findById(appointment.id).lean())?.priceCents).toBe(20000);

    await send("PUT", `/admin/visit-types/${home.id}`, { ...HOME, active: false }, admin);
    const refused = await send("POST", "/appointments", { therapistId: doctorId, serviceId: home.id, startsAt: localTime(14) }, patient);
    expect(refused.status).toBe(404);
    // With nothing left to book, the therapist leaves the website's booking widget.
    expect(publicBookingResponseSchema.parse(await (await send("GET", "/public/booking")).json()).therapists).toEqual([]);
    // The existing booking can still find a new time, at its own length.
    const slots = await send("GET", `/therapists/${doctorId}/slots?serviceId=${home.id}&excludeAppointment=${appointment.id}`, undefined, patient);
    expect(slots.status).toBe(200);
  });

  it("lets a therapist choose only the practice's visit types", async () => {
    const home = await create(HOME);
    const video = await create({ ...VISIT_TYPE_DEFAULTS[1]! });
    const read = therapistProfileResponseSchema.parse(await (await send("GET", "/therapist/profile", undefined, doctor)).json());
    expect(read.visitTypes?.map((v) => v.name)).toEqual(["In-home visit", "Video assessment"]);
    const { profile } = read;
    const base = {
      title: profile.title, bio: profile.bio, location: profile.location, languages: profile.languages, focusAreas: profile.focusAreas,
      experienceYears: profile.experienceYears, education: profile.education, timeZone: profile.timeZone,
      acceptingPatients: true, availability: profile.availability,
    };
    const onlyVideo = await send("PUT", "/therapist/profile", { ...base, visitTypeIds: [video.id] }, doctor);
    expect(therapistProfileResponseSchema.parse(await onlyVideo.json()).profile.services.map((s) => s.name)).toEqual(["Video assessment"]);
    expect((await send("PUT", "/therapist/profile", { ...base, visitTypeIds: ["not-a-visit-type"] }, doctor)).status).toBe(400);

    // One the practice switched off can't be added, but stays if already chosen.
    await send("PUT", `/admin/visit-types/${home.id}`, { ...HOME, active: false }, admin);
    expect((await send("PUT", "/therapist/profile", { ...base, visitTypeIds: [video.id, home.id] }, doctor)).status).toBe(400);
  });
});

describe("the 2026-12-06 migration", () => {
  it("starts the practice's visit types and gives them to therapists who have none", async () => {
    await TherapistProfile.updateOne({ userId: doctorId }, { $unset: { visitTypeIds: 1 } });
    const migration = MIGRATIONS.find((m) => m.id === "2026-12-06-visit-types")!;
    const db = mongoose.connection.db!;
    await migration.up(db, { dataBox: createSecretBox(env.DATA_ENCRYPTION_KEY) });
    await migration.up(db, { dataBox: createSecretBox(env.DATA_ENCRYPTION_KEY) }); // a second run changes nothing
    const types = await VisitType.find().sort({ order: 1 }).lean();
    expect(types.map((t) => t.name)).toEqual(["In-home visit", "Video assessment"]);
    expect((await TherapistProfile.findOne({ userId: doctorId }).lean())?.visitTypeIds).toEqual(types.map((t) => String(t._id)));
  });
});
