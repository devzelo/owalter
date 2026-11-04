import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  CALENDAR_MAX_DAYS,
  adminUserExportSchema,
  apiErrorSchema,
  appointmentsRangeResponseSchema,
  clinicalNoteResponseSchema,
  therapistPatientRecordSchema,
  therapistPatientsResponseSchema,
} from "@owalter/contracts";
import {
  AdminUser,
  Appointment,
  AuditLog,
  ClinicalNote,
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
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const app = createApp(env, { mailer: { send: async () => undefined } });
const dataBox = createSecretBox(env.DATA_ENCRYPTION_KEY);
const PASSWORD = "Patients-Synthetic-1";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const HOUR = 3_600_000;
const DAY = 24 * HOUR;

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
const ids: Record<string, string> = {};
let doc: string;
let otherDoc: string;
let patient: string;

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
async function signIn(email: string) {
  const res = await send("POST", "/auth/login", { email, password: PASSWORD });
  expect(res.status).toBe(200);
  return cookieFrom(res);
}

/** A synthetic appointment at `offset` ms from now, in its own 15-minute cells so none clash. */
let cell = 0;
function appointment(patientKey: string, therapistKey: string, offset: number, status: string, reason?: string) {
  const startsAt = new Date(Math.floor((Date.now() + offset) / 900_000) * 900_000);
  cell += 1;
  return Appointment.create({
    patientId: ids[patientKey],
    therapistId: ids[therapistKey],
    serviceId: "in-person-45",
    serviceType: "in_person",
    durationMinutes: 45,
    priceCents: 9500,
    startsAt,
    endsAt: new Date(startsAt.getTime() + 45 * 60_000),
    slotKeys: [cell],
    active: status === "requested" || status === "confirmed",
    status,
    ...(reason ? { reasonEnc: dataBox.seal(reason) } : {}),
  });
}

beforeAll(async () => {
  memory = await startMemoryDb("test-patients");
  await connectDb(memory.uri("owalter-test-patients"));
  await Promise.all([AuditLog, RateLimit, WebSession, User, AdminUser, TherapistProfile, Appointment, ClinicalNote].map((m) => m.init()));
  const password = await hashPassword(PASSWORD);
  // Synthetic people only (BAA §9.1).
  const people: [string, string, string, "patient" | "doctor", string?][] = [
    ["doc", "patients.doc@example.com", "Dr. Caseload Synthetic", "doctor"],
    ["otherDoc", "patients.otherdoc@example.com", "Dr. Elsewhere Synthetic", "doctor"],
    ["seen", "patients.seen@example.com", "Casey Seen", "patient", "(954) 555-0101"],
    ["booked", "patients.booked@example.com", "Bailey Booked", "patient"],
    ["asking", "patients.asking@example.com", "Asher Asking", "patient"],
    ["declined", "patients.declined@example.com", "Dana Declined", "patient"],
    ["theirs", "patients.theirs@example.com", "Tatum Theirs", "patient"],
  ];
  for (const [key, email, name, userType, phoneNumber] of people) {
    ids[key] = String((await User.create({ name, email, password, userType, status: "approved", isVerified: true, phoneNumber }))._id);
  }
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Appointment.deleteMany({}), ClinicalNote.deleteMany({})]);
  // Casey: two sessions held, one booked ahead, one cancelled. Bailey: one confirmed ahead.
  await appointment("seen", "doc", -20 * DAY, "completed", "Synthetic sore shoulder");
  await appointment("seen", "doc", -6 * DAY, "completed");
  await appointment("seen", "doc", -2 * DAY, "cancelled");
  await appointment("seen", "doc", 3 * DAY, "confirmed");
  await appointment("booked", "doc", 5 * DAY, "confirmed");
  // Not patients of this therapist: only asked, only declined, or seen by someone else.
  await appointment("asking", "doc", 4 * DAY, "requested");
  await appointment("declined", "doc", -3 * DAY, "declined");
  await appointment("theirs", "otherDoc", -1 * DAY, "completed");
  [doc, otherDoc, patient] = [await signIn("patients.doc@example.com"), await signIn("patients.otherdoc@example.com"), await signIn("patients.seen@example.com")];
});

const listOf = async (cookie: string) => therapistPatientsResponseSchema.parse(await (await send("GET", "/therapist/patients", undefined, cookie)).json()).patients;

describe("a therapist's patients (plan §6.3)", () => {
  it("lists only people with a session confirmed or held with them, with true numbers", async () => {
    const patients = await listOf(doc);
    expect(patients.map((p) => p.name)).toEqual(["Bailey Booked", "Casey Seen"]);
    const casey = patients.find((p) => p.name === "Casey Seen")!;
    expect(casey).toMatchObject({ held: 2, upcoming: 1 });
    expect(Date.parse(casey.since)).toBeLessThan(Date.now() - 19 * DAY);
    expect(Date.parse(casey.lastVisit!)).toBeGreaterThan(Date.now() - 7 * DAY);
    expect(Date.parse(casey.next!)).toBeGreaterThan(Date.now() + 2 * DAY);
    expect(patients.find((p) => p.name === "Bailey Booked")).toMatchObject({ held: 0, upcoming: 1, lastVisit: null });
    expect((await listOf(otherDoc)).map((p) => p.name)).toEqual(["Tatum Theirs"]);
    expect(await AuditLog.countDocuments({ action: "therapist.patient_list" })).toBe(2);
  });

  it("opens a record with contact details, every appointment with them and the notes", async () => {
    const res = await send("GET", `/therapist/patients/${ids.seen}`, undefined, doc);
    expect(res.status).toBe(200);
    const record = therapistPatientRecordSchema.parse(await res.json());
    expect(record.patient).toMatchObject({ name: "Casey Seen", email: "patients.seen@example.com", phone: "(954) 555-0101", held: 2 });
    expect(record.appointments.map((a) => a.status)).toEqual(["confirmed", "cancelled", "completed", "completed"]);
    expect(record.appointments.at(-1)!.reason).toBe("Synthetic sore shoulder");
    expect(record.notes).toEqual([]);
    expect(await AuditLog.countDocuments({ action: "therapist.patient_view", targetId: ids.seen })).toBe(1);
  });

  it("keeps everyone else's record closed", async () => {
    for (const key of ["asking", "declined", "theirs"]) {
      const res = await send("GET", `/therapist/patients/${ids[key]}`, undefined, doc);
      expect(res.status, key).toBe(404);
      expect((await errorOf(res)).code).toBe("not_found");
    }
    expect((await send("GET", `/therapist/patients/${ids.seen}`, undefined, otherDoc)).status).toBe(404);
    expect((await send("GET", "/therapist/patients/not-an-id", undefined, doc)).status).toBe(404);
    expect((await send("GET", "/therapist/patients", undefined, patient)).status).toBe(403);
    expect((await send("GET", "/therapist/patients")).status).toBe(401);
  });
});

describe("clinical notes (plan §6.3)", () => {
  it("are sealed at rest and read back only by their author", async () => {
    const [held] = await Appointment.find({ patientId: ids.seen, status: "completed" }).sort({ startsAt: 1 }).lean();
    const body = "Synthetic: shoulder flexion 150°, pain 3/10 at end range. Plan: progress band rows.";
    const res = await send("POST", `/therapist/patients/${ids.seen}/notes`, { body, appointmentId: String(held!._id) }, doc);
    expect(res.status).toBe(201);
    const { note } = clinicalNoteResponseSchema.parse(await res.json());
    expect(note).toMatchObject({ body, appointmentId: String(held!._id), editedAt: null });

    const stored = await ClinicalNote.findById(note.id).lean();
    expect(JSON.stringify(stored)).not.toContain("shoulder");
    expect(dataBox.open(stored!.bodyEnc)).toBe(body);
    expect(JSON.stringify(await AuditLog.find({ action: "clinical_note.create" }).lean())).not.toContain("shoulder");

    const record = therapistPatientRecordSchema.parse(await (await send("GET", `/therapist/patients/${ids.seen}`, undefined, doc)).json());
    expect(record.notes.map((n) => n.body)).toEqual([body]);

    // Someone else's note isn't found, and stays as it was.
    expect((await send("PUT", `/therapist/notes/${note.id}`, { body: "Changed by someone else" }, otherDoc)).status).toBe(404);
    const edited = await send("PUT", `/therapist/notes/${note.id}`, { body: `${body} Reviewed.` }, doc);
    expect(edited.status).toBe(200);
    const after = clinicalNoteResponseSchema.parse(await edited.json()).note;
    expect(after.body).toBe(`${body} Reviewed.`);
    expect(after.editedAt).not.toBeNull();
    expect(await AuditLog.countDocuments({ action: "clinical_note.update", targetId: note.id })).toBe(1);
  });

  it("only for the therapist's own patients and sessions, and never empty or huge", async () => {
    expect((await send("POST", `/therapist/patients/${ids.asking}/notes`, { body: "Synthetic" }, doc)).status).toBe(404);
    expect((await send("POST", `/therapist/patients/${ids.seen}/notes`, { body: "Synthetic" }, otherDoc)).status).toBe(404);
    const [bailey] = await Appointment.find({ patientId: ids.booked }).lean();
    const wrongSession = await send("POST", `/therapist/patients/${ids.seen}/notes`, { body: "Synthetic", appointmentId: String(bailey!._id) }, doc);
    expect(wrongSession.status).toBe(400);
    expect((await errorOf(wrongSession)).code).toBe("invalid_input");
    for (const body of ["", "   ", "x".repeat(5001)]) {
      expect((await send("POST", `/therapist/patients/${ids.seen}/notes`, { body }, doc)).status).toBe(400);
    }
    expect((await send("POST", `/therapist/patients/${ids.seen}/notes`, { body: "Synthetic" }, patient)).status).toBe(403);
  });

  it("go with the patient's own export, never a therapist's", async () => {
    await send("POST", `/therapist/patients/${ids.seen}/notes`, { body: "Synthetic: home program reviewed." }, doc);
    const admin = cookieFrom(
      await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
      "ow_admin_session",
    );
    const mine = adminUserExportSchema.parse(await (await send("GET", `/admin/users/${ids.seen}/export`, undefined, admin)).json());
    expect(mine.clinicalNotes).toMatchObject([{ body: "Synthetic: home program reviewed.", therapist: { name: "Dr. Caseload Synthetic" } }]);
    const theirs = adminUserExportSchema.parse(await (await send("GET", `/admin/users/${ids.doc}/export`, undefined, admin)).json());
    expect(theirs.clinicalNotes).toEqual([]);
    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  });
});

describe("the calendar range (plan §6.3)", () => {
  it("returns what overlaps the range, oldest first, without declined requests", async () => {
    const from = new Date(Date.now() - 7 * DAY).toISOString();
    const to = new Date(Date.now() + 7 * DAY).toISOString();
    const res = await send("GET", `/appointments/range?from=${from}&to=${to}`, undefined, doc);
    expect(res.status).toBe(200);
    const { appointments } = appointmentsRangeResponseSchema.parse(await res.json());
    expect(appointments.map((a) => [a.patient.name, a.status])).toEqual([
      ["Casey Seen", "completed"],
      ["Casey Seen", "cancelled"],
      ["Casey Seen", "confirmed"],
      ["Asher Asking", "requested"],
      ["Bailey Booked", "confirmed"],
    ]);
    // A patient sees only their own.
    const own = appointmentsRangeResponseSchema.parse(await (await send("GET", `/appointments/range?from=${from}&to=${to}`, undefined, patient)).json());
    expect(own.appointments.every((a) => a.patient.name === "Casey Seen")).toBe(true);
  });

  it("refuses a backwards or too-wide range", async () => {
    const now = Date.now();
    const at = (ms: number) => new Date(ms).toISOString();
    for (const [from, to] of [[at(now), at(now - DAY)], [at(now), at(now + (CALENDAR_MAX_DAYS + 1) * DAY)], ["yesterday", at(now)]]) {
      expect((await send("GET", `/appointments/range?from=${from}&to=${to}`, undefined, doc)).status).toBe(400);
    }
  });
});
