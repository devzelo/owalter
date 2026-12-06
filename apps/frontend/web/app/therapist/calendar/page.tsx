"use client";

import { useState } from "react";
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  CalendarDays,
  Clock,
  Video,
  Stethoscope,
  Home,
  Users,
  Filter,
  CalendarRange,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import { PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { SelectInput, TextInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { CALENDAR_EVENTS, THERAPIST_SCHEDULE } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { LiveTherapistCalendar } from "@/components/portal/LiveTherapistCalendar";
import { api } from "@/lib/api";
import { BRAND } from "@owalter/contracts";

const DAYS = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
const HOURS = ["07:00", "08:00", "09:00", "10:00", "11:00", "12:00", "13:00", "14:00", "15:00", "16:00", "17:00"];

/* February 2026 starts on a Sunday; the grid is Monday-first so the
   first row carries six leading blanks. */
const LEAD_BLANKS = 6;
const DAYS_IN_MONTH = 28;
const TODAY = 7;

const TONE: Record<string, string> = {
  flame: "bg-flame-50 text-flame-700 border-flame-200",
  blue: "bg-blue-50 text-blue-700 border-blue-200",
  mint: "bg-mint-50 text-mint-600 border-mint-100",
  violet: "bg-violet-50 text-violet-600 border-violet-100",
  amber: "bg-amber-50 text-amber-600 border-amber-100",
};

/** Solid fills for the mobile dot view, where a text chip won't fit. */
const DOT: Record<string, string> = {
  flame: "bg-flame-500",
  blue: "bg-blue-500",
  mint: "bg-mint-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
};

const WEEK_GRID: Record<string, { day: number; label: string; tone: string; type: string }[]> = {
  "08:00": [{ day: 5, label: "Omar H.", tone: "blue", type: "In-person" }],
  "09:00": [
    { day: 1, label: "Jordan M.", tone: "flame", type: "In-person" },
    { day: 5, label: "Jordan M.", tone: "flame", type: "In-person" },
  ],
  "10:00": [{ day: 2, label: "Nadia K.", tone: "violet", type: "Home visit" }],
  "11:00": [
    { day: 3, label: "Amelia S.", tone: "mint", type: "Video" },
    { day: 5, label: "Amelia S.", tone: "mint", type: "Video" },
  ],
  "13:00": [{ day: 4, label: "Grace M.", tone: "blue", type: "In-person" }],
  "14:00": [
    { day: 1, label: "Tunde B.", tone: "blue", type: "In-person" },
    { day: 5, label: "Tunde B.", tone: "blue", type: "In-person" },
  ],
  "15:00": [{ day: 3, label: "Eli F.", tone: "flame", type: "In-person" }],
  "16:00": [{ day: 5, label: "Nadia K.", tone: "mint", type: "Video" }],
};

export default function CalendarPage() {
  return api ? <LiveTherapistCalendar /> : <DemoCalendar />;
}

/** The client-approved prototype, on sample data. */
function DemoCalendar() {
  const { toast } = useToast();
  const [view, setView] = useState("month");
  const [selected, setSelected] = useState<number>(TODAY);
  const [creating, setCreating] = useState(false);

  const dayEvents = CALENDAR_EVENTS[selected] ?? [];

  return (
    <>
      <PageHeading
        title="Calendar"
        subtitle={`February 2026 · ${BRAND} Physical Therapy`}
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Calendar" }]}
        action={
          <>
            <Button href="/therapist/appointments" variant="glass" size="md">
              <CalendarDays size={16} />
              List view
            </Button>
            <Button variant="magenta" size="md" onClick={() => setCreating(true)}>
              <Plus size={16} />
              New appointment
            </Button>
          </>
        }
      />

      <div className="mb-5 flex flex-wrap items-center gap-3">
        <div className="flex items-center gap-1.5">
          <button
            aria-label="Previous month"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-500 transition-colors hover:border-magenta-300 hover:text-magenta-600"
          >
            <ChevronLeft size={17} />
          </button>
          <h2 className="min-w-[10rem] px-2 text-center font-display text-lg font-bold">
            February 2026
          </h2>
          <button
            aria-label="Next month"
            className="flex h-10 w-10 items-center justify-center rounded-xl border border-ink-200 bg-white text-ink-500 transition-colors hover:border-magenta-300 hover:text-magenta-600"
          >
            <ChevronRight size={17} />
          </button>
        </div>

        <Tabs
          tabs={[
            { key: "month", label: "Month" },
            { key: "week", label: "Week" },
            { key: "day", label: "Day" },
          ]}
          value={view}
          onChange={setView}
        />

        <Button variant="outline" size="md" className="ml-auto">
          <Filter size={15} />
          All session types
        </Button>
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_19rem]">
        {/* ------------------------------ Month view ----------------------------- */}
        {view === "month" && (
          <Card className="min-w-0 overflow-hidden">
            <div className="grid grid-cols-7 border-b border-ink-100 bg-ink-50/70">
              {DAYS.map((d) => (
                <div
                  key={d}
                  className="py-3 text-center text-[0.6875rem] font-bold tracking-[0.08em] text-ink-400 uppercase"
                >
                  {d}
                </div>
              ))}
            </div>
            <div className="grid grid-cols-7">
              {Array.from({ length: LEAD_BLANKS }).map((_, i) => (
                <div key={`b${i}`} className="min-h-[3.25rem] border-r border-b border-ink-100 bg-ink-50/30 last:border-r-0 sm:min-h-[5.5rem]" />
              ))}
              {Array.from({ length: DAYS_IN_MONTH }).map((_, i) => {
                const date = i + 1;
                const events = CALENDAR_EVENTS[date] ?? [];
                const isToday = date === TODAY;
                const isSelected = date === selected;
                return (
                  <button
                    key={date}
                    onClick={() => setSelected(date)}
                    className={cn(
                      "flex min-h-[3.25rem] flex-col items-start justify-start border-r border-b border-ink-100 p-1.5 text-left transition-colors last:border-r-0 hover:bg-magenta-50/40 sm:min-h-[5.5rem] sm:p-2",
                      isSelected && "bg-magenta-50/60 ring-2 ring-magenta-400 ring-inset",
                    )}
                  >
                    <span
                      className={cn(
                        "inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-bold",
                        isToday
                          ? "bg-magenta-500 text-white"
                          : isSelected
                            ? "text-magenta-700"
                            : "text-ink-600",
                      )}
                    >
                      {date}
                    </span>
                    {/* A 51px-wide cell can only truncate a chip to "09…", so
                        mobile gets dots and the day panel below carries detail. */}
                    <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                      {events.slice(0, 4).map((e, j) => (
                        <span
                          key={j}
                          className={cn("h-1.5 w-1.5 rounded-full", DOT[e.tone])}
                        />
                      ))}
                    </div>

                    <div className="mt-1 hidden w-full min-w-0 space-y-0.5 sm:block">
                      {events.slice(0, 2).map((e, j) => (
                        <div
                          key={j}
                          className={cn(
                            "truncate rounded border px-1.5 py-0.5 text-[0.6875rem] font-semibold",
                            TONE[e.tone],
                          )}
                        >
                          {e.time} {e.patient.split(" ")[0]}
                        </div>
                      ))}
                      {events.length > 2 && (
                        <div className="px-1.5 text-[0.6875rem] font-bold text-ink-600">
                          +{events.length - 2} more
                        </div>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>
          </Card>
        )}

        {/* ------------------------------ Week view ------------------------------ */}
        {view === "week" && (
          <Card className="min-w-0 overflow-hidden">
            <div className="scroll-slim overflow-x-auto">
              <div className="min-w-[46rem]">
                <div className="grid grid-cols-[4.5rem_repeat(7,1fr)] border-b border-ink-100 bg-ink-50/70">
                  <div />
                  {DAYS.map((d, i) => (
                    <div key={d} className="py-3 text-center">
                      <p className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                        {d}
                      </p>
                      <p
                        className={cn(
                          "mx-auto mt-1 flex h-7 w-7 items-center justify-center rounded-full text-xs font-bold",
                          i === 5 ? "bg-magenta-500 text-white" : "text-ink-700",
                        )}
                      >
                        {2 + i}
                      </p>
                    </div>
                  ))}
                </div>

                {HOURS.map((h) => (
                  <div
                    key={h}
                    className="grid grid-cols-[4.5rem_repeat(7,1fr)] border-b border-ink-100 last:border-0"
                  >
                    <div className="border-r border-ink-100 py-3 pr-3 text-right text-[0.6875rem] font-bold text-ink-400">
                      {h}
                    </div>
                    {DAYS.map((_, di) => {
                      const ev = (WEEK_GRID[h] ?? []).find((e) => e.day === di);
                      return (
                        <div
                          key={di}
                          className="min-h-[3.25rem] border-r border-ink-100 p-1 last:border-r-0 hover:bg-ink-50/60"
                        >
                          {ev && (
                            <div
                              className={cn(
                                "h-full rounded-lg border px-2 py-1.5",
                                TONE[ev.tone],
                              )}
                            >
                              <p className="truncate text-[0.6875rem] font-bold">{ev.label}</p>
                              <p className="truncate text-[0.6875rem] opacity-75">{ev.type}</p>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ))}
              </div>
            </div>
          </Card>
        )}

        {/* ------------------------------- Day view ------------------------------ */}
        {view === "day" && (
          <Card className="min-w-0">
            <CardHeader
              title="Saturday, February 7, 2026"
              subtitle="6 sessions · 4h 30m of clinical time"
              icon={<CalendarRange size={17} />}
            />
            <CardBody className="space-y-2.5">
              {THERAPIST_SCHEDULE.map((s) => (
                <div
                  key={s.time}
                  className={cn(
                    "flex flex-wrap items-center gap-4 rounded-xl border p-4",
                    s.type === "Break"
                      ? "border-dashed border-ink-200"
                      : s.status === "completed"
                        ? "border-ink-100 bg-ink-50/60 opacity-70"
                        : "border-ink-100 hover:border-magenta-200",
                  )}
                >
                  <div className="w-16 shrink-0">
                    <p className="font-display text-sm font-bold">{s.time}</p>
                    <p className="text-[0.6875rem] font-semibold text-ink-400">
                      {s.duration} min
                    </p>
                  </div>
                  <span
                    className={cn(
                      "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl",
                      s.type === "Video"
                        ? "bg-violet-50 text-violet-600"
                        : s.type === "Break"
                          ? "bg-ink-100 text-ink-400"
                          : "bg-blue-50 text-blue-600",
                    )}
                  >
                    {s.type === "Video" ? (
                      <Video size={17} />
                    ) : s.type === "Break" ? (
                      <Clock size={17} />
                    ) : (
                      <Stethoscope size={17} />
                    )}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.9375rem] font-bold">
                      {s.patient === "—" ? s.reason : s.patient}
                    </p>
                    {s.patient !== "—" && (
                      <p className="truncate text-xs text-ink-500">{s.reason}</p>
                    )}
                  </div>
                  {s.patient !== "—" &&
                    (s.status === "completed" ? (
                      <Badge tone="mint" dot>
                        Completed
                      </Badge>
                    ) : (
                      <Button href="/therapist/appointments" variant="outline" size="sm">
                        Open
                      </Button>
                    ))}
                </div>
              ))}
            </CardBody>
          </Card>
        )}

        {/* --------------------------------- Rail -------------------------------- */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title={`${selected} February`}
              subtitle={
                dayEvents.length
                  ? `${dayEvents.length} session${dayEvents.length === 1 ? "" : "s"}`
                  : "Nothing scheduled"
              }
              icon={<CalendarDays size={17} />}
            />
            <CardBody className="space-y-3">
              {dayEvents.length === 0 ? (
                <div className="py-6 text-center">
                  <p className="text-sm text-ink-400">This day is free.</p>
                  <Button
                    variant="magenta"
                    size="sm"
                    className="mt-3"
                    onClick={() => setCreating(true)}
                  >
                    <Plus size={13} />
                    Add a session
                  </Button>
                </div>
              ) : (
                dayEvents.map((e, i) => (
                  <div
                    key={i}
                    className="flex items-center gap-3 rounded-xl border border-ink-100 p-3.5"
                  >
                    <div className="w-12 shrink-0 text-center">
                      <p className="font-display text-[0.8125rem] font-bold">{e.time}</p>
                    </div>
                    <Avatar name={e.patient} size="xs" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-bold">{e.patient}</p>
                      <p className="truncate text-[0.6875rem] text-ink-400">{e.type}</p>
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="This month" icon={<Users size={17} />} />
            <CardBody>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { v: "38", l: "Sessions" },
                  { v: "31", l: "Patients" },
                  { v: "82%", l: "Utilization" },
                  { v: "4", l: "Cancellations" },
                ].map((s) => (
                  <div key={s.l} className="rounded-xl bg-ink-50 p-3.5 text-center">
                    <p className="font-display text-xl font-bold">{s.v}</p>
                    <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Legend" icon={<Filter size={17} />} />
            <CardBody className="space-y-2.5">
              {[
                { tone: "flame", label: "Knee & sports rehab", icon: Stethoscope },
                { tone: "blue", label: "General in-person", icon: Stethoscope },
                { tone: "mint", label: "Video consultation", icon: Video },
                { tone: "violet", label: "Home visit", icon: Home },
                { tone: "amber", label: "Assessment / meeting", icon: CalendarDays },
              ].map((l) => (
                <div key={l.label} className="flex items-center gap-2.5">
                  <span className={cn("h-3.5 w-3.5 shrink-0 rounded border", TONE[l.tone])} />
                  <span className="text-[0.8125rem] text-ink-600">{l.label}</span>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New appointment"
        subtitle={`${selected} February 2026`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setCreating(false)}>
              Cancel
            </Button>
            <Button
              variant="magenta"
              size="md"
              onClick={() => {
                setCreating(false);
                toast({ title: "Added to your calendar", tone: "success" });
              }}
            >
              Create
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <SelectInput label="Patient">
            <option>Jordan Meyer</option>
            <option>Amelia Santos</option>
            <option>Tunde Bakare</option>
            <option>Nadia Khoury</option>
            <option>Eli Fischer</option>
          </SelectInput>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectInput label="Session type">
              <option>In-person session (45 min)</option>
              <option>Video consultation (30 min)</option>
              <option>Assessment (60 min)</option>
            </SelectInput>
            <SelectInput label="Time">
              {HOURS.map((h) => (
                <option key={h}>{h}</option>
              ))}
            </SelectInput>
          </div>
          <TextInput label="Session focus" placeholder="e.g. Hop battery + return-to-run screen" />
          <TextArea label="Notes" rows={3} placeholder="Anything to prepare." />
        </div>
      </Modal>
    </>
  );
}
