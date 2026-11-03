import type { Context } from "hono";
import { getConnInfo } from "@hono/node-server/conninfo";

/**
 * The client's IP, for rate limiting and the audit log.
 *
 * Each trusted proxy appends the address it received the request from to
 * X-Forwarded-For, so the client is `hops` entries from the right. Entries
 * further left are client-supplied and spoofable. With no trusted proxies
 * (local development), the socket address is the client.
 */
export function clientIp(c: Context, hops: number): string {
  if (hops > 0) {
    const chain = (c.req.header("x-forwarded-for") ?? "")
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    if (chain.length >= hops) return chain[chain.length - hops]!;
    // Fewer entries than proxies: the request didn't come through them all.
    return "unknown";
  }
  try {
    return getConnInfo(c).remote.address ?? "unknown";
  } catch {
    // No Node socket (e.g. app.request() in tests).
    return "unknown";
  }
}
