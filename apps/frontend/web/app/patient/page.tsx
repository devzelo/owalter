"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Activity,
  HeartPulse,
  CheckCircle2,
  CalendarDays,
  ArrowRight,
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
import { startsIn, timeGreeting, toPortalAppointment, type PortalAppointment } from "@/lib/appointments";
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
  flame: "bg-flame-50 text-flame-600",
};

const QUICK_ACTIONS = [
  { label: "Book Appointment", icon: CalendarDays, href: "/patient/appointments", tone: "flame" },
  { label: "Find Therapist", icon: Search, href: "/patient/find-therapist", tone: "blue" },
  { label: "Join Video Call", icon: Video, href: "/patient/video", tone: "violet" },
  { label: "Message Therapist", icon: MessageSquare, href: "/patient/messages", tone: "magenta" },
];

const ACTION_TONE: Record<string, string> = {
  flame: "bg-flame-500 shadow-[var(--shadow-glow-flame)]",
  blue: "bg-blue-500 shadow-[var(--shadow-glow-blue)]",
  violet: "bg-violet-500",
  magenta: "bg-magenta-500",
};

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
      {/* Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-medium text-ink-500">
            {api
              ? today.toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric", year: "numeric" })
              : "Saturday, 7 February 2026"}
          </p>
          <h1 className="mt-1 font-display text-2xl font-extrabold sm:text-[1.875rem]">
            {api ? `${timeGreeting(today)}, ${greetingName}` : `Good morning, ${greetingName}`}
          </h1>
          <p className="mt-1 text-sm text-ink-500">
            {!api
              ? "Week 9 of your knee rebuild — you're ahead of schedule."
              : allUpcoming.length > 0
                ? `You have ${allUpcoming.length} upcoming appointment${allUpcoming.length === 1 ? "" : "s"}.`
                : "Find a therapist to book your next session."}
          </p>
        </div>
        <div className="grid w-full gap-2.5 min-[26rem]:grid-cols-2 sm:flex sm:w-auto sm:flex-wrap">
          <Button href="/patient/appointments" variant="outline" size="md">
            <CalendarDays size={16} />
            My Appointments
          </Button>
          <Button href="/patient/find-therapist" size="md">
            <Search size={16} />
            Find a Therapist
          </Button>
        </div>
      </div>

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
            spark={m.spark}
            icon={METRIC_ICON[m.label as keyof typeof METRIC_ICON]}
          />
        ))}
      </div>
      )}

      <div className={cn("grid gap-6", (!api || upcoming.length > 0) && "xl:grid-cols-[1.55fr_1fr]")}>
        <div className="min-w-0 space-y-6">
          {/* Next appointment — hero card */}
          {!next ? (
            <Card>
              {live.loading ? (
                <LoadingState label="Loading your appointments…" />
              ) : live.error ? (
                <ErrorState message={live.error} onRetry={() => void live.refresh()} />
              ) : (
                <EmptyState
                  icon={<CalendarDays size={26} />}
                  title="No upcoming appointments"
                  body="Find a therapist and request a time that works for you."
                  action={
                    <Button href="/patient/find-therapist" size="md">
                      <Search size={16} />
                      Find a Therapist
                    </Button>
                  }
                />
              )}
            </Card>
          ) : (
          <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-blue-600 via-blue-700 to-ink-900 p-6 text-white shadow-[var(--shadow-lift)] sm:p-7">
            <div className="pointer-events-none absolute -top-20 -right-16 h-64 w-64 animate-[var(--animate-blob)] rounded-full bg-flame-500/25 blur-3xl" />
            <div className="relative">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-[0.6875rem] font-bold tracking-wider uppercase">
                    <span className="relative flex h-1.5 w-1.5">
                      <span className="absolute inline-flex h-full w-full animate-[var(--animate-pulse-ring)] rounded-full bg-flame-400" />
                      <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-flame-400" />
                    </span>
                    {next.live
                      ? next.live.status === "requested"
                        ? `Awaiting confirmation · ${startsIn(new Date(next.live.startsAt))}`
                        : `Upcoming appointment · ${startsIn(new Date(next.live.startsAt))}`
                      : "Upcoming appointment · in 45 minutes"}
                  </span>
                  <h2 className="mt-4 font-display text-2xl font-extrabold text-white">
                    {next.reason}
                  </h2>
                  <div className="mt-4 flex items-center gap-3">
                    <Avatar name={next.therapist} size="md" ring />
                    <div>
                      <p className="text-sm font-bold text-white">{next.therapist}</p>
                      <p className="text-xs text-blue-200">{next.therapistTitle}</p>
                    </div>
                  </div>
                </div>
                <div className="rounded-2xl bg-white/12 px-5 py-4 text-center">
                  <p className="font-display text-3xl font-extrabold text-white">
                    {next.time}
                  </p>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-blue-200">
                    {next.day}
                  </p>
                </div>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-2.5 border-t border-white/15 pt-5 text-[0.8125rem]">
                <span className="flex items-center gap-2 text-blue-100">
                  <Clock size={15} />
                  {next.duration} minutes
                </span>
                <span className="flex items-center gap-2 text-blue-100">
                  <MapPin size={15} />
                  {next.location}
                </span>
                <span className="flex items-center gap-2 text-blue-100">
                  <FileText size={15} />
                  ${next.fee}
                  {!api && " · insurance"}
                </span>
              </div>

              <div className="mt-5 flex flex-wrap gap-2.5">
                {/* Demo only until video and messaging reach the real therapist */}
                {!api && (
                  <>
                    <Button href="/patient/video" variant="primary" size="md">
                      <Video size={16} />
                      Join session
                    </Button>
                    <Button
                      href="/patient/messages"
                      variant="outline"
                      size="md"
                      className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                    >
                      <MessageSquare size={16} />
                      Message therapist
                    </Button>
                  </>
                )}
                <Button
                  href="/patient/appointments"
                  variant={api ? "outline" : "ghost"}
                  size="md"
                  className={
                    api
                      ? "border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                      : "text-blue-100 hover:bg-white/10 hover:text-white"
                  }
                >
                  {api ? "Manage appointment" : "Reschedule"}
                </Button>
              </div>
            </div>
          </div>
          )}

          {/* Everything from here to the rail is sample care data: demo only */}
          {!api && (
          <>
          {/* Quick actions */}
          <div>
            <h3 className="mb-3 text-[0.6875rem] font-bold tracking-[0.1em] text-ink-400 uppercase">
              Quick actions
            </h3>
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              {QUICK_ACTIONS.map((a) => (
                <Link
                  key={a.label}
                  href={a.href}
                  className="group flex flex-col items-start gap-3 rounded-2xl border border-ink-100 bg-white p-4 transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:border-transparent hover:shadow-[var(--shadow-lift)]"
                >
                  <span
                    className={cn(
                      "flex h-11 w-11 items-center justify-center rounded-xl text-white transition-transform group-hover:scale-105",
                      ACTION_TONE[a.tone],
                    )}
                  >
                    <a.icon size={19} />
                  </span>
                  <span className="text-[0.8125rem] leading-snug font-bold text-ink-800">
                    {a.label}
                  </span>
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
                  className="group flex items-center gap-3.5 rounded-xl border border-ink-100 p-3.5 transition-all hover:border-flame-200 hover:bg-flame-50/40"
                >
                  <span
                    className={cn(
                      "flex h-9 w-9 shrink-0 items-center justify-center rounded-lg transition-colors",
                      e.completed
                        ? "bg-mint-500 text-white"
                        : "border-2 border-ink-200 text-transparent group-hover:border-flame-400",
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
          </>
          )}
        </div>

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
                <span className="font-display text-3xl font-extrabold text-flame-600">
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
                    <p className="font-display text-base font-extrabold">{s.v}</p>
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
            <CardBody className="space-y-3">
              {upcoming.map((a) => (
                <Link
                  key={a.id}
                  href="/patient/appointments"
                  className="group flex gap-3 rounded-xl border border-ink-100 p-3.5 transition-all hover:border-blue-200 hover:bg-blue-50/40"
                >
                  <div className="flex w-[4.75rem] shrink-0 flex-col items-center justify-center rounded-lg bg-ink-50 py-2">
                    <span className="font-display text-sm font-extrabold whitespace-nowrap">{a.time}</span>
                    <span className="text-[0.6875rem] font-semibold text-ink-400">
                      {a.day.split(" ").slice(0, 2).join(" ")}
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
