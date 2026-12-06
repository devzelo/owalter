import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import { publicSlotsQuerySchema, type PublicBookingResponse, type TherapistService } from "@owalter/contracts";
import { TherapistProfile, User } from "@owalter/db";
import { validationHook } from "../auth/validation.js";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { fail } from "../lib/http.js";
import * as limiter from "../lib/rate-limit.js";
import { isListable, openSlots, type PlainProfile } from "../therapists/routes.js";
import { withVisitTypes, withVisitTypesOne } from "../visit-types/routes.js";

/** Bookable from the website: listed, and taking new patients (or sign-up would end in a refusal). */
const bookable = (p: PlainProfile | null | undefined): p is PlainProfile => !!p && isListable(p) && p.acceptingPatients;

/** Public reads per IP per 15 minutes: plenty for a household or office choosing a time, too few to scrape. */
export const PUBLIC_READS_PER_IP = 300;

const activeServices = (p: PlainProfile): TherapistService[] =>
  p.services
    .filter((s) => s.active)
    .map((s) => ({
      id: s.id,
      type: s.type as TherapistService["type"],
      ...(s.name ? { name: s.name } : {}),
      durationMinutes: s.durationMinutes,
      priceCents: s.priceCents,
      ...(s.priceFrom ? { priceFrom: true } : {}),
      active: true,
    }));

/**
 * What the public website needs to offer real times before anyone signs up:
 * bookable therapists and their services, and open start times. Only what a
 * practice would print on a flyer; no patient data, no registration numbers,
 * no weekly schedule. Booking itself still needs an account.
 */
/** Counts this read against the IP's limit. Run alongside the queries: one round trip, not two. */
const overLimit = async (c: Context<AppEnv>) =>
  (await limiter.reserve([{ key: `public:ip:${c.get("ip")}`, max: PUBLIC_READS_PER_IP, windowSeconds: 15 * 60 }])).blocked;
const refuse = () => fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.");

type TherapistRow = { _id: mongoose.Types.ObjectId; name?: string; profile?: PlainProfile };

export function publicRoutes(env: Env) {
  const r = new Hono<AppEnv>();

  r.get("/booking", async (c) => {
    // Therapists and their profiles in one query: the website waits on this.
    const [blocked, rows] = await Promise.all([
      overLimit(c),
      User.aggregate<TherapistRow>([
        { $match: { userType: "doctor", status: "approved", isVerified: true } },
        { $sort: { _id: 1 } },
        { $limit: 20 },
        { $lookup: { from: TherapistProfile.collection.name, localField: "_id", foreignField: "userId", as: "profile" } },
        { $project: { name: 1, profile: { $first: "$profile" } } },
      ]),
    ]);
    if (blocked) refuse();
    await withVisitTypes(rows.flatMap((row) => (row.profile ? [row.profile] : [])));

    const body: PublicBookingResponse = {
      open: env.patientDataEnabled,
      therapists: rows.flatMap(({ _id, name, profile: p }) =>
        bookable(p) ? [{ id: String(_id), name: name ?? "", title: p.title, timeZone: p.timeZone, services: activeServices(p) }] : [],
      ),
    };
    return c.json(body);
  });

  r.get("/therapists/:id/slots", zValidator("query", publicSlotsQuerySchema, validationHook), async (c) => {
    const id = c.req.param("id");
    const { serviceId, from, days = 7 } = c.req.valid("query");
    if (!mongoose.isValidObjectId(id)) {
      if (await overLimit(c)) refuse();
      fail(404, "not_found", "Therapist not found.");
    }

    const [blocked, user, profile] = await Promise.all([
      overLimit(c),
      User.findOne({ _id: id, userType: "doctor", status: "approved", isVerified: true }).select("_id").lean(),
      TherapistProfile.findOne({ userId: id })
        .lean()
        .then((p) => withVisitTypesOne(p as unknown as PlainProfile | null)),
    ]);
    if (blocked) refuse();
    if (!user || !bookable(profile)) fail(404, "not_found", "Therapist not found.");
    const service = profile.services.find((s) => s.id === serviceId && s.active);
    if (!service) fail(404, "not_found", "That service isn't available.");

    return c.json(await openSlots(user._id, profile, service.durationMinutes, from, days));
  });

  return r;
}
