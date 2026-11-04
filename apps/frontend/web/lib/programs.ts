import type { Program } from "@owalter/contracts";

/** Today, or another date, as YYYY-MM-DD on the viewer's own calendar. */
export function localDay(d = new Date()) {
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** YYYY-MM-DD plus whole days. */
export function addDays(day: string, n: number) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return localDay(new Date(y, m - 1, d + n));
}

const daysBetween = (from: string, to: string) => {
  const [a, b] = [from, to].map((s) => {
    const [y, m, d] = s.split("-").map(Number) as [number, number, number];
    return Date.UTC(y, m - 1, d);
  }) as [number, number];
  return Math.round((b - a) / 86_400_000);
};

/** "Tue, Nov 3" for a YYYY-MM-DD, without time-zone drift. */
export function dayLabel(day: string) {
  const [y, m, d] = day.split("-").map(Number) as [number, number, number];
  return new Date(y, m - 1, d).toLocaleDateString("en-US", { weekday: "short", month: "short", day: "numeric" });
}

/**
 * Where a program stands on a day: which of its weeks (counted from its
 * start, not the calendar), and whether the day is inside it at all.
 */
export function programWeek(p: Pick<Program, "startsOn" | "weeks">, today = localDay()) {
  const offset = daysBetween(p.startsOn, today);
  const index = Math.floor(offset / 7);
  const inside = offset >= 0 && index < p.weeks;
  const start = addDays(p.startsOn, Math.max(0, Math.min(index, p.weeks - 1)) * 7);
  return { index, inside, notYet: offset < 0, over: index >= p.weeks, start, end: addDays(start, 7), number: Math.min(Math.max(index + 1, 1), p.weeks) };
}

/** Ticks this program week, per exercise, against how often each is asked for. True counts only. */
export function weekProgress(p: Program, today = localDay()) {
  const { start, end } = programWeek(p, today);
  const inWeek = p.logs.filter((l) => l.day >= start && l.day < end);
  const per = new Map<string, number>();
  for (const l of inWeek) per.set(l.exerciseId, (per.get(l.exerciseId) ?? 0) + 1);
  const target = p.items.reduce((n, i) => n + i.timesPerWeek, 0);
  const done = p.items.reduce((n, i) => n + Math.min(per.get(i.exercise.id) ?? 0, i.timesPerWeek), 0);
  return { per, done, target };
}

/** The last pain score the patient gave in this program, and when. */
export function lastPain(p: Program) {
  const scored = p.logs.filter((l) => l.pain !== null);
  const last = scored.at(-1);
  return last ? { pain: last.pain!, day: last.day } : null;
}

/** "3 × 10", or "3 × 20 s hold". */
export const doseLabel = (d: { sets: number; reps: number | null; holdSeconds: number | null }) =>
  d.reps ? `${d.sets} × ${d.reps}` : `${d.sets} × ${d.holdSeconds} s hold`;

/** "5× a week", "Daily", "Twice a day". */
export const timesLabel = (n: number) => (n === 7 ? "Daily" : n === 14 ? "Twice a day" : `${n}× a week`);
