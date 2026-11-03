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

/** Bookable from the website: listed, and taking new patients (or sign-up would end in a refusal). */
const bookable = (p: PlainProfile | null | undefined): p is PlainProfile => !!p && isListable(p) && p.acceptingPatients;

/** Public reads per IP per 15 minutes: plenty for someone choosing a time, too few to scrape. */
export const PUBLIC_READS_PER_IP = 120;

const activeServices = (p: PlainProfile): TherapistService[] =>
  p.services
    .filter((s) => s.active)
    .map((s) => ({ id: s.id, type: s.type as TherapistService["type"], durationMinutes: s.durationMinutes, priceCents: s.priceCents, active: true }));

/**
 * What the public website needs to offer real times before anyone signs up:
 * bookable therapists and their services, and open start times. Only what a
 * practice would print on a flyer; no patient data, no registration numbers,
 * no weekly schedule. Booking itself still needs an account.
 */
export function publicRoutes(env: Env) {
  const r = new Hono<AppEnv>();

  r.use("*", async (c: Context<AppEnv>, next) => {
    const { blocked } = await limiter.reserve([
      { key: `public:ip:${c.get("ip")}`, max: PUBLIC_READS_PER_IP, windowSeconds: 15 * 60 },
    ]);
    if (blocked) fail(429, "rate_limited", "Too many requests. Please wait a few minutes and try again.");
    await next();
  });

  r.get("/booking", async (c) => {
    const users = await User.find({ userType: "doctor", status: "approved", isVerified: true }).sort({ _id: 1 }).select("name").limit(20).lean();
    const profiles = await TherapistProfile.find({ userId: { $in: users.map((u) => u._id) } }).lean();
    const byUser = new Map(profiles.map((p) => [String(p.userId), p as unknown as PlainProfile]));

    const body: PublicBookingResponse = {
      open: env.patientDataEnabled,
      therapists: users.flatMap((u) => {
        const p = byUser.get(String(u._id));
        if (!bookable(p)) return [];
        return [{ id: String(u._id), name: u.name ?? "", title: p.title, timeZone: p.timeZone, services: activeServices(p) }];
      }),
    };
    return c.json(body);
  });

  r.get("/therapists/:id/slots", zValidator("query", publicSlotsQuerySchema, validationHook), async (c) => {
    const id = c.req.param("id");
    const { serviceId, from, days = 7 } = c.req.valid("query");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Therapist not found.");

    const user = await User.findOne({ _id: id, userType: "doctor", status: "approved", isVerified: true }).select("_id").lean();
    const profile = user ? ((await TherapistProfile.findOne({ userId: user._id }).lean()) as unknown as PlainProfile | null) : null;
    if (!user || !bookable(profile)) fail(404, "not_found", "Therapist not found.");
    const service = profile.services.find((s) => s.id === serviceId && s.active);
    if (!service) fail(404, "not_found", "That service isn't available.");

    return c.json(await openSlots(user._id, profile, service.durationMinutes, from, days));
  });

  return r;
}
