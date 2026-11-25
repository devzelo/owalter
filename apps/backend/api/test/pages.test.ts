import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { SITE_PAGES, apiErrorSchema, checkPageText, fillPageText, pageTextResponseSchema, unknownTokens, type PageField } from "@owalter/contracts";
import { AdminUser, AuditLog, RateLimit, SiteSetting, WebSession, connectDb, disconnectDb } from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { backgroundSettled } from "../src/lib/background.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const REVALIDATE = { WEB_REVALIDATE_URL: "https://web.example.com/api/revalidate", REVALIDATE_SECRET: "synthetic-revalidate-secret-0123456789" };
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN, ...REVALIDATE });
const app = createApp(env, { mailer: { send: async () => undefined } });
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };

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
const publicText = async () => pageTextResponseSchema.parse(await (await send("GET", "/public/pages")).json()).pages;
const save = (page: string, fields: Record<string, string | null>, cookie = admin) => send("PUT", `/admin/pages/${page}`, { fields }, cookie);

beforeAll(async () => {
  memory = await startMemoryDb("test-pages");
  await connectDb(memory.uri("owalter-test-pages"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), SiteSetting.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), SiteSetting.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)![0];
});

afterEach(() => vi.restoreAllMocks());

describe("the page text registry (plan §7.1)", () => {
  it("has originals that fit their fields and use only known placeholders", () => {
    for (const [page, { fields }] of Object.entries(SITE_PAGES)) {
      for (const [key, field] of Object.entries(fields as Record<string, PageField>)) {
        expect(unknownTokens(field.original), `${page} ${key}`).toEqual([]);
        expect(field.original.length, `${page} ${key}`).toBeLessThanOrEqual(field.max);
      }
    }
  });

  it("fills placeholders, and leaves unknown ones visible", () => {
    expect(fillPageText(SITE_PAGES.about.fields["hero.title"].original, { practitioner: "Dr. Synthetic" })).toBe("Dr. Synthetic,");
    expect(fillPageText("{articles} articles, {nope}", { articles: 43 })).toBe("43 articles, {nope}");
  });
});

describe("page text in the admin portal (plan §7.1, §7.3)", () => {
  it("stores only changes; the original or null puts a field back", async () => {
    expect(await publicText()).toEqual({});
    const calls: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    });

    expect((await save("about", { "hero.title": "  Synthetic heading,  ", "hero.body": "Synthetic intro for {areas}." })).status).toBe(200);
    expect(await publicText()).toEqual({ about: { "hero.title": "Synthetic heading,", "hero.body": "Synthetic intro for {areas}." } });

    await save("about", { "hero.title": SITE_PAGES.about.fields["hero.title"].original, "hero.body": null });
    expect(await publicText()).toEqual({});
    await backgroundSettled();
    expect(calls).toEqual([{ tags: ["pages"] }, { tags: ["pages"] }]);
    expect(await AuditLog.countDocuments({ action: "admin.page_text_update", targetId: "about" })).toBe(2);
  });

  it("keeps every admin's change when saves arrive at the same moment (QA DB12)", async () => {
    vi.spyOn(globalThis, "fetch").mockResolvedValue(new Response(null, { status: 200 }));
    const results = await Promise.all([
      save("about", { "hero.title": "Synthetic about heading" }),
      save("contact", { "hero.title": "Synthetic contact heading" }),
      save("about", { "hero.body": "$Synthetic intro that starts with a dollar sign." }),
    ]);
    expect(results.map((r) => r.status)).toEqual([200, 200, 200]);
    expect(await publicText()).toEqual({
      about: { "hero.title": "Synthetic about heading", "hero.body": "$Synthetic intro that starts with a dollar sign." },
      contact: { "hero.title": "Synthetic contact heading" },
    });
    await backgroundSettled();
  });

  it("checks what's saved", async () => {
    for (const [fields, message] of [
      [{ "hero.nothing": "Synthetic" }, "no such text"],
      [{ "hero.title": "x".repeat(81) }, "80 characters"],
      [{ "hero.body": "Synthetic {unknown}" }, "Unknown placeholder: {unknown}"],
      [{ "hero.title": "   " }, "put back the original"],
    ] as const) {
      const res = await save("about", fields);
      expect(res.status, JSON.stringify(fields)).toBe(400);
      expect((await errorOf(res)).message).toContain(message);
    }
    expect(checkPageText("contact", { "seo.description": "Call {practitioner} on weekdays, {hours}." })).toEqual({});
    expect((await save("no-such-page", { "hero.title": "Synthetic" })).status).toBe(404);
  });

  it("is for admins only", async () => {
    expect((await send("GET", "/admin/pages")).status).toBe(401);
    expect((await save("about", { "hero.title": "Synthetic" }, "")).status).toBe(401);
  });
});
