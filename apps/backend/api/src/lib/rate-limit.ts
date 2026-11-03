import { RateLimit } from "@owalter/db";

/* Fixed-window counters in MongoDB, so a limit holds across every API
   instance. Reads and writes are separate: callers check `count` before doing
   work and `increment` only on the outcome they want to limit (e.g. failures). */

export async function count(key: string): Promise<number> {
  const row = await RateLimit.findOne({ key, expiresAt: { $gt: new Date() } }).lean();
  return row?.count ?? 0;
}

export async function increment(key: string, windowSeconds: number): Promise<number> {
  const now = new Date();
  const live = await RateLimit.findOneAndUpdate(
    { key, expiresAt: { $gt: now } },
    { $inc: { count: 1 } },
    { new: true },
  ).lean();
  if (live) return live.count;

  // No live window (none yet, or expired but not yet swept by the TTL index).
  try {
    await RateLimit.updateOne(
      { key },
      { $set: { count: 1, expiresAt: new Date(now.getTime() + windowSeconds * 1000) } },
      { upsert: true },
    );
    return 1;
  } catch (err) {
    // Two requests raced to open the window; the other one won — count on it.
    if ((err as { code?: number }).code === 11000) return increment(key, windowSeconds);
    throw err;
  }
}

export async function reset(key: string) {
  await RateLimit.deleteOne({ key });
}
