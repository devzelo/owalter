/**
 * Content read on the server from the API (plan §7.3): the blog, reviews,
 * FAQs.
 *
 * Live (an API is set and this isn't the static export): from the API,
 * cached and refreshed at most every REVALIDATE_SECONDS, or at once when the
 * API reports a change (app/api/revalidate). Otherwise, the demo: the
 * snapshots in content/.
 *
 * If the API can't be reached while the site is being built (CI, a laptop),
 * the build uses the snapshot rather than failing or showing empty pages;
 * the pages refresh from the API within the window. At any other time the
 * error is let through, so the last good page stays up instead of the
 * snapshot.
 */
export const REVALIDATE_SECONDS = 300;

const PUBLIC_API = process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "");
/**
 * Where the server itself reads from. When the browser goes through this
 * site's `/backend` proxy (NEXT_PUBLIC_API_URL is a path, for hosts on
 * different domains), API_ORIGIN is the API's own address.
 */
const API = process.env.API_ORIGIN?.replace(/\/+$/, "") || (PUBLIC_API && /^https?:\/\//.test(PUBLIC_API) ? PUBLIC_API : undefined);
export const LIVE = Boolean(PUBLIC_API) && process.env.BUILD_EXPORT !== "true";
const BUILDING = process.env.NEXT_PHASE === "phase-production-build";

export class NotFound extends Error {}

/** GET `/public<path>`, cached under these tags. */
export async function readPublic(path: string, tags: string[]): Promise<unknown> {
  const res = await fetch(`${API}/public${path}`, { next: { revalidate: REVALIDATE_SECONDS, tags } });
  if (res.status === 404) throw new NotFound();
  if (!res.ok) throw new Error(`Content API answered ${res.status} for ${path}`);
  return res.json();
}

/** From the API when live; from the snapshot in the demo, or on the API's failure during a build only. */
export async function fromApi<T>(read: () => Promise<T>, snapshot: () => T): Promise<T> {
  if (!LIVE) return snapshot();
  try {
    return await read();
  } catch (err) {
    if (err instanceof NotFound || !BUILDING) throw err;
    console.warn(`[content] the API couldn't be reached during the build; using the snapshot until the pages refresh`);
    return snapshot();
  }
}

/** "2025-08-11" → "August 11, 2025": the day as written, in every time zone. */
export const longDate = (isoDate: string) =>
  new Date(`${isoDate}T12:00:00Z`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
