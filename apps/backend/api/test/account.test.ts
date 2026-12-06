import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { DateTime } from "luxon";
import {
  accountResponseSchema,
  accountSessionsResponseSchema,
  apiErrorSchema,
  authResponseSchema,
  revokeSessionsResponseSchema,
} from "@owalter/contracts";
import {
  Appointment,
  AuditLog,
  RateLimit,
  TherapistProfile,
  User,
  WebSession,
  connectDb,
  disconnectDb,
  hashPassword,
} from "@owalter/db";
import { createApp } from "../src/app.js";
import { PASSWORD_CHANGE_LIMITS, deviceLabel } from "../src/account/routes.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import type { MailMessage } from "../src/lib/mailer.js";
import { createTestVisitTypes } from "./visit-types.js";

const ORIGIN = "http://localhost:3000";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: "http://localhost:3001" });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const ZONE = "America/New_York";
const CHROME_WINDOWS = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36";
const SAFARI_IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1";

// Synthetic people only (BAA §9.1).
const PATIENT = { email: "account.patient@example.com", password: "Account-Patient-1", phone: "(954) 555-0142" };
const DOC = { email: "account.doc@example.com", password: "Account-Therapist-1" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let therapistId: string;

const send = (method: string, path: string, body?: unknown, cookie?: string, ua = CHROME_WINDOWS) =>
  app.request(path, {
    method,
    headers: {
      origin: ORIGIN,
      "user-agent": ua,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response) => {
  const m = (res.headers.get("set-cookie") ?? "").match(/ow_session=([^;]+)/);
  return m ? `ow_session=${m[1]}` : "";
};
const settle = () => new Promise((r) => setTimeout(r, 10));

async function signIn(who: { email: string; password: string }, ua = CHROME_WINDOWS) {
  const res = await send("POST", "/auth/login", { email: who.email, password: who.password }, undefined, ua);
  expect(res.status).toBe(200);
  return cookieFrom(res);
}
const accountOf = async (cookie: string) => accountResponseSchema.parse(await (await send("GET", "/account", undefined, cookie)).json()).account;

/** Next weekday at a clinic-local hour, inside the seeded hours and ahead of the lead time. */
function clinicTime(hour: number, weekdaysAhead = 2) {
  let date = DateTime.now().setZone(ZONE).startOf("day");
  for (let left = weekdaysAhead; left > 0; ) {
    date = date.plus({ days: 1 });
    if (date.weekday <= 5) left--;
  }
  return date.set({ hour }).toUTC().toISO()!;
}

beforeAll(async () => {
  memory = await startMemoryDb("test-account");
  await connectDb(memory.uri("owalter-test-account"));
  await createTestVisitTypes();
  await Promise.all([AuditLog, RateLimit, WebSession, User, TherapistProfile, Appointment].map((m) => m.init()));
  await User.create({
    name: "Robin Synthetic",
    email: PATIENT.email,
    phoneNumber: PATIENT.phone,
    gender: "undisclosed",
    password: await hashPassword(PATIENT.password),
    userType: "patient",
    status: "approved",
    isVerified: true,
  });
  const doc = await User.create({ name: "Dr. Account Synthetic", email: DOC.email, password: await hashPassword(DOC.password), userType: "doctor", status: "approved", isVerified: true });
  therapistId = String(doc._id);
  await TherapistProfile.create({
    userId: doc._id,
    title: "Physical Therapist",
    location: "Synthetic Clinic",
    timeZone: ZONE,
    availability: [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" })),
    visitTypeIds: ["in-person-45"],
  });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Appointment.deleteMany({})]);
  await User.updateMany({}, { $unset: { notificationPrefs: 1 } });
});

describe("your account (plan §6.1)", () => {
  it("shows your own details, with appointment emails on by default", async () => {
    const account = await accountOf(await signIn(PATIENT));
    expect(account).toMatchObject({
      name: "Robin Synthetic",
      email: PATIENT.email,
      phone: PATIENT.phone,
      gender: "undisclosed",
      role: "patient",
      mfaEnabled: false,
      notifications: { appointmentEmails: true },
    });
    expect(Number.isNaN(Date.parse(account.memberSince))).toBe(false);
  });

  it("updates contact details, never the email or role, and audits field names only", async () => {
    const cookie = await signIn(PATIENT);
    const res = await send("PUT", "/account", { name: "Robin Q. Synthetic", phone: "(954) 555-0177", gender: "female", email: "taken@example.com", userType: "doctor", role: "admin" }, cookie);
    expect(res.status).toBe(200);
    const { account } = accountResponseSchema.parse(await res.json());
    expect(account).toMatchObject({ name: "Robin Q. Synthetic", phone: "(954) 555-0177", gender: "female", email: PATIENT.email, role: "patient" });
    expect((await User.findOne({ email: PATIENT.email }).lean())?.userType).toBe("patient");
    // The new name is what the portal greets with from now on.
    expect(authResponseSchema.parse(await (await send("GET", "/auth/me", undefined, cookie)).json()).user.name).toBe("Robin Q. Synthetic");

    const entry = await AuditLog.findOne({ action: "account.update" }).lean();
    expect(entry?.meta).toEqual({ fields: "name,phone,gender" });
    expect(JSON.stringify(entry)).not.toContain("555-0177");

    await send("PUT", "/account", { name: "Robin Synthetic", phone: PATIENT.phone, gender: "undisclosed" }, cookie);
  });

  it("refuses bad input", async () => {
    const cookie = await signIn(PATIENT);
    for (const body of [{}, { name: "R" }, { phone: "12" }, { gender: "other" }, { notifications: { appointmentEmails: "no" } }]) {
      const res = await send("PUT", "/account", body, cookie);
      expect(res.status, JSON.stringify(body)).toBe(400);
      expect((await errorOf(res)).code).toBe("invalid_input");
    }
  });

  it("needs a patient or therapist session", async () => {
    expect((await send("GET", "/account")).status).toBe(401);
    expect((await send("PUT", "/account", { name: "Nobody" })).status).toBe(401);
    expect((await send("POST", "/account/password", { currentPassword: "x", newPassword: "Long-enough-pass-9" })).status).toBe(401);
    expect((await send("GET", "/account/sessions")).status).toBe(401);
    expect((await send("POST", "/account/sessions/revoke-others")).status).toBe(401);
  });
});

describe("appointment emails (plan §6.1)", () => {
  const book = (cookie: string, hour: number) =>
    send("POST", "/appointments", { therapistId, serviceId: "in-person-45", startsAt: clinicTime(hour), reason: "Synthetic sore shoulder" }, cookie);

  it("stop when turned off, start again when turned on; security emails always go out", async () => {
    const patient = await signIn(PATIENT);
    const doc = await signIn(DOC);

    const off = await send("PUT", "/account", { notifications: { appointmentEmails: false } }, doc);
    expect(accountResponseSchema.parse(await off.json()).account.notifications.appointmentEmails).toBe(false);
    expect((await book(patient, 10)).status).toBe(201);
    await settle();
    expect(outbox.filter((m) => m.to === DOC.email)).toHaveLength(0);

    await send("PUT", "/account", { notifications: { appointmentEmails: true } }, doc);
    expect((await book(patient, 13)).status).toBe(201);
    await settle();
    expect(outbox.filter((m) => m.to === DOC.email).map((m) => m.subject)).toEqual(["You have an appointment update"]);

    // Off again: a password change is still emailed, because it's about the account's safety.
    await send("PUT", "/account", { notifications: { appointmentEmails: false } }, doc);
    outbox.length = 0;
    expect((await send("POST", "/account/password", { currentPassword: DOC.password, newPassword: "Account-Therapist-2" }, doc)).status).toBe(200);
    await settle();
    expect(outbox.map((m) => m.subject)).toEqual(["Your Owalters password was changed"]);
    await User.updateOne({ email: DOC.email }, { $set: { password: await hashPassword(DOC.password) } });
  });
});

describe("changing the password (plan §6.1)", () => {
  it("needs the current one, keeps this browser, signs the others out and emails a notice", async () => {
    const here = await signIn(PATIENT);
    const elsewhere = await signIn(PATIENT, SAFARI_IPHONE);
    const next = "Account-Patient-2";

    const wrong = await send("POST", "/account/password", { currentPassword: "not-the-password", newPassword: next }, here);
    expect(wrong.status).toBe(400);
    expect((await errorOf(wrong)).code).toBe("invalid_credentials");
    const same = await send("POST", "/account/password", { currentPassword: PATIENT.password, newPassword: PATIENT.password }, here);
    expect(same.status).toBe(400);
    expect((await errorOf(same)).code).toBe("invalid_input");

    expect((await send("POST", "/account/password", { currentPassword: PATIENT.password, newPassword: next }, here)).status).toBe(200);
    expect((await send("GET", "/auth/me", undefined, here)).status).toBe(200);
    expect((await send("GET", "/auth/me", undefined, elsewhere)).status).toBe(401);
    expect((await send("POST", "/auth/login", { email: PATIENT.email, password: PATIENT.password })).status).toBe(401);
    expect((await send("POST", "/auth/login", { email: PATIENT.email, password: next })).status).toBe(200);
    await settle();
    expect(outbox.filter((m) => m.to === PATIENT.email).map((m) => m.subject)).toEqual(["Your Owalters password was changed"]);
    expect(outbox.some((m) => m.text.includes(next))).toBe(false);
    const done = await AuditLog.findOne({ action: "account.password_change", outcome: "success" }).lean();
    expect(done?.meta).toEqual({ signedOut: 1 });
    expect(await AuditLog.countDocuments({ action: "account.password_change", outcome: "failure" })).toBe(1);

    await User.updateOne({ email: PATIENT.email }, { $set: { password: await hashPassword(PATIENT.password) } });
  });

  it("stops guessing: after the limit even the right password waits", async () => {
    const cookie = await signIn(PATIENT);
    for (let i = 0; i < PASSWORD_CHANGE_LIMITS.failures; i++) {
      expect((await send("POST", "/account/password", { currentPassword: `guess-${i}`, newPassword: "Account-Patient-3" }, cookie)).status).toBe(400);
    }
    const blocked = await send("POST", "/account/password", { currentPassword: PATIENT.password, newPassword: "Account-Patient-3" }, cookie);
    expect(blocked.status).toBe(429);
    expect(await AuditLog.countDocuments({ action: "account.password_change", outcome: "denied" })).toBe(1);
    // Still the old password.
    expect((await send("POST", "/auth/login", { email: PATIENT.email, password: PATIENT.password })).status).toBe(200);
  });
});

describe("changing the sign-in email (plan §6.1)", () => {
  const NEW = "account.doc.new@example.com";
  const codeIn = (to: string) => [...outbox].reverse().find((m) => m.to === to)?.text.match(/Your code: (\d{6})/)?.[1] ?? "";

  it("needs the current password and a code sent to the new address; signs other browsers out and tells the old one", async () => {
    const here = await signIn(DOC);
    const elsewhere = await signIn(DOC, SAFARI_IPHONE);

    const wrong = await send("POST", "/account/email", { newEmail: NEW, currentPassword: "not-the-password" }, here);
    expect((await errorOf(wrong)).code).toBe("invalid_credentials");
    expect((await send("POST", "/account/email", { newEmail: DOC.email, currentPassword: DOC.password }, here)).status).toBe(400);

    expect((await send("POST", "/account/email", { newEmail: NEW, currentPassword: DOC.password }, here)).status).toBe(200);
    await settle();
    const code = codeIn(NEW);
    expect(code).toMatch(/^\d{6}$/);
    expect(outbox.some((m) => m.to === DOC.email)).toBe(false);

    // The code is for that address only.
    const elsewhereAddress = await send("POST", "/account/email/confirm", { newEmail: "someone.else@example.com", code }, here);
    expect(elsewhereAddress.status).toBe(400);
    const done = await send("POST", "/account/email/confirm", { newEmail: NEW, code }, here);
    expect(done.status).toBe(200);
    expect(accountResponseSchema.parse(await done.json()).account.email).toBe(NEW);

    expect((await send("GET", "/auth/me", undefined, here)).status).toBe(200);
    expect((await send("GET", "/auth/me", undefined, elsewhere)).status).toBe(401);
    await settle();
    expect(outbox.filter((m) => m.to === DOC.email).map((m) => m.subject)).toEqual(["Your Owalters sign-in email was changed"]);
    expect((await send("POST", "/auth/login", { email: DOC.email, password: DOC.password })).status).toBe(401);
    expect((await send("POST", "/auth/login", { email: NEW, password: DOC.password })).status).toBe(200);
    // Used once.
    expect((await send("POST", "/account/email/confirm", { newEmail: NEW, code }, here)).status).toBe(400);

    await User.updateOne({ email: NEW }, { $set: { email: DOC.email } });
  });

  it("an address that already has an account gets a notice, not a code, and the answer looks the same", async () => {
    const here = await signIn(DOC);
    const res = await send("POST", "/account/email", { newEmail: PATIENT.email, currentPassword: DOC.password }, here);
    expect(res.status).toBe(200);
    await settle();
    const told = outbox.filter((m) => m.to === PATIENT.email);
    expect(told.map((m) => m.subject)).toEqual(["This address already has an Owalters account"]);
    expect(told[0]!.text).not.toMatch(/\d{6}/);
    expect((await send("POST", "/account/email/confirm", { newEmail: PATIENT.email, code: "123456" }, here)).status).toBe(400);
    expect((await User.findOne({ email: DOC.email }).lean())?.email).toBe(DOC.email);
  });
});

describe("signed-in browsers (plan §6.1)", () => {
  const sessionsOf = async (cookie: string) =>
    accountSessionsResponseSchema.parse(await (await send("GET", "/account/sessions", undefined, cookie)).json()).sessions;

  it("lists only live ones, newest first, and marks this one", async () => {
    const phone = await signIn(PATIENT, SAFARI_IPHONE);
    const here = await signIn(PATIENT);
    await signIn(DOC); // someone else's: never listed
    // One gone idle: it can't sign anyone in, so it isn't shown.
    const patientId = (await User.findOne({ email: PATIENT.email }).lean())!._id;
    await WebSession.create({ tokenHash: "idle-synthetic", userId: patientId, role: "patient", ip: "203.0.113.9", lastSeenAt: new Date(Date.now() - (env.SESSION_IDLE_MINUTES + 1) * 60_000), expiresAt: new Date(Date.now() + 3_600_000) });

    await send("GET", "/auth/me", undefined, here);
    const sessions = await sessionsOf(here);
    expect(sessions).toHaveLength(2);
    expect(sessions.filter((s) => s.current)).toHaveLength(1);
    expect(sessions.find((s) => s.current)?.device).toBe("Chrome on Windows");
    expect(sessions.find((s) => !s.current)?.device).toBe("Safari on iOS");
    expect(sessions.every((s) => s.ip !== "203.0.113.9")).toBe(true);
    expect((await sessionsOf(phone)).find((s) => s.current)?.device).toBe("Safari on iOS");
  });

  it("signs one other browser out, but not this one or anyone else's", async () => {
    const phone = await signIn(PATIENT, SAFARI_IPHONE);
    const here = await signIn(PATIENT);
    const doc = await signIn(DOC);
    const [mine, other] = [(await sessionsOf(here)).find((s) => s.current)!, (await sessionsOf(here)).find((s) => !s.current)!];
    const docSession = (await sessionsOf(doc))[0]!;

    expect((await send("POST", `/account/sessions/${docSession.id}/revoke`, undefined, here)).status).toBe(404);
    expect((await send("POST", "/account/sessions/not-an-id/revoke", undefined, here)).status).toBe(404);
    const self = await send("POST", `/account/sessions/${mine.id}/revoke`, undefined, here);
    expect(self.status).toBe(409);
    expect((await errorOf(self)).code).toBe("invalid_state");

    expect((await send("POST", `/account/sessions/${other.id}/revoke`, undefined, here)).status).toBe(200);
    expect((await send("GET", "/auth/me", undefined, phone)).status).toBe(401);
    expect((await send("GET", "/auth/me", undefined, here)).status).toBe(200);
    expect((await send("GET", "/auth/me", undefined, doc)).status).toBe(200);
    expect(await AuditLog.countDocuments({ action: "account.session_revoke", targetId: other.id })).toBe(1);
  });

  it("signs out everywhere else in one go", async () => {
    const a = await signIn(PATIENT, SAFARI_IPHONE);
    const b = await signIn(PATIENT, SAFARI_IPHONE);
    const here = await signIn(PATIENT);
    const res = await send("POST", "/account/sessions/revoke-others", undefined, here);
    expect(revokeSessionsResponseSchema.parse(await res.json())).toEqual({ revoked: 2 });
    for (const gone of [a, b]) expect((await send("GET", "/auth/me", undefined, gone)).status).toBe(401);
    expect((await sessionsOf(here)).map((s) => s.current)).toEqual([true]);
  });
});

describe("device labels", () => {
  it("names the browser and system from the user agent", () => {
    expect(deviceLabel(CHROME_WINDOWS)).toBe("Chrome on Windows");
    expect(deviceLabel(SAFARI_IPHONE)).toBe("Safari on iOS");
    expect(deviceLabel("Mozilla/5.0 (Macintosh; Intel Mac OS X 14_5) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.5 Safari/605.1.15")).toBe("Safari on macOS");
    expect(deviceLabel("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36 Edg/130.0.0.0")).toBe("Edge on Windows");
    expect(deviceLabel("Mozilla/5.0 (X11; Linux x86_64; rv:131.0) Gecko/20100101 Firefox/131.0")).toBe("Firefox on Linux");
    expect(deviceLabel("Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Mobile Safari/537.36")).toBe("Chrome on Android");
    expect(deviceLabel("curl/8.4.0")).toBe("Unknown browser");
    expect(deviceLabel("")).toBe("Unknown browser");
  });
});
