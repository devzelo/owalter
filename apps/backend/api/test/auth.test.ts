import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { Hono } from "hono";
import { apiErrorSchema, authResponseSchema } from "@owalter/contracts";
import {
  AuditLog,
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
import { LOGIN_LIMITS } from "../src/auth/routes.js";
import { loadSession, requireRole } from "../src/auth/middleware.js";
import type { AppEnv } from "../src/types.js";

const ORIGIN = "http://localhost:3000";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN });
const app = createApp(env);

// Synthetic test accounts only (BAA §9.1).
const PATIENT = { email: "pat@example.com", password: "Patient-Pass-1", name: "Pat Synthetic" };
const THERAPIST = { email: "doc@example.com", password: "Doctor-Pass-1", name: "Dr. Synthetic" };
const REJECTED = { email: "gone@example.com", password: "Gone-Pass-1", name: "Rejected Synthetic" };

let memory: Awaited<ReturnType<typeof startMemoryDb>>;

beforeAll(async () => {
  memory = await startMemoryDb("test-auth");
  await connectDb(memory.uri("owalter-test"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), User.init()]);
  await User.create([
    { ...PATIENT, password: await hashPassword(PATIENT.password), userType: "patient", status: "approved", isVerified: true },
    { ...THERAPIST, password: await hashPassword(THERAPIST.password), userType: "doctor", status: "approved", isVerified: true },
    { ...REJECTED, password: await hashPassword(REJECTED.password), userType: "patient", status: "rejected", isVerified: true },
  ]);
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({})]);
});

function login(body: Record<string, unknown>, origin = ORIGIN) {
  return app.request("/auth/login", {
    method: "POST",
    headers: { "content-type": "application/json", origin },
    body: JSON.stringify(body),
  });
}

function sessionCookie(res: Response) {
  const raw = res.headers.get("set-cookie") ?? "";
  const match = raw.match(/ow_session=([^;]+)/);
  return match ? `ow_session=${match[1]}` : null;
}

/** Parse with the shared contracts: typed, and proof the API honours them. */
const asAuth = async (res: Response) => authResponseSchema.parse(await res.json());
const asError = async (res: Response) => apiErrorSchema.parse(await res.json()).error;

const me = (cookie?: string | null) =>
  app.request("/auth/me", { headers: cookie ? { cookie } : {} });

describe("health", () => {
  it("reports ok when the database is connected", async () => {
    const res = await app.request("/health");
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "ok" });
    expect(res.headers.get("cache-control")).toBe("no-store");
  });
});

describe("login", () => {
  it("signs a patient in with an httpOnly, SameSite=Lax session cookie", async () => {
    const res = await login({ email: "  PAT@example.com ", password: PATIENT.password });
    expect(res.status).toBe(200);
    const body = await asAuth(res);
    expect(body.user).toMatchObject({ email: PATIENT.email, name: PATIENT.name, role: "patient" });

    const setCookie = res.headers.get("set-cookie") ?? "";
    expect(setCookie).toMatch(/HttpOnly/i);
    expect(setCookie).toMatch(/SameSite=Lax/i);

    const meRes = await me(sessionCookie(res));
    expect(meRes.status).toBe(200);
    expect((await asAuth(meRes)).user.email).toBe(PATIENT.email);
  });

  it("stores only a hash of the session token", async () => {
    const res = await login({ email: PATIENT.email, password: PATIENT.password });
    const token = sessionCookie(res)!.split("=")[1]!;
    const stored = await WebSession.findOne({}).lean();
    expect(stored?.tokenHash).toBeDefined();
    expect(stored?.tokenHash).not.toContain(token);
  });

  it("maps the stored 'doctor' user type to the therapist role", async () => {
    const res = await login({ email: THERAPIST.email, password: THERAPIST.password, portal: "therapist" });
    expect(res.status).toBe(200);
    expect((await asAuth(res)).user.role).toBe("therapist");
  });

  it("gives the same answer for a wrong password and an unknown email", async () => {
    const wrong = await login({ email: PATIENT.email, password: "nope" });
    const unknown = await login({ email: "nobody@example.com", password: "nope" });
    expect(wrong.status).toBe(401);
    expect(unknown.status).toBe(401);
    expect(await wrong.json()).toEqual(await unknown.json());
  });

  it("never stores an unknown email in the audit log", async () => {
    await login({ email: "nobody@example.com", password: "nope" });
    const rows = await AuditLog.find({ action: "auth.login" }).lean();
    expect(rows).toHaveLength(1);
    expect(rows[0]!.outcome).toBe("failure");
    expect(JSON.stringify(rows[0])).not.toContain("nobody@example.com");
  });

  it("refuses the wrong portal tab without creating a session", async () => {
    const res = await login({ email: THERAPIST.email, password: THERAPIST.password, portal: "patient" });
    expect(res.status).toBe(403);
    expect((await asError(res)).code).toBe("wrong_portal");
    expect(sessionCookie(res)).toBeNull();
    expect(await WebSession.countDocuments()).toBe(0);
  });

  it("refuses rejected accounts", async () => {
    const res = await login({ email: REJECTED.email, password: REJECTED.password });
    expect(res.status).toBe(403);
    expect((await asError(res)).code).toBe("account_disabled");
  });

  it("validates input", async () => {
    const res = await login({ email: "not-an-email", password: "x" });
    expect(res.status).toBe(400);
    expect(await asError(res)).toEqual({
      code: "invalid_input",
      message: "Enter a valid email address",
    });
  });

  it(`locks an account+IP after ${LOGIN_LIMITS.perAccountIp} failures, even for the right password`, async () => {
    for (let i = 0; i < LOGIN_LIMITS.perAccountIp; i++) {
      expect((await login({ email: PATIENT.email, password: "wrong" })).status).toBe(401);
    }
    const res = await login({ email: PATIENT.email, password: PATIENT.password });
    expect(res.status).toBe(429);
    expect((await asError(res)).code).toBe("rate_limited");
  });

  it("can't be raced past the limit with parallel guesses", async () => {
    const results = await Promise.all(
      Array.from({ length: 12 }, () => login({ email: PATIENT.email, password: "wrong" })),
    );
    const statuses = results.map((r) => r.status);
    expect(statuses.filter((s) => s === 401)).toHaveLength(LOGIN_LIMITS.perAccountIp);
    expect(statuses.filter((s) => s === 429)).toHaveLength(12 - LOGIN_LIMITS.perAccountIp);
  });

  it("writes one audit row per flood, not one per refused request", async () => {
    for (let i = 0; i < LOGIN_LIMITS.perAccountIp + 4; i++) await login({ email: PATIENT.email, password: "wrong" });
    expect(await AuditLog.countDocuments({ action: "auth.login", outcome: "failure" })).toBe(LOGIN_LIMITS.perAccountIp);
    expect(await AuditLog.countDocuments({ action: "auth.login", outcome: "denied" })).toBe(1);
  });

  it("doesn't count successful sign-ins against the limits", async () => {
    for (let i = 0; i < LOGIN_LIMITS.perAccountIp + 2; i++) {
      expect((await login({ email: PATIENT.email, password: PATIENT.password })).status).toBe(200);
    }
  });

  it("answers an unconfirmed account exactly like a wrong password", async () => {
    await User.create({
      name: "Unconfirmed Synthetic",
      email: "unconfirmed@example.com",
      password: await hashPassword("Unconfirmed-Pass-1"),
      userType: "patient",
      status: "pending",
      isVerified: false,
    });
    try {
      const rightPassword = await login({ email: "unconfirmed@example.com", password: "Unconfirmed-Pass-1" });
      const wrongPassword = await login({ email: PATIENT.email, password: "nope" });
      expect(rightPassword.status).toBe(401);
      expect(await rightPassword.json()).toEqual(await wrongPassword.json());
      expect(sessionCookie(rightPassword)).toBeNull();
    } finally {
      await User.deleteOne({ email: "unconfirmed@example.com" });
    }
  });

  it("blocks state-changing requests from origins that aren't allowed", async () => {
    const res = await login({ email: PATIENT.email, password: PATIENT.password }, "https://evil.example");
    expect(res.status).toBe(403);
    expect((await asError(res)).code).toBe("origin_not_allowed");
  });

  it("writes a success audit entry with the user id", async () => {
    const res = await login({ email: PATIENT.email, password: PATIENT.password });
    const { user } = await asAuth(res);
    const row = await AuditLog.findOne({ action: "auth.login", outcome: "success" }).lean();
    expect(row?.actorId).toBe(user.id);
    expect(row?.actorRole).toBe("patient");
  });
});

describe("login limits across addresses", () => {
  // Behind one trusted proxy, so each request can come from its own address.
  const proxied = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, TRUST_PROXY_HOPS: "1" }));
  const loginFrom = (ip: string, password: string) =>
    proxied.request("/auth/login", {
      method: "POST",
      headers: { "content-type": "application/json", origin: ORIGIN, "x-forwarded-for": ip },
      body: JSON.stringify({ email: PATIENT.email, password }),
    });

  it("won't let one address lock the owner out from everywhere", async () => {
    // Long past its own limit of 5, one address keeps going…
    for (let i = 0; i < LOGIN_LIMITS.perAccount + 10; i++) await loginFrom("198.51.100.66", "wrong");
    // …but only its first 5 count against the account, so the owner gets in from elsewhere.
    expect((await loginFrom("198.51.100.7", PATIENT.password)).status).toBe(200);
  });

  it(`stops guessing spread over many IPs after ${LOGIN_LIMITS.perAccount} failures`, async () => {
    for (let i = 0; i < LOGIN_LIMITS.perAccount; i++) {
      expect((await loginFrom(`198.51.100.${i + 1}`, "wrong")).status).toBe(401);
    }
    expect((await loginFrom("198.51.100.200", PATIENT.password)).status).toBe(429);
  });
});

describe("sessions", () => {
  it("rejects /auth/me without a session", async () => {
    const res = await me();
    expect(res.status).toBe(401);
    expect((await asError(res)).code).toBe("unauthenticated");
  });

  it("revokes the session on logout", async () => {
    const cookie = sessionCookie(await login({ email: PATIENT.email, password: PATIENT.password }));
    const out = await app.request("/auth/logout", {
      method: "POST",
      headers: { cookie: cookie!, origin: ORIGIN },
    });
    expect(out.status).toBe(204);
    expect((await me(cookie)).status).toBe(401);
    expect(await AuditLog.countDocuments({ action: "auth.logout" })).toBe(1);
  });

  it(`expires after ${env.SESSION_IDLE_MINUTES} idle minutes`, async () => {
    const cookie = sessionCookie(await login({ email: PATIENT.email, password: PATIENT.password }));
    const idle = new Date(Date.now() - (env.SESSION_IDLE_MINUTES + 1) * 60_000);
    await WebSession.updateMany({}, { $set: { lastSeenAt: idle } });
    expect((await me(cookie)).status).toBe(401);
    expect(await WebSession.countDocuments()).toBe(0);
  });

  it("ends the session when the account is rejected", async () => {
    const cookie = sessionCookie(await login({ email: PATIENT.email, password: PATIENT.password }));
    await User.updateOne({ email: PATIENT.email }, { $set: { status: "rejected" } });
    try {
      expect((await me(cookie)).status).toBe(401);
    } finally {
      await User.updateOne({ email: PATIENT.email }, { $set: { status: "approved" } });
    }
  });
});

describe("requireRole", () => {
  const guarded = new Hono<AppEnv>();
  guarded.use("*", async (c, next) => {
    c.set("ip", "test");
    await next();
  });
  guarded.use("*", loadSession(env));
  guarded.get("/therapist-only", requireRole("therapist"), (c) => c.json({ ok: true }));
  guarded.onError((err, c) => c.json({ status: (err as { status?: number }).status ?? 500 }));

  it("lets the right role through and audits a denial for the wrong one", async () => {
    const doc = sessionCookie(await login({ email: THERAPIST.email, password: THERAPIST.password }));
    const pat = sessionCookie(await login({ email: PATIENT.email, password: PATIENT.password }));

    const allowed = await guarded.request("/therapist-only", { headers: { cookie: doc! } });
    expect(await allowed.json()).toEqual({ ok: true });

    const denied = await guarded.request("/therapist-only", { headers: { cookie: pat! } });
    expect(await denied.json()).toEqual({ status: 403 });
    expect(await AuditLog.countDocuments({ action: "access.denied", outcome: "denied" })).toBe(1);
  });
});
