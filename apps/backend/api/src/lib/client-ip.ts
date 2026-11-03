import type { Context } from "hono";
import { getConnInfo } from "@hono/node-server/conninfo";

/**
 * The client's IP, for rate limiting and the audit log.
 *
 * Behind Cloud Run the socket address is Google's front end, which appends
 * the real client IP to X-Forwarded-For. Anything earlier in that header is
 * client-supplied and spoofable, so only the last hop is trusted, and only
 * when TRUST_PROXY is on.
 */
export function clientIp(c: Context, trustProxy: boolean): string {
  if (trustProxy) {
    const hops = (c.req.header("x-forwarded-for") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (hops.length > 0) return hops[hops.length - 1]!;
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    // No Node socket (e.g. app.request() in tests).
    return "unknown";
  }
}
