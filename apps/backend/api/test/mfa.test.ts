import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { randomBytes } from "node:crypto";
import {
  AUDIT_PAGE,
  adminUserResponseSchema,
  adminUsersResponseSchema,
  apiErrorSchema,
  auditExportResponseSchema,
  auditResponseSchema,
  mfaSetupResponseSchema,
  mfaStatusResponseSchema,
} from "@owalter/contracts";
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
import { createAdminAccount, resealAuthenticatorSecrets } from "../src/admin/accounts.js";
import { LOGIN_LIMITS } from "../src/auth/routes.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import type { MailMessage } from "../src/lib/mailer.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const WEB = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: WEB, ADMIN_ORIGINS: ADMIN_ORIGIN });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const box = createSecretBox(env.MFA_ENCRYPTION_KEY);

// Synthetic accounts only (BAA §9.1).
const DOC = { email: "mfa.doc@example.com", password: "Mfa-Therapist-Pass-1" };
const PATIENT = { email: "mfa.patient@example.com", password: "Mfa-Patient-Pass-1" };
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let docId: string;

const send = (path: string, body?: unknown, cookie?: string, method = "POST", headers: Record<string, string> = {}) =>
  app.request(path, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(path) ? ADMIN_ORIGIN : WEB,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
      ...headers,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name = "ow_session") => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : null;
};
const settle = () => new Promise((r) => setTimeout(r, 10));

async function signIn(extra: Record<string, unknown> = {}) {
  return send("/auth/login", { email: DOC.email, password: DOC.password, ...extra });
}
async function session() {
  const res = await signIn();
  expect(res.status).toBe(200);
  return cookieFrom(res)!;
}
/** Each code works once; tests that need several in one 30-second step clear the record of used steps. */
const freshStep = () => User.updateOne({ email: DOC.email }, { $set: { totpLastStep: 0 } });

/** Sets up and turns on two-step sign-in; returns the secret. */
async function enable(cookie: string) {
  const setup = mfaSetupResponseSchema.parse(await (await send("/auth/mfa/setup", undefined, cookie)).json());
  const res = await send("/auth/mfa/enable", { password: DOC.password, code: totp(setup.secret) }, cookie);
  expect(res.status).toBe(200);
  await freshStep();
  return setup.secret;
}

async function adminCookie() {
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  return cookieFrom(res, "ow_admin_session")!;
}

beforeAll(async () => {
  memory = await startMemoryDb("test-mfa");
  await connectDb(memory.uri("owalter-test-mfa"));
  await Promise.all([AuditLog, RateLimit, WebSession, OneTimeCode, User, AdminUser].map((m) => m.init()));
  const doc = await User.create({ ...DOC, name: "Dr. Mfa", password: await hashPassword(DOC.password), userType: "doctor", status: "approved", isVerified: true });
  docId = String(doc._id);
  await User.create({ ...PATIENT, name: "Pat Mfa", password: await hashPassword(PATIENT.password), userType: "patient", status: "approved", isVerified: true });
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), OneTimeCode.deleteMany({})]);
  await User.updateMany({}, { $unset: { mfaEnabledAt: 1, totpSecretEnc: 1, totpLastStep: 1, totpPendingEnc: 1 } });
});

describe("two-step sign-in for therapists", () => {
  it("does nothing until a code from the app confirms the setup", async () => {
    const cookie = await session();
    expect(mfaStatusResponseSchema.parse(await (await send("/auth/mfa", undefined, cookie, "GET")).json())).toEqual({ enabled: false });
    const setup = mfaSetupResponseSchema.parse(await (await send("/auth/mfa/setup", undefined, cookie)).json());
    expect(setup.otpauthUri).toContain(`secret=${setup.secret}`);
    // Not on yet: signing in still needs only the password.
    expect((await signIn()).status).toBe(200);
    const stored = await User.findById(docId).select("+totpPendingEnc").lean();
    expect(stored?.totpPendingEnc).not.toContain(setup.secret);
  });

  it("turns on with the password and a code, and emails a notice", async () => {
    const cookie = await session();
    await enable(cookie);
    expect(mfaStatusResponseSchema.parse(await (await send("/auth/mfa", undefined, cookie, "GET")).json())).toEqual({ enabled: true });
    await settle();
    expect(outbox.at(-1)).toMatchObject({ to: DOC.email, subject: expect.stringContaining("is on") });
  });

  it("won't turn on with the wrong password, so a borrowed session can't lock the owner out", async () => {
    const cookie = await session();
    const setup = mfaSetupResponseSchema.parse(await (await send("/auth/mfa/setup", undefined, cookie)).json());
    const res = await send("/auth/mfa/enable", { password: "Not-The-Password-1", code: totp(setup.secret) }, cookie);
    expect(await errorOf(res)).toMatchObject({ code: "invalid_code" });
    expect((await User.findById(docId).lean())?.mfaEnabledAt).toBeFalsy();
  });

  it("then asks for the code at sign-in, refuses a wrong or reused one, and accepts the right one", async () => {
    const secret = await enable(await session());

    const noCode = await signIn();
    expect(await errorOf(noCode)).toMatchObject({ code: "mfa_required" });
    expect(cookieFrom(noCode)).toBeNull();

    const right = totp(secret);
    const wrong = right === "000000" ? "111111" : "000000";
    expect(await errorOf(await signIn({ code: wrong }))).toMatchObject({ code: "invalid_code" });

    const ok = await signIn({ code: right });
    expect(ok.status).toBe(200);
    expect(cookieFrom(ok)).not.toBeNull();
    expect(await errorOf(await signIn({ code: right }))).toMatchObject({ code: "invalid_code" });
  });

  it("still gives a wrong password the plain refusal, without asking for a code", async () => {
    await enable(await session());
    const res = await send("/auth/login", { email: DOC.email, password: "Wrong-Password-1" });
    expect(await errorOf(res)).toMatchObject({ code: "invalid_credentials" });
  });

  it(`stops code guessing after ${LOGIN_LIMITS.codeFailuresPerAccount} wrong codes, from any IP`, async () => {
    const secret = await enable(await session());
    const proxied = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: WEB, TRUST_PROXY_HOPS: "1" }));
    const from = (ip: string, body: Record<string, unknown>) =>
      proxied.request("/auth/login", {
        method: "POST",
        headers: { origin: WEB, "content-type": "application/json", "x-forwarded-for": ip },
        body: JSON.stringify({ email: DOC.email, ...body }),
      });
    const right = totp(secret);
    const wrong = right === "000000" ? "111111" : "000000";
    for (let i = 0; i < LOGIN_LIMITS.codeFailuresPerAccount; i++) {
      expect((await from(`198.51.100.${i + 1}`, { password: DOC.password, code: wrong })).status).toBe(401);
    }
    expect((await from("198.51.100.99", { password: DOC.password, code: right })).status).toBe(429);
    // A wrong password is refused the same way, so the limit says nothing about the password.
    expect((await from("198.51.100.98", { password: "Wrong-Password-1", code: right })).status).toBe(429);
  });

  it("turns off only with the password and a current code", async () => {
    const cookie = await session();
    const secret = await enable(cookie);
    expect(await errorOf(await send("/auth/mfa/disable", { password: "Wrong-Password-1", code: totp(secret) }, cookie))).toMatchObject({
      code: "invalid_code",
    });
    expect((await send("/auth/mfa/disable", { password: DOC.password, code: totp(secret) }, cookie)).status).toBe(200);
    expect((await signIn()).status).toBe(200);
    await settle();
    expect(outbox.at(-1)?.subject).toContain("is off");
  });

  it("is for patients too (plan §6.1), and needs a session", async () => {
    const patient = cookieFrom(await send("/auth/login", PATIENT))!;
    const setup = mfaSetupResponseSchema.parse(await (await send("/auth/mfa/setup", undefined, patient)).json());
    expect((await send("/auth/mfa/enable", { password: PATIENT.password, code: totp(setup.secret) }, patient)).status).toBe(200);
    await User.updateOne({ email: PATIENT.email }, { $set: { totpLastStep: 0 } });
    expect((await errorOf(await send("/auth/login", PATIENT))).code).toBe("mfa_required");
    expect((await send("/auth/login", { ...PATIENT, code: totp(setup.secret) })).status).toBe(200);
    expect((await send("/auth/mfa/setup")).status).toBe(401);
  });

  it("keeps working through an encryption-key rotation", async () => {
    const secret = await enable(await session());
    const newKey = randomBytes(32).toString("base64");
    expect(await resealAuthenticatorSecrets(createSecretBox(newKey, env.MFA_ENCRYPTION_KEY))).toBe(2); // the admin's and the therapist's
    try {
      const rotated = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: WEB, MFA_ENCRYPTION_KEY: newKey }));
      const res = await rotated.request("/auth/login", {
        method: "POST",
        headers: { origin: WEB, "content-type": "application/json" },
        body: JSON.stringify({ ...DOC, code: totp(secret) }),
      });
      expect(res.status).toBe(200);
    } finally {
      await resealAuthenticatorSecrets(createSecretBox(env.MFA_ENCRYPTION_KEY, newKey));
    }
  });
});

describe("audit log for the practice", () => {
  const getAs = (path: string, cookie: string) => send(path, undefined, cookie, "GET");

  it("lists events newest first, filters them, and pages back without gaps", async () => {
    await AuditLog.insertMany(
      Array.from({ length: AUDIT_PAGE + 5 }, (_, i) => ({
        at: new Date(Date.now() - (i + 1) * 60_000),
        action: i % 2 ? "auth.login" : "appointment.list",
        outcome: "success",
        actorId: docId,
      })),
    );
    const admin = await adminCookie();
    const first = auditResponseSchema.parse(await (await getAs(`/admin/audit?actorId=${docId}`, admin)).json());
    expect(first.entries).toHaveLength(AUDIT_PAGE);
    const times = first.entries.map((e) => e.at);
    expect(times).toEqual([...times].sort().reverse());
    const rest = auditResponseSchema.parse(await (await getAs(`/admin/audit?actorId=${docId}&before=${first.olderCursor}`, admin)).json());
    expect(rest.entries).toHaveLength(5);
    expect(rest.olderCursor).toBeNull();

    const logins = auditResponseSchema.parse(await (await getAs(`/admin/audit?action=auth.login&actorId=${docId}`, admin)).json());
    expect(logins.entries.every((e) => e.action === "auth.login")).toBe(true);
    // A trailing dot means "everything under": the admin's own sign-in and this viewing are admin.* events.
    const adminEvents = auditResponseSchema.parse(await (await getAs("/admin/audit?action=admin.", admin)).json());
    expect(adminEvents.entries.map((e) => e.action)).toEqual(expect.arrayContaining(["admin.login", "admin.audit_view"]));
  });

  it("exports a period, and records who exported it", async () => {
    const admin = await adminCookie();
    const from = new Date(Date.now() - 86_400_000).toISOString();
    const to = new Date(Date.now() + 60_000).toISOString();
    const res = await getAs(`/admin/audit/export?from=${from}&to=${to}`, admin);
    const body = auditExportResponseSchema.parse(await res.json());
    expect(body.truncated).toBe(false);
    expect(body.entries.some((e) => e.action === "admin.login")).toBe(true);
    expect(await AuditLog.countDocuments({ action: "admin.audit_export" })).toBe(1);
    // A period is required, and must run forwards.
    expect((await getAs("/admin/audit/export", admin)).status).toBe(400);
    expect((await getAs(`/admin/audit/export?from=${to}&to=${from}`, admin)).status).toBe(400);
  });

  it("is for admins only", async () => {
    const doc = await session();
    expect((await getAs("/admin/audit", doc)).status).toBe(401);
  });
});

describe("admin help for someone locked out", () => {
  it("shows who has two-step sign-in, and can remove a lost authenticator", async () => {
    const doc = await session();
    await enable(doc);
    const admin = await adminCookie();
    const list = adminUsersResponseSchema.parse(await (await send("/admin/users?role=therapist", undefined, admin, "GET")).json());
    expect(list.users.find((u) => u.email === DOC.email)?.mfaEnabled).toBe(true);

    outbox.length = 0;
    const res = await send(`/admin/users/${docId}/mfa-reset`, undefined, admin);
    expect(adminUserResponseSchema.parse(await res.json()).user.mfaEnabled).toBe(false);
    // Signed out everywhere, told by email, and back to password-only sign-in.
    expect((await send("/auth/me", undefined, doc, "GET")).status).toBe(401);
    await settle();
    expect(outbox.at(-1)).toMatchObject({ to: DOC.email, subject: expect.stringContaining("authenticator was removed") });
    expect((await signIn()).status).toBe(200);
    expect(await AuditLog.countDocuments({ action: "admin.user_mfa_reset", targetId: docId })).toBe(1);

    expect(await errorOf(await send(`/admin/users/${docId}/mfa-reset`, undefined, admin))).toMatchObject({ code: "invalid_state" });
  });

  it("can email a password reset, which works like Forgot Password", async () => {
    const admin = await adminCookie();
    expect((await send(`/admin/users/${docId}/password-reset`, undefined, admin)).status).toBe(200);
    await settle();
    const code = outbox.at(-1)?.text.match(/\b(\d{6})\b/)?.[1];
    expect(outbox.at(-1)?.to).toBe(DOC.email);
    const reset = await send("/auth/password/reset", { email: DOC.email, code, password: "New-Therapist-Pass-2" });
    expect(reset.status).toBe(200);
    await User.updateOne({ _id: docId }, { $set: { password: await hashPassword(DOC.password) } });
  });

  it("can still send a reset after a stranger used up the person's own allowance", async () => {
    for (let i = 0; i < 4; i++) await send("/auth/password/forgot", { email: DOC.email });
    expect((await send("/auth/password/forgot", { email: DOC.email })).status).toBe(429);
    const admin = await adminCookie();
    expect((await send(`/admin/users/${docId}/password-reset`, undefined, admin)).status).toBe(200);
  });

  it("won't send a reset to a suspended account, and keeps these tools from portal users", async () => {
    await User.updateOne({ _id: docId }, { $set: { status: "suspended" } });
    try {
      const admin = await adminCookie();
      expect(await errorOf(await send(`/admin/users/${docId}/password-reset`, undefined, admin))).toMatchObject({ code: "invalid_state" });
    } finally {
      await User.updateOne({ _id: docId }, { $set: { status: "approved" } });
    }
    const doc = await session();
    expect((await send(`/admin/users/${docId}/mfa-reset`, undefined, doc)).status).toBe(401);
  });
});
