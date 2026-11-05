import {
  publicArticleResponseSchema,
  publicArticlesResponseSchema,
  type ArticleBlock,
  type ArticleSummary,
} from "@owalter/contracts";
import { POSTS as SNAPSHOT, type Post } from "@/lib/data/blog";
import { getPostBody as snapshotBody } from "@/lib/data/blog-body";

/**
 * The blog, read on the server (plan §7.3).
 *
 * Live (an API is set and this isn't the static export): from the API,
 * cached and refreshed at most every REVALIDATE_SECONDS, or at once when the
 * API reports a change (app/api/revalidate). Otherwise, the demo: the
 * articles migrated from the old site, as files.
 *
 * If the API can't be reached while the site is being built (CI, a laptop),
 * the build uses the files rather than failing or showing an empty blog; the
 * pages refresh from the API within the window. At any other time the error
 * is let through, so the last good page stays up instead of the files.
 */
export const REVALIDATE_SECONDS = 300;

const API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
const LIVE = Boolean(API) && process.env.BUILD_EXPORT !== "true";
const BUILDING = process.env.NEXT_PHASE === "phase-production-build";

const toPost = (a: ArticleSummary): Post => ({
  slug: a.slug,
  title: a.title,
  subtitle: a.subtitle,
  excerpt: a.excerpt,
  isoDate: a.isoDate,
  date: new Date(`${a.isoDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" }),
  category: a.category,
  author: a.author,
  readingMinutes: a.readingMinutes,
  image: a.image,
});

class NotFound extends Error {}

async function read(path: string, tags: string[]) {
  const res = await fetch(`${API}/public/articles${path}`, { next: { revalidate: REVALIDATE_SECONDS, tags } });
  if (res.status === 404) throw new NotFound();
  if (!res.ok) throw new Error(`Content API answered ${res.status} for ${path || "/"}`);
  return res.json();
}

/** On the API's failure during a build only, the files instead (see above). */
async function live<T>(fromApi: () => Promise<T>, fromFiles: () => T): Promise<T> {
  try {
    return await fromApi();
  } catch (err) {
    if (err instanceof NotFound || !BUILDING) throw err;
    console.warn(`[content] the API couldn't be reached during the build; using the migrated files until the pages refresh`);
    return fromFiles();
  }
}

/** Every published article, newest first. */
export async function getPosts(): Promise<Post[]> {
  if (!LIVE) return SNAPSHOT;
  return live(
    async () => publicArticlesResponseSchema.parse(await read("", ["articles"])).articles.map(toPost),
    () => SNAPSHOT,
  );
}

/** One published article with its body, or null if there's none at that address. */
export async function getArticle(slug: string): Promise<{ post: Post; body: ArticleBlock[] } | null> {
  if (!/^[a-z0-9-]+$/.test(slug)) return null;
  const fromFiles = () => {
    const post = SNAPSHOT.find((p) => p.slug === slug);
    return post ? { post, body: snapshotBody(slug) as ArticleBlock[] } : null;
  };
  if (!LIVE) return fromFiles();
  try {
    return await live(async () => {
      const { article } = publicArticleResponseSchema.parse(await read(`/${slug}`, ["articles", `article:${slug}`]));
      return { post: toPost(article), body: article.body };
    }, fromFiles);
  } catch (err) {
    if (err instanceof NotFound) return null;
    throw err;
  }
}

/** Others to read next: the same category first. */
export async function relatedPosts(slug: string, limit = 3) {
  const posts = await getPosts();
  const post = posts.find((p) => p.slug === slug);
  if (!post) return posts.slice(0, limit);
  return [...posts.filter((p) => p.slug !== slug && p.category === post.category), ...posts.filter((p) => p.slug !== slug && p.category !== post.category)].slice(0, limit);
}
