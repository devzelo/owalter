import { PRACTICE } from "@/lib/data/site";

/**
 * Until the booking endpoint exists, a request goes from the visitor's own
 * email app, addressed to the practice and filled in for them. Nothing here
 * stores or sends anything, and nothing claims to have been sent.
 */
export type BookingRequest = {
  name: string;
  phone: string;
  email: string;
  visit: string;
  area: string;
  day: string;
  time: string;
  note: string;
};

export function bookingEmailHref(r: BookingRequest) {
  const lines = ["I'd like to book a physical therapy evaluation.", "", `Name: ${r.name.trim()}`];
  if (r.phone.trim()) lines.push(`Phone: ${r.phone.trim()}`);
  if (r.email.trim()) lines.push(`Email: ${r.email.trim()}`);
  if (r.visit) lines.push(`Visit: ${r.visit}`);
  if (r.area) lines.push(`Where it hurts: ${r.area}`);
  if (r.day || r.time) lines.push(`Preferred: ${[r.day, r.time].filter(Boolean).join(", ")}`);
  if (r.note.trim()) lines.push("", r.note.trim());
  const subject = `Appointment request from ${r.name.trim()}`;
  return `${PRACTICE.emailHref}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(lines.join("\n"))}`;
}
