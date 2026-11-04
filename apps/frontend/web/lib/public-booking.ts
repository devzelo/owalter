import { ApiError } from "@owalter/api-client";
import {
  publicBookingResponseSchema,
  type PublicBookingResponse,
  type PublicSlotsQuery,
  type SlotsResponse,
} from "@owalter/contracts";
import { api } from "@/lib/api";

/*
 * Loading for the website's booking widget, built so the first thing a visitor
 * sees is the form, not a spinner or an error:
 * - one request, started as soon as the script loads, shared by everything;
 * - quiet retries while the API restarts or has a blip;
 * - the last good answer (this tab, 10 minutes) shown at once, then refreshed;
 * - open times fetched ahead, so "See open times" is instant.
 * Only flyer-level data is kept: services and open times, no personal details.
 */

/** Failures worth another try: unreachable, briefly limited, or a server error. Not a 404. */
const retryable = (err: unknown) => !(err instanceof ApiError) || err.status === 0 || err.status === 429 || err.status >= 500;

export async function withRetry<T>(run: () => Promise<T>, delays: number[] = [600, 1500, 3500]): Promise<T> {
  for (let attempt = 0; ; attempt++) {
    try {
      return await run();
    } catch (err) {
      if (attempt >= delays.length || !retryable(err)) throw err;
      await new Promise((resolve) => setTimeout(resolve, delays[attempt]));
    }
  }
}

const INFO_KEY = "owalter.publicBooking";
const INFO_TTL_MS = 10 * 60 * 1000;
let inflight: Promise<PublicBookingResponse> | null = null;

/** The last answer this tab saw, if it's recent. */
export function cachedBookingInfo(): PublicBookingResponse | null {
  try {
    const raw = sessionStorage.getItem(INFO_KEY);
    if (!raw) return null;
    const { at, data } = JSON.parse(raw) as { at: number; data: unknown };
    if (Date.now() - at > INFO_TTL_MS) return null;
    const parsed = publicBookingResponseSchema.safeParse(data);
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

/** Bookable therapists and services. Concurrent callers share one request. */
export function loadBookingInfo(): Promise<PublicBookingResponse> {
  const client = api;
  if (!client) return Promise.reject(new Error("demo mode"));
  inflight ??= withRetry(() => client.publicBooking())
    .then((data) => {
      try {
        sessionStorage.setItem(INFO_KEY, JSON.stringify({ at: Date.now(), data }));
      } catch {
        // Storage blocked: it just won't be instant next time.
      }
      return data;
    })
    .finally(() => {
      inflight = null;
    });
  return inflight;
}

const SLOTS_TTL_MS = 2 * 60 * 1000;
type SlotEntry = { at: number; promise: Promise<SlotsResponse>; data?: SlotsResponse };
const slotCache = new Map<string, SlotEntry>();
const slotKey = (therapistId: string, q: PublicSlotsQuery) => `${therapistId}|${q.serviceId}|${q.from ?? ""}|${q.days ?? ""}`;

/** Open times for a range, from a two-minute cache when possible. The API checks again on booking. */
export function loadSlots(therapistId: string, q: PublicSlotsQuery, fresh = false): Promise<SlotsResponse> {
  const client = api;
  if (!client) return Promise.reject(new Error("demo mode"));
  const key = slotKey(therapistId, q);
  const hit = slotCache.get(key);
  if (!fresh && hit && Date.now() - hit.at < SLOTS_TTL_MS) return hit.promise;
  const entry: SlotEntry = { at: Date.now(), promise: withRetry(() => client.publicSlots(therapistId, q), [500, 1500]) };
  entry.promise.then(
    (data) => {
      entry.data = data;
    },
    () => slotCache.delete(key),
  );
  slotCache.set(key, entry);
  return entry.promise;
}

/** Already-loaded open times, for rendering without a loading state. */
export function peekSlots(therapistId: string, q: PublicSlotsQuery): SlotsResponse | undefined {
  const hit = slotCache.get(slotKey(therapistId, q));
  return hit && Date.now() - hit.at < SLOTS_TTL_MS ? hit.data : undefined;
}

// Start straight away: by the time the page is interactive the answer is usually in.
if (typeof window !== "undefined" && api) void loadBookingInfo().catch(() => undefined);
