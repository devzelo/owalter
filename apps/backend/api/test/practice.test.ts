import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { PRACTICE_DEFAULTS, apiErrorSchema, practiceDetailsResponseSchema, serviceAreaSentence, telHref, type PracticeDetails } from "@owalter/contracts";
import { AdminUser, AuditLog, RateLimit, SiteSetting, TherapistProfile, User, WebSession, connectDb, disconnectDb } from "@owalter/db";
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
const publicPractice = async () => practiceDetailsResponseSchema.parse(await (await send("GET", "/public/practice")).json());
const EDITED: PracticeDetails = {
  ...PRACTICE_DEFAULTS,
  hours: [
    { days: "Monday – Friday", time: "7:00 AM – 7:00 PM" },
    { days: "Saturday", time: "8:00 AM – 2:00 PM" },
  ],
  area: { ...PRACTICE_DEFAULTS.area, cities: ["Miami", "Weston"] },
  disciplines: ["Physical Therapy", "Occupational Therapy"],
};

beforeAll(async () => {
  memory = await startMemoryDb("test-practice");
  await connectDb(memory.uri("owalter-test-practice"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), SiteSetting.init(), User.init(), TherapistProfile.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), SiteSetting.deleteMany({}), User.deleteMany({}), TherapistProfile.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)![0];
});

afterEach(() => vi.restoreAllMocks());

describe("practice details (client feedback 2026-12-03, §1.3–1.10)", () => {
  it("shows the practice's new wording until something is saved", async () => {
    const { practice, updatedAt } = await publicPractice();
    expect(updatedAt).toBeNull();
    expect(practice).toEqual(PRACTICE_DEFAULTS);
    expect(practice.hoursShort).toBe("Mon–Sat 7 AM – 7 PM");
    expect(practice.disciplines).toEqual(["Physical Therapy"]);
    expect(serviceAreaSentence(practice.area)).toMatch(/^Concierge in-home physical therapy from Pinecrest to Parkland, including Coral Gables, .* Coral Springs and nearby communities\.$/);
    expect(telHref(practice.phone)).toBe("tel:+19546483977");
  });

  it("never holds a street address in its defaults", () => {
    const all = JSON.stringify(PRACTICE_DEFAULTS);
    expect(all).not.toMatch(/\d{2,5}\s+\w+\s+(Blvd|Boulevard|St|Street|Ave|Avenue|Rd|Road|Dr|Drive|Pkwy|Parkway|Suite)\b/i);
    expect(all).not.toMatch(/\b(clinic|office)\b/i);
  });

  it("admins save it whole: audited, and the website is told to refresh", async () => {
    const calls: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    });
    const res = await send("PUT", "/admin/practice", EDITED, admin);
    expect(res.status).toBe(200);
    await backgroundSettled();
    const { practice, updatedAt } = await publicPractice();
    expect(practice).toEqual(EDITED);
    expect(updatedAt).not.toBeNull();
    expect(calls).toEqual([{ tags: ["practice", "pages"] }]);
    expect(await AuditLog.countDocuments({ action: "admin.practice_update", outcome: "success" })).toBe(1);
  });

  it("refuses incomplete details, and anyone who isn't an admin", async () => {
    const bad = await send("PUT", "/admin/practice", { ...EDITED, hours: [], disciplines: [] }, admin);
    expect(bad.status).toBe(400);
    expect((await errorOf(bad)).code).toBe("invalid_input");
    expect((await send("PUT", "/admin/practice", EDITED)).status).toBe(401);
    expect((await send("GET", "/admin/practice")).status).toBe(401);
    expect((await publicPractice()).updatedAt).toBeNull();
  });

  it("keeps reading when a saved value predates a field", async () => {
    const { languages: _gone, ...older } = EDITED;
    await SiteSetting.create({ key: "practice", value: older });
    const { practice } = await publicPractice();
    expect(practice.languages).toBe(PRACTICE_DEFAULTS.languages);
    expect(practice.hours).toEqual(EDITED.hours);
  });

  describe("therapist sign-up offers only the disciplines the practice offers (1.10)", () => {
    const form = {
      role: "therapist",
      name: "Synthetic Therapist",
      email: "newdoc@example.com",
      phone: "(954) 555-0100",
      gender: "undisclosed",
      password: "New-Synthetic-Pass-1",
      acceptTerms: true,
      registrationNumber: "PT-SYN-1",
    };

    it("refuses one that's switched off, and accepts it once switched on", async () => {
      const off = await send("POST", "/auth/signup", { ...form, discipline: "Occupational Therapy" });
      expect(off.status).toBe(400);
      expect((await errorOf(off)).message).toMatch(/doesn't offer that discipline/);
      expect(await User.countDocuments({ email: form.email })).toBe(0);

      expect((await send("PUT", "/admin/practice", EDITED, admin)).status).toBe(200);
      expect((await send("POST", "/auth/signup", { ...form, discipline: "Occupational Therapy" })).status).toBe(200);
      await backgroundSettled();
      expect(await User.countDocuments({ email: form.email })).toBe(1);
    });

    it("accepts physical therapy by default", async () => {
      expect((await send("POST", "/auth/signup", { ...form, discipline: "Physical Therapy" })).status).toBe(200);
    });
  });
});
