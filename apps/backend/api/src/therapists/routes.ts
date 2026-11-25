import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  slotsQuerySchema,
  therapistProfileInputSchema,
  type AvailabilityWindow,
  type ServiceType,
  type SlotsResponse,
  type TherapistListing,
  type TherapistProfile as TherapistProfileDto,
  type TherapistProfileResponse,
  type TherapistsResponse,
  type TherapistService,
} from "@owalter/contracts";
import { Appointment, TherapistProfile, User } from "@owalter/db";
import { addDays, slotsForDate, today, type Busy } from "../appointments/slots.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";

const NEXT_AVAILABLE_SEARCH_DAYS = 21;
const MAX_LISTED = 100;

/** A profile as read with `.lean()`. */
export type PlainProfile = {
  discipline: string;
  registrationNumber: string;
  title: string;
  bio: string;
  location: string;
  languages: string[];
  focusAreas: string[];
  experienceYears: number;
  education: string;
  timeZone: string;
  acceptingPatients: boolean;
  /** Missing on profiles saved before the practice could unlist anyone: listed. */
  listed?: boolean | null;
  availability: { day: number; from: string; to: string }[];
  services: { id: string; type: string; durationMinutes: number; priceCents: number; active?: boolean | null }[];
};

export const availabilityOf = (p: PlainProfile): AvailabilityWindow[] =>
  p.availability.map((w) => ({ day: w.day, from: w.from, to: w.to }));

const servicesOf = (p: PlainProfile): TherapistService[] =>
  p.services.map((s) => ({
    id: s.id,
    type: s.type as ServiceType,
    durationMinutes: s.durationMinutes,
    priceCents: s.priceCents,
    active: s.active ?? true,
  }));

/** Bookable only with something to book, some hours to book it in, and while the practice lists them. */
export const isListable = (p: PlainProfile) =>
  p.listed !== false && p.availability.length > 0 && p.services.some((s) => s.active);

/** Live appointments overlapping the given range, excluding one being rescheduled. */
export async function busyBetween(
  therapistId: mongoose.Types.ObjectId,
  start: Date,
  end: Date,
  excludeId?: string,
): Promise<Busy[]> {
  const rows = await Appointment.find({
    therapistId,
    active: true,
    startsAt: { $lt: end },
    endsAt: { $gt: start },
    ...(excludeId ? { _id: { $ne: new mongoose.Types.ObjectId(excludeId) } } : {}),
  })
    .select("startsAt endsAt")
    .lean();
  return rows.map((r) => ({ startsAt: r.startsAt, endsAt: r.endsAt }));
}

async function nextAvailableAt(userId: mongoose.Types.ObjectId, p: PlainProfile) {
  const active = p.services.filter((s) => s.active);
  if (active.length === 0 || p.availability.length === 0) return null;
  const durationMinutes = Math.min(...active.map((s) => s.durationMinutes));
  const now = new Date();
  const busy = await busyBetween(userId, now, new Date(now.getTime() + (NEXT_AVAILABLE_SEARCH_DAYS + 1) * 86_400_000));
  let date = today(p.timeZone, now);
  for (let i = 0; i < NEXT_AVAILABLE_SEARCH_DAYS; i++) {
    const slots = slotsForDate({ date, timeZone: p.timeZone, availability: availabilityOf(p), durationMinutes, busy, now });
    if (slots[0]) return slots[0];
    date = addDays(date, 1, p.timeZone);
  }
  return null;
}

export function toDto(user: { _id: unknown; name?: string | null }, p: PlainProfile): TherapistProfileDto {
  return {
    id: String(user._id),
    name: user.name ?? "",
    discipline: p.discipline,
    registrationNumber: p.registrationNumber,
    title: p.title,
    bio: p.bio,
    location: p.location,
    languages: p.languages,
    focusAreas: p.focusAreas,
    experienceYears: p.experienceYears,
    education: p.education,
    timeZone: p.timeZone,
    acceptingPatients: p.acceptingPatients,
    availability: availabilityOf(p),
    services: servicesOf(p),
    listed: p.listed !== false,
    updatedAt: (p as { updatedAt?: Date | null }).updatedAt?.toISOString() ?? null,
  };
}

/**
 * Open start times for one service over `days` days from `from` (the
 * therapist's calendar date; today by default), grouped by that calendar.
 * Shared by the signed-in pickers and the public booking widget.
 */
export async function openSlots(
  therapistId: mongoose.Types.ObjectId,
  profile: PlainProfile,
  durationMinutes: number,
  from: string | undefined,
  days: number,
  excludeId?: string,
): Promise<SlotsResponse> {
  const start = from ?? today(profile.timeZone);
  const now = new Date();
  const busy = await busyBetween(
    therapistId,
    new Date(Math.min(now.getTime(), Date.parse(`${start}T00:00:00Z`)) - 86_400_000),
    new Date(Date.parse(`${start}T00:00:00Z`) + (days + 2) * 86_400_000),
    excludeId,
  );

  const result: SlotsResponse = { timeZone: profile.timeZone, days: [] };
  let date = start;
  for (let i = 0; i < days; i++) {
    result.days.push({
      date,
      slots: slotsForDate({ date, timeZone: profile.timeZone, availability: availabilityOf(profile), durationMinutes, busy, now }),
    });
    date = addDays(date, 1, profile.timeZone);
  }
  return result;
}

export function therapistRoutes() {
  const r = new Hono<AppEnv>();

  /** The directory: approved therapists with something bookable. */
  r.get("/therapists", requireRole("patient", "therapist"), async (c) => {
    const users = await User.find({ userType: "doctor", status: "approved", isVerified: true })
      .select("name")
      .limit(MAX_LISTED)
      .lean();
    const profiles = await TherapistProfile.find({ userId: { $in: users.map((u) => u._id) } }).lean();
    const byUser = new Map(profiles.map((p) => [String(p.userId), p]));

    const therapists: TherapistListing[] = [];
    for (const user of users) {
      const p = byUser.get(String(user._id));
      if (!p || !isListable(p)) continue;
      const { registrationNumber: _r, availability: _a, listed: _l, updatedAt: _u, ...rest } = toDto(user, p);
      therapists.push({
        ...rest,
        services: rest.services.filter((s) => s.active),
        nextAvailableAt: await nextAvailableAt(user._id, p),
      });
    }
    const body: TherapistsResponse = { therapists };
    return c.json(body);
  });

  /** Open start times for a service, for the booking and rescheduling pickers. */
  r.get(
    "/therapists/:id/slots",
    requireRole("patient", "therapist"),
    zValidator("query", slotsQuerySchema, validationHook),
    async (c) => {
      const viewer = c.get("user")!;
      const id = c.req.param("id");
      const { serviceId, from, days = 7, excludeAppointment } = c.req.valid("query");
      if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Therapist not found.");
      // Therapists only ever pick times on their own calendar.
      if (viewer.role === "therapist" && viewer.id !== id) fail(403, "forbidden", "You don't have access to this.");

      const user = await User.findOne({ _id: id, userType: "doctor", status: "approved", isVerified: true })
        .select("_id")
        .lean();
      const profile = user ? await TherapistProfile.findOne({ userId: user._id }).lean() : null;
      if (!user || !profile) fail(404, "not_found", "Therapist not found.");

      // Only the requester's own appointment can be treated as free.
      const ownerField = viewer.role === "patient" ? "patientId" : "therapistId";
      const own =
        excludeAppointment && mongoose.isValidObjectId(excludeAppointment)
          ? await Appointment.findOne({ _id: excludeAppointment, [ownerField]: viewer.id }).select("serviceId").lean()
          : null;
      const excludeId = own ? excludeAppointment : undefined;

      // A retired service takes no new bookings; an existing booking for it can still move.
      const service = profile.services.find((s) => s.id === serviceId && (s.active || own?.serviceId === serviceId));
      if (!service) fail(404, "not_found", "That service isn't available.");

      const result = await openSlots(user._id, profile, service.durationMinutes, from, days, excludeId);
      return c.json(result);
    },
  );

  r.get("/therapist/profile", requireRole("therapist"), async (c) => {
    const viewer = c.get("user")!;
    const userId = new mongoose.Types.ObjectId(viewer.id);
    // Reading never writes: an upsert would stamp a new updatedAt on every view, and the
    // admin's version check (QA F10) would then see a change that never happened.
    const profile =
      (await TherapistProfile.findOne({ userId }).lean()) ??
      (await TherapistProfile.findOneAndUpdate({ userId }, { $setOnInsert: { userId } }, { upsert: true, new: true, setDefaultsOnInsert: true }).lean());
    const body: TherapistProfileResponse = { profile: toDto({ _id: viewer.id, name: viewer.name }, profile) };
    return c.json(body);
  });

  r.put(
    "/therapist/profile",
    requireRole("therapist"),
    zValidator("json", therapistProfileInputSchema, validationHook),
    async (c) => {
      const viewer = c.get("user")!;
      const userId = new mongoose.Types.ObjectId(viewer.id);
      const { since, ...input } = c.req.valid("json");
      // Opened before the practice's last change: refuse rather than undo it (QA F10).
      if (since) {
        const stored = await TherapistProfile.findOne({ userId }).select("updatedAt").lean();
        if (stored?.updatedAt && stored.updatedAt.getTime() > new Date(since).getTime()) {
          fail(409, "invalid_state", "The practice changed your profile after you opened this page. Reload to see their change, then make yours again.");
        }
      }
      const profile = await TherapistProfile.findOneAndUpdate(
        { userId },
        { $set: input },
        { upsert: true, new: true, setDefaultsOnInsert: true },
      ).lean();
      await audit(c, { action: "therapist.profile_update", outcome: "success" });
      const body: TherapistProfileResponse = { profile: toDto({ _id: viewer.id, name: viewer.name }, profile) };
      return c.json(body);
    },
  );

  return r;
}
