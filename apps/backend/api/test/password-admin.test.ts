import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { apiErrorSchema, authResponseSchema } from "@owalter/contracts";
import {
  AdminUser,
  AuditLog,
  OneTimeCode,
  RateLimit,
  User,
  WebSession,
  connectDb,
  disconnectDb,
  hashPassword,
} from "@owalter/db";
import { createApp } from "../src/app.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { RESET_RULES } from "../src/auth/password.js";
import { totp } from "../src/auth/totp.js";
import { createSecretBox } from "../src/lib/secret-box.js";
import type { MailMessage } from "../src/lib/mailer.js";

const ORIGIN = "http://localhost:3000";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: `${ORIGIN},http://localhost:3001` });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const box = createSecretBox(env.MFA_ENCRYPTION_KEY);

// Synthetic accounts only (BAA §9.1).
const PATIENT = { email: "reset@example.com", password: "Original-Pass-1" };
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const SUSPENDED = { name: "Suspended Admin", email: "suspended@example.com", password: "Admin-Pass-2026", secret: "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;

beforeAll(async () => {
  memory = await startMemoryDb("test-password-admin");
  await connectDb(memory.uri("owalter-test-2"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), OneTimeCode.init(), User.init(), AdminUser.init()]);
  await User.create({ name: "Reset Synthetic", email: PATIENT.email, password: await hashPassword(PATIENT.password), userType: "patient", status: "approved", isVerified: true });
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box });
  await createAdminAccount({ ...SUSPENDED, totpSecret: SUSPENDED.secret, box });
  await AdminUser.updateOne({ email: SUSPENDED.email }, { $set: { status: "suspended" } });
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
    OneTimeCode.deleteMany({}),
    // Each test may sign the admin in once per 30-second step.
    AdminUser.updateMany({}, { $set: { totpLastStep: 0 } }),
  ]);
  await User.updateOne({ email: PATIENT.email }, { $set: { password: await hashPassword(PATIENT.password) } });
});

const post = (path: string, body: unknown, headers: Record<string, string> = {}, origin = ORIGIN) =>
  app.request(path, {
    method: "POST",
    headers: { "content-type": "application/json", origin, ...headers },
    body: JSON.stringify(body),
  });

const asError = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name: string) => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : null;
};
const codeFromMail = () => outbox.at(-1)?.text.match(/\b(\d{6})\b/)?.[1];

describe("password reset", () => {
  it("answers identically for known and unknown emails, and only mails the real account", async () => {
    const unknown = await post("/auth/password/forgot", { email: "nobody@example.com" });
    const known = await post("/auth/password/forgot", { email: PATIENT.email });
    expect(unknown.status).toBe(200);
    expect(await unknown.json()).toEqual(await known.json());
    await new Promise((r) => setTimeout(r, 10)); // the send isn't awaited by the handler
    expect(outbox).toHaveLength(1);
    expect(outbox[0]!.to).toBe(PATIENT.email);
    expect(codeFromMail()).toMatch(/^\d{6}$/);
  });

  it("stores only a salted hash of the code", async () => {
    await post("/auth/password/forgot", { email: PATIENT.email });
    await new Promise((r) => setTimeout(r, 10));
    const row = await OneTimeCode.findOne({}).lean();
    expect(JSON.stringify(row)).not.toContain(codeFromMail()!);
  });

  it("resets the password, signs out every web session, and burns the code", async () => {
    const login = await post("/auth/login", { email: PATIENT.email, password: PATIENT.password });
    const oldSession = cookieFrom(login, "ow_session");

    await post("/auth/password/forgot", { email: PATIENT.email });
    await new Promise((r) => setTimeout(r, 10));
    const code = codeFromMail()!;
    const reset = await post("/auth/password/reset", { email: PATIENT.email, code, password: "Brand-New-Pass-9" });
    expect(reset.status).toBe(200);

    expect((await app.request("/auth/me", { headers: { cookie: oldSession! } })).status).toBe(401);
    expect((await post("/auth/login", { email: PATIENT.email, password: PATIENT.password })).status).toBe(401);
    expect((await post("/auth/login", { email: PATIENT.email, password: "Brand-New-Pass-9" })).status).toBe(200);

    const again = await post("/auth/password/reset", { email: PATIENT.email, code, password: "Another-Pass-99" });
    expect(await asError(again)).toMatchObject({ code: "invalid_code" });
  });

  it(`burns the code after ${RESET_RULES.maxCodeAttempts} wrong tries`, async () => {
    await post("/auth/password/forgot", { email: PATIENT.email });
    await new Promise((r) => setTimeout(r, 10));
    const code = codeFromMail()!;
    const wrong = code === "000000" ? "111111" : "000000";
    for (let i = 0; i < RESET_RULES.maxCodeAttempts; i++) {
      await post("/auth/password/reset", { email: PATIENT.email, code: wrong, password: "Brand-New-Pass-9" });
    }
    const res = await post("/auth/password/reset", { email: PATIENT.email, code, password: "Brand-New-Pass-9" });
    expect(res.status).toBe(400);
    expect((await post("/auth/login", { email: PATIENT.email, password: PATIENT.password })).status).toBe(200);
  });

  it("enforces the password rules", async () => {
    const res = await post("/auth/password/reset", { email: PATIENT.email, code: "123456", password: "short" });
    expect(await asError(res)).toEqual({ code: "invalid_input", message: "Use at least 10 characters" });
  });

  it(`limits code requests to ${RESET_RULES.requestsPerAccount} per account per hour`, async () => {
    for (let i = 0; i < RESET_RULES.requestsPerAccount; i++) {
      expect((await post("/auth/password/forgot", { email: PATIENT.email })).status).toBe(200);
    }
    expect((await post("/auth/password/forgot", { email: PATIENT.email })).status).toBe(429);
  });
});

describe("admin sign-in (password + authenticator)", () => {
  const ADMIN_ORIGIN = "http://localhost:3001";
  const adminLogin = (body: Record<string, unknown>) => post("/auth/admin/login", body, {}, ADMIN_ORIGIN);

  it("signs in with all three factors and uses its own cookie", async () => {
    const res = await adminLogin({ email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
    expect(res.status).toBe(200);
    expect(authResponseSchema.parse(await res.json()).user).toMatchObject({ email: ADMIN.email, role: "admin" });

    const cookie = cookieFrom(res, "ow_admin_session");
    expect(cookie).not.toBeNull();
    expect(cookieFrom(res, "ow_session")).toBeNull();

    expect((await app.request("/auth/admin/me", { headers: { cookie: cookie! } })).status).toBe(200);
    // An admin session is no portal session, and vice versa.
    const asPortalCookie = cookie!.replace("ow_admin_session", "ow_session");
    expect((await app.request("/auth/me", { headers: { cookie: asPortalCookie } })).status).toBe(401);
  });

  it("rejects a portal session on admin routes", async () => {
    const portal = cookieFrom(await post("/auth/login", { email: PATIENT.email, password: PATIENT.password }), "ow_session");
    const asAdminCookie = portal!.replace("ow_session", "ow_admin_session");
    expect((await app.request("/auth/admin/me", { headers: { cookie: asAdminCookie } })).status).toBe(401);
  });

  it("gives one message for a wrong password and a wrong code", async () => {
    const badPassword = await adminLogin({ email: ADMIN.email, password: "nope-nope-nope", code: totp(ADMIN.secret) });
    const badCode = await adminLogin({ email: ADMIN.email, password: ADMIN.password, code: "000000" });
    expect(badPassword.status).toBe(401);
    expect(badCode.status).toBe(401);
    expect(await badPassword.json()).toEqual(await badCode.json());
  });

  it("refuses a code that has already been used", async () => {
    const code = totp(ADMIN.secret);
    expect((await adminLogin({ email: ADMIN.email, password: ADMIN.password, code })).status).toBe(200);
    expect((await adminLogin({ email: ADMIN.email, password: ADMIN.password, code })).status).toBe(401);
  });

  it("refuses suspended admins", async () => {
    const res = await adminLogin({ email: SUSPENDED.email, password: SUSPENDED.password, code: totp(SUSPENDED.secret) });
    expect(await asError(res)).toMatchObject({ code: "account_disabled" });
  });

  it(`expires after ${env.ADMIN_SESSION_IDLE_MINUTES} idle minutes`, async () => {
    const res = await adminLogin({ email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
    const cookie = cookieFrom(res, "ow_admin_session");
    await WebSession.updateMany({}, { $set: { lastSeenAt: new Date(Date.now() - (env.ADMIN_SESSION_IDLE_MINUTES + 1) * 60_000) } });
    expect((await app.request("/auth/admin/me", { headers: { cookie: cookie! } })).status).toBe(401);
  });

  it("never stores the TOTP secret in plaintext", async () => {
    const row = await AdminUser.findOne({ email: ADMIN.email }).select("+totpSecretEnc").lean();
    expect(row?.totpSecretEnc).toBeDefined();
    expect(row?.totpSecretEnc).not.toContain(ADMIN.secret);
  });

  it("audits admin sign-ins without storing unknown emails", async () => {
    await adminLogin({ email: "ghost@example.com", password: "whatever-123", code: "123456" });
    await adminLogin({ email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
    const rows = await AuditLog.find({ action: "admin.login" }).sort({ at: 1 }).lean();
    expect(rows.map((r) => r.outcome)).toEqual(["failure", "success"]);
    expect(JSON.stringify(rows)).not.toContain("ghost@example.com");
  });
});
