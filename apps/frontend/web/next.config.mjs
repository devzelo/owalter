/**
 * `npm run dist` sets BUILD_EXPORT=true to emit a fully static site.
 *
 * The export uses its own distDir so it never clobbers the `.next` cache a
 * running `next dev` is using, and trailingSlash gives every route its own
 * `index.html` — which any plain static server can serve without rewrite rules.
 */
import { apiProxy } from "@owalter/ui/api-proxy";
import { securityHeaders } from "@owalter/ui/security-headers";
import { legacyRedirects } from "./redirects.mjs";

const isExport = process.env.BUILD_EXPORT === "true";

/** A preview shared for feedback: every page says noindex, whatever its own metadata says. */
const noindex = process.env.SITE_NOINDEX === "true";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them in place.
  transpilePackages: ["@owalter/ui", "@owalter/contracts", "@owalter/api-client"],
  // Old orlandowalters.com URLs (redirects.mjs). A static export can't redirect, so the demo build skips them.
  ...(isExport ? {} : { redirects: async () => legacyRedirects() }),
  // `/backend/...` → the API, when it's on another domain (a preview; see @owalter/ui/api-proxy).
  ...(isExport ? {} : apiProxy()),
  // Security headers on every page (a static export can't send headers; its host sets them).
  // Camera and microphone stay allowed here for the portal's video sessions (6.7).
  ...(isExport
    ? {}
    : {
        headers: async () => [
          {
            source: "/:path*",
            headers: [
              ...securityHeaders({
                frames: ["https://www.youtube-nocookie.com", "https://player.rss.com"],
                analytics: true,
                permissions: "camera=(self), microphone=(self), geolocation=(), payment=(), usb=(), browsing-topics=()",
              }),
              ...(noindex ? [{ key: "X-Robots-Tag", value: "noindex, nofollow" }] : []),
            ],
          },
        ],
      }),
  // `*.live.ts` routes exist only in live builds: the static export can't hold a POST endpoint (app/api/revalidate).
  pageExtensions: isExport ? ["tsx", "ts", "jsx", "js"] : ["tsx", "ts", "jsx", "js", "live.ts"],
  ...(isExport
    ? {
        output: "export",
        distDir: ".next-export",
        trailingSlash: true,
        images: { unoptimized: true },
      }
    : {}),
};

export default nextConfig;
