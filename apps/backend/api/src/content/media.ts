import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  episodeInputSchema,
  videoCategoryInputSchema,
  videoListInputSchema,
  type AdminEpisode,
  type AdminEpisodeResponse,
  type AdminEpisodesResponse,
  type AdminVideoCategoryResponse,
  type ArticleBlock,
  type Episode,
  type EpisodeSummary,
  type PublicEpisodeResponse,
  type PublicEpisodesResponse,
  type VideoCategory as VideoCategoryDto,
} from "@owalter/contracts";
import { PodcastEpisode, VideoCategory, type PodcastEpisodeDoc, type VideoCategoryDoc } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { publicContentLimit } from "./public-limit.js";
import { revalidateSite } from "./revalidate.js";
import { adminList, publicList, type ListConfig, type Stored } from "./site-lists.js";

/* ------------------------------- Videos ------------------------------- */

/**
 * Video series (plan §7.1): each a short ordered list of YouTube videos. A
 * series' web address is fixed while it's on the website, so links to it
 * keep working.
 */
const videoCategories: ListConfig<VideoCategoryDoc, VideoCategoryDto> = {
  model: VideoCategory,
  many: "categories",
  one: "category",
  noun: "Video series",
  audit: "video_category",
  tag: "videos",
  input: videoCategoryInputSchema,
  toPublic: (c) => ({
    slug: c.slug,
    name: c.name,
    blurb: c.blurb,
    accent: c.accent as VideoCategoryDto["accent"],
    videos: c.videos.map((v) => ({ id: v.id, title: v.title, thumbnail: v.thumbnail ?? null })),
  }),
  guard: async (input, current) => {
    const slug = String(input.slug);
    if (current && slug === current.slug) return;
    if (current?.published) fail(409, "invalid_state", "Its web address can't change while it's on the website: links to it would break.");
    if (await VideoCategory.exists({ slug, ...(current ? { _id: { $ne: current._id } } : {}) })) {
      fail(409, "invalid_state", "Another series already uses that web address.");
    }
  },
};

export const publicVideoRoutes = () => publicList(videoCategories);

export function adminVideoRoutes(env: Env) {
  const r = adminList(env, videoCategories);

  // A series' videos, in order: the whole list each time.
  r.put("/:id/videos", zValidator("json", videoListInputSchema, validationHook), async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Video series not found.");
    const { videos } = c.req.valid("json");
    const doc = (await VideoCategory.findByIdAndUpdate(id, { $set: { videos, updatedBy: c.get("user")!.id } }, { new: true }).lean()) as
      | Stored<VideoCategoryDoc>
      | null;
    if (!doc) fail(404, "not_found", "Video series not found.");
    await audit(c, { action: "admin.video_category_videos", outcome: "success", targetType: "video_category", targetId: id, meta: { count: videos.length } });
    if (doc.published) revalidateSite(env, ["videos"]);
    const body: AdminVideoCategoryResponse = {
      category: { ...videoCategories.toPublic(doc), id: String(doc._id), published: doc.published, updatedAt: (doc.updatedAt ?? new Date()).toISOString() },
    };
    return c.json(body);
  });

  return r;
}

/* ------------------------------- Podcast ------------------------------ */

type EpisodeDoc = PodcastEpisodeDoc & { _id: mongoose.Types.ObjectId; updatedAt?: Date };

const newestFirst = { isoDate: -1, season: -1, episode: -1, _id: -1 } as const;
const summary = (e: EpisodeDoc): EpisodeSummary => ({
  slug: e.slug,
  season: e.season,
  episode: e.episode,
  title: e.title,
  isoDate: e.isoDate,
  listenUrl: e.listenUrl,
  rssId: e.rssId,
  durationSeconds: e.durationSeconds ?? null,
});
const full = (e: EpisodeDoc): Episode => ({ ...summary(e), notes: e.notes as ArticleBlock[] });
const adminDto = (e: EpisodeDoc): AdminEpisode => ({ ...full(e), id: String(e._id), published: e.published, updatedAt: (e.updatedAt ?? new Date()).toISOString() });

/** The website pages showing episodes: the list, and each episode's own. */
const episodeTags = (...slugs: string[]) => ["podcast", ...[...new Set(slugs)].map((s) => `episode:${s}`)];

/** The podcast as the public site reads it (plan §7.3): shown episodes only, newest first. */
export function publicPodcastRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", publicContentLimit);
  r.get("/", async (c) => {
    const rows = (await PodcastEpisode.find({ published: true }).select("-notes").sort(newestFirst).lean()) as EpisodeDoc[];
    const body: PublicEpisodesResponse = { episodes: rows.map(summary) };
    return c.json(body);
  });
  r.get("/:slug", async (c) => {
    const doc = (await PodcastEpisode.findOne({ slug: c.req.param("slug"), published: true }).lean()) as EpisodeDoc | null;
    if (!doc) fail(404, "not_found", "Episode not found.");
    const body: PublicEpisodeResponse = { episode: full(doc) };
    return c.json(body);
  });
  return r;
}

/**
 * The podcast in the admin portal (plan §7.1): add an episode once it's out
 * on rss.com, edit its notes, show or hide it, delete it. Every change is
 * audited by id. An episode's web address is fixed while it's on the website.
 */
export function adminPodcastRoutes(env: Env) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const find = async (c: Context<AppEnv>) => {
    const id = c.req.param("id");
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", "Episode not found.");
    const doc = (await PodcastEpisode.findById(id).lean()) as EpisodeDoc | null;
    if (!doc) fail(404, "not_found", "Episode not found.");
    return doc;
  };
  const slugTaken = async (slug: string, except?: mongoose.Types.ObjectId) =>
    Boolean(await PodcastEpisode.exists({ slug, ...(except ? { _id: { $ne: except } } : {}) }));
  const respond = (c: Context<AppEnv>, doc: EpisodeDoc, status: 200 | 201 = 200) => {
    const body: AdminEpisodeResponse = { episode: adminDto(doc) };
    return c.json(body, status);
  };

  r.get("/", async (c) => {
    const rows = (await PodcastEpisode.find().select("-notes").sort(newestFirst).lean()) as EpisodeDoc[];
    // Listed without their notes, which only the editor needs.
    const body: AdminEpisodesResponse = {
      episodes: rows.map((e) => {
        const { notes: _notes, ...rest } = adminDto(e);
        return rest;
      }),
    };
    return c.json(body);
  });

  r.get("/:id", async (c) => respond(c, await find(c)));

  r.post("/", zValidator("json", episodeInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    if (await slugTaken(input.slug)) fail(409, "invalid_state", "Another episode already uses that web address.");
    const doc = await PodcastEpisode.create({ ...input, updatedBy: c.get("user")!.id });
    await audit(c, { action: "admin.episode_create", outcome: "success", targetType: "episode", targetId: String(doc._id) });
    if (doc.published) revalidateSite(env, episodeTags(doc.slug));
    return respond(c, doc.toObject() as EpisodeDoc, 201);
  });

  r.put("/:id", zValidator("json", episodeInputSchema, validationHook), async (c) => {
    const current = await find(c);
    const input = c.req.valid("json");
    if (input.slug !== current.slug) {
      if (current.published) fail(409, "invalid_state", "Its web address can't change while it's on the website: links to it would break.");
      if (await slugTaken(input.slug, current._id)) fail(409, "invalid_state", "Another episode already uses that web address.");
    }
    const doc = (await PodcastEpisode.findByIdAndUpdate(current._id, { $set: { ...input, updatedBy: c.get("user")!.id } }, { new: true }).lean()) as EpisodeDoc;
    await audit(c, { action: "admin.episode_update", outcome: "success", targetType: "episode", targetId: String(doc._id), meta: { published: doc.published } });
    if (current.published || doc.published) revalidateSite(env, episodeTags(current.slug, doc.slug));
    return respond(c, doc);
  });

  r.delete("/:id", async (c) => {
    const current = await find(c);
    await PodcastEpisode.deleteOne({ _id: current._id });
    await audit(c, { action: "admin.episode_delete", outcome: "success", targetType: "episode", targetId: String(current._id) });
    if (current.published) revalidateSite(env, episodeTags(current.slug));
    return c.json({ ok: true as const });
  });

  return r;
}
