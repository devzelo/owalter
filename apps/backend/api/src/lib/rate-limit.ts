import { RateLimit } from "@owalter/db";

/* Fixed-window counters in MongoDB, so a limit holds across every API
   instance. An attempt is counted *before* the work it guards (a password
   check, an email), atomically, so parallel requests can't slip past a limit;
   callers that only limit failures hand the attempt back on success. */

export type Limit = { key: string; max: number; windowSeconds: number };

export async function count(key: string): Promise<number> {
  const row = await RateLimit.findOne({ key, expiresAt: { $gt: new Date() } }).lean();
  return row?.count ?? 0;
}

/** Counts one attempt and returns the window's new total. */
export async function hit(key: string, windowSeconds: number): Promise<number> {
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
      { key, $or: [{ expiresAt: { $lte: now } }, { expiresAt: { $exists: false } }] },
      { $set: { count: 1, expiresAt: new Date(now.getTime() + windowSeconds * 1000) } },
      { upsert: true },
    );
    return 1;
  } catch (err) {
    // Another request opened the window first: count against it.
    if ((err as { code?: number }).code === 11000) return hit(key, windowSeconds);
    throw err;
  }
}

/** Hands back an attempt counted by `hit`, e.g. once it turned out not to be a failure. */
export async function refund(key: string) {
  await RateLimit.updateOne({ key, expiresAt: { $gt: new Date() }, count: { $gt: 0 } }, { $inc: { count: -1 } });
}

export async function reset(key: string) {
  await RateLimit.deleteOne({ key });
}

/**
 * Counts one attempt against every limit. `blocked` when any is over;
 * `firstRefusal` only for the request that first went over in a window, so a
 * flood writes one audit row, not thousands.
 */
export async function reserve(limits: Limit[]) {
  const totals = await Promise.all(limits.map((l) => hit(l.key, l.windowSeconds)));
  const over = totals.map((total, i) => total - limits[i]!.max);
  const blocked = over.some((n) => n > 0);
  // A refused attempt counts only against the limits it's over. Otherwise one
  // address, already stopped by its own limit, could keep pushing an
  // account-wide counter until the owner is locked out from everywhere.
  if (blocked) await Promise.all(limits.map((l, i) => (over[i]! > 0 ? undefined : refund(l.key))));
  return { blocked, firstRefusal: over.some((n) => n === 1) };
}

/** Refunds an attempt counted by `reserve`. */
export async function release(limits: Limit[]) {
  await Promise.all(limits.map((l) => refund(l.key)));
}
