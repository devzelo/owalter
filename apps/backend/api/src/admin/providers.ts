import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  providerProfileInputSchema,
  type AccountStatus,
  type AdminProvider,
  type AdminProviderResponse,
  type AdminProvidersResponse,
  type NotificationEvent,
} from "@owalter/contracts";
import { TherapistProfile, User } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { notifyAccount } from "../notifications/notify.js";
import type { PlainProfile } from "../therapists/routes.js";
import { withVisitTypes, withVisitTypesOne } from "../visit-types/routes.js";

type Account = { _id: mongoose.Types.ObjectId; name?: string | null; status?: string | null };
type Stored = PlainProfile & { updatedAt?: Date };

/** A therapist with no profile yet: what the directory would show (nothing). */
const BLANK: PlainProfile = {
  discipline: "",
  registrationNumber: "",
  title: "",
  bio: "",
  location: "",
  languages: [],
  focusAreas: [],
  experienceYears: 0,
  education: "",
  timeZone: "America/New_York",
  acceptingPatients: true,
  listed: true,
  availability: [],
  services: [],
};

/** The fields an admin edits, in the order the audit names them. */
const EDITABLE = ["title", "bio", "location", "languages", "focusAreas", "experienceYears", "education", "acceptingPatients", "listed"] as const;

function toProvider(user: Account, p: Stored | null): AdminProvider {
  const profile = p ?? BLANK;
  const listed = profile.listed !== false;
  const notListedBecause: AdminProvider["notListedBecause"] = [];
  if (user.status !== "approved") notListedBecause.push("not_approved");
  if (!listed) notListedBecause.push("hidden");
  if (profile.availability.length === 0) notListedBecause.push("no_hours");
  if (!profile.services.some((s) => s.active ?? true)) notListedBecause.push("no_services");
  if (!profile.acceptingPatients) notListedBecause.push("not_accepting");
  return {
    id: String(user._id),
    name: user.name ?? "",
    status: (user.status ?? "pending") as AccountStatus,
    discipline: profile.discipline,
    title: profile.title,
    bio: profile.bio,
    location: profile.location,
    languages: profile.languages,
    focusAreas: profile.focusAreas,
    experienceYears: profile.experienceYears,
    education: profile.education,
    acceptingPatients: profile.acceptingPatients,
    listed,
    notListedBecause,
    updatedAt: p?.updatedAt ? p.updatedAt.toISOString() : null,
  };
}

/**
 * Provider profiles (plan §7.1): what patients see of each therapist, and
 * whether they can find and book them. An admin can correct a profile and
 * take a therapist out of the directory or put them back; hours, services and
 * prices stay the therapist's own. The therapist is told of every change, in
 * their notifications. Nothing here is about a patient.
 */
export function adminProviderRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const findTherapist = async (id: string) => {
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Therapist not found.");
    const user = (await User.findOne({ _id: id, userType: "doctor", isVerified: true }).select("name status").lean()) as Account | null;
    if (!user) fail(404, "not_found", "Therapist not found.");
    return user;
  };

  r.get("/", async (c) => {
    const users = (await User.find({ userType: "doctor", isVerified: true }).select("name status").sort({ name: 1 }).lean()) as Account[];
    const profiles = (await withVisitTypes(await TherapistProfile.find({ userId: { $in: users.map((u) => u._id) } }).lean())) as unknown as (Stored & { userId: mongoose.Types.ObjectId })[];
    const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
    const body: AdminProvidersResponse = { providers: users.map((u) => toProvider(u, byUser.get(String(u._id)) ?? null)) };
    return c.json(body);
  });

  r.get("/:id", async (c) => {
    const user = await findTherapist(c.req.param("id"));
    const profile = (await withVisitTypesOne(await TherapistProfile.findOne({ userId: user._id }).lean())) as unknown as Stored | null;
    const body: AdminProviderResponse = { provider: toProvider(user, profile) };
    return c.json(body);
  });

  r.put("/:id", zValidator("json", providerProfileInputSchema, validationHook), async (c) => {
    const user = await findTherapist(c.req.param("id"));
    const { since, ...input } = c.req.valid("json");
    const stored = (await TherapistProfile.findOne({ userId: user._id }).lean()) as unknown as (Stored & { updatedAt?: Date }) | null;
    // Opened before the therapist's last change: refuse rather than put their old values back (QA F10).
    if (since && stored?.updatedAt && stored.updatedAt.getTime() > new Date(since).getTime()) {
      fail(409, "invalid_state", "The therapist changed this profile after you opened it. Reload to see their change, then make yours again.");
    }
    const before = stored ?? BLANK;
    const changed = EDITABLE.filter((k) => JSON.stringify(k === "listed" ? before.listed !== false : before[k]) !== JSON.stringify(input[k]));
    const profile = (await TherapistProfile.findOneAndUpdate(
      { userId: user._id },
      { $set: input },
      { upsert: true, new: true, setDefaultsOnInsert: true },
    ).lean()) as unknown as Stored;

    if (changed.length) {
      await audit(c, { action: "admin.provider_update", outcome: "success", targetType: "user", targetId: String(user._id), meta: { fields: changed.join(",") } });
      // The therapist hears of it: their profile is theirs to keep right.
      const events: NotificationEvent[] = [];
      if (changed.includes("listed")) events.push(input.listed ? "account.listed" : "account.unlisted");
      if (changed.some((k) => k !== "listed")) events.push("account.profile_edited");
      for (const event of events) await notifyAccount(user._id, event);
    }
    const body: AdminProviderResponse = { provider: toProvider(user, (await withVisitTypesOne(profile))!) };
    return c.json(body);
  });

  return r;
}
