import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

/** Public pages only (plan §5.5); portals and sign-in pages are also noindex in their layouts. */
export default function robots(): MetadataRoute.Robots {
  // A preview shared for feedback stays out of search engines entirely (SITE_NOINDEX=true).
  if (process.env.SITE_NOINDEX === "true") return { rules: [{ userAgent: "*", disallow: "/" }] };
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: ["/patient", "/therapist", "/login", "/signup", "/verify-email", "/forgot-password"],
      },
    ],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
