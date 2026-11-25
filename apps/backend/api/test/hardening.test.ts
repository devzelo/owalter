import { describe, expect, it } from "vitest";
import { Hono } from "hono";
import { randomBytes } from "node:crypto";
import { createApp } from "../src/app.js";
import { sessionCookieOptions } from "../src/auth/session.js";
import { DEV_PRACTICE_INBOX, DEV_REVALIDATE_SECRET, loadEnv } from "../src/env.js";
import { clientIp } from "../src/lib/client-ip.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const WEB = "http://localhost:3000";
const ADMIN = "http://localhost:3001";

/** A complete, valid production environment (synthetic values). */
const PROD = {
  NODE_ENV: "production",
  MONGODB_URI: "mongodb+srv://user:pass@cluster.example.net/owalter",
  MFA_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
  HMAC_KEY: randomBytes(32).toString("base64"),
  DATA_ENCRYPTION_KEY: randomBytes(32).toString("base64"),
  MAIL_TRANSPORT: "ses",
  MAIL_FROM: "no-reply@example.com",
  TRUST_PROXY_HOPS: "1",
};

describe("environment", () => {
  it("accepts a complete production configuration", () => {
    expect(loadEnv(PROD).NODE_ENV).toBe("production");
  });

  it("won't run development defaults on Cloud Run", () => {
    expect(() => loadEnv({ K_SERVICE: "owalter-api" })).toThrow(/K_SERVICE/);
  });

  it("won't connect to a real database without an explicit NODE_ENV", () => {
    expect(() => loadEnv({ MONGODB_URI: "mongodb+srv://x.example.net/owalter" })).toThrow(/NODE_ENV/);
  });

  it("requires TLS to the production database", () => {
    expect(() => loadEnv({ ...PROD, MONGODB_URI: "mongodb://10.0.0.5/owalter" })).toThrow(/TLS/);
    expect(loadEnv({ ...PROD, MONGODB_URI: "mongodb://10.0.0.5/owalter?tls=true" }).NODE_ENV).toBe("production");
    for (const uri of [
      "mongodb+srv://x.example.net/owalter?tls=false",
      "mongodb+srv://x.example.net/owalter?retryWrites=true&TLS=false",
      "mongodb+srv://x.example.net/owalter?tlsInsecure=true",
      "mongodb://10.0.0.5/owalter?tls=true&tlsAllowInvalidCertificates=true",
      "mongodb://10.0.0.5/owalter?tls=true&tlsAllowInvalidHostnames=true",
    ]) {
      expect(() => loadEnv({ ...PROD, MONGODB_URI: uri }), uri).toThrow(/TLS/);
    }
  });

  it("sends production mail through SES, or (a synthetic-data preview) a complete SMTP account", () => {
    expect(() => loadEnv({ ...PROD, MAIL_TRANSPORT: "console" })).toThrow(/MAIL_TRANSPORT/);
    expect(() => loadEnv({ ...PROD, MAIL_TRANSPORT: "smtp" })).toThrow(/MAIL_TRANSPORT/);
    expect(() => loadEnv({ ...PROD, MAIL_TRANSPORT: "smtp", SMTP_USER: "preview@example.com" })).toThrow(/MAIL_TRANSPORT/);
    const smtp = loadEnv({ ...PROD, MAIL_TRANSPORT: "smtp", SMTP_USER: "preview@example.com", SMTP_PASS: "synthetic-app-password" });
    expect(smtp).toMatchObject({ MAIL_TRANSPORT: "smtp", SMTP_HOST: "smtp.gmail.com", SMTP_PORT: 465 });
    // A preview with no email service, said so explicitly.
    expect(loadEnv({ ...PROD, MAIL_TRANSPORT: "console", PREVIEW_NO_EMAIL: "true" }).MAIL_TRANSPORT).toBe("console");
    expect(() => loadEnv({ ...PROD, MAIL_TRANSPORT: "console", PREVIEW_NO_EMAIL: "false" })).toThrow(/MAIL_TRANSPORT/);
  });

  it("requires the proxy hop count in production", () => {
    const { TRUST_PROXY_HOPS: _omit, ...rest } = PROD;
    expect(() => loadEnv(rest)).toThrow(/TRUST_PROXY_HOPS/);
  });

  it("refuses the public development keys in production", () => {
    expect(() => loadEnv({ ...PROD, HMAC_KEY: undefined })).toThrow(/HMAC_KEY/);
    expect(() => loadEnv({ ...PROD, HMAC_KEY: PROD.MFA_ENCRYPTION_KEY })).toThrow(/HMAC_KEY/);
    expect(() => loadEnv({ ...PROD, MFA_ENCRYPTION_KEY: undefined })).toThrow(/MFA_ENCRYPTION_KEY/);
    expect(() => loadEnv({ ...PROD, DATA_ENCRYPTION_KEY: undefined })).toThrow(/DATA_ENCRYPTION_KEY/);
    expect(() => loadEnv({ ...PROD, DATA_ENCRYPTION_KEY: PROD.HMAC_KEY })).toThrow(/DATA_ENCRYPTION_KEY/);
  });

  it("rejects the variables that were removed", () => {
    expect(() => loadEnv({ NODE_ENV: "test", TRUST_PROXY: "true" })).toThrow(/TRUST_PROXY_HOPS/);
    expect(() => loadEnv({ NODE_ENV: "test", COOKIE_DOMAIN: "example.com" })).toThrow(/COOKIE_DOMAIN/);
  });

  it("keeps account deletion closed in production until the retention rule is set", () => {
    expect(loadEnv(PROD).deletedAccountAppointments).toBeNull();
    expect(loadEnv({ ...PROD, DELETED_ACCOUNT_APPOINTMENTS: "delete" }).deletedAccountAppointments).toBe("delete");
    expect(loadEnv({ NODE_ENV: "test" }).deletedAccountAppointments).toBe("anonymise");
  });

  it("keeps patient-data functions off in production until authorized", () => {
    expect(loadEnv(PROD).patientDataEnabled).toBe(false);
    expect(loadEnv({ ...PROD, PATIENT_DATA_ENABLED: "true", PRACTICE_INBOX: "practice@example.com" }).patientDataEnabled).toBe(true);
    expect(loadEnv({ NODE_ENV: "test" }).patientDataEnabled).toBe(true);
  });

  it("won't open the website contact form in production with no one to tell", () => {
    expect(() => loadEnv({ ...PROD, PATIENT_DATA_ENABLED: "true" })).toThrow(/PRACTICE_INBOX/);
    expect(() => loadEnv({ ...PROD, PRACTICE_INBOX: "not-an-email" })).toThrow(/PRACTICE_INBOX/);
  });

  it("gives development a synthetic inbox, and nothing else one", () => {
    expect(loadEnv({ NODE_ENV: "development" }).PRACTICE_INBOX).toBe(DEV_PRACTICE_INBOX);
    expect(loadEnv({ NODE_ENV: "development", PRACTICE_INBOX: "team@example.com" }).PRACTICE_INBOX).toBe("team@example.com");
    expect(loadEnv({ NODE_ENV: "test" }).PRACTICE_INBOX).toBeUndefined();
    expect(loadEnv(PROD).PRACTICE_INBOX).toBeUndefined();
  });

  it("refreshes the local website in development, and refuses the public secret in production", () => {
    const dev = loadEnv({ NODE_ENV: "development", WEB_ORIGINS: "http://localhost:3100,http://127.0.0.1:3100" });
    expect(dev.WEB_REVALIDATE_URL).toBe("http://localhost:3100/api/revalidate");
    expect(dev.REVALIDATE_SECRET).toBe(DEV_REVALIDATE_SECRET);
    const own = { WEB_REVALIDATE_URL: "https://web.example.com/api/revalidate", REVALIDATE_SECRET: randomBytes(32).toString("hex") };
    expect(loadEnv({ NODE_ENV: "development", ...own }).REVALIDATE_SECRET).toBe(own.REVALIDATE_SECRET);
    expect(loadEnv({ NODE_ENV: "test" }).WEB_REVALIDATE_URL).toBeUndefined();
    expect(loadEnv(PROD).WEB_REVALIDATE_URL).toBeUndefined();
    expect(loadEnv({ ...PROD, ...own }).REVALIDATE_SECRET).toBe(own.REVALIDATE_SECRET);
    expect(() => loadEnv({ ...PROD, ...own, REVALIDATE_SECRET: DEV_REVALIDATE_SECRET })).toThrow(/REVALIDATE_SECRET/);
  });
});

describe("session cookies", () => {
  it("stay on the API host and are Secure in production", () => {
    const options = sessionCookieOptions(loadEnv(PROD), 12);
    expect(options).not.toHaveProperty("domain");
    expect(options).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  });
});

describe("client IP", () => {
  const ipOf = async (hops: number, forwardedFor?: string) => {
    const app = new Hono();
    app.get("/", (c) => c.text(clientIp(c, hops)));
    const res = await app.request("/", { headers: forwardedFor ? { "x-forwarded-for": forwardedFor } : {} });
    return res.text();
  };

  it("takes the address the trusted proxy saw, not what the client claims", async () => {
    expect(await ipOf(1, "6.6.6.6, 203.0.113.9")).toBe("203.0.113.9");
    expect(await ipOf(2, "6.6.6.6, 203.0.113.9, 35.191.0.1")).toBe("203.0.113.9");
  });

  it("ignores the header when no proxy is trusted", async () => {
    expect(await ipOf(0, "6.6.6.6")).toBe("unknown");
  });
});

describe("secret box", () => {
  it("opens values sealed with the previous key during a rotation", () => {
    const oldKey = randomBytes(32).toString("base64");
    const newKey = randomBytes(32).toString("base64");
    const sealed = createSecretBox(oldKey).seal("JBSWY3DPEHPK3PXP");
    const rotating = createSecretBox(newKey, oldKey);
    expect(rotating.open(sealed)).toBe("JBSWY3DPEHPK3PXP");
    expect(rotating.needsReseal(sealed)).toBe(true);
    expect(rotating.needsReseal(rotating.seal("x"))).toBe(false);
    expect(() => createSecretBox(newKey).open(sealed)).toThrow();
  });
});

describe("HTTP layer", () => {
  const app = createApp(loadEnv({ NODE_ENV: "test", WEB_ORIGINS: WEB, ADMIN_ORIGINS: ADMIN }));
  const call = (method: string, path: string, origin: string, body?: unknown) =>
    app.request(path, {
      method,
      headers: { origin, ...(body === undefined ? {} : { "content-type": "application/json" }) },
      body: body === undefined ? undefined : JSON.stringify(body),
    });

  it("closes every route by default, including ones that don't exist yet", async () => {
    for (const [method, path] of [
      ["GET", "/appointments"],
      ["POST", "/appointments"],
      ["GET", "/therapists"],
      ["GET", "/therapist/profile"],
      ["GET", "/auth/me"],
      ["GET", "/a/route/someone/adds/later"],
    ] as const) {
      expect((await call(method, path, WEB)).status, `${method} ${path}`).toBe(401);
    }
    expect((await call("GET", "/admin/users", ADMIN)).status).toBe(401);
  });

  it("leaves the sign-in and sign-up routes open", async () => {
    // An empty body reaches validation (400) instead of being turned away (401).
    for (const path of ["/auth/login", "/auth/signup", "/auth/signup/verify", "/auth/password/forgot"]) {
      expect((await call("POST", path, WEB, {})).status, path).toBe(400);
    }
    expect((await call("POST", "/auth/admin/login", ADMIN, {})).status).toBe(400);
  });

  it("accepts admin calls only from the admin site, and portal calls only from the public site", async () => {
    expect((await call("POST", "/auth/admin/login", WEB, {})).status).toBe(403);
    expect((await call("POST", "/auth/login", ADMIN, {})).status).toBe(403);
  });

  it("makes its own request ids, whatever the client sends", async () => {
    const res = await app.request("/health", { headers: { "x-request-id": "planted-id" } });
    const id = res.headers.get("x-request-id");
    expect(id).not.toBe("planted-id");
    expect(id).toMatch(/^[0-9a-f-]{36}$/);
  });

  it("answers CORS preflight only for the matching site", async () => {
    const preflight = (path: string, origin: string) =>
      app.request(path, { method: "OPTIONS", headers: { origin, "access-control-request-method": "GET" } });
    expect((await preflight("/admin/users", WEB)).headers.get("access-control-allow-origin")).toBeNull();
    expect((await preflight("/admin/users", ADMIN)).headers.get("access-control-allow-origin")).toBe(ADMIN);
    expect((await preflight("/appointments", ADMIN)).headers.get("access-control-allow-origin")).toBeNull();
    expect((await preflight("/appointments", WEB)).headers.get("access-control-allow-origin")).toBe(WEB);
  });
});
