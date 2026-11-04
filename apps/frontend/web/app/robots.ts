import type { MetadataRoute } from "next";
import { absoluteUrl } from "@/lib/site-url";

export const dynamic = "force-static";

/** Public pages only (plan §5.5); portals and sign-in pages are also noindex in their layouts. */
export default function robots(): MetadataRoute.Robots {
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
