import {
  publicArticleResponseSchema,
  publicArticlesResponseSchema,
  type ArticleBlock,
  type ArticleSummary,
} from "@owalter/contracts";
import { POSTS as SNAPSHOT, type Post } from "@/lib/data/blog";
import { getPostBody as snapshotBody } from "@/lib/data/blog-body";
import { NotFound, fromApi, readPublic } from "./api";

/* The blog, read on the server (plan §7.3): ./api says where it comes from. */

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

/** Every published article, newest first. */
export async function getPosts(): Promise<Post[]> {
  return fromApi(
    async () => publicArticlesResponseSchema.parse(await readPublic("/articles", ["articles"])).articles.map(toPost),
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
  try {
    return await fromApi(async () => {
      const { article } = publicArticleResponseSchema.parse(await readPublic(`/articles/${slug}`, ["articles", `article:${slug}`]));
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
