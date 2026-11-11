import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  episodeInputSchema,
  faqInputSchema,
  resourceHubInputSchema,
  testimonialInputSchema,
  videoCategoryInputSchema,
  videoListInputSchema,
} from "@owalter/contracts";
import { Faq, PodcastEpisode, SiteSetting, Testimonial, VideoCategory } from "@owalter/db";
import { RESOURCE_HUB_KEY } from "./resource-hub.js";

/** The website's content snapshots (apps/frontend/web/content). */
export const WEB_CONTENT_DIR = fileURLToPath(new URL("../../../../frontend/web/content/", import.meta.url));

type Result = { added: number; skipped: boolean; invalid: number };
type Check = (raw: unknown) => { success: true; data: object } | { success: false };
type Collection = typeof Testimonial | typeof Faq | typeof VideoCategory | typeof PodcastEpisode;

/**
 * Fills an empty collection from the website's snapshot, in the snapshot's
 * order, each item checked against the contract the admin portal saves with
 * and shown on the site. One that already has anything in it is left alone,
 * so running this again never brings back an item an admin deleted or
 * undoes their order. `ordered`: the collection keeps a `position`.
 */
async function fill(model: Collection, items: unknown[], check: Check, ordered = true): Promise<Result> {
  if (await model.exists({})) return { added: 0, skipped: true, invalid: 0 };
  let added = 0;
  let invalid = 0;
  for (const raw of items) {
    const parsed = check({ ...(raw as object), published: true });
    if (!parsed.success) {
      invalid += 1;
      continue;
    }
    await (model as typeof Faq).create({ ...parsed.data, ...(ordered ? { position: added } : {}) });
    added += 1;
  }
  return { added, skipped: false, invalid };
}

const read = (dir: string, file: string): unknown => JSON.parse(fs.readFileSync(path.join(dir, file), "utf8"));

/** The Resource Hub's links, unless they've been set already. */
async function fillResourceHub(raw: unknown): Promise<Result> {
  if (await SiteSetting.exists({ key: RESOURCE_HUB_KEY })) return { added: 0, skipped: true, invalid: 0 };
  const parsed = resourceHubInputSchema.safeParse(raw);
  if (!parsed.success) return { added: 0, skipped: false, invalid: 1 };
  await SiteSetting.create({ key: RESOURCE_HUB_KEY, value: parsed.data });
  return { added: 1, skipped: false, invalid: 0 };
}

/** The reviews, the home page's questions, the podcast, the videos and the Resource Hub's links, from the snapshots. */
export async function importSiteContent(dir = WEB_CONTENT_DIR) {
  const { testimonials } = read(dir, "testimonials.json") as { testimonials: unknown[] };
  const { faqs } = read(dir, "faqs.json") as { faqs: unknown[] };
  // Episodes as migrated from the show's feed; the player id comes from each one's rss.com link.
  const { episodes } = read(dir, "podcast.json") as { episodes: Record<string, unknown>[] };
  // The video series, each joined with its videos (the old site's /videos page).
  const { series } = read(dir, "video-series.json") as { series: { slug: string }[] };
  const videos = read(dir, "videos.json") as { slug: string; videos: unknown[] }[];
  const { hub } = read(dir, "resource-hub.json") as { hub: unknown };

  return {
    testimonials: await fill(Testimonial, testimonials, (raw) => testimonialInputSchema.safeParse(raw)),
    faqs: await fill(Faq, faqs, (raw) => faqInputSchema.safeParse(raw)),
    episodes: await fill(
      PodcastEpisode,
      episodes.map(({ slug, season, episode, title, isoDate, listenUrl, durationSeconds, notes }) => ({
        slug,
        season,
        episode,
        title,
        isoDate,
        listenUrl,
        durationSeconds,
        notes,
      })),
      (raw) => episodeInputSchema.safeParse(raw),
      false,
    ),
    videos: await fill(
      VideoCategory,
      series.map((s) => ({ ...s, videos: videos.find((v) => v.slug === s.slug)?.videos ?? [] })),
      (raw) => {
        const details = videoCategoryInputSchema.safeParse(raw);
        const list = videoListInputSchema.safeParse(raw);
        return details.success && list.success ? { success: true, data: { ...details.data, videos: list.data.videos } } : { success: false };
      },
    ),
    resourceHub: await fillResourceHub(hub),
  };
}
