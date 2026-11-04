/**
 * `npm run dist` sets BUILD_EXPORT=true to emit a fully static site.
 *
 * The export uses its own distDir so it never clobbers the `.next` cache a
 * running `next dev` is using, and trailingSlash gives every route its own
 * `index.html` — which any plain static server can serve without rewrite rules.
 */
import { legacyRedirects } from "./redirects.mjs";

const isExport = process.env.BUILD_EXPORT === "true";

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them in place.
  transpilePackages: ["@owalter/ui", "@owalter/contracts", "@owalter/api-client"],
  // Old orlandowalters.com URLs (redirects.mjs). A static export can't redirect, so the demo build skips them.
  ...(isExport ? {} : { redirects: async () => legacyRedirects() }),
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
