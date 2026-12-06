import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  ADMIN_SETUP_HOURS,
  adminAppointmentResponseSchema,
  adminAppointmentsResponseSchema,
  adminSetupStartResponseSchema,
  adminTeamResponseSchema,
  apiErrorSchema,
} from "@owalter/contracts";
import { AdminInvite, AdminUser, Appointment, AuditLog, Notification, RateLimit, User, WebSession, connectDb, disconnectDb, hashPassword } from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { ADMIN_SETUP_LIMITS } from "../src/admin/team.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import type { MailMessage } from "../src/lib/mailer.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const mail: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void mail.push(m) } });
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const NEW = { name: "Robin Synthetic", email: "robin.admin@example.com", password: "Robin-Pass-2026" };
const DAY = 86_400_000;

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let admin = "";

const send = (method: string, url: string, body?: unknown, cookie?: string) =>
  app.request(url, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(url) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const adminCookie = (res: Response) => (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)?.[0] ?? "";
const teamOf = async (res: Response) => adminTeamResponseSchema.parse(await res.json());
/** The single-use link in the latest email to this address. */
const linkTo = (email: string) => {
  const last = [...mail].reverse().find((m) => m.to === email);
  const match = last?.text.match(/\/setup#token=([A-Za-z0-9_-]+)/);
  return { token: match?.[1] ?? "", text: last?.text ?? "" };
};
const signIn = (email: string, password: string, secret: string) => send("POST", "/auth/admin/login", { email, password, code: totp(secret) });
/** A code works once per 30-second step: let this account use the current one again rather than wait. */
const freshStep = (email: string) => AdminUser.updateOne({ email }, { $set: { totpLastStep: 0 } });

/** Invites NEW and sets the account up from the link; returns its cookie and authenticator secret. */
async function inviteAndSetUp() {
  await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email }, admin);
  const { token } = linkTo(NEW.email);
  const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
  const done = await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: totp(start.secret) });
  expect(done.status).toBe(200);
  const id = String((await AdminUser.findOne({ email: NEW.email }).lean())!._id);
  return { cookie: adminCookie(done), secret: start.secret, id };
}

beforeAll(async () => {
  memory = await startMemoryDb("test-admin-ops");
  await connectDb(memory.uri("owalter-test-admin-ops"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), AdminInvite.init(), User.init(), Appointment.init()]);
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([
    RateLimit.deleteMany({}),
    WebSession.deleteMany({}),
    AuditLog.deleteMany({}),
    AdminUser.deleteMany({}),
    AdminInvite.deleteMany({}),
    User.deleteMany({}),
    Appointment.deleteMany({}),
    Notification.deleteMany({}),
  ]);
  mail.length = 0;
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
  admin = adminCookie(await signIn(ADMIN.email, ADMIN.password, ADMIN.secret));
});

describe("inviting an admin (plan §7.5)", () => {
  it("emails a single-use link; the invitee sets a password and an authenticator and is signed in", async () => {
    const invited = await teamOf(await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email }, admin));
    expect(invited.invites.map((i) => i.email)).toEqual([NEW.email]);
    const { token, text } = linkTo(NEW.email);
    expect(token.length).toBeGreaterThanOrEqual(40);
    expect(text).toContain(`${ADMIN_ORIGIN}/setup#token=`);
    expect(text).toContain(`${ADMIN_SETUP_HOURS} hours`);
    // The link is stored only as a hash.
    expect(JSON.stringify(await AdminInvite.find().select("+totpPendingEnc").lean())).not.toContain(token);

    const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    expect(start).toMatchObject({ kind: "new", name: NEW.name, email: NEW.email });
    expect(start.otpauthUri).toContain(start.secret);
    // Opening the link again shows a new secret: one copied by whoever opened it first stops working.
    const again = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    expect(again.secret).not.toBe(start.secret);
    const stale = await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: totp(start.secret) });
    expect((await errorOf(stale)).message).toContain("didn't match");
    expect(await AuditLog.countDocuments({ action: "admin.setup_open", outcome: "success" })).toBe(2);
    expect(await AuditLog.countDocuments({ action: "admin.setup_complete", outcome: "failure" })).toBe(1);

    expect((await send("POST", "/auth/admin/setup/finish", { token, password: "short", code: totp(again.secret) })).status).toBe(400);
    const done = await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: totp(again.secret) });
    expect(done.status).toBe(200);
    expect((await send("GET", "/auth/admin/me", undefined, adminCookie(done))).status).toBe(200);

    // Used up; and the new admin signs in like any other (with the next code).
    expect((await send("POST", "/auth/admin/setup/start", { token })).status).toBe(400);
    await freshStep(NEW.email);
    expect((await signIn(NEW.email, NEW.password, again.secret)).status).toBe(200);
    const team = await teamOf(await send("GET", "/admin/team", undefined, admin));
    expect(team.admins.map((a) => [a.name, a.you])).toEqual([
      [ADMIN.name, true],
      [NEW.name, false],
    ]);
    expect(team.invites).toEqual([]);
    expect(await AuditLog.countDocuments({ action: { $in: ["admin.team_invite", "admin.setup_complete"] }, outcome: "success" })).toBe(2);
    // The admin who sent it hears that the new admin finished.
    expect(mail.some((m) => m.to === ADMIN.email && m.text.includes(`${NEW.name} finished setting up`))).toBe(true);
  });

  it("stops a link after a few wrong codes, and refuses an existing admin's email", async () => {
    await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email }, admin);
    const { token } = linkTo(NEW.email);
    await send("POST", "/auth/admin/setup/start", { token });
    for (let i = 0; i < ADMIN_SETUP_LIMITS.failuresPerLink; i++) {
      await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: "000000" });
    }
    const dead = await send("POST", "/auth/admin/setup/start", { token });
    expect(dead.status).toBe(400);
    expect((await errorOf(dead)).message).toContain("expired or was already used");

    expect((await send("POST", "/admin/team/invites", { name: ADMIN.name, email: ADMIN.email }, admin)).status).toBe(409);
    expect((await send("POST", "/auth/admin/setup/start", { token: "x".repeat(10) })).status).toBe(400);
  });

  it("can be cancelled", async () => {
    const { invites } = await teamOf(await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email }, admin));
    expect((await teamOf(await send("DELETE", `/admin/team/invites/${invites[0]!.id}`, undefined, admin))).invites).toEqual([]);
    expect((await send("POST", "/auth/admin/setup/start", { token: linkTo(NEW.email).token })).status).toBe(400);
  });
});

describe("resetting an authenticator and removing access (plan §7.5)", () => {
  it("a reset stops the old authenticator at once; the admin sets up a new one with their password", async () => {
    const robin = await inviteAndSetUp();
    await send("POST", `/admin/team/${robin.id}/authenticator`, undefined, admin);
    expect((await send("GET", "/auth/admin/me", undefined, robin.cookie)).status).toBe(401);
    await freshStep(NEW.email);
    expect((await signIn(NEW.email, NEW.password, robin.secret)).status).toBe(401);
    expect((await teamOf(await send("GET", "/admin/team", undefined, admin))).admins.find((a) => a.id === robin.id)?.authenticatorReset).toBe(true);

    const { token, text } = linkTo(NEW.email);
    expect(text).toContain("reset the authenticator");
    const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    expect(start.kind).toBe("authenticator");
    expect(start.secret).not.toBe(robin.secret);
    const wrongPassword = await send("POST", "/auth/admin/setup/finish", { token, password: "Not-Robins-Pass-1", code: totp(start.secret) });
    expect((await errorOf(wrongPassword)).message).toContain("password isn't right");
    expect((await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: totp(start.secret) })).status).toBe(200);
    expect(await AuditLog.countDocuments({ action: "admin.team_authenticator_reset", targetId: robin.id })).toBe(1);
  });

  it("removes access at once, gives it back, and never to yourself", async () => {
    const robin = await inviteAndSetUp();
    const me = String((await AdminUser.findOne({ email: ADMIN.email }).lean())!._id);
    for (const action of ["remove", "authenticator"]) {
      const res = await send("POST", `/admin/team/${me}/${action}`, undefined, admin);
      expect(res.status, action).toBe(409);
      expect((await errorOf(res)).message).toContain("Ask another admin");
    }

    const removed = await teamOf(await send("POST", `/admin/team/${robin.id}/remove`, undefined, admin));
    expect(removed.admins.find((a) => a.id === robin.id)?.status).toBe("suspended");
    expect((await send("GET", "/auth/admin/me", undefined, robin.cookie)).status).toBe(401);
    await freshStep(NEW.email);
    expect((await signIn(NEW.email, NEW.password, robin.secret)).status).toBe(403);

    // Access comes back only with a new authenticator: the old one may be why they were removed.
    const restored = await teamOf(await send("POST", `/admin/team/${robin.id}/restore`, undefined, admin));
    expect(restored.admins.find((a) => a.id === robin.id)).toMatchObject({ status: "active", authenticatorReset: true });
    await freshStep(NEW.email);
    expect((await signIn(NEW.email, NEW.password, robin.secret)).status).toBe(401);
    const { token, text } = linkTo(NEW.email);
    expect(text).toContain("access to the Owalters admin portal again");
    const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    expect((await send("POST", "/auth/admin/setup/finish", { token, password: NEW.password, code: totp(start.secret) })).status).toBe(200);
    expect((await send("POST", `/admin/team/${robin.id}/restore`, undefined, admin)).status).toBe(409);
    expect(await AuditLog.countDocuments({ action: { $in: ["admin.team_remove", "admin.team_restore"] }, targetId: robin.id })).toBe(2);
  });

  for (const action of ["remove", "authenticator"] as const) {
    it(`${action === "remove" ? "removing an admin" : "resetting an admin's authenticator"} cancels the invitations they sent (QA S1)`, async () => {
      const robin = await inviteAndSetUp();
      await send("POST", "/admin/team/invites", { name: "Sky Synthetic", email: "sky.admin@example.com" }, robin.cookie);
      const { token } = linkTo("sky.admin@example.com");
      expect((await send("POST", "/auth/admin/setup/start", { token })).status).toBe(200);
      await send("POST", `/admin/team/${robin.id}/${action}`, undefined, admin);
      expect((await send("POST", "/auth/admin/setup/start", { token })).status).toBe(400);
      expect((await teamOf(await send("GET", "/admin/team", undefined, admin))).invites).toEqual([]);
    });
  }

  it("an invitation needs its sender to still have access", async () => {
    const robin = await inviteAndSetUp();
    await send("POST", "/admin/team/invites", { name: "Sky Synthetic", email: "sky.admin@example.com" }, robin.cookie);
    const { token } = linkTo("sky.admin@example.com");
    const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    // Suspended some other way than Remove (which would have cancelled the link already).
    await AdminUser.updateOne({ _id: robin.id }, { $set: { status: "suspended" } });
    const res = await send("POST", "/auth/admin/setup/finish", { token, password: "Sky-Pass-2026-x", code: totp(start.secret) });
    expect(res.status).toBe(400);
    expect(await AdminUser.exists({ email: "sky.admin@example.com" })).toBeNull();
  });

  it("tells the other admins when someone is invited", async () => {
    await inviteAndSetUp();
    mail.length = 0;
    await send("POST", "/admin/team/invites", { name: "Sky Synthetic", email: "sky.admin@example.com" }, admin);
    const told = mail.filter((m) => m.subject.includes("who can sign in")).map((m) => m.to);
    expect(told).toEqual([NEW.email]);
    expect(mail.find((m) => m.to === NEW.email)!.text).toContain("invited Sky Synthetic (sky.admin@example.com)");
  });

  it("two admins removing each other at the same moment can't leave nobody with access (QA S9)", async () => {
    const robin = await inviteAndSetUp();
    const me = String((await AdminUser.findOne({ email: ADMIN.email }).lean())!._id);
    const results = await Promise.all([
      send("POST", `/admin/team/${robin.id}/remove`, undefined, admin),
      send("POST", `/admin/team/${me}/remove`, undefined, robin.cookie),
    ]);
    expect(results.map((r) => r.status)).toContain(409);
    expect(await AdminUser.countDocuments({ status: { $ne: "suspended" } })).toBeGreaterThanOrEqual(1);
  });

  it("a link finishes once, even from two tabs at the same moment (QA DB12)", async () => {
    await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email }, admin);
    const { token } = linkTo(NEW.email);
    const start = adminSetupStartResponseSchema.parse(await (await send("POST", "/auth/admin/setup/start", { token })).json());
    const body = { token, password: NEW.password, code: totp(start.secret) };
    const results = await Promise.all([send("POST", "/auth/admin/setup/finish", body), send("POST", "/auth/admin/setup/finish", body)]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await AdminUser.countDocuments({ email: NEW.email })).toBe(1);
  });

  it("is for admins only", async () => {
    expect((await send("GET", "/admin/team")).status).toBe(401);
    expect((await send("POST", "/admin/team/invites", { name: NEW.name, email: NEW.email })).status).toBe(401);
  });
});

describe("an admin's own password (QA S2)", () => {
  const NEXT = "Admin-Pass-2027";
  it("needs the current password and a code; signs out the admin's other browsers and emails a notice", async () => {
    await freshStep(ADMIN.email);
    const other = adminCookie(await signIn(ADMIN.email, ADMIN.password, ADMIN.secret));
    expect((await send("GET", "/auth/admin/me", undefined, other)).status).toBe(200);

    await freshStep(ADMIN.email);
    const wrongPassword = await send("POST", "/auth/admin/password", { currentPassword: "Not-The-Pass-1", newPassword: NEXT, code: totp(ADMIN.secret) }, admin);
    expect(wrongPassword.status).toBe(400);
    const wrongCode = await send("POST", "/auth/admin/password", { currentPassword: ADMIN.password, newPassword: NEXT, code: "000000" }, admin);
    expect(wrongCode.status).toBe(400);
    expect((await send("POST", "/auth/admin/password", { currentPassword: ADMIN.password, newPassword: NEXT, code: totp(ADMIN.secret) })).status).toBe(401);

    const changed = await send("POST", "/auth/admin/password", { currentPassword: ADMIN.password, newPassword: NEXT, code: totp(ADMIN.secret) }, admin);
    expect(changed.status).toBe(200);
    expect((await send("GET", "/auth/admin/me", undefined, admin)).status).toBe(200);
    expect((await send("GET", "/auth/admin/me", undefined, other)).status).toBe(401);
    expect(mail.some((m) => m.to === ADMIN.email && m.subject.includes("admin password was changed"))).toBe(true);
    // The same code can't change it again.
    expect((await send("POST", "/auth/admin/password", { currentPassword: NEXT, newPassword: "Admin-Pass-2028", code: totp(ADMIN.secret) }, admin)).status).toBe(400);

    await freshStep(ADMIN.email);
    expect((await signIn(ADMIN.email, ADMIN.password, ADMIN.secret)).status).toBe(401);
    await freshStep(ADMIN.email);
    expect((await signIn(ADMIN.email, NEXT, ADMIN.secret)).status).toBe(200);
    expect(await AuditLog.countDocuments({ action: "admin.password_change", outcome: "success" })).toBe(1);
    expect(await AuditLog.countDocuments({ action: "admin.password_change", outcome: "failure" })).toBe(3);
  });
});

describe("appointments across the practice (plan §7.4)", () => {
  const people: Record<string, string> = {};
  /** `inDays` from a fixed Monday in 2031, or from now with `fromNow`. */
  const book = async (patient: string, therapist: string, inDays: number, status: string, fromNow = false) => {
    const startsAt = fromNow ? new Date(Date.now() + inDays * DAY) : new Date(Date.UTC(2031, 0, 6 + inDays, 10));
    const doc = await Appointment.create({
      patientId: people[patient],
      therapistId: people[therapist],
      serviceId: "in-person-45",
      serviceType: "in_person",
      durationMinutes: 45,
      priceCents: 12000,
      startsAt,
      endsAt: new Date(startsAt.getTime() + 45 * 60_000),
      slotKeys: [startsAt.getTime() / 900_000 + Math.floor(Math.random() * 1e6)],
      active: ["requested", "confirmed"].includes(status),
      status,
      reasonEnc: "sealed-synthetic-reason",
    });
    return String(doc._id);
  };

  beforeEach(async () => {
    const password = await hashPassword("Synthetic-Pass-2026");
    for (const [key, name, userType] of [
      ["pat", "Avery Synthetic", "patient"],
      ["pat2", "Blake Synthetic", "patient"],
      ["doc", "Dr. Casey Synthetic", "doctor"],
      ["doc2", "Dr. Drew Synthetic", "doctor"],
    ] as const) {
      people[key] = String((await User.create({ name, email: `${key}.ops@example.com`, password, userType, status: "approved", isVerified: true }))._id);
    }
  });

  it("lists a range by time, with names and counts, and never a reason", async () => {
    await book("pat", "doc", 1, "confirmed");
    await book("pat2", "doc2", 0, "requested");
    await book("pat", "doc2", 2, "cancelled");
    await book("pat", "doc", 40, "confirmed");
    const from = new Date(Date.UTC(2031, 0, 6)).toISOString();
    const to = new Date(Date.UTC(2031, 0, 13)).toISOString();
    const res = await send("GET", `/admin/appointments?from=${from}&to=${to}`, undefined, admin);
    const raw = await res.text();
    expect(raw).not.toContain("reason");
    const body = adminAppointmentsResponseSchema.parse(JSON.parse(raw));
    expect(body.appointments.map((a) => [a.patient.name, a.therapist.name, a.status])).toEqual([
      ["Blake Synthetic", "Dr. Drew Synthetic", "requested"],
      ["Avery Synthetic", "Dr. Casey Synthetic", "confirmed"],
      ["Avery Synthetic", "Dr. Drew Synthetic", "cancelled"],
    ]);
    expect(body.counts).toMatchObject({ requested: 1, confirmed: 1, cancelled: 1, completed: 0 });
    expect(body.therapists.map((t) => t.name)).toEqual(["Dr. Casey Synthetic", "Dr. Drew Synthetic"]);

    const filtered = adminAppointmentsResponseSchema.parse(
      await (await send("GET", `/admin/appointments?from=${from}&to=${to}&therapistId=${people.doc2}&status=cancelled`, undefined, admin)).json(),
    );
    expect(filtered.appointments.map((a) => a.status)).toEqual(["cancelled"]);
    expect(filtered.counts).toMatchObject({ requested: 1, cancelled: 1, confirmed: 0 });
    expect(await AuditLog.countDocuments({ action: "admin.appointments_view" })).toBe(2);

    const tooLong = new Date(Date.UTC(2031, 2, 1)).toISOString();
    expect((await send("GET", `/admin/appointments?from=${from}&to=${tooLong}`, undefined, admin)).status).toBe(400);
    expect((await send("GET", `/admin/appointments?from=${from}&to=${to}`)).status).toBe(401);
  });

  it("cancels an upcoming one for the practice, and tells both sides", async () => {
    const id = await book("pat", "doc", 3, "confirmed", true);
    const res = await send("POST", `/admin/appointments/${id}/cancel`, undefined, admin);
    expect(adminAppointmentResponseSchema.parse(await res.json()).appointment).toMatchObject({ status: "cancelled", cancelledBy: "practice" });
    const told = await Notification.find({ appointmentId: id }).lean();
    expect(told.map((n) => [String(n.userId), n.event, n.by]).sort()).toEqual(
      [
        [people.doc, "appointment.cancelled", "practice"],
        [people.pat, "appointment.cancelled", "practice"],
      ].sort(),
    );
    expect((await send("POST", `/admin/appointments/${id}/cancel`, undefined, admin)).status).toBe(409);
    const past = await book("pat", "doc", -3, "confirmed", true);
    expect((await send("POST", `/admin/appointments/${past}/cancel`, undefined, admin)).status).toBe(409);
    expect(await AuditLog.countDocuments({ action: "admin.appointment_cancel", targetId: id })).toBe(1);
  });
});
