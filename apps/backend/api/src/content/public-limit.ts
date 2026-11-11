import type { MiddlewareHandler } from "hono";
import type { AppEnv } from "../types.js";
import { fail } from "../lib/http.js";
import * as limiter from "../lib/rate-limit.js";

/**
 * Content reads per IP per 15 minutes. The website's own servers fetch
 * through a handful of addresses (a build reads every article), so this is
 * far above the booking reads' limit; it only stops a scraper. One budget
 * across all the public content routes.
 */
export const CONTENT_READS_PER_IP = 3000;

export const publicContentLimit: MiddlewareHandler<AppEnv> = async (c, next) => {
  const { blocked } = await limiter.reserve([{ key: `public:content:${c.get("ip")}`, max: CONTENT_READS_PER_IP, windowSeconds: 15 * 60 }]);
  if (blocked) fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.");
  await next();
};
