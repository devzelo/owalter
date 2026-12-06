import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { PRACTICE_DEFAULTS, practiceDetailsSchema, type PracticeDetails, type PracticeDetailsResponse } from "@owalter/contracts";
import { SiteSetting } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { publicContentLimit } from "./public-limit.js";
import { revalidateSite } from "./revalidate.js";

export const PRACTICE_KEY = "practice";

/**
 * The practice's details as saved, field by field over the defaults: a
 * value saved before a field existed still reads, and a field it lacks
 * shows the default.
 */
export async function practiceDetails(): Promise<PracticeDetailsResponse> {
  const doc = (await SiteSetting.findOne({ key: PRACTICE_KEY }).lean()) as { value: Partial<PracticeDetails>; updatedAt?: Date } | null;
  if (!doc) return { practice: PRACTICE_DEFAULTS, updatedAt: null };
  const merged = { ...PRACTICE_DEFAULTS, ...doc.value };
  const parsed = practiceDetailsSchema.safeParse(merged);
  return { practice: parsed.success ? parsed.data : PRACTICE_DEFAULTS, updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null };
}

/** The practice's details, as the public site reads them. */
export function publicPracticeRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", publicContentLimit);
  r.get("/", async (c) => c.json(await practiceDetails()));
  return r;
}

/**
 * Practice details (client feedback 2026-12-03, §1.3–1.10, §10): phone,
 * email, hours, languages, service area, payment, experience and the
 * disciplines offered. Saved whole; every change is audited and refreshes
 * the website at once.
 */
export function adminPracticeRoutes(env: Env) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", async (c) => c.json(await practiceDetails()));

  r.put("/", zValidator("json", practiceDetailsSchema, validationHook), async (c) => {
    const value = c.req.valid("json");
    await SiteSetting.updateOne({ key: PRACTICE_KEY }, { $set: { value, updatedBy: c.get("user")!.id } }, { upsert: true });
    await audit(c, { action: "admin.practice_update", outcome: "success", targetType: "site_setting", targetId: PRACTICE_KEY });
    revalidateSite(env, ["practice", "pages"]);
    return c.json(await practiceDetails());
  });

  return r;
}
