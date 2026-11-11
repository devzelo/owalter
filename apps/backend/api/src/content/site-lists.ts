import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose, { type Model } from "mongoose";
import type { z } from "zod";
import {
  faqInputSchema,
  reorderInputSchema,
  testimonialInputSchema,
  type Faq as FaqDto,
  type Testimonial as TestimonialDto,
} from "@owalter/contracts";
import { Faq, Testimonial, type FaqDoc, type TestimonialDoc } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { publicContentLimit } from "./public-limit.js";
import { revalidateSite } from "./revalidate.js";

export type Stored<D> = D & { _id: mongoose.Types.ObjectId; published: boolean; position: number; updatedAt?: Date };

/**
 * A short list the practice keeps in order on its website (plan §7.1):
 * reviews, FAQs. The public site reads the shown ones in order; admins add,
 * edit, hide, reorder and delete. Nothing here is about a patient.
 */
export type ListConfig<D, P> = {
  model: Model<D>;
  /** Response keys: `{ testimonials: [...] }`, `{ testimonial }`. */
  many: string;
  one: string;
  /** "Review not found." */
  noun: string;
  /** Audit actions `admin.<audit>_create` and so on, target type `<audit>`. */
  audit: string;
  /** The website pages to refresh when a shown item changes (app/api/revalidate). */
  tag: string;
  input: z.ZodType<Record<string, unknown>>;
  toPublic: (doc: Stored<D>) => P;
  /** Checks a save beyond the contract (a web address that's taken, say); fails the request if it can't go ahead. */
  guard?: (input: Record<string, unknown>, current: Stored<D> | null) => Promise<void>;
};

const testimonials: ListConfig<TestimonialDoc, TestimonialDto> = {
  model: Testimonial,
  many: "testimonials",
  one: "testimonial",
  noun: "Review",
  audit: "testimonial",
  tag: "testimonials",
  input: testimonialInputSchema as unknown as z.ZodType<Record<string, unknown>>,
  toPublic: (t) => ({ name: t.name, quote: t.quote, language: t.language as TestimonialDto["language"], translation: t.translation ?? null }),
};

const faqs: ListConfig<FaqDoc, FaqDto> = {
  model: Faq,
  many: "faqs",
  one: "faq",
  noun: "Question",
  audit: "faq",
  tag: "faqs",
  input: faqInputSchema,
  toPublic: (f) => ({ question: f.question, answer: f.answer }),
};

const ordered = { position: 1, _id: 1 } as const;

export function publicList<D, P>(cfg: ListConfig<D, P>) {
  const r = new Hono<AppEnv>();
  r.use("*", publicContentLimit);
  r.get("/", async (c) => {
    const rows = (await cfg.model.find({ published: true }).sort(ordered).lean()) as Stored<D>[];
    return c.json({ [cfg.many]: rows.map(cfg.toPublic) });
  });
  return r;
}

export function adminList<D, P>(env: Env, cfg: ListConfig<D, P>) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const dto = (d: Stored<D>) => ({ ...cfg.toPublic(d), id: String(d._id), published: d.published, updatedAt: (d.updatedAt ?? new Date()).toISOString() });
  const find = async (c: Context<AppEnv>) => {
    const id = c.req.param("id");
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", `${cfg.noun} not found.`);
    const doc = (await cfg.model.findById(id).lean()) as Stored<D> | null;
    if (!doc) fail(404, "not_found", `${cfg.noun} not found.`);
    return doc;
  };
  const record = (c: Context<AppEnv>, verb: string, id?: string, meta?: Record<string, string | number | boolean>) =>
    audit(c, { action: `admin.${cfg.audit}_${verb}`, outcome: "success", targetType: cfg.audit, ...(id ? { targetId: id } : {}), ...(meta ? { meta } : {}) });
  const refresh = () => revalidateSite(env, [cfg.tag]);

  r.get("/", async (c) => {
    const rows = (await cfg.model.find().sort(ordered).lean()) as Stored<D>[];
    return c.json({ [cfg.many]: rows.map(dto) });
  });

  r.post("/", zValidator("json", cfg.input, validationHook), async (c) => {
    const input = c.req.valid("json");
    await cfg.guard?.(input, null);
    const last = (await cfg.model.findOne().sort({ position: -1 }).select("position").lean()) as { position: number } | null;
    const created = await cfg.model.create({ ...input, position: (last?.position ?? -1) + 1, updatedBy: c.get("user")!.id });
    const doc = created.toObject() as Stored<D>;
    await record(c, "create", String(doc._id));
    if (doc.published) refresh();
    return c.json({ [cfg.one]: dto(doc) }, 201);
  });

  // Before "/:id", which would otherwise take "order" for an id.
  r.put("/order", zValidator("json", reorderInputSchema, validationHook), async (c) => {
    const { ids } = c.req.valid("json");
    const all = ((await cfg.model.find().select("_id").lean()) as { _id: mongoose.Types.ObjectId }[]).map((d) => String(d._id));
    const same = ids.length === all.length && new Set(ids).size === ids.length && ids.every((id) => all.includes(id));
    if (!same) fail(409, "invalid_state", "The list changed while you were arranging it. Reload the page and try again.");
    await cfg.model.bulkWrite(ids.map((id, position) => ({ updateOne: { filter: { _id: id }, update: { $set: { position } } } })) as never);
    await record(c, "reorder", undefined, { count: ids.length });
    refresh();
    const rows = (await cfg.model.find().sort(ordered).lean()) as Stored<D>[];
    return c.json({ [cfg.many]: rows.map(dto) });
  });

  r.put("/:id", zValidator("json", cfg.input, validationHook), async (c) => {
    const current = await find(c);
    const input = c.req.valid("json");
    await cfg.guard?.(input, current);
    const doc = (await cfg.model
      .findByIdAndUpdate(current._id, { $set: { ...input, updatedBy: c.get("user")!.id } }, { new: true })
      .lean()) as Stored<D>;
    await record(c, "update", String(doc._id), { published: doc.published });
    if (current.published || doc.published) refresh();
    return c.json({ [cfg.one]: dto(doc) });
  });

  r.delete("/:id", async (c) => {
    const current = await find(c);
    await cfg.model.deleteOne({ _id: current._id });
    await record(c, "delete", String(current._id));
    if (current.published) refresh();
    return c.json({ ok: true as const });
  });

  return r;
}

export const publicTestimonialRoutes = () => publicList(testimonials);
export const adminTestimonialRoutes = (env: Env) => adminList(env, testimonials);
export const publicFaqRoutes = () => publicList(faqs);
export const adminFaqRoutes = (env: Env) => adminList(env, faqs);
