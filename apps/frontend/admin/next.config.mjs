import { apiProxy } from "@owalter/ui/api-proxy";
import { securityHeaders } from "@owalter/ui/security-headers";

/** NEXT_DIST_DIR lets a second build or `next dev` run beside another without sharing its `.next`. */
const distDir = process.env.NEXT_DIST_DIR;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them in place.
  transpilePackages: ["@owalter/ui", "@owalter/contracts", "@owalter/api-client"],
  ...(distDir ? { distDir } : {}),
  // `/backend/...` → the API, when it's on another domain (a preview; see @owalter/ui/api-proxy).
  ...apiProxy(),
  // Never indexed, whatever the hosting setup; never framed; nothing loaded from other origins but the API.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          ...securityHeaders({
            referrer: "same-origin",
            permissions: "camera=(), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          }),
        ],
      },
    ];
  },
};

export default nextConfig;
