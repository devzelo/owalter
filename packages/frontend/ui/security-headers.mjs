/**
 * Security headers for both Next apps (plan §8.2; QA 2026-11-23 W14/S5).
 *
 * The Content-Security-Policy allows only this origin, the API
 * (NEXT_PUBLIC_API_URL) and what each app names: the website's YouTube
 * (no-cookie) and podcast player frames, and Google Analytics when
 * NEXT_PUBLIC_GA_ID is set. `frame-ancestors 'none'` stops other sites
 * framing either app (clickjacking). Scripts and styles allow 'unsafe-inline'
 * because Next's bootstrap and the theme script are inline and the pages are
 * static or cached (no per-request nonce); everything else, including
 * <object>, <base> and form targets, is locked to this origin.
 *
 * Payments (6.6) and video (6.7) add their providers' origins here.
 * Plain JavaScript: next.config.mjs loads it without TypeScript.
 */

const originOf = (url) => {
  try {
    return new URL(url).origin;
  } catch {
    return null;
  }
};

/**
 * @param {{
 *   frames?: string[],         // origins allowed in <iframe>
 *   analytics?: boolean,       // allow Google Analytics when NEXT_PUBLIC_GA_ID is set
 *   referrer?: string,
 *   permissions: string,       // the Permissions-Policy value
 * }} options
 * @returns {{ key: string, value: string }[]}
 */
export function securityHeaders({ frames = [], analytics = false, referrer = "strict-origin-when-cross-origin", permissions }) {
  const dev = process.env.NODE_ENV !== "production";
  const api = originOf(process.env.NEXT_PUBLIC_API_URL ?? "");
  const ga = analytics && /^G-[A-Z0-9]+$/.test(process.env.NEXT_PUBLIC_GA_ID ?? "");
  const gaScripts = ga ? ["https://www.googletagmanager.com"] : [];
  const gaHits = ga ? ["https://*.google-analytics.com", "https://*.analytics.google.com", "https://www.googletagmanager.com"] : [];

  const policy = {
    "default-src": ["'self'"],
    // 'unsafe-eval' only for `next dev` (React refresh); never in a build.
    "script-src": ["'self'", "'unsafe-inline'", ...(dev ? ["'unsafe-eval'"] : []), ...gaScripts],
    "style-src": ["'self'", "'unsafe-inline'"],
    "img-src": ["'self'", "data:", "blob:", ...gaHits],
    "font-src": ["'self'", "data:"],
    "connect-src": ["'self'", ...(api ? [api] : []), ...gaHits, ...(dev ? ["ws:", "wss:"] : [])],
    "frame-src": frames.length ? frames : ["'none'"],
    "media-src": ["'self'"],
    "worker-src": ["'self'", "blob:"],
    "manifest-src": ["'self'"],
    "object-src": ["'none'"],
    "base-uri": ["'self'"],
    "form-action": ["'self'"],
    "frame-ancestors": ["'none'"],
  };
  const csp = Object.entries(policy)
    .map(([directive, sources]) => `${directive} ${sources.join(" ")}`)
    .join("; ");

  return [
    { key: "Content-Security-Policy", value: csp },
    // Ignored over plain http (localhost); two years on the real domains.
    { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
    { key: "X-Frame-Options", value: "DENY" },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: referrer },
    { key: "Permissions-Policy", value: permissions },
    { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ];
}
