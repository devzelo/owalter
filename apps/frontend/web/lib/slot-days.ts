import type { SlotsResponse } from "@owalter/contracts";

/* Open times grouped by the viewer's own calendar: shared by the portal's
   booking dialog and the website's booking widget. */

export const DAYS_SHOWN = 7;

export const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** Weekday, day number and month for a calendar date, whatever zone the browser is in. */
export const dayLabel = (date: string) => {
  const d = new Date(`${date}T12:00:00`);
  const part = (options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat("en-US", options).format(d);
  return [part({ weekday: "short" }), part({ day: "numeric" }), part({ month: "short" })];
};

/** A date on the viewer's own calendar. */
export const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** One day either side, because the viewer's week can overlap the therapist's by that much. */
export const slotRange = (start: string) => ({ from: addDays(start, -1), days: DAYS_SHOWN + 2 });

/**
 * The API groups open times by the therapist's calendar, but people choose from
 * their own: 9 am in Florida is already tomorrow for someone further east.
 */
export function daysFrom(start: string, res: SlotsResponse) {
  const byDate = new Map<string, string[]>();
  for (const iso of res.days.flatMap((d) => d.slots)) {
    const date = localDate(new Date(iso));
    byDate.set(date, [...(byDate.get(date) ?? []), iso]);
  }
  return Array.from({ length: DAYS_SHOWN }, (_, i) => {
    const date = addDays(start, i);
    return { date, slots: byDate.get(date) ?? [] };
  });
}
