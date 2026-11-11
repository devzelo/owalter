import fs from "node:fs";
import path from "node:path";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import {
  adminEpisodeResponseSchema,
  adminEpisodesResponseSchema,
  adminVideoCategoriesResponseSchema,
  adminVideoCategoryResponseSchema,
  apiErrorSchema,
  publicEpisodeResponseSchema,
  publicEpisodesResponseSchema,
  publicVideosResponseSchema,
  youtubeIdFrom,
} from "@owalter/contracts";
import { AdminUser, AuditLog, PodcastEpisode, RateLimit, VideoCategory, WebSession, connectDb, disconnectDb } from "@owalter/db";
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
const snapshot = (file: string) => JSON.parse(fs.readFileSync(path.join(WEB_CONTENT_DIR, file), "utf8"));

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

const EPISODE = {
  title: "Synthetic: why stairs hurt your knee",
  slug: "s9e1-synthetic-stairs",
  season: 9,
  episode: 1,
  isoDate: "2026-11-02",
  listenUrl: "https://rss.com/podcasts/theowpodcast/9990001/",
  durationSeconds: 600,
  notes: [{ type: "p", text: "Synthetic show notes." }],
  published: true,
};
const SERIES = { name: "Synthetic series", slug: "synthetic-series", blurb: "Synthetic blurb for a video series.", accent: "mint", published: true };
const VIDEOS = [
  { id: "AAAAAAAAAAA", title: "Synthetic video one", thumbnail: null },
  { id: "BBBBBBBBBBB", title: "Synthetic video two", thumbnail: null },
];

const addEpisode = async (overrides: Record<string, unknown> = {}) => {
  const res = await send("POST", "/admin/podcast", { ...EPISODE, ...overrides }, admin);
  expect(res.status).toBe(201);
  return adminEpisodeResponseSchema.parse(await res.json()).episode;
};
const addSeries = async (overrides: Record<string, unknown> = {}) => {
  const res = await send("POST", "/admin/video-categories", { ...SERIES, ...overrides }, admin);
  expect(res.status).toBe(201);
  return adminVideoCategoryResponseSchema.parse(await res.json()).category;
};
const publicEpisodes = async () => publicEpisodesResponseSchema.parse(await (await send("GET", "/public/podcast")).json()).episodes;
const publicSeries = async () => publicVideosResponseSchema.parse(await (await send("GET", "/public/videos")).json()).categories;

beforeAll(async () => {
  memory = await startMemoryDb("test-media");
  await connectDb(memory.uri("owalter-test-media"));
  await Promise.all([AuditLog.init(), RateLimit.init(), WebSession.init(), AdminUser.init(), PodcastEpisode.init(), VideoCategory.init()]);
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), PodcastEpisode.deleteMany({}), VideoCategory.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  const res = await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) });
  admin = (res.headers.get("set-cookie") ?? "").match(/ow_admin_session=[^;]+/)![0];
});

afterEach(() => vi.restoreAllMocks());

describe("importing the migrated podcast and videos (plan §5.6 → §7)", () => {
  it("brings in every episode and series as the old site had them, once", async () => {
    const feed = snapshot("podcast.json") as { episodes: { slug: string; rssId: string; notes: unknown[] }[] };
    const series = snapshot("video-series.json").series as { slug: string; name: string; blurb: string; accent: string }[];
    const videos = snapshot("videos.json") as { slug: string; videos: unknown[] }[];

    const result = await importSiteContent();
    expect(result.episodes).toEqual({ added: feed.episodes.length, skipped: false, invalid: 0 });
    expect(result.videos).toEqual({ added: series.length, skipped: false, invalid: 0 });

    const episodes = await publicEpisodes();
    expect(new Set(episodes.map((e) => e.slug))).toEqual(new Set(feed.episodes.map((e) => e.slug)));
    for (const e of episodes) expect(e.rssId).toBe(feed.episodes.find((f) => f.slug === e.slug)!.rssId);
    // Newest first.
    expect(episodes.map((e) => e.isoDate)).toEqual([...episodes.map((e) => e.isoDate)].sort().reverse());
    const one = publicEpisodeResponseSchema.parse(await (await send("GET", `/public/podcast/${feed.episodes[0]!.slug}`)).json()).episode;
    expect(one.notes).toEqual(feed.episodes[0]!.notes);

    expect(await publicSeries()).toEqual(series.map((s) => ({ ...s, videos: videos.find((v) => v.slug === s.slug)!.videos })));

    // Again: nothing added, nothing changed.
    await PodcastEpisode.deleteOne({ slug: feed.episodes[0]!.slug });
    const again = await importSiteContent();
    expect(again.episodes).toEqual({ added: 0, skipped: true, invalid: 0 });
    expect(await publicEpisodes()).toHaveLength(feed.episodes.length - 1);
  });
});

describe("the podcast in the admin portal (plan §7.1)", () => {
  it("adds, hides, edits and deletes an episode, each audited", async () => {
    const created = await addEpisode();
    expect(created).toMatchObject({ rssId: "9990001", published: true });
    expect((await publicEpisodes()).map((e) => e.slug)).toEqual([EPISODE.slug]);

    const hidden = await send("PUT", `/admin/podcast/${created.id}`, { ...EPISODE, published: false }, admin);
    expect(adminEpisodeResponseSchema.parse(await hidden.json()).episode.published).toBe(false);
    expect(await publicEpisodes()).toEqual([]);
    expect((await send("GET", `/public/podcast/${EPISODE.slug}`)).status).toBe(404);

    // Hidden, its web address can change; shown, it can't.
    const moved = await send("PUT", `/admin/podcast/${created.id}`, { ...EPISODE, slug: "s9e1-synthetic-moved", published: false }, admin);
    expect(adminEpisodeResponseSchema.parse(await moved.json()).episode.slug).toBe("s9e1-synthetic-moved");
    await send("PUT", `/admin/podcast/${created.id}`, { ...EPISODE, slug: "s9e1-synthetic-moved" }, admin);
    const locked = await send("PUT", `/admin/podcast/${created.id}`, EPISODE, admin);
    expect(locked.status).toBe(409);
    expect((await errorOf(locked)).message).toContain("while it's on the website");

    const list = adminEpisodesResponseSchema.parse(await (await send("GET", "/admin/podcast", undefined, admin)).json()).episodes;
    expect(list.map((e) => e.slug)).toEqual(["s9e1-synthetic-moved"]);
    expect((await send("DELETE", `/admin/podcast/${created.id}`, undefined, admin)).status).toBe(200);
    expect((await send("GET", `/admin/podcast/${created.id}`, undefined, admin)).status).toBe(404);

    const actions = (await AuditLog.find({ action: /^admin\.episode_/ }).lean()).map((a) => a.action).sort();
    expect(actions).toEqual(["admin.episode_create", "admin.episode_delete", "admin.episode_update", "admin.episode_update", "admin.episode_update"]);
  });

  it("checks what's saved", async () => {
    for (const bad of [
      { listenUrl: "https://example.com/podcasts/theowpodcast/1/" },
      { listenUrl: "https://rss.com/podcasts/theowpodcast/" },
      { slug: "Not A Slug" },
      { isoDate: "2026-13-40" },
      { season: 0 },
      { notes: [{ type: "script", text: "x" }] },
    ]) {
      expect((await send("POST", "/admin/podcast", { ...EPISODE, ...bad }, admin)).status, JSON.stringify(bad)).toBe(400);
    }
    await addEpisode();
    expect((await send("POST", "/admin/podcast", EPISODE, admin)).status).toBe(409);
  });
});

describe("videos in the admin portal (plan §7.1)", () => {
  it("keeps a series' videos in order, and shows only shown series", async () => {
    const series = await addSeries();
    const hidden = await addSeries({ name: "Synthetic hidden", slug: "synthetic-hidden", published: false });
    const saved = await send("PUT", `/admin/video-categories/${series.id}/videos`, { videos: VIDEOS }, admin);
    expect(adminVideoCategoryResponseSchema.parse(await saved.json()).category.videos.map((v) => v.id)).toEqual(["AAAAAAAAAAA", "BBBBBBBBBBB"]);
    await send("PUT", `/admin/video-categories/${series.id}/videos`, { videos: [...VIDEOS].reverse() }, admin);
    expect(await publicSeries()).toEqual([{ slug: SERIES.slug, name: SERIES.name, blurb: SERIES.blurb, accent: "mint", videos: [...VIDEOS].reverse() }]);

    const reordered = await send("PUT", "/admin/video-categories/order", { ids: [hidden.id, series.id] }, admin);
    expect(adminVideoCategoriesResponseSchema.parse(await reordered.json()).categories.map((c) => c.slug)).toEqual(["synthetic-hidden", SERIES.slug]);

    // Shown, its web address is fixed; another series can't take it.
    expect((await send("PUT", `/admin/video-categories/${series.id}`, { ...SERIES, slug: "synthetic-renamed" }, admin)).status).toBe(409);
    expect((await send("PUT", `/admin/video-categories/${hidden.id}`, { ...SERIES, published: false }, admin)).status).toBe(409);
    const renamed = await send("PUT", `/admin/video-categories/${hidden.id}`, { ...SERIES, slug: "synthetic-renamed", published: false }, admin);
    expect(adminVideoCategoryResponseSchema.parse(await renamed.json()).category.slug).toBe("synthetic-renamed");
    // Editing a series' details leaves its videos alone.
    await send("PUT", `/admin/video-categories/${series.id}`, { ...SERIES, name: "Synthetic series, renamed" }, admin);
    expect((await publicSeries())[0]!.videos).toHaveLength(2);

    expect(await AuditLog.countDocuments({ action: "admin.video_category_videos", targetId: series.id })).toBe(2);
  });

  it("checks a series and its videos", async () => {
    for (const bad of [{ accent: "pink" }, { blurb: "Short" }, { slug: "a b" }]) {
      expect((await send("POST", "/admin/video-categories", { ...SERIES, ...bad }, admin)).status, JSON.stringify(bad)).toBe(400);
    }
    const series = await addSeries();
    for (const videos of [
      [VIDEOS[0], VIDEOS[0]],
      [{ id: "not-an-id", title: "Synthetic" }],
      [{ ...VIDEOS[0], title: "" }],
      [{ ...VIDEOS[0], thumbnail: "https://example.com/x.jpg" }],
    ]) {
      expect((await send("PUT", `/admin/video-categories/${series.id}/videos`, { videos }, admin)).status, JSON.stringify(videos)).toBe(400);
    }
    expect((await send("PUT", "/admin/video-categories/0123456789abcdef01234567/videos", { videos: VIDEOS }, admin)).status).toBe(404);
  });

  it("reads YouTube links in the shapes people paste", () => {
    for (const link of [
      "dQw4w9WgXcQ",
      "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
      "https://youtube.com/watch?feature=share&v=dQw4w9WgXcQ",
      "https://youtu.be/dQw4w9WgXcQ?si=abc",
      "https://www.youtube.com/shorts/dQw4w9WgXcQ",
      "https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ",
      " https://m.youtube.com/watch?v=dQw4w9WgXcQ&t=30 ",
    ]) {
      expect(youtubeIdFrom(link), link).toBe("dQw4w9WgXcQ");
    }
    for (const bad of ["https://vimeo.com/123", "https://www.youtube.com/watch?v=short", "https://evil.example/watch?v=dQw4w9WgXcQ", ""]) {
      expect(youtubeIdFrom(bad), bad).toBeNull();
    }
  });
});

describe("the website's refresh, and who may change it", () => {
  it("refreshes the podcast and video pages when what they show changes", async () => {
    const calls: unknown[] = [];
    vi.spyOn(globalThis, "fetch").mockImplementation(async (_input, init) => {
      calls.push(JSON.parse(String(init?.body)));
      return new Response(null, { status: 200 });
    });
    const hiddenEpisode = await addEpisode({ published: false });
    const series = await addSeries({ published: false });
    await send("PUT", `/admin/video-categories/${series.id}/videos`, { videos: VIDEOS }, admin);
    await backgroundSettled();
    expect(calls).toEqual([]);

    await send("PUT", `/admin/podcast/${hiddenEpisode.id}`, EPISODE, admin);
    await send("PUT", `/admin/video-categories/${series.id}`, SERIES, admin);
    await send("PUT", `/admin/video-categories/${series.id}/videos`, { videos: VIDEOS.slice(0, 1) }, admin);
    await backgroundSettled();
    expect(calls).toEqual([{ tags: ["podcast", `episode:${EPISODE.slug}`] }, { tags: ["videos"] }, { tags: ["videos"] }]);
  });

  it("is for admins only", async () => {
    expect((await send("GET", "/admin/podcast")).status).toBe(401);
    expect((await send("POST", "/admin/video-categories", SERIES)).status).toBe(401);
    expect((await send("PUT", "/admin/video-categories/0123456789abcdef01234567/videos", { videos: VIDEOS })).status).toBe(401);
  });
});
