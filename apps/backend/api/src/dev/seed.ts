import { DateTime } from "luxon";
import { Appointment, Exercise, TherapistProfile, User, hashPassword } from "@owalter/db";
import { cellsFor } from "../appointments/slots.js";
import type { SecretBox } from "../lib/secret-box.js";
import { ensureDefaultVisitTypes } from "../visit-types/routes.js";

/**
 * Synthetic data for local development and demos. These people don't exist:
 * real patient data never enters a non-production environment (BAA §9.1). The
 * passwords are public on purpose; never use them anywhere real.
 */
export const SYNTHETIC_ACCOUNTS = {
  patient: { name: "Jordan Meyer", email: "patient.demo@example.com", password: "Demo-Patient-2026" },
  /** The practice's own provider, Dr. Walters (client feedback 2026-12-03, 1.9): his public details only, a synthetic login. */
  therapist: { name: "Dr. Orlando Walters", email: "therapist.demo@example.com", password: "Demo-Therapist-2026" },
  /** A second therapist for access checks (another therapist can't see the first one's patients). Never listed. */
  therapist2: { name: "Dr. Sam Rivera", email: "therapist2.demo@example.com", password: "Demo-Therapist-2026" },
  pendingTherapist: { name: "Taylor Brooks", email: "pending.demo@example.com", password: "Demo-Therapist-2026" },
} as const;

const ZONE = "America/New_York";
/** The practice's hours, Monday to Saturday 7 AM to 7 PM (client feedback 2026-12-03, 1.4). */
const PRACTICE_HOURS = [1, 2, 3, 4, 5, 6].map((day) => ({ day, from: "07:00", to: "19:00" }));

/** The nth weekday from today at a clinic-local hour (negative = in the past). */
function weekdayAt(offset: number, hour: number) {
  let date = DateTime.now().setZone(ZONE).startOf("day");
  for (let left = Math.abs(offset); left > 0; ) {
    date = date.plus({ days: Math.sign(offset) });
    if (date.weekday <= 5) left--;
  }
  return date.set({ hour }).toJSDate();
}

async function ensureUser(
  account: { name: string; email: string; password: string },
  userType: "patient" | "doctor",
  status: "approved" | "pending",
) {
  const existing = await User.findOne({ email: account.email }).select("_id").lean();
  if (existing) return existing._id;
  const user = await User.create({
    name: account.name,
    email: account.email,
    password: await hashPassword(account.password),
    userType,
    status,
    isVerified: true,
    isOnboarded: true,
    termsAcceptedAt: new Date(),
  });
  return user._id;
}

/**
 * Fills an empty development database. Refuses to run in production.
 * `password`: one private password for every synthetic account instead of the
 * public ones (a preview others can reach).
 */
export async function seedDevData(dataBox: SecretBox, opts: { password?: string } = {}) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed synthetic data in production.");
  }
  const own = <T extends { password: string }>(a: T): T => (opts.password ? { ...a, password: opts.password } : a);

  const patientId = await ensureUser(own(SYNTHETIC_ACCOUNTS.patient), "patient", "approved");
  const therapistId = await ensureUser(own(SYNTHETIC_ACCOUNTS.therapist), "doctor", "approved");
  // A database seeded before he was the practice's provider had a demo name here.
  await User.updateOne({ _id: therapistId }, { $set: { name: SYNTHETIC_ACCOUNTS.therapist.name } });
  const therapist2Id = await ensureUser(own(SYNTHETIC_ACCOUNTS.therapist2), "doctor", "approved");
  const pendingId = await ensureUser(own(SYNTHETIC_ACCOUNTS.pendingTherapist), "doctor", "pending");

  // The practice's visit types (admin portal), which the therapists offer.
  const visitTypeIds = await ensureDefaultVisitTypes();

  await TherapistProfile.updateOne(
    { userId: therapistId },
    {
      $set: {
        discipline: "Physical Therapy",
        registrationNumber: "PT-DEMO-1001",
        title: "Doctor of Physical Therapy",
        bio: "Concierge, in-home physical therapy with video visits and home programs. Licensed physical therapist since 2009 and licensed massage therapist since 2004, with more than 20 years of hands-on care helping people get out of pain and back to what they love.",
        location: "Pinecrest to Parkland, FL",
        languages: ["English", "Spanish"],
        focusAreas: ["Back Pain & Sciatica", "Knee & Hip", "Head & Neck", "Shoulder, Elbow, Wrist & Hand", "Foot & Ankle"],
        experienceYears: 20,
        education: "Doctor of Physical Therapy",
        timeZone: ZONE,
        acceptingPatients: true,
        listed: true,
        availability: PRACTICE_HOURS,
        visitTypeIds,
      },
    },
    { upsert: true },
  );
  await TherapistProfile.updateOne(
    { userId: therapist2Id },
    {
      $set: {
        discipline: "Physical Therapy",
        registrationNumber: "PT-DEMO-2002",
        title: "Physical Therapist",
        bio: "Synthetic test account for access checks. Out of the practice's directory, so patients never see it.",
        location: "Fort Lauderdale, FL",
        languages: ["English"],
        focusAreas: ["Shoulder, Elbow, Wrist & Hand", "Foot & Ankle"],
        experienceYears: 7,
        education: "Doctor of Physical Therapy",
        timeZone: ZONE,
        acceptingPatients: true,
        // Dr. Walters is the only bookable provider at launch (client feedback 2026-12-03, 1.9).
        listed: false,
        availability: [1, 3, 5].map((day) => ({ day, from: "10:00", to: "16:00" })),
        visitTypeIds,
      },
    },
    { upsert: true },
  );
  await TherapistProfile.updateOne(
    { userId: pendingId },
    { $set: { discipline: "Physical Therapy", registrationNumber: "PT-DEMO-3003", title: "Physical Therapist" } },
    { upsert: true },
  );

  // A small sample library, so a therapist can build a program in development.
  // Production starts empty: the practice adds its own (plan §6.5).
  if (!(await Exercise.exists({}))) {
    const sample = "Sample library entry for development, not the practice's guidance.";
    await Exercise.create([
      { name: "Sit-to-stand", category: "Strength", bodyArea: "Knee & hip", difficulty: "Easy", equipment: "Chair", instructions: `${sample} Stand up from a chair without using your hands, then sit back down slowly.`, sets: 3, reps: 10 },
      { name: "Glute bridge hold", category: "Strength", bodyArea: "Hip & lower back", difficulty: "Easy", equipment: "Mat", instructions: `${sample} Lying on your back, knees bent, lift your hips and hold.`, sets: 3, holdSeconds: 20 },
      { name: "Heel raises", category: "Strength", bodyArea: "Ankle & calf", difficulty: "Easy", equipment: "Wall for balance", instructions: `${sample} Rise onto your toes, then lower slowly.`, sets: 3, reps: 12 },
      { name: "Single-leg stand", category: "Balance", bodyArea: "Ankle & knee", difficulty: "Moderate", equipment: "", instructions: `${sample} Stand on one leg near a counter and hold.`, sets: 3, holdSeconds: 30 },
      { name: "Hamstring stretch", category: "Stretch", bodyArea: "Back of the thigh", difficulty: "Easy", equipment: "Strap or towel", instructions: `${sample} Lying down, lift one straight leg with a strap until you feel a gentle stretch.`, sets: 2, holdSeconds: 30 },
    ]);
  }

  // The blog, reviews and FAQs, as the old site had them (plan §5.3): the public site reads them from here (§7.3).
  const { importArticles } = await import("../content/import-articles.js");
  await importArticles();
  const { importSiteContent } = await import("../content/import-site-content.js");
  await importSiteContent();

  if (await Appointment.exists({ patientId })) return;
  const book = (startsAt: Date, status: "confirmed" | "requested" | "completed", reason: string) => ({
    patientId,
    therapistId,
    // The practice's in-home visit (VISIT_TYPE_DEFAULTS[0]).
    serviceId: visitTypeIds[0]!,
    serviceType: "home_visit",
    serviceName: "In-home visit",
    durationMinutes: 60,
    priceCents: 20000,
    location: "Patient's home",
    startsAt,
    endsAt: new Date(startsAt.getTime() + 60 * 60_000),
    slotKeys: cellsFor(startsAt, 60),
    active: status !== "completed",
    status,
    reasonEnc: dataBox.seal(reason),
  });
  await Appointment.create([
    book(weekdayAt(1, 10), "confirmed", "Knee rehab: progress review"),
    book(weekdayAt(2, 14), "requested", "Lower back pain after long drives"),
    book(weekdayAt(-3, 11), "completed", "Initial mobility check"),
  ]);
}
