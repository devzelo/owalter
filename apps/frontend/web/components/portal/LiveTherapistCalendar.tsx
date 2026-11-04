"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ArrowRight, CalendarDays, ChevronLeft, ChevronRight } from "lucide-react";
import { SERVICE_LABELS, type Appointment } from "@owalter/contracts";
import { StatusBadge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { formatTime, viewerTimeZoneName } from "@/lib/appointments";
import { apiErrorMessage, redirectIfSessionEnded } from "@/lib/use-api";

/** Sunday first: US order (docs/plan §4.6). */
const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

/** What each status looks like: the colour says something true about the session. */
const CHIP: Record<Appointment["status"], string> = {
  requested: "border-dashed border-amber-300 bg-amber-50 text-amber-900",
  confirmed: "border-magenta-200 bg-magenta-50 text-magenta-800",
  completed: "border-mint-200 bg-mint-50 text-mint-800",
  cancelled: "border-ink-200 bg-ink-50 text-ink-500 line-through",
  declined: "border-ink-200 bg-ink-50 text-ink-500 line-through",
};
const DOT: Record<Appointment["status"], string> = {
  requested: "bg-amber-500",
  confirmed: "bg-magenta-500",
  completed: "bg-mint-500",
  cancelled: "bg-ink-300",
  declined: "bg-ink-300",
};
const LEGEND: [Appointment["status"], string][] = [
  ["confirmed", "Confirmed"],
  ["requested", "Requested, waiting for you"],
  ["completed", "Held"],
  ["cancelled", "Cancelled"],
];

const dayKey = (d: Date) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
const firstName = (name: string) => name.split(" ")[0] ?? name;
/** "8p", "9:30a": a day cell is too narrow for "8:00 PM" and a name. The day panel gives the full time. */
const shortTime = (d: Date) => {
  const h = d.getHours();
  return `${h % 12 || 12}${d.getMinutes() ? `:${String(d.getMinutes()).padStart(2, "0")}` : ""}${h < 12 ? "a" : "p"}`;
};

/**
 * The therapist's calendar, live (plan §6.3): a month of their sessions in
 * their own time zone, read from the appointments themselves. Changes happen
 * in Appointments; this is where to see the shape of the month.
 */
export function LiveTherapistCalendar() {
  const today = new Date();
  const [month, setMonth] = useState(() => new Date(today.getFullYear(), today.getMonth(), 1));
  const [selected, setSelected] = useState(() => dayKey(today));
  const [items, setItems] = useState<Appointment[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  // Six weeks from the Sunday on or before the 1st: inside the API's 45-day limit.
  const gridStart = useMemo(() => new Date(month.getFullYear(), month.getMonth(), 1 - month.getDay()), [month]);
  const days = useMemo(
    () => Array.from({ length: 42 }, (_, i) => new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + i)),
    [gridStart],
  );

  useEffect(() => {
    if (!api) return;
    let current = true;
    setItems(null);
    setError(null);
    const to = new Date(gridStart.getFullYear(), gridStart.getMonth(), gridStart.getDate() + 42);
    api
      .appointmentsRange({ from: gridStart.toISOString(), to: to.toISOString() })
      .then((res) => current && setItems(res.appointments))
      .catch((err) => {
        if (current && !redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
      });
    return () => {
      current = false;
    };
  }, [gridStart]);

  const byDay = useMemo(() => {
    const map = new Map<string, Appointment[]>();
    for (const a of items ?? []) {
      const key = dayKey(new Date(a.startsAt));
      map.set(key, [...(map.get(key) ?? []), a]);
    }
    return map;
  }, [items]);

  const move = (by: number) => {
    const next = new Date(month.getFullYear(), month.getMonth() + by, 1);
    setMonth(next);
    setSelected(dayKey(next));
  };
  const goToday = () => {
    setMonth(new Date(today.getFullYear(), today.getMonth(), 1));
    setSelected(dayKey(today));
  };

  const selectedDate = days.find((d) => dayKey(d) === selected) ?? month;
  const daySessions = byDay.get(selected) ?? [];
  const inMonth = (items ?? []).filter((a) => new Date(a.startsAt).getMonth() === month.getMonth());
  const title = month.toLocaleDateString("en-US", { month: "long", year: "numeric" });

  return (
    <>
      <PageHeading
        title="Calendar"
        subtitle={`Your sessions by month, in your time zone (${viewerTimeZoneName()}). Answer and change them in Appointments.`}
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Calendar" }]}
        action={
          <Button href="/therapist/appointments" variant="magenta" size="md">
            <CalendarDays size={16} aria-hidden />
            Appointments
          </Button>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => move(-1)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-600 transition-colors hover:border-accent-line hover:text-accent-ink"
          >
            <ChevronLeft size={17} aria-hidden />
          </button>
          <h2 aria-live="polite" className="min-w-[10.5rem] px-2 text-center font-display text-lg font-bold">
            {title}
          </h2>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => move(1)}
            className="flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 bg-white text-ink-600 transition-colors hover:border-accent-line hover:text-accent-ink"
          >
            <ChevronRight size={17} aria-hidden />
          </button>
        </div>
        <Button variant="outline" size="md" onClick={goToday}>
          Today
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_19rem]">
        <Card className="min-w-0 overflow-hidden">
          <div className="grid grid-cols-7 border-b border-ink-100 bg-ink-50/70">
            {WEEKDAYS.map((d) => (
              <div key={d} className="py-3 text-center text-[0.6875rem] font-bold tracking-[0.08em] text-ink-500 uppercase">
                {d}
              </div>
            ))}
          </div>
          {error ? (
            <ErrorState message={error} onRetry={() => setMonth(new Date(month))} />
          ) : (
            <div className={cn("grid grid-cols-7 transition-opacity", !items && "opacity-60")} aria-busy={!items}>
              {days.map((d) => {
                const key = dayKey(d);
                const sessions = byDay.get(key) ?? [];
                const isToday = key === dayKey(today);
                const isSelected = key === selected;
                const outside = d.getMonth() !== month.getMonth();
                return (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSelected(key)}
                    aria-pressed={isSelected}
                    aria-label={`${d.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}, ${sessions.length === 1 ? "1 session" : `${sessions.length} sessions`}`}
                    className={cn(
                      "flex min-h-[3.5rem] flex-col items-start justify-start border-r border-b border-ink-100 p-1.5 text-left transition-colors [&:nth-child(7n)]:border-r-0 hover:bg-accent-soft/40 sm:min-h-[6rem] sm:p-2",
                      outside && "bg-ink-50/40",
                      isSelected && "bg-accent-soft/60 ring-2 ring-accent ring-inset",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                        isToday ? "bg-accent text-white" : outside ? "text-ink-400" : "text-ink-700",
                      )}
                    >
                      {d.getDate()}
                    </span>
                    {/* Phones: a 50px cell can only fit dots; the day panel carries the detail. */}
                    <span aria-hidden className="mt-1 flex flex-wrap gap-1 sm:hidden">
                      {sessions.slice(0, 4).map((a) => (
                        <span key={a.id} className={cn("h-1.5 w-1.5 rounded-full", DOT[a.status])} />
                      ))}
                    </span>
                    <span aria-hidden className="mt-1 hidden w-full min-w-0 space-y-0.5 sm:block">
                      {sessions.slice(0, 2).map((a) => (
                        <span key={a.id} className={cn("block truncate rounded-md border px-1.5 py-0.5 text-[0.6875rem] font-semibold", CHIP[a.status])}>
                          {shortTime(new Date(a.startsAt))} {firstName(a.patient.name)}
                        </span>
                      ))}
                      {sessions.length > 2 && <span className="block px-1.5 text-[0.6875rem] font-bold text-ink-600">+{sessions.length - 2} more</span>}
                    </span>
                  </button>
                );
              })}
            </div>
          )}
        </Card>

        <aside className="min-w-0 space-y-6">
          <Card>
            <CardHeader
              title={selectedDate.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })}
              subtitle={!items ? "Loading…" : daySessions.length === 1 ? "1 session" : `${daySessions.length} sessions`}
              icon={<CalendarDays size={17} />}
            />
            <CardBody className="space-y-3">
              {!items && !error ? (
                <LoadingState label="Loading the month…" />
              ) : daySessions.length === 0 ? (
                <p className="py-4 text-center text-sm text-ink-500">Nothing on this day.</p>
              ) : (
                daySessions.map((a) => (
                  <div key={a.id} className="rounded-xl border border-ink-100 p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-display text-sm font-bold">{formatTime(new Date(a.startsAt))}</span>
                      <StatusBadge status={a.status} />
                    </div>
                    <p className="mt-1 text-[0.8125rem] font-bold text-ink-900">{a.patient.name}</p>
                    <p className="text-xs text-ink-500">
                      {SERVICE_LABELS[a.serviceType]} · {a.durationMinutes} min
                    </p>
                    {a.reason && <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-ink-700">{a.reason}</p>}
                  </div>
                ))
              )}
              {daySessions.length > 0 && (
                <Link href="/therapist/appointments" className="inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-accent-ink underline-offset-4 hover:underline">
                  Open in Appointments
                  <ArrowRight size={14} aria-hidden />
                </Link>
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title={`${month.toLocaleDateString("en-US", { month: "long" })} at a glance`} icon={<CalendarDays size={17} />} />
            <CardBody className="space-y-2.5">
              {LEGEND.map(([status, label]) => (
                <div key={status} className="flex items-center gap-3 text-[0.8125rem]">
                  <span aria-hidden className={cn("h-2.5 w-2.5 shrink-0 rounded-full", DOT[status])} />
                  <span className="flex-1 text-ink-700">{label}</span>
                  <span className="font-bold text-ink-900">{items ? inMonth.filter((a) => a.status === status).length : "—"}</span>
                </div>
              ))}
            </CardBody>
          </Card>
        </aside>
      </div>
    </>
  );
}
