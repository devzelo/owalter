import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  adminContactRequestResponseSchema,
  adminContactRequestsResponseSchema,
  apiErrorSchema,
} from "@owalter/contracts";
import { AdminUser, AuditLog, ContactRequest, RateLimit, User, WebSession, connectDb, disconnectDb, hashPassword } from "@owalter/db";
import { createApp } from "../src/app.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { CONTACT_RULES } from "../src/contact/routes.js";
import { totp } from "../src/auth/totp.js";
import { backgroundSettled } from "../src/lib/background.js";
import { createSecretBox } from "../src/lib/secret-box.js";
import type { MailMessage } from "../src/lib/mailer.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const INBOX = "practice@example.com";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN, PRACTICE_INBOX: INBOX });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });

// Synthetic people only (BAA §9.1).
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const PATIENT = { email: "patient.contact@example.com", password: "Patient-Pass-2026" };
const MESSAGE = {
  name: "Casey Synthetic",
  email: "casey.synthetic@example.com",
  phone: "(954) 555-0199",
  area: "Knee & Hip",
  message: "Synthetic: my left knee aches on stairs. Do you see people on Saturdays?",
  startedAt: Date.now() - 60_000,
};

let memory: Awaited<ReturnType<typeof startMemoryDb>>;

beforeAll(async () => {
  memory = await startMemoryDb("test-contact");
  await connectDb(memory.uri("owalter-test-contact"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), User.init(), AdminUser.init(), ContactRequest.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
  await User.create({ name: "Patient Synthetic", email: PATIENT.email, password: await hashPassword(PATIENT.password), userType: "patient", status: "approved", isVerified: true });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([
    RateLimit.deleteMany({}),
    WebSession.deleteMany({}),
    AuditLog.deleteMany({}),
    ContactRequest.deleteMany({}),
    AdminUser.updateMany({}, { $set: { totpLastStep: 0 } }),
  ]);
});

const send = (body: unknown, origin = ORIGIN, a = app) =>
  a.request("/contact", { method: "POST", headers: { "content-type": "application/json", origin }, body: JSON.stringify(body) });

const cookieFrom = (res: Response, name: string) => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : "";
};

async function adminCookie() {
  const res = await app.request("/auth/admin/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin: ADMIN_ORIGIN },
    body: JSON.stringify({ email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
  });
  expect(res.status).toBe(200);
  return cookieFrom(res, "ow_admin_session");
}

const adminGet = (path: string, cookie: string) => app.request(path, { headers: { cookie, origin: ADMIN_ORIGIN } });

describe("website contact form", () => {
  it("stores the message sealed and emails the practice a notice with none of it", async () => {
    const res = await send(MESSAGE);
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true });
    await backgroundSettled();

    const raw = JSON.stringify(await ContactRequest.findOne({}).lean());
    for (const secret of [MESSAGE.name, MESSAGE.email, MESSAGE.phone, MESSAGE.area, "knee aches"]) expect(raw).not.toContain(secret);

    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.to).toBe(INBOX);
    const mail = outbox[0]!.subject + outbox[0]!.text;
    for (const secret of [MESSAGE.name, MESSAGE.email, MESSAGE.phone, "knee", "Saturday"]) expect(mail).not.toContain(secret);

    // The audit trail records that it arrived, by id, never what it said.
    const log = JSON.stringify(await AuditLog.find({ action: "contact.received" }).lean());
    expect(log).toContain("success");
    for (const secret of [MESSAGE.name, MESSAGE.email, "knee"]) expect(log).not.toContain(secret);
  });

  it("asks for nothing clinical: name, email and a short question are enough", async () => {
    const res = await send({ name: "Casey Synthetic", email: "casey.min@example.com", message: "Do you take new patients?" });
    expect(res.status).toBe(200);
    expect(await ContactRequest.countDocuments()).toBe(1);
  });

  it("explains what's missing", async () => {
    const res = await send({ name: "C", email: "not-an-email", message: "Hi" });
    expect(res.status).toBe(400);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("invalid_input");
  });

  it("drops bots without telling them: the hidden field, a form filled in too fast, a page of links", async () => {
    for (const bot of [
      { ...MESSAGE, website: "https://spam.example" },
      { ...MESSAGE, startedAt: Date.now() - 500 },
      { ...MESSAGE, message: "Buy now https://a.example https://b.example https://c.example https://d.example" },
    ]) {
      const res = await send(bot);
      expect(res.status).toBe(200);
      expect(await res.json()).toEqual({ ok: true });
    }
    await backgroundSettled();
    expect(await ContactRequest.countDocuments()).toBe(0);
    expect(outbox).toHaveLength(0);
    expect(await AuditLog.countDocuments({ action: "contact.received", outcome: "denied" })).toBe(3);
  });

  it(`limits each address to ${CONTACT_RULES.perIpPerHour} messages an hour and each email to ${CONTACT_RULES.perEmailPerDay} a day`, async () => {
    for (let i = 0; i < CONTACT_RULES.perEmailPerDay; i++) expect((await send(MESSAGE)).status).toBe(200);
    expect((await send(MESSAGE)).status).toBe(429);
    // A refused send isn't counted against the address, only against the email.
    for (let i = 0; i < CONTACT_RULES.perIpPerHour - CONTACT_RULES.perEmailPerDay; i++) {
      expect((await send({ ...MESSAGE, email: `other${i}@example.com` })).status).toBe(200);
    }
    expect((await send({ ...MESSAGE, email: "last@example.com" })).status).toBe(429);
  });

  it("is closed until patient data is authorised (BAA §9.4), so the site falls back to email", async () => {
    const closed = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, PATIENT_DATA_ENABLED: "false" }));
    const res = await send(MESSAGE, ORIGIN, closed);
    expect(res.status).toBe(403);
    expect(apiErrorSchema.parse(await res.json()).error.code).toBe("patient_data_disabled");
  });

  it("refuses other sites", async () => {
    expect((await send(MESSAGE, "https://evil.example")).status).toBe(403);
  });
});

describe("website messages in the admin portal", () => {
  it("lets an admin read them, newest first, and mark one handled", async () => {
    await send(MESSAGE);
    await send({ ...MESSAGE, email: "second@example.com", message: "Synthetic: second message, about hours." });
    const cookie = await adminCookie();

    const list = adminContactRequestsResponseSchema.parse(await (await adminGet("/admin/contact-requests", cookie)).json());
    expect(list.requests.map((r) => r.email)).toEqual(["second@example.com", MESSAGE.email]);
    expect(list.requests[1]).toMatchObject({ name: MESSAGE.name, phone: MESSAGE.phone, area: MESSAGE.area, message: MESSAGE.message, status: "new" });
    expect(list.unhandled).toBe(2);

    const done = await app.request(`/admin/contact-requests/${list.requests[1]!.id}/handled`, { method: "POST", headers: { cookie, origin: ADMIN_ORIGIN } });
    expect(adminContactRequestResponseSchema.parse(await done.json()).request.status).toBe("handled");
    const open = adminContactRequestsResponseSchema.parse(await (await adminGet("/admin/contact-requests?status=new", cookie)).json());
    expect(open.requests.map((r) => r.email)).toEqual(["second@example.com"]);
    expect(open.unhandled).toBe(1);

    expect(await AuditLog.countDocuments({ action: "admin.contact_list" })).toBe(2);
    expect(await AuditLog.countDocuments({ action: "admin.contact_handled" })).toBe(1);
  });

  it("is admin-only: signed out is refused, and so is a patient", async () => {
    expect((await app.request("/admin/contact-requests", { headers: { origin: ADMIN_ORIGIN } })).status).toBe(401);
    const login = await app.request("/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN },
      body: JSON.stringify({ email: PATIENT.email, password: PATIENT.password, portal: "patient" }),
    });
    const patient = cookieFrom(login, "ow_session");
    expect(patient).not.toBe("");
    expect([401, 403]).toContain((await app.request("/admin/contact-requests", { headers: { cookie: patient, origin: ADMIN_ORIGIN } })).status);
  });
});
