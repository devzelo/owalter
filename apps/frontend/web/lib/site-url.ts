/**
 * The public site's address, for canonical URLs, the sitemap and share
 * cards (plan §5.5). Set NEXT_PUBLIC_SITE_URL for staging; production is the
 * practice's existing domain, so links people already have keep working.
 */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "https://www.orlandowalters.com").replace(/\/+$/, "");

export const absoluteUrl = (path: string) => `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
