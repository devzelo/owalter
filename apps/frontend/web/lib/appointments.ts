import { SERVICE_LABELS, type Appointment as ApiAppointment, type TherapistListing } from "@owalter/contracts";
import type { Appointment } from "@/lib/data/clinical";
import type { Therapist } from "@/lib/data/people";

/* Maps API records onto the shapes the portal screens already render, so the
   same screens serve live data and the sample-data demo. Times show in the
   viewer's own time zone, in the browser (this never runs on the server). */

export type PortalAppointment = Appointment & {
  /** What the status badge says, when it's more specific than the tab. */
  statusLabel?: string;
  reference?: string;
  /** The API record, for actions. Absent in demo mode. */
  live?: ApiAppointment;
};

/** "Tue, Nov 3": US order (docs/plan §4.6). */
export function formatDay(date: Date) {
  return date.toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/** The pieces of a "Tue, Nov 3" label, for date blocks: never split the text yourself. */
export function dayParts(label: string) {
  const m = /^(\w+),? (\w+) (\d{1,2})/.exec(label);
  return m ? { weekday: m[1]!, month: m[2]!, day: m[3]! } : { weekday: label, month: "", day: "" };
}

export function timeGreeting(now = new Date()) {
  const hour = now.getHours();
  return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
}

export function formatTime(date: Date) {
  return date.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
}

/** The viewer's zone abbreviation, for "times shown in your time zone (EST)". */
export function viewerTimeZoneName() {
  const parts = new Intl.DateTimeFormat("en-US", { timeZoneName: "short" }).formatToParts(new Date());
  return parts.find((p) => p.type === "timeZoneName")?.value ?? "";
}

function sameDay(a: Date, b: Date) {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

/** "Today", "Tomorrow", or the date. */
export function relativeDay(date: Date, now = new Date()) {
  if (sameDay(date, now)) return "Today";
  const tomorrow = new Date(now);
  tomorrow.setDate(now.getDate() + 1);
  return sameDay(date, tomorrow) ? "Tomorrow" : formatDay(date);
}

/** "in 45 minutes", "in 3 hours", "today at 2:00 PM", "on Tue 3 Nov". */
export function startsIn(date: Date, now = new Date()) {
  const minutes = Math.round((date.getTime() - now.getTime()) / 60_000);
  if (minutes <= 0) return "now";
  if (minutes < 60) return `in ${minutes} minute${minutes === 1 ? "" : "s"}`;
  if (minutes < 180) {
    const hours = Math.round(minutes / 60);
    return `in ${hours} hour${hours === 1 ? "" : "s"}`;
  }
  const day = relativeDay(date, now);
  return day === "Today" || day === "Tomorrow" ? day.toLowerCase() : `on ${day}`;
}

const STATUS_LABELS: Record<ApiAppointment["status"], string> = {
  requested: "requested",
  confirmed: "confirmed",
  completed: "completed",
  cancelled: "cancelled",
  declined: "declined",
};

export function toPortalAppointment(a: ApiAppointment, now = new Date()): PortalAppointment {
  const start = new Date(a.startsAt);
  const live = a.status === "requested" || a.status === "confirmed";
  const status: Appointment["status"] = live
    ? new Date(a.endsAt) < now
      ? "completed"
      : "upcoming"
    : a.status === "completed"
      ? "completed"
      : "cancelled";
  return {
    id: a.id,
    therapist: a.therapist.name,
    therapistTitle: a.therapist.title,
    patient: a.patient.name,
    type: SERVICE_LABELS[a.serviceType] as Appointment["type"],
    reason: a.reason || a.serviceName || SERVICE_LABELS[a.serviceType],
    date: relativeDay(start, now),
    day: formatDay(start),
    time: formatTime(start),
    duration: a.durationMinutes,
    status,
    location: a.location,
    fee: a.priceCents / 100,
    // Its time has passed, but only the therapist can say it was held.
    statusLabel: a.status === "confirmed" && status === "completed" ? "awaiting close-out" : STATUS_LABELS[a.status],
    reference: a.reference,
    live: a,
  };
}

const MODE_FOR_SERVICE: Record<string, Therapist["mode"][number]> = {
  in_person: "In-person",
  assessment: "In-person",
  video: "Video",
  home_visit: "Home visit",
};

export function toPortalTherapist(t: TherapistListing): Therapist {
  const prices = t.services.map((s) => s.priceCents / 100);
  const next = t.nextAvailableAt ? new Date(t.nextAvailableAt) : null;
  return {
    id: t.id,
    name: t.name,
    title: t.title || t.discipline,
    specialty: t.discipline,
    categories: t.discipline ? [t.discipline] : [],
    rating: 0,
    reviews: 0,
    experience: t.experienceYears,
    rate: prices.length ? Math.min(...prices) : 0,
    location: t.location,
    mode: [...new Set(t.services.map((s) => MODE_FOR_SERVICE[s.type]!))],
    languages: t.languages,
    nextSlot: next ? `Next: ${relativeDay(next)}, ${formatTime(next)}` : "No openings in the next 3 weeks",
    bio: t.bio,
    // No credential check is recorded for therapists yet, so the live directory
    // shows no "Verified" badge (the client decides what approval should mean).
    verified: false,
    accepting: t.acceptingPatients,
    patients: 0,
    education: t.education,
    focusAreas: t.focusAreas,
  };
}
