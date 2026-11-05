import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  articleInputSchema,
  articlePublishInputSchema,
  readingMinutesOf,
  type AdminArticle,
  type AdminArticleResponse,
  type AdminArticlesResponse,
  type Article as ArticleDto,
  type ArticleBlock,
  type ArticleSummary,
  type PublicArticleResponse,
  type PublicArticlesResponse,
} from "@owalter/contracts";
import { Article, type ArticleDoc } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import * as limiter from "../lib/rate-limit.js";
import { revalidateSite } from "./revalidate.js";

type Doc = ArticleDoc & { _id: mongoose.Types.ObjectId; updatedAt?: Date };

/**
 * Content reads per IP per 15 minutes. The website's own servers fetch
 * through a handful of addresses (a build reads every article), so this is
 * far above the booking reads' limit; it only stops a scraper.
 */
export const CONTENT_READS_PER_IP = 3000;

/** The day an article went (or goes) live, as the practice's calendar has it. */
const practiceDay = (d: Date) => d.toLocaleDateString("en-CA", { timeZone: "America/New_York" });

const summary = (a: Doc): ArticleSummary => ({
  slug: a.slug,
  title: a.title,
  subtitle: a.subtitle ?? null,
  excerpt: a.excerpt,
  isoDate: practiceDay(a.publishAt ?? a.updatedAt ?? new Date()),
  category: a.category as ArticleSummary["category"],
  author: a.author,
  readingMinutes: a.readingMinutes,
  image: a.image ?? null,
});
const full = (a: Doc): ArticleDto => ({ ...summary(a), body: a.body as ArticleBlock[] });
const statusOf = (a: Doc, now = new Date()): AdminArticle["status"] =>
  !a.publishAt ? "draft" : a.publishAt > now ? "scheduled" : "published";
const adminDto = (a: Doc): AdminArticle => ({
  ...full(a),
  id: String(a._id),
  status: statusOf(a),
  publishAt: a.publishAt ? a.publishAt.toISOString() : null,
  updatedAt: (a.updatedAt ?? new Date()).toISOString(),
});

/** Pages to refresh on the website when an article changes. */
const tagsFor = (...slugs: string[]) => ["articles", ...slugs.map((s) => `article:${s}`)];

/**
 * The blog as the public site reads it (plan §7.3): published articles only,
 * newest first. Under /public/, so no session is needed; nothing here is
 * about a patient.
 */
export function publicArticleRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", async (c, next) => {
    const { blocked } = await limiter.reserve([{ key: `public:content:${c.get("ip")}`, max: CONTENT_READS_PER_IP, windowSeconds: 15 * 60 }]);
    if (blocked) fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.");
    await next();
  });

  r.get("/", async (c) => {
    const rows = (await Article.find({ publishAt: { $ne: null, $lte: new Date() } })
      .select("-body")
      .sort({ publishAt: -1, _id: -1 })
      .lean()) as Doc[];
    const body: PublicArticlesResponse = { articles: rows.map(summary) };
    return c.json(body);
  });

  r.get("/:slug", async (c) => {
    const doc = (await Article.findOne({ slug: c.req.param("slug"), publishAt: { $ne: null, $lte: new Date() } }).lean()) as Doc | null;
    if (!doc) fail(404, "not_found", "Article not found.");
    const body: PublicArticleResponse = { article: full(doc) };
    return c.json(body);
  });

  return r;
}

/**
 * The blog in the admin portal (plan §7.1): write, publish now or on a date,
 * unpublish. Every change is audited by id and refreshes the website's pages.
 * An article's web address is fixed while it's on the website or scheduled,
 * so links to it keep working.
 */
export function adminArticleRoutes(env: Env) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const find = async (c: Context<AppEnv>) => {
    const id = c.req.param("id");
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", "Article not found.");
    const doc = (await Article.findById(id).lean()) as Doc | null;
    if (!doc) fail(404, "not_found", "Article not found.");
    return doc;
  };
  const slugTaken = async (slug: string, except?: mongoose.Types.ObjectId) =>
    Boolean(await Article.exists({ slug, ...(except ? { _id: { $ne: except } } : {}) }));
  const respond = (c: Context<AppEnv>, doc: Doc, status: 200 | 201 = 200) => {
    const body: AdminArticleResponse = { article: adminDto(doc) };
    return c.json(body, status);
  };

  r.get("/", async (c) => {
    const rows = (await Article.find().select("-body").sort({ updatedAt: -1 }).lean()) as Doc[];
    const order = { draft: 0, scheduled: 1, published: 2 } as const;
    const articles = rows
      .map(adminDto)
      .sort((a, b) => order[a.status] - order[b.status] || (b.publishAt ?? b.updatedAt).localeCompare(a.publishAt ?? a.updatedAt));
    const body: AdminArticlesResponse = { articles: articles.map(({ body: _body, ...rest }) => rest) };
    return c.json(body);
  });

  r.get("/:id", async (c) => respond(c, await find(c)));

  r.post("/", zValidator("json", articleInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    if (await slugTaken(input.slug)) fail(409, "invalid_state", "Another article already uses that web address.");
    const doc = await Article.create({ ...input, readingMinutes: readingMinutesOf(input.body), publishAt: null, updatedBy: c.get("user")!.id });
    await audit(c, { action: "admin.article_create", outcome: "success", targetType: "article", targetId: String(doc._id) });
    return respond(c, doc.toObject() as Doc, 201);
  });

  r.put("/:id", zValidator("json", articleInputSchema, validationHook), async (c) => {
    const current = await find(c);
    const input = c.req.valid("json");
    if (input.slug !== current.slug) {
      if (current.publishAt) fail(409, "invalid_state", "Its web address can't change while it's published or scheduled: links to it would break.");
      if (await slugTaken(input.slug, current._id)) fail(409, "invalid_state", "Another article already uses that web address.");
    }
    const doc = (await Article.findByIdAndUpdate(
      current._id,
      { $set: { ...input, subtitle: input.subtitle ?? null, image: input.image ?? null, readingMinutes: readingMinutesOf(input.body), updatedBy: c.get("user")!.id } },
      { new: true },
    ).lean()) as Doc;
    await audit(c, { action: "admin.article_update", outcome: "success", targetType: "article", targetId: String(doc._id) });
    if (current.publishAt) revalidateSite(env, tagsFor(doc.slug));
    return respond(c, doc);
  });

  r.post("/:id/publish", zValidator("json", articlePublishInputSchema, validationHook), async (c) => {
    const current = await find(c);
    const { publishAt } = c.req.valid("json");
    const at = publishAt ? new Date(publishAt) : new Date();
    const doc = (await Article.findByIdAndUpdate(current._id, { $set: { publishAt: at, updatedBy: c.get("user")!.id } }, { new: true }).lean()) as Doc;
    await audit(c, {
      action: "admin.article_publish",
      outcome: "success",
      targetType: "article",
      targetId: String(doc._id),
      meta: { scheduled: at > new Date() },
    });
    revalidateSite(env, tagsFor(doc.slug));
    return respond(c, doc);
  });

  r.post("/:id/unpublish", async (c) => {
    const current = await find(c);
    const doc = (await Article.findByIdAndUpdate(current._id, { $set: { publishAt: null, updatedBy: c.get("user")!.id } }, { new: true }).lean()) as Doc;
    await audit(c, { action: "admin.article_unpublish", outcome: "success", targetType: "article", targetId: String(doc._id) });
    revalidateSite(env, tagsFor(doc.slug));
    return respond(c, doc);
  });

  return r;
}
