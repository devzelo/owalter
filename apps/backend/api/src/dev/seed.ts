import { DateTime } from "luxon";
import { Appointment, Exercise, TherapistProfile, User, hashPassword } from "@owalter/db";
import { cellsFor } from "../appointments/slots.js";
import type { SecretBox } from "../lib/secret-box.js";

/**
 * Synthetic data for local development and demos. These people don't exist:
 * real patient data never enters a non-production environment (BAA §9.1). The
 * passwords are public on purpose; never use them anywhere real.
 */
export const SYNTHETIC_ACCOUNTS = {
  patient: { name: "Jordan Meyer", email: "patient.demo@example.com", password: "Demo-Patient-2026" },
  therapist: { name: "Dr. Alex Morgan", email: "therapist.demo@example.com", password: "Demo-Therapist-2026" },
  therapist2: { name: "Dr. Sam Rivera", email: "therapist2.demo@example.com", password: "Demo-Therapist-2026" },
  pendingTherapist: { name: "Taylor Brooks", email: "pending.demo@example.com", password: "Demo-Therapist-2026" },
} as const;

const ZONE = "America/New_York";
const WEEKDAYS = [1, 2, 3, 4, 5].map((day) => ({ day, from: "09:00", to: "17:00" }));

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
  const therapist2Id = await ensureUser(own(SYNTHETIC_ACCOUNTS.therapist2), "doctor", "approved");
  const pendingId = await ensureUser(own(SYNTHETIC_ACCOUNTS.pendingTherapist), "doctor", "pending");

  await TherapistProfile.updateOne(
    { userId: therapistId },
    {
      $set: {
        discipline: "Physical Therapy",
        registrationNumber: "PT-DEMO-1001",
        title: "Doctor of Physical Therapy",
        bio: "Synthetic demo profile. Hands-on rehabilitation with clear, measurable goals.",
        location: "Pembroke Pines, FL",
        languages: ["English", "Spanish"],
        focusAreas: ["Back Pain & Sciatica", "Knee & Hip", "Head & Neck"],
        experienceYears: 12,
        education: "Doctor of Physical Therapy",
        timeZone: ZONE,
        acceptingPatients: true,
        availability: WEEKDAYS,
        services: [
          { id: "in-person-45", type: "in_person", durationMinutes: 45, priceCents: 9500, active: true },
          { id: "video-30", type: "video", durationMinutes: 30, priceCents: 7000, active: true },
          { id: "assessment-60", type: "assessment", durationMinutes: 60, priceCents: 13000, active: true },
        ],
      },
    },
    { upsert: true },
  );
  await TherapistProfile.updateOne(
    { userId: therapist2Id },
    {
      $set: {
        discipline: "Occupational Therapy",
        registrationNumber: "OT-DEMO-2002",
        title: "Occupational Therapist",
        bio: "Synthetic demo profile. Practical support for everyday movement at home and at work.",
        location: "Fort Lauderdale, FL",
        languages: ["English"],
        focusAreas: ["Shoulder, Elbow, Wrist & Hand", "Foot & Ankle"],
        experienceYears: 7,
        education: "Master of Occupational Therapy",
        timeZone: ZONE,
        acceptingPatients: true,
        availability: [1, 3, 5].map((day) => ({ day, from: "10:00", to: "16:00" })),
        services: [
          { id: "video-45", type: "video", durationMinutes: 45, priceCents: 8000, active: true },
          { id: "home-60", type: "home_visit", durationMinutes: 60, priceCents: 14000, active: true },
        ],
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
    serviceId: "in-person-45",
    serviceType: "in_person",
    durationMinutes: 45,
    priceCents: 9500,
    location: "Pembroke Pines, FL",
    startsAt,
    endsAt: new Date(startsAt.getTime() + 45 * 60_000),
    slotKeys: cellsFor(startsAt, 45),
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
