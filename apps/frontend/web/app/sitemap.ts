import type { MetadataRoute } from "next";
import { getPosts } from "@/lib/content/posts";
import { isPublished, LEGAL_DOCS } from "@/lib/data/legal";
import { getEpisodes, getVideoCategories } from "@/lib/content/media";
import { SERVICE_AREAS } from "@/lib/data/services";
import { absoluteUrl } from "@/lib/site-url";

// Static, so the demo's export has one; live, its articles' fetch is tagged, so publishing refreshes it (§7.3).
export const dynamic = "force-static";

/** Every public page (plan §5.5). Portals and sign-in pages are noindex and left out. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const [POSTS, EPISODES, VIDEO_CATEGORIES] = await Promise.all([getPosts(), getEpisodes(), getVideoCategories()]);
  const pages = [
    "/",
    "/about",
    "/physical-therapy",
    "/for-patients",
    "/for-therapists",
    "/programs",
    "/exercises",
    "/resources",
    "/blog",
    "/podcasts",
    "/videos",
    "/reviews",
    "/contact",
  ];
  return [
    ...pages.map((p) => ({ url: absoluteUrl(p), changeFrequency: "monthly" as const, priority: p === "/" ? 1 : 0.7 })),
    ...SERVICE_AREAS.map((s) => ({ url: absoluteUrl(`/services/${s.area}`), changeFrequency: "monthly" as const, priority: 0.8 })),
    ...POSTS.map((p) => ({ url: absoluteUrl(`/blog/${p.slug}`), lastModified: p.isoDate, priority: 0.6 })),
    ...EPISODES.map((e) => ({ url: absoluteUrl(`/podcasts/${e.slug}`), lastModified: e.isoDate, priority: 0.5 })),
    ...VIDEO_CATEGORIES.map((v) => ({ url: absoluteUrl(`/videos/${v.slug}`), priority: 0.5 })),
    // Only once the practice's text is in (§5.1); until then they're noindex.
    ...Object.values(LEGAL_DOCS)
      .filter(isPublished)
      .map((d) => ({ url: absoluteUrl(d.path), ...(d.updated ? { lastModified: d.updated } : {}), priority: 0.3 })),
  ];
}
