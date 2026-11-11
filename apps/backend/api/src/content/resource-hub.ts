import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { RESOURCE_AREAS, resourceHubInputSchema, type ResourceHub, type ResourceHubResponse } from "@owalter/contracts";
import { Article, PodcastEpisode, SiteSetting, VideoCategory } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { publicContentLimit } from "./public-limit.js";
import { revalidateSite } from "./revalidate.js";

export const RESOURCE_HUB_KEY = "resource-hub";

/** Nothing chosen yet: every area, empty. */
const EMPTY: ResourceHub = { areas: RESOURCE_AREAS.map((id) => ({ id, posts: [], episodes: [] })), exerciseSeries: [] };

async function current(): Promise<ResourceHubResponse> {
  const doc = (await SiteSetting.findOne({ key: RESOURCE_HUB_KEY }).lean()) as { value: ResourceHub; updatedAt?: Date } | null;
  if (!doc) return { hub: EMPTY, updatedAt: null };
  // Every area, in the practice's order, even if the stored value predates one.
  const areas = RESOURCE_AREAS.map((id) => doc.value.areas.find((a) => a.id === id) ?? { id, posts: [], episodes: [] });
  return { hub: { areas, exerciseSeries: doc.value.exerciseSeries }, updatedAt: doc.updatedAt ? doc.updatedAt.toISOString() : null };
}

/** What the Programs and Exercises pages link to (plan §7.3), as the public site reads it. */
export function publicResourceHubRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", publicContentLimit);
  r.get("/", async (c) => c.json(await current()));
  return r;
}

/**
 * The Resource Hub's curated links (plan §7.1): for each treated area, the
 * articles and episodes the Programs page suggests, and the video series the
 * Exercises page offers. Saved whole; everything named must exist. A hidden
 * one is kept but left off the pages until it's shown again.
 */
export function adminResourceHubRoutes(env: Env) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", async (c) => c.json(await current()));

  r.put("/", zValidator("json", resourceHubInputSchema, validationHook), async (c) => {
    const hub = c.req.valid("json");
    const posts = [...new Set(hub.areas.flatMap((a) => a.posts))];
    const episodes = [...new Set(hub.areas.flatMap((a) => a.episodes))];
    const [knownPosts, knownEpisodes, knownSeries] = await Promise.all([
      Article.find({ slug: { $in: posts } }).distinct("slug"),
      PodcastEpisode.find({ slug: { $in: episodes } }).distinct("slug"),
      VideoCategory.find({ slug: { $in: hub.exerciseSeries } }).distinct("slug"),
    ]);
    const missing = [
      ...posts.filter((s) => !knownPosts.includes(s)),
      ...episodes.filter((s) => !knownEpisodes.includes(s)),
      ...hub.exerciseSeries.filter((s) => !knownSeries.includes(s)),
    ];
    if (missing.length) fail(400, "invalid_input", `These aren't in the admin portal any more: ${missing.join(", ")}. Reload and choose again.`);

    const ordered: ResourceHub = { areas: RESOURCE_AREAS.map((id) => hub.areas.find((a) => a.id === id)!), exerciseSeries: hub.exerciseSeries };
    await SiteSetting.updateOne({ key: RESOURCE_HUB_KEY }, { $set: { value: ordered, updatedBy: c.get("user")!.id } }, { upsert: true });
    await audit(c, { action: "admin.resource_hub_update", outcome: "success", targetType: "site_setting", targetId: RESOURCE_HUB_KEY });
    revalidateSite(env, ["resource-hub"]);
    return c.json(await current());
  });

  return r;
}
