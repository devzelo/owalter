/** NEXT_DIST_DIR lets a second build or `next dev` run beside another without sharing its `.next`. */
const distDir = process.env.NEXT_DIST_DIR;

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Workspace packages ship TypeScript source; Next compiles them in place.
  transpilePackages: ["@owalter/ui", "@owalter/contracts", "@owalter/api-client"],
  ...(distDir ? { distDir } : {}),
  // The admin portal must never be indexed, whatever the hosting setup.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      },
    ];
  },
};

export default nextConfig;
