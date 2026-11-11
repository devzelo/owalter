import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminArticleResponseSchema,
  adminArticlesResponseSchema,
  apiErrorSchema,
  articleBlocksToText,
  articleTextToBlocks,
  publicArticleResponseSchema,
  publicArticlesResponseSchema,
  type ArticleBlock,
} from "@owalter/contracts";
import { AdminUser, Article, AuditLog, RateLimit, WebSession, connectDb, disconnectDb } from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { MIGRATED_ARTICLES_DIR, importArticles } from "../src/content/import-articles.js";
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
const MIGRATED = fs.readdirSync(MIGRATED_ARTICLES_DIR).filter((f) => f.endsWith(".json") && f !== "index.json");

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
let admin = "";

const send = (method: string, path: string, body?: unknown, cookie?: string) =>
  app.request(path, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(path) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const DRAFT = {
  title: "Synthetic: why your knee clicks on the stairs",
  slug: "synthetic-why-your-knee-clicks",
  excerpt: "Synthetic excerpt: a click without pain is usually nothing to worry about. Here's when it is.",
  category: "Knee",
  author: "Dr. Orlando Walters",
  body: [
    { type: "p", text: "Synthetic paragraph about knees." },
    { type: "h2", text: "When to call" },
  ],
};
const create = async (overrides: Record<string, unknown> = {}) => {
  const res = await send("POST", "/admin/articles", { ...DRAFT, ...overrides }, admin);
  expect(res.status).toBe(201);
  return adminArticleResponseSchema.parse(await res.json()).article;
};
const publicList = async () => publicArticlesResponseSchema.parse(await (await send("GET", "/public/articles")).json()).articles;

beforeAll(async () => {
  memory = await startMemoryDb("test-articles");
  await connectDb(memory.uri("owalter-test-articles"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), Article.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Article.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)![0];
});

afterEach(() => vi.restoreAllMocks());

describe("importing the migrated blog (plan §5.3 → §7)", () => {
  it("brings in all 43 articles, published on their dates, and never overwrites", async () => {
    expect(MIGRATED).toHaveLength(43);
    expect(await importArticles()).toEqual({ added: 43, skipped: 0, invalid: [] });
    const list = await publicList();
    expect(list).toHaveLength(43);
    const index = JSON.parse(fs.readFileSync(path.join(MIGRATED_ARTICLES_DIR, "index.json"), "utf8")) as { slug: string; isoDate: string }[];
    expect(list.map((a) => [a.slug, a.isoDate])).toEqual(index.map((a) => [a.slug, a.isoDate]));

    await Article.updateOne({ slug: index[0]!.slug }, { $set: { title: "Edited in the admin portal" } });
    expect(await importArticles()).toEqual({ added: 0, skipped: 43, invalid: [] });
    expect((await Article.findOne({ slug: index[0]!.slug }).lean())?.title).toBe("Edited in the admin portal");
  });

  it("keeps every migrated body exactly through the editor's text form", () => {
    for (const file of MIGRATED) {
      const { body } = JSON.parse(fs.readFileSync(path.join(MIGRATED_ARTICLES_DIR, file), "utf8")) as { body: ArticleBlock[] };
      expect(articleTextToBlocks(articleBlocksToText(body)), file).toEqual(body);
    }
  });
});

describe("the public blog (plan §7.3)", () => {
  it("shows only what's published, and never a draft or a scheduled article", async () => {
    const draft = await create();
    const later = await create({ slug: "synthetic-later", title: "Synthetic: published later" });
    await send("POST", `/admin/articles/${later.id}/publish`, { publishAt: new Date(Date.now() + 86_400_000).toISOString() }, admin);
    const live = await create({ slug: "synthetic-live", title: "Synthetic: live now" });
    await send("POST", `/admin/articles/${live.id}/publish`, {}, admin);

    expect((await publicList()).map((a) => a.slug)).toEqual(["synthetic-live"]);
    const one = publicArticleResponseSchema.parse(await (await send("GET", "/public/articles/synthetic-live")).json()).article;
    expect(one.body).toEqual(DRAFT.body);
    for (const slug of [draft.slug, later.slug, "nothing-here"]) expect((await send("GET", `/public/articles/${slug}`)).status).toBe(404);
  });
});

describe("the blog in the admin portal (plan §7.1)", () => {
  it("drafts, publishes, schedules and unpublishes, each audited", async () => {
    const draft = await create();
    expect(draft).toMatchObject({ status: "draft", publishAt: null, readingMinutes: 1 });

    const published = adminArticleResponseSchema.parse(await (await send("POST", `/admin/articles/${draft.id}/publish`, {}, admin)).json()).article;
    expect(published.status).toBe("published");
    const scheduled = adminArticleResponseSchema.parse(
      await (await send("POST", `/admin/articles/${draft.id}/publish`, { publishAt: new Date(Date.now() + 3_600_000).toISOString() }, admin)).json(),
    ).article;
    expect(scheduled.status).toBe("scheduled");
    const back = adminArticleResponseSchema.parse(await (await send("POST", `/admin/articles/${draft.id}/unpublish`, undefined, admin)).json()).article;
    expect(back).toMatchObject({ status: "draft", publishAt: null });

    const list = adminArticlesResponseSchema.parse(await (await send("GET", "/admin/articles", undefined, admin)).json()).articles;
    expect(list.map((a) => [a.slug, a.status])).toEqual([[DRAFT.slug, "draft"]]);
    expect(await AuditLog.countDocuments({ action: /^admin\.article_/, targetId: draft.id })).toBe(4);
  });

  it("checks what's saved, and keeps a live article's web address", async () => {
    for (const bad of [{ slug: "Not A Slug" }, { body: [] }, { category: "Gardening" }, { image: "javascript:alert(1)" }, { body: [{ type: "video", id: "short", title: "" }] }]) {
      expect((await send("POST", "/admin/articles", { ...DRAFT, ...bad }, admin)).status, JSON.stringify(bad)).toBe(400);
    }
    const first = await create();
    const taken = await send("POST", "/admin/articles", DRAFT, admin);
    expect(taken.status).toBe(409);

    // A draft can change its address; a live one can't.
    const renamed = await send("PUT", `/admin/articles/${first.id}`, { ...DRAFT, slug: "synthetic-renamed" }, admin);
    expect(adminArticleResponseSchema.parse(await renamed.json()).article.slug).toBe("synthetic-renamed");
    await send("POST", `/admin/articles/${first.id}/publish`, {}, admin);
    const moved = await send("PUT", `/admin/articles/${first.id}`, { ...DRAFT, slug: "synthetic-moved" }, admin);
    expect(moved.status).toBe(409);
    expect((await errorOf(moved)).message).toContain("can't change while it's published or scheduled");
  });

  it("is for admins only", async () => {
    expect((await send("GET", "/admin/articles")).status).toBe(401);
    expect((await send("POST", "/admin/articles", DRAFT)).status).toBe(401);
  });

  it("tells the website which pages to refresh, after answering", async () => {
    const calls: { url: string; auth: string | null; body: unknown }[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (input, init) => {
      calls.push({ url: String(input), auth: new Headers(init?.headers).get("authorization"), body: JSON.parse(String(init?.body)) });
      return new Response(null, { status: 200 });
    });
    const draft = await create();
    await send("POST", `/admin/articles/${draft.id}/publish`, {}, admin);
    await backgroundSettled();
    expect(calls).toEqual([
      { url: REVALIDATE.WEB_REVALIDATE_URL, auth: `Bearer ${REVALIDATE.REVALIDATE_SECRET}`, body: { tags: ["articles", `article:${DRAFT.slug}`] } },
    ]);
  });

  it("needs both revalidation settings, or neither", () => {
    expect(() => loadEnv({ NODE_ENV: "test", WEB_REVALIDATE_URL: REVALIDATE.WEB_REVALIDATE_URL })).toThrow(/REVALIDATE_SECRET/);
    expect(() => loadEnv({ NODE_ENV: "test", ...REVALIDATE, REVALIDATE_SECRET: "short" })).toThrow(/REVALIDATE_SECRET/);
  });
});
