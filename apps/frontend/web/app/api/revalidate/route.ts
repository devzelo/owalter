import { timingSafeEqual } from "node:crypto";
import { revalidateTag } from "next/cache";

/**
 * On-demand refresh (plan §7.3): the API calls this when content is
 * published or changed, so the pages showing it update at once instead of
 * at the end of their window. Takes the shared REVALIDATE_SECRET and a list
 * of content tags; nothing else.
 *
 * Live builds only: the static demo export (BUILD_EXPORT) leaves a POST-only
 * route out. (It was route.live.ts with a custom pageExtension, which Vercel's
 * builder mistook for a page.)
 */
const TAG = /^(articles|article:[a-z0-9-]{1,120}|testimonials|faqs|podcast|episode:[a-z0-9-]{1,120}|videos|resource-hub|pages|practice)$/;

/** The public development value (.env.development): never accepted by a production server. */
const DEV_SECRET = "owalter-dev-only-revalidate-secret-not-for-production";

const authorized = (header: string | null) => {
  const secret = process.env.REVALIDATE_SECRET;
  if (!secret || !header) return false;
  if (process.env.NODE_ENV === "production" && secret === DEV_SECRET) return false;
  const given = Buffer.from(header);
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
};

export async function POST(req: Request) {
  if (!authorized(req.headers.get("authorization"))) return new Response(null, { status: 401 });
  const body = (await req.json().catch(() => null)) as { tags?: unknown } | null;
  const tags = Array.isArray(body?.tags) ? body.tags : null;
  if (!tags || tags.length === 0 || tags.length > 20 || !tags.every((t) => typeof t === "string" && TAG.test(t))) {
    return Response.json({ error: "Send { tags: [...] } with content tags only" }, { status: 400 });
  }
  for (const tag of tags as string[]) revalidateTag(tag);
  return Response.json({ revalidated: tags.length });
}
