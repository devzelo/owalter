"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Activity,
  HeartPulse,
  CheckCircle2,
  CalendarDays,
  ArrowRight,
  ArrowUpRight,
  Video,
  MessageSquare,
  Search,
  Dumbbell,
  Clock,
  MapPin,
  FileText,
  Trophy,
  ChevronRight,
  Flame,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Band, BandEyebrow, BandTitle } from "@owalter/ui/components/Band";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { EmptyState, Progress } from "@owalter/ui/components/Bits";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import {
  APPOINTMENTS,
  HEALTH_METRICS,
  RECENT_ACTIVITY,
  RECOVERY_SERIES,
  PROGRAMS,
  EXERCISES,
} from "@/lib/data/clinical";
import { CURRENT_PATIENT } from "@/lib/data/people";
import { api } from "@/lib/api";
import { dayParts, startsIn, timeGreeting, toPortalAppointment, type PortalAppointment } from "@/lib/appointments";
import { useSessionUser } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { cn, firstName } from "@owalter/ui/lib/utils";

const ICONS = {
  check: CheckCircle2,
  message: MessageSquare,
  calendar: CalendarDays,
  trophy: Trophy,
  file: FileText,
};

const ACTIVITY_TONE: Record<string, string> = {
  mint: "bg-mint-50 text-mint-600",
  blue: "bg-blue-50 text-blue-600",
  violet: "bg-violet-50 text-violet-600",
  amber: "bg-amber-50 text-amber-600",
  flame: "bg-accent-soft text-accent-ink",
};

const QUICK_ACTIONS = [
  { label: "Book Appointment", icon: CalendarDays, href: "/patient/appointments" },
  { label: "Find Therapist", icon: Search, href: "/patient/find-therapist" },
  { label: "Join Video Call", icon: Video, href: "/patient/video" },
  { label: "Message Therapist", icon: MessageSquare, href: "/patient/messages" },
];

const METRIC_ICON = {
  "Recovery score": Activity,
  "Pain level": HeartPulse,
  "Exercise adherence": Flame,
  "Sessions completed": CheckCircle2,
} as const;

export default function PatientDashboard() {
  const sessionUser = useSessionUser();
  const greetingName = sessionUser ? firstName(sessionUser.name) : CURRENT_PATIENT.firstName;
  const live = useApi(api?.appointments ?? null);
  const allUpcoming: PortalAppointment[] = useMemo(
    () =>
      api
        ? (live.data?.appointments ?? []).map((a) => toPortalAppointment(a)).filter((a) => a.status === "upcoming")
        : APPOINTMENTS.filter((a) => a.status === "upcoming"),
    [live.data],
  );
  const next = allUpcoming[0];
  const upcoming = allUpcoming.slice(1, 4);
  const today = new Date();
  const activeProgram = PROGRAMS.find((p) => p.id === "pr-knee")!;
  const todaysExercises = EXERCISES.slice(0, 6);
  const done = todaysExercises.filter((e) => e.completed).length;

  return (
    <div className="min-w-0 space-y-6">
      {/* Hero: the homepage's layout, with the next appointment where the booking card sits */}
      <Band className="px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <div className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_25rem] xl:gap-12">
          <div className="min-w-0">
            <BandEyebrow>
              {api
                ? today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
                : "Saturday, February 7"}
            </BandEyebrow>
            <BandTitle
              size="hero"
              light={`${api ? timeGreeting(today) : "Good morning"},`}
              strong={greetingName}
              className="mt-5"
            />
            <p className="mt-4 max-w-xl text-base leading-relaxed text-blue-100 sm:text-lg">
              {!api
                ? "Week 9 of your knee rebuild — you're ahead of schedule."
                : live.loading || live.error
                  ? "Your appointments and care, in one place."
                  : allUpcoming.length > 0
                  ? `You have ${allUpcoming.length} upcoming appointment${allUpcoming.length === 1 ? "" : "s"}.`
                  : "Find a therapist to book your next session."}
            </p>
            <div className="mt-7 grid gap-2.5 min-[30rem]:grid-cols-2 sm:flex sm:flex-wrap">
              <Button href="/patient/appointments" variant="glass" size="md">
                <CalendarDays size={16} />
                My Appointments
              </Button>
              <Button href="/patient/find-therapist" variant="glass" size="md">
                <Search size={16} />
                Find a Therapist
              </Button>
            </div>
          </div>

          {/* Next appointment: a white card on the band, like the homepage's booking card */}
          <div className="min-w-0 rounded-[1.5rem] bg-white text-ink-900 shadow-[0_32px_64px_-32px_rgba(0,0,0,0.55)]">
            {!next ? (
              live.loading ? (
                <LoadingState label="Loading your appointments…" />
              ) : live.error ? (
                <ErrorState message={live.error} onRetry={() => void live.refresh()} />
              ) : (
                <EmptyState
                  icon={<CalendarDays size={26} />}
                  title="No upcoming appointments"
                  body="Find a therapist and request a time that works for you."
                  action={
                    <Button href="/patient/find-therapist" size="md" glow>
                      <Search size={16} />
                      Find a Therapist
                    </Button>
                  }
                />
              )
            ) : (
              <div className="p-6">
                <p className="flex items-center gap-2 text-[0.6875rem] font-bold tracking-[0.12em] text-accent-ink uppercase">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full motion-safe:animate-[var(--animate-pulse-ring)] rounded-full bg-accent" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                  </span>
                  {next.live
                    ? next.live.status === "requested"
                      ? `Awaiting confirmation · ${startsIn(new Date(next.live.startsAt))}`
                      : `Next appointment · ${startsIn(new Date(next.live.startsAt))}`
                    : "Next appointment · in 45 minutes"}
                </p>

                {/* "12:00 AM" and "Thu, Nov 26" each stay on one line; on a narrow card the day goes under (QA V5). */}
                <div className="mt-4 flex flex-wrap items-end justify-between gap-x-4 gap-y-1">
                  <p className="font-display text-[2.5rem] leading-none font-bold tracking-[-0.03em] whitespace-nowrap tabular-nums">{next.time}</p>
                  <p className="pb-1 text-sm font-semibold whitespace-nowrap text-ink-600">{next.day}</p>
                </div>
                <h2 className="mt-4 font-display text-xl leading-snug font-bold text-pretty">{next.reason}</h2>

                <div className="mt-4 flex items-center gap-3">
                  <Avatar name={next.therapist} size="md" />
                  <div className="min-w-0">
                    <p className="truncate text-sm font-bold">{next.therapist}</p>
                    <p className="truncate text-xs text-ink-500">{next.therapistTitle}</p>
                  </div>
                </div>

                <ul className="mt-5 space-y-2 border-t border-ink-100 pt-4 text-[0.8125rem] text-ink-600">
                  <li className="flex items-center gap-2.5">
                    <Clock size={15} className="shrink-0 text-ink-400" aria-hidden />
                    {next.duration} minutes
                  </li>
                  <li className="flex items-center gap-2.5">
                    <MapPin size={15} className="shrink-0 text-ink-400" aria-hidden />
                    {next.location}
                  </li>
                  <li className="flex items-center gap-2.5">
                    <FileText size={15} className="shrink-0 text-ink-400" aria-hidden />
                    ${next.fee}
                    {!api && " · insurance"}
                  </li>
                </ul>

                {api ? (
                  <Button href="/patient/appointments" size="md" glow className="mt-5">
                    Manage appointment
                    <ArrowRight size={15} />
                  </Button>
                ) : (
                  // Demo only until video and messaging reach the real therapist
                  <>
                    <div className="mt-5 flex flex-wrap gap-2.5">
                      <Button href="/patient/video" size="md" glow>
                        <Video size={16} />
                        Join session
                      </Button>
                      <Button href="/patient/messages" variant="outline" size="md">
                        <MessageSquare size={16} />
                        Message therapist
                      </Button>
                    </div>
                    {/* The tertiary action: a text link with an arrow (MASTER §6) */}
                    <Link
                      href="/patient/appointments"
                      className="mt-4 inline-flex min-h-11 items-center gap-1.5 text-sm font-semibold text-ink-600 transition-colors hover:text-accent-ink"
                    >
                      Reschedule
                      <ArrowRight size={15} aria-hidden />
                    </Link>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      </Band>

      {/* Health summary. Demo only: a real patient must never see an invented score. */}
      {!api && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {HEALTH_METRICS.map((m) => (
            <StatCard
              key={m.label}
              label={m.label}
              value={m.value}
              delta={m.delta}
              trend={m.trend}
              tone={m.tone}
              icon={METRIC_ICON[m.label as keyof typeof METRIC_ICON]}
            />
          ))}
        </div>
      )}

      <div className={cn("grid gap-6", !api && "xl:grid-cols-[1.55fr_1fr]")}>
        {/* Demo only: live, this column would be sample care data, and quick actions would repeat the hero's buttons or reach unbuilt screens */}
        {!api && (
          <div className="min-w-0 space-y-6">
            {/* Quick actions: image-card style, an accent icon and an arrow chip (MASTER §4.3) */}
            <div>
              <h2 className="mb-3 flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
                <span aria-hidden className="h-px w-6 bg-accent" />
                Quick actions
              </h2>
              <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
                {QUICK_ACTIONS.map((a) => (
                  <Link
                    key={a.label}
                    href={a.href}
                    className="group flex min-h-[8.5rem] flex-col justify-between gap-4 rounded-[1.25rem] border border-ink-100 bg-white p-4 transition-[border-color,box-shadow,transform] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:border-accent-line hover:shadow-[var(--shadow-lift)] sm:p-5"
                  >
                    <span className="flex items-start justify-between gap-2">
                      <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <a.icon size={19} aria-hidden />
                      </span>
                      <span className="flex h-8 w-8 items-center justify-center rounded-full border border-ink-200 text-ink-500 transition-colors duration-200 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                        <ArrowUpRight size={15} aria-hidden />
                      </span>
                    </span>
                    <span className="font-display text-[0.9375rem] leading-snug font-bold text-ink-900">{a.label}</span>
                  </Link>
                ))}
              </div>
            </div>

            {/* Recovery chart */}
            <Card>
              <CardHeader
                title="Recovery trend"
                subtitle="Strength and mobility as a percentage of your uninjured side"
                icon={<Activity size={17} />}
                action={
                  <Badge tone="mint" dot>
                    Ahead of plan
                  </Badge>
                }
              />
              <CardBody>
                <AreaChart
                  labels={RECOVERY_SERIES.labels}
                  series={[
                    { name: "Strength", values: RECOVERY_SERIES.strength, color: CATEGORICAL[0] },
                    { name: "Mobility", values: RECOVERY_SERIES.mobility, color: CATEGORICAL[1] },
                  ]}
                  height={250}
                  valueFormat={(v) => `${v}%`}
                />
              </CardBody>
            </Card>

            {/* Today's exercises */}
            <Card>
              <CardHeader
                title="Today's exercises"
                subtitle={`${done} of ${todaysExercises.length} complete · ${activeProgram.title}`}
                icon={<Dumbbell size={17} />}
                action={
                  <Button href="/patient/exercises" variant="ghost" size="sm">
                    View all
                    <ChevronRight size={15} />
                  </Button>
                }
              />
              <CardBody className="space-y-2.5">
                {todaysExercises.map((e) => (
                  <Link
                    key={e.id}
                    href="/patient/exercises"
                    className="group flex items-center gap-3.5 rounded-xl border border-ink-100 p-3.5 transition-all hover:border-accent-line hover:bg-accent-soft/40"
                  >
                    <span
                      className={cn(
                        "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                        e.completed
                          ? "bg-mint-500 text-white"
                          : "border-2 border-ink-200 text-transparent group-hover:border-accent",
                      )}
                    >
                      <CheckCircle2 size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p
                        className={cn(
                          "truncate text-sm font-semibold",
                          e.completed ? "text-ink-400 line-through" : "text-ink-800",
                        )}
                      >
                        {e.name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-500">
                        {e.sets} · {e.duration} · {e.bodyPart}
                      </p>
                    </div>
                    <Badge
                      tone={
                        e.difficulty === "Easy"
                          ? "mint"
                          : e.difficulty === "Moderate"
                            ? "amber"
                            : "rose"
                      }
                    >
                      {e.difficulty}
                    </Badge>
                  </Link>
                ))}
              </CardBody>
            </Card>
          </div>
        )}

        {/* ------------------------------- Rail ------------------------------ */}
        {(!api || upcoming.length > 0) && (
          <div className="min-w-0 space-y-6">
            {/* Active program */}
            {!api && (
              <Card>
                <CardHeader title="Active program" icon={<Dumbbell size={17} />} />
                <CardBody>
                  <h3 className="font-display text-lg font-bold">{activeProgram.title}</h3>
                  <p className="mt-1 text-xs text-ink-500">
                    Assigned by {activeProgram.assignedBy}
                  </p>
                  <div className="mt-4 flex items-end justify-between">
                    <span className="font-display text-3xl font-bold text-accent-ink">
                      {activeProgram.progress}%
                    </span>
                    <span className="text-xs font-semibold text-ink-500">
                      11 of 16 sessions
                    </span>
                  </div>
                  <Progress value={activeProgram.progress} className="mt-2.5" />
                  <div className="mt-5 grid grid-cols-3 gap-2 text-center">
                    {[
                      { v: `${activeProgram.weeks}`, l: "Weeks" },
                      { v: `${activeProgram.sessionsPerWeek}×`, l: "Per week" },
                      { v: `${activeProgram.exercises}`, l: "Exercises" },
                    ].map((s) => (
                      <div key={s.l} className="rounded-xl bg-ink-50 py-2.5">
                        <p className="font-display text-base font-bold">{s.v}</p>
                        <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                      </div>
                    ))}
                  </div>
                  <Button href="/patient/programs" variant="soft" size="md" fullWidth className="mt-4">
                    Open program
                    <ArrowRight size={15} />
                  </Button>
                </CardBody>
              </Card>
            )}

            {/* Upcoming */}
            <Card>
              <CardHeader
                title="Also coming up"
                icon={<CalendarDays size={17} />}
                action={
                  <Button href="/patient/appointments" variant="ghost" size="sm">
                    All
                  </Button>
                }
              />
              {/* Live, this card is the only thing below the hero, so its appointments spread across the width */}
              <CardBody className={cn(api ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "space-y-3")}>
                {upcoming.map((a) => (
                  <Link
                    key={a.id}
                    href="/patient/appointments"
                    className="group flex gap-3 rounded-xl border border-ink-100 p-3.5 transition-all hover:border-accent-line hover:bg-accent-soft/40"
                  >
                    <div className="flex w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-lg bg-ink-50 py-2">
                      <span className="font-display text-sm font-bold whitespace-nowrap">{a.time}</span>
                      <span className="text-[0.6875rem] font-semibold text-ink-400">
                        {dayParts(a.day).month} {dayParts(a.day).day}
                      </span>
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-bold">{a.reason}</p>
                      <p className="mt-0.5 truncate text-xs text-ink-500">{a.therapist}</p>
                      <Badge
                        tone={a.type === "Video consultation" ? "violet" : "blue"}
                        className="mt-1.5"
                      >
                        {a.type}
                      </Badge>
                    </div>
                  </Link>
                ))}
              </CardBody>
            </Card>

            {/* Recent activity */}
            {!api && (
              <Card>
                <CardHeader title="Recent activity" icon={<Activity size={17} />} />
                <CardBody>
                  <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[1.05rem] before:w-px before:bg-ink-100">
                    {RECENT_ACTIVITY.map((a) => {
                      const Icon = ICONS[a.icon as keyof typeof ICONS];
                      return (
                        <li key={a.title} className="relative flex gap-3.5">
                          <span
                            className={cn(
                              "relative z-10 flex h-[2.125rem] w-[2.125rem] shrink-0 items-center justify-center rounded-full ring-4 ring-white",
                              ACTIVITY_TONE[a.tone],
                            )}
                          >
                            <Icon size={15} />
                          </span>
                          <div className="min-w-0 flex-1 pt-1">
                            <p className="text-[0.8125rem] leading-snug font-bold">{a.title}</p>
                            <p className="mt-0.5 text-xs text-ink-500">{a.detail}</p>
                            <p className="mt-1 text-[0.6875rem] font-semibold text-ink-400">
                              {a.time}
                            </p>
                          </div>
                        </li>
                      );
                    })}
                  </ol>
                </CardBody>
              </Card>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
