import { ApiError, type createApiClient } from "@owalter/api-client";

/**
 * A booking someone chose on the website before they had an account. It waits
 * in sessionStorage (this tab only, never the URL) while they sign up, and is
 * requested the moment their email is confirmed. Contact details are dropped
 * as soon as sign-up has them; the rest goes once the booking is made.
 */
export type BookingDraft = {
  therapistId: string;
  serviceId: string;
  startsAt: string;
  /** For the summary on the sign-up page. The API decides what's real. */
  therapistName: string;
  serviceLabel: string;
  /** "Lower back & sciatica", or empty: becomes the appointment's reason. */
  area: string;
  contact?: { name: string; email: string; phone: string };
  savedAt: number;
};

const KEY = "owalter.bookingDraft";
/** Long enough to sign up and find the code in an inbox; short enough not to linger. */
const TTL_MS = 2 * 60 * 60 * 1000;

export function saveBookingDraft(draft: Omit<BookingDraft, "savedAt">) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify({ ...draft, savedAt: Date.now() }));
    return true;
  } catch {
    return false;
  }
}

export function readBookingDraft(): BookingDraft | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    if (!raw) return null;
    const draft = JSON.parse(raw) as BookingDraft;
    if (!draft.therapistId || !draft.serviceId || !draft.startsAt || Date.now() - draft.savedAt > TTL_MS) {
      clearBookingDraft();
      return null;
    }
    return draft;
  } catch {
    return null;
  }
}

/** Sign-up has the name, email and phone now; the draft no longer needs them. */
export function forgetDraftContact() {
  const draft = readBookingDraft();
  if (!draft?.contact) return;
  const { contact: _, ...rest } = draft;
  try {
    sessionStorage.setItem(KEY, JSON.stringify(rest));
  } catch {
    // Storage blocked: nothing was kept to forget.
  }
}

export function clearBookingDraft() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    // Nothing to clear.
  }
}

export const draftReason = (area: string) => (area ? `Where it hurts: ${area}` : "");

type Client = ReturnType<typeof createApiClient>;

/**
 * Requests the waiting booking for a patient who has just signed in. Returns
 * where to send them: the appointment list, with a note to say whether the
 * time was still free. Without a draft, null: carry on as usual.
 */
export async function completeBookingDraft(client: Client): Promise<string | null> {
  const draft = readBookingDraft();
  if (!draft) return null;
  try {
    await client.createAppointment({
      therapistId: draft.therapistId,
      serviceId: draft.serviceId,
      startsAt: draft.startsAt,
      reason: draftReason(draft.area),
    });
    clearBookingDraft();
    return "/patient/appointments?booked=1";
  } catch (err) {
    clearBookingDraft();
    // Taken in the meantime, or now in the past: offer what's still open.
    if (err instanceof ApiError && (err.code === "slot_unavailable" || err.status === 400 || err.status === 409))
      return "/patient/appointments?book=retry";
    return "/patient/appointments?book=failed";
  }
}
