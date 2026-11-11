import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminFaqResponseSchema,
  adminFaqsResponseSchema,
  adminTestimonialResponseSchema,
  adminTestimonialsResponseSchema,
  apiErrorSchema,
  publicFaqsResponseSchema,
  publicTestimonialsResponseSchema,
} from "@owalter/contracts";
import { AdminUser, AuditLog, Faq, RateLimit, Testimonial, WebSession, connectDb, disconnectDb } from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { WEB_CONTENT_DIR, importSiteContent } from "../src/content/import-site-content.js";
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
const snapshot = <T>(file: string, key: string) => (JSON.parse(fs.readFileSync(path.join(WEB_CONTENT_DIR, file), "utf8")) as Record<string, T[]>)[key]!;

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

const REVIEW = { name: "Synthetic R.", quote: "Synthetic review: my shoulder moves freely again.", language: "en", published: true };
const QUESTION = { question: "Synthetic: do I need a referral?", answer: "Synthetic answer: call the practice and we'll tell you.", published: true };

const addReview = async (overrides: Record<string, unknown> = {}) => {
  const res = await send("POST", "/admin/testimonials", { ...REVIEW, ...overrides }, admin);
  expect(res.status).toBe(201);
  return adminTestimonialResponseSchema.parse(await res.json()).testimonial;
};
const addQuestion = async (overrides: Record<string, unknown> = {}) => {
  const res = await send("POST", "/admin/faqs", { ...QUESTION, ...overrides }, admin);
  expect(res.status).toBe(201);
  return adminFaqResponseSchema.parse(await res.json()).faq;
};
const publicReviews = async () => publicTestimonialsResponseSchema.parse(await (await send("GET", "/public/testimonials")).json()).testimonials;
const publicQuestions = async () => publicFaqsResponseSchema.parse(await (await send("GET", "/public/faqs")).json()).faqs;
const adminReviews = async () => adminTestimonialsResponseSchema.parse(await (await send("GET", "/admin/testimonials", undefined, admin)).json()).testimonials;

beforeAll(async () => {
  memory = await startMemoryDb("test-site-lists");
  await connectDb(memory.uri("owalter-test-site-lists"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), Testimonial.init(), Faq.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Testimonial.deleteMany({}), Faq.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)![0];
});

afterEach(() => vi.restoreAllMocks());

describe("importing the site's reviews and questions (plan §5.3 → §7)", () => {
  it("fills empty lists from the snapshots in order, and never again", async () => {
    const reviews = snapshot<{ name: string; quote: string; translation: string }>("testimonials.json", "testimonials");
    const questions = snapshot<{ question: string; answer: string }>("faqs.json", "faqs");
    expect(await importSiteContent()).toMatchObject({
      testimonials: { added: reviews.length, skipped: false, invalid: 0 },
      faqs: { added: questions.length, skipped: false, invalid: 0 },
    });
    expect(await publicReviews()).toEqual(reviews.map((r) => ({ ...r, language: "es" })));
    expect(await publicQuestions()).toEqual(questions);

    // An admin deletes one: running the import again doesn't bring it back.
    await Faq.deleteOne({ question: questions[0]!.question });
    expect((await importSiteContent()).faqs).toEqual({ added: 0, skipped: true, invalid: 0 });
    expect(await publicQuestions()).toHaveLength(questions.length - 1);
  });
});

describe("reviews and FAQs in the admin portal (plan §7.1)", () => {
  it("adds at the end, hides, edits, reorders and deletes, each audited", async () => {
    const first = await addReview();
    const second = await addReview({ name: "Synthetic S.", quote: "Synthetic review: excelente atención.", language: "es", translation: "Synthetic: excellent care." });
    const hidden = await addReview({ name: "Synthetic H.", published: false });
    expect((await publicReviews()).map((r) => r.name)).toEqual(["Synthetic R.", "Synthetic S."]);

    // Hide one, show the hidden one.
    await send("PUT", `/admin/testimonials/${first.id}`, { ...REVIEW, published: false }, admin);
    await send("PUT", `/admin/testimonials/${hidden.id}`, { ...REVIEW, name: "Synthetic H.", published: true }, admin);
    expect((await publicReviews()).map((r) => r.name)).toEqual(["Synthetic S.", "Synthetic H."]);

    const reordered = await send("PUT", "/admin/testimonials/order", { ids: [hidden.id, second.id, first.id] }, admin);
    expect(adminTestimonialsResponseSchema.parse(await reordered.json()).testimonials.map((r) => r.id)).toEqual([hidden.id, second.id, first.id]);
    expect((await publicReviews()).map((r) => r.name)).toEqual(["Synthetic H.", "Synthetic S."]);

    expect((await send("DELETE", `/admin/testimonials/${second.id}`, undefined, admin)).status).toBe(200);
    expect((await adminReviews()).map((r) => r.id)).toEqual([hidden.id, first.id]);
    expect((await send("PUT", `/admin/testimonials/${second.id}`, REVIEW, admin)).status).toBe(404);

    // A new one goes to the end, after the others.
    const last = await addReview({ name: "Synthetic L." });
    expect((await adminReviews()).map((r) => r.id)).toEqual([hidden.id, first.id, last.id]);

    const actions = (await AuditLog.find({ action: /^admin\.testimonial_/ }).lean()).map((a) => a.action).sort();
    expect(actions).toEqual(
      ["create", "create", "create", "create", "delete", "reorder", "update", "update"].map((v) => `admin.testimonial_${v}`).sort(),
    );
  });

  it("won't reorder from a stale list", async () => {
    const a = await addQuestion();
    const b = await addQuestion({ question: "Synthetic: how long is a session?" });
    const c = await addQuestion({ question: "Synthetic: do you visit homes?" });
    for (const ids of [[a.id, b.id], [a.id, b.id, b.id], [a.id, b.id, c.id, "0123456789abcdef01234567"]]) {
      const res = await send("PUT", "/admin/faqs/order", { ids }, admin);
      expect(res.status, JSON.stringify(ids)).toBe(409);
      expect((await errorOf(res)).message).toContain("Reload the page");
    }
    expect((await send("PUT", "/admin/faqs/order", { ids: ["not-an-id"] }, admin)).status).toBe(400);
    expect(adminFaqsResponseSchema.parse(await (await send("GET", "/admin/faqs", undefined, admin)).json()).faqs.map((f) => f.id)).toEqual([a.id, b.id, c.id]);
  });

  it("checks what's saved: a review not in English needs its translation", async () => {
    for (const bad of [{ name: "" }, { quote: "Short" }, { language: "fr" }, { language: "es" }, { language: "es", translation: "  " }]) {
      expect((await send("POST", "/admin/testimonials", { ...REVIEW, ...bad }, admin)).status, JSON.stringify(bad)).toBe(400);
    }
    // An English review keeps no "translation".
    expect((await addReview({ translation: "Synthetic stray text" })).translation).toBeNull();
    for (const bad of [{ question: "" }, { answer: "Too short" }, { published: "yes" }]) {
      expect((await send("POST", "/admin/faqs", { ...QUESTION, ...bad }, admin)).status, JSON.stringify(bad)).toBe(400);
    }
  });

  it("is for admins only", async () => {
    expect((await send("GET", "/admin/testimonials")).status).toBe(401);
    expect((await send("POST", "/admin/faqs", QUESTION)).status).toBe(401);
    expect((await send("PUT", "/admin/faqs/order", { ids: ["0123456789abcdef01234567"] })).status).toBe(401);
  });

  it("refreshes the website only when what it shows changes", async () => {
    const calls: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    });
    const hidden = await addQuestion({ published: false });
    await send("PUT", `/admin/faqs/${hidden.id}`, { ...QUESTION, answer: "Synthetic answer, edited while hidden." , published: false }, admin);
    await backgroundSettled();
    expect(calls).toEqual([]);

    await send("PUT", `/admin/faqs/${hidden.id}`, QUESTION, admin);
    await addReview();
    await backgroundSettled();
    expect(calls).toEqual([{ tags: ["faqs"] }, { tags: ["testimonials"] }]);
  });
});
