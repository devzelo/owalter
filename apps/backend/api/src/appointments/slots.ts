import { DateTime } from "luxon";
import { MAX_ADVANCE_DAYS, type AvailabilityWindow } from "@owalter/contracts";

/** The grid every appointment sits on; see the index note in the Appointment model. */
export const CELL_MINUTES = 15;
/** How far ahead of now the earliest bookable slot is. */
export const MIN_LEAD_MINUTES = 60;

export type Busy = { startsAt: Date; endsAt: Date };

/** The 15-minute cells an appointment occupies, for the double-booking index. */
export function cellsFor(start: Date, durationMinutes: number): number[] {
  const first = Math.floor(start.getTime() / (CELL_MINUTES * 60_000));
  const count = Math.ceil(durationMinutes / CELL_MINUTES);
  return Array.from({ length: count }, (_, i) => first + i);
}

/** The calendar date (YYYY-MM-DD) of an instant, in the given zone. */
export function localDate(instant: Date, timeZone: string): string {
  return DateTime.fromJSDate(instant, { zone: timeZone }).toISODate()!;
}

export function today(timeZone: string, now = new Date()): string {
  return localDate(now, timeZone);
}

export function addDays(date: string, days: number, timeZone: string): string {
  return DateTime.fromISO(date, { zone: timeZone }).plus({ days }).toISODate()!;
}

/**
 * Bookable start times for one calendar date in the therapist's time zone, as
 * ISO instants. This is the single source of truth: the slot picker shows these
 * and booking is checked against them, so a client can't book outside the
 * therapist's hours, in the past, or over another appointment.
 */
export function slotsForDate(args: {
  date: string;
  timeZone: string;
  availability: AvailabilityWindow[];
  durationMinutes: number;
  busy: Busy[];
  now?: Date;
}): string[] {
  const { date, timeZone, availability, durationMinutes, busy } = args;
  const now = args.now ?? new Date();
  const dayStart = DateTime.fromISO(date, { zone: timeZone });
  if (!dayStart.isValid) return [];

  const earliest = now.getTime() + MIN_LEAD_MINUTES * 60_000;
  const latest = now.getTime() + MAX_ADVANCE_DAYS * 86_400_000;
  // Luxon: Monday = 1 … Sunday = 7. Stored: Sunday = 0 … Saturday = 6.
  const weekday = dayStart.weekday % 7;
  const step = Math.min(durationMinutes, 30);
  const slots = new Set<string>();

  for (const window of availability) {
    if (window.day !== weekday) continue;
    const [fromHour, fromMinute] = window.from.split(":").map(Number) as [number, number];
    const [toHour, toMinute] = window.to.split(":").map(Number) as [number, number];
    const close = dayStart.set({ hour: toHour, minute: toMinute });

    for (
      let start = dayStart.set({ hour: fromHour, minute: fromMinute });
      start.plus({ minutes: durationMinutes }) <= close;
      start = start.plus({ minutes: step })
    ) {
      const startMs = start.toMillis();
      if (startMs < earliest || startMs > latest) continue;
      const endMs = startMs + durationMinutes * 60_000;
      const overlaps = busy.some((b) => b.startsAt.getTime() < endMs && b.endsAt.getTime() > startMs);
      if (!overlaps) slots.add(start.toUTC().toISO()!);
    }
  }
  return [...slots].sort();
}
