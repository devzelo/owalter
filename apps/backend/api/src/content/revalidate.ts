import type { Env } from "../env.js";
import { inBackground } from "../lib/background.js";

/**
 * Tells the website to refresh the pages showing this content (plan §7.3),
 * after the response: a slow or unreachable site mustn't hold up the admin.
 * Without the endpoint set, the pages still refresh on their own window.
 */
export function revalidateSite(env: Env, tags: string[]) {
  const url = env.WEB_REVALIDATE_URL;
  const secret = env.REVALIDATE_SECRET;
  if (!url || !secret) return;
  inBackground("revalidate", async () => {
    const res = await fetch(url, {
      method: "POST",
      headers: { "content-type": "application/json", authorization: `Bearer ${secret}` },
      body: JSON.stringify({ tags }),
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) console.error(`[revalidate] the website answered ${res.status}`);
  });
}
