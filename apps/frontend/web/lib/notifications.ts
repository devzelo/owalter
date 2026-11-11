import type { PortalNotification } from "@owalter/contracts";
import { formatDay, formatTime } from "./appointments";

export type NotificationLine = {
  kind: "appointment" | "account";
  title: string;
  body: string;
  href: string;
};

/** "Thu, Nov 5 at 8:00 PM", in the viewer's own time zone. */
const when = (iso: string) => {
  const d = new Date(iso);
  return `${formatDay(d)} at ${formatTime(d)}`;
};

/**
 * What a notification says, for the reader's role (plan §6.2). The API sends
 * the event and the appointment as it is now; the words are made here, so
 * times show in the reader's own zone and always match the appointment.
 */
export function describeNotification(n: PortalNotification, role: "patient" | "therapist"): NotificationLine {
  const appointments = `/${role}/appointments`;
  const a = n.appointment;
  // An appointment that's gone (its account was deleted) still gets a true, if vaguer, line.
  const detail = a ? `${a.with ? `${a.with} · ` : ""}${when(a.startsAt)}` : "Open your appointments to see what changed.";
  const appointment = (title: string, body = detail): NotificationLine => ({ kind: "appointment", title, body, href: appointments });
  const account = (title: string, body: string): NotificationLine => ({ kind: "account", title, body, href: `/${role}/settings` });

  switch (n.event) {
    case "appointment.requested":
      return appointment("New booking request", a ? `${a.with || "A patient"} asked for ${when(a.startsAt)}` : detail);
    case "appointment.moved":
      return role === "therapist"
        ? appointment("A patient asked to move a session", a ? `${a.with || "A patient"} asked for ${when(a.startsAt)}` : detail)
        : appointment("Your appointment was moved", a ? `${a.with || "Your therapist"} moved it to ${when(a.startsAt)}` : detail);
    case "appointment.confirmed":
      return appointment("Appointment confirmed");
    case "appointment.declined":
      return appointment("Request declined", a ? `${a.with || "The therapist"} can't make ${when(a.startsAt)}. You can ask for another time.` : detail);
    case "appointment.cancelled":
      return appointment(
        n.by === "practice"
          ? "The practice cancelled an appointment"
          : role === "therapist"
            ? "A patient cancelled"
            : "Your appointment was cancelled",
      );
    case "appointment.completed":
      return appointment("Session marked as held");
    case "account.password_changed":
      return account("Your password was changed", "Other browsers were signed out. If this wasn't you, reset your password and contact the practice.");
    case "account.mfa_on":
      return account("Two-step sign-in is on", "Signing in now asks for a code from your authenticator app.");
    case "account.mfa_off":
      return account("Two-step sign-in is off", "If this wasn't you, reset your password and contact the practice.");
    case "account.mfa_removed":
      return account("The practice removed your authenticator", "Set up two-step sign-in again in Settings.");
    case "program.assigned":
      return { kind: "account", title: "You have a new home program", body: "Your therapist set you exercises to do at home. Open Programs to see them.", href: `/${role}/programs` };
    case "account.approved":
      return { kind: "account", title: "Your account is approved", body: "Finish your hours and services in Profile to start taking bookings.", href: `/${role}/profile` };
    case "account.profile_edited":
      return { kind: "account", title: "The practice updated your profile", body: "Patients see the change. Check it in Profile.", href: `/${role}/profile` };
    case "account.unlisted":
      return { kind: "account", title: "You're out of the directory for now", body: "The practice took you out: patients can't find or book you. Your appointments stay as they are.", href: `/${role}/profile` };
    case "account.listed":
      return { kind: "account", title: "You're back in the directory", body: "Patients can find and book you again.", href: `/${role}/profile` };
  }
}

/** "Just now", "5 min ago", "3 h ago", "Yesterday", "Tue, Nov 3". */
export function notificationAge(iso: string, now = Date.now()) {
  const minutes = Math.round((now - new Date(iso).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} h ago`;
  if (minutes < 48 * 60) return "Yesterday";
  return formatDay(new Date(iso));
}
