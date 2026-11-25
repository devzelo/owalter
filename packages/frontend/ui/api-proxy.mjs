/**
 * The `/backend` proxy, for hosting where the website, the admin portal and
 * the API are on different domains (a preview on *.vercel.app and
 * *.onrender.com). Sign-in cookies only travel between pages and an API on
 * the same site, so the browser calls this app's own `/backend/...`, and the
 * app passes each request on to the API. The API's cookie then belongs to
 * this app's address.
 *
 * On: NEXT_PUBLIC_API_URL is a path (`/backend`) and API_ORIGIN is the API's
 * address (`https://owalter-api.onrender.com`). Off (the API shares the site's
 * domain, or local development): NEXT_PUBLIC_API_URL is a full address and
 * nothing is proxied.
 *
 * Plain JavaScript: next.config.mjs loads it without TypeScript.
 */
export function apiProxy() {
  const prefix = (process.env.NEXT_PUBLIC_API_URL ?? "").replace(/\/+$/, "");
  if (!prefix.startsWith("/")) return {};
  const origin = (process.env.API_ORIGIN ?? "").replace(/\/+$/, "");
  if (!/^https?:\/\//.test(origin)) {
    throw new Error(`NEXT_PUBLIC_API_URL is the path "${prefix}", so API_ORIGIN must be the API's address (https://…).`);
  }
  return {
    rewrites: async () => ({
      // Before the app's own routes, so nothing here can shadow the API.
      beforeFiles: [{ source: `${prefix}/:path*`, destination: `${origin}/:path*` }],
    }),
  };
}
