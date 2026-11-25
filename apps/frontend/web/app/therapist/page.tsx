"use client";

import Link from "next/link";
import { useMemo } from "react";
import {
  Wallet,
  Users,
  CalendarCheck,
  Star,
  Clock,
  Video,
  Stethoscope,
  Coffee,
  ArrowRight,
  ArrowUpRight,
  TrendingUp,
  AlertTriangle,
  MessageSquare,
  ChevronRight,
  CalendarPlus,
  FileText,
  CheckCircle2,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Band, BandEyebrow, BandTitle } from "@owalter/ui/components/Band";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { EmptyState, Progress } from "@owalter/ui/components/Bits";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart, BarChart, DonutChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import {
  THERAPIST_SCHEDULE,
  REVENUE_SERIES,
  SESSION_SERIES,
  PATIENT_MIX,
} from "@/lib/data/clinical";
import { PATIENTS, CURRENT_THERAPIST } from "@/lib/data/people";
import { api } from "@/lib/api";
import { timeGreeting, toPortalAppointment } from "@/lib/appointments";
import { useSessionUser } from "@/lib/session";
import { useApi } from "@/lib/use-api";
import { cn, currency, firstName } from "@owalter/ui/lib/utils";

const TYPE_META: Record<string, { icon: typeof Video; tone: string }> = {
  "In-person": { icon: Stethoscope, tone: "bg-blue-50 text-blue-600" },
  Video: { icon: Video, tone: "bg-violet-50 text-violet-600" },
  Break: { icon: Coffee, tone: "bg-ink-100 text-ink-400" },
};

const QUICK = [
  { label: "New appointment", icon: CalendarPlus, href: "/therapist/appointments" },
  { label: "Add patient", icon: Users, href: "/therapist/patients" },
  { label: "Build a program", icon: FileText, href: "/therapist/programs" },
  { label: "Open messages", icon: MessageSquare, href: "/therapist/messages" },
];

export default function TherapistDashboard() {
  const sessionUser = useSessionUser();
  const greetingName = sessionUser ? firstName(sessionUser.name) : CURRENT_THERAPIST.firstName;
  const attention = PATIENTS.filter((p) => p.adherence < 80);
  const live = useApi(api?.appointments ?? null);
  // Until real data arrives (or if it can't), never show zeros or "all clear".
  const ready = !api || (!live.loading && !live.error);
  const display = (value: number | string) => (ready ? String(value) : "—");
  const appointments = useMemo(
    () => (live.data?.appointments ?? []).map((a) => toPortalAppointment(a)),
    [live.data],
  );
  const todays = appointments.filter(
    (a) => a.date === "Today" && a.live?.status !== "cancelled" && a.live?.status !== "declined" && a.live?.status !== "requested",
  );
  const requests = appointments.filter((a) => a.live?.status === "requested" && a.status === "upcoming");
  const upcomingCount = appointments.filter((a) => a.status === "upcoming" && a.live?.status === "confirmed").length;
  const patientCount = new Set(
    appointments.filter((a) => a.status === "upcoming" || a.status === "completed").map((a) => a.live?.patient.id),
  ).size;
  const schedule = api
    ? todays.map((a) => ({
        key: a.id,
        time: a.time,
        patient: a.patient,
        type: a.type === "Video consultation" ? "Video" : "In-person",
        reason: a.reason,
        duration: a.duration,
        status: a.status === "completed" ? ("completed" as const) : ("upcoming" as const),
      }))
    : THERAPIST_SCHEDULE.map((s) => ({ ...s, key: s.time }));
  const upNext = schedule.find((x) => x.type !== "Break" && x.status !== "completed");
  const monthRevenue =
    REVENUE_SERIES.consultations[REVENUE_SERIES.consultations.length - 1] +
    REVENUE_SERIES.programs[REVENUE_SERIES.programs.length - 1];

  return (
    <div className="min-w-0 space-y-6">
      {/* Hero: the homepage's layout, with the next session where the booking card sits */}
      <Band className="px-5 py-8 sm:px-8 sm:py-10 lg:px-10">
        <div className="grid items-center gap-8 xl:grid-cols-[minmax(0,1fr)_25rem] xl:gap-12">
          <div className="min-w-0">
            <BandEyebrow>
              {api
                ? new Date().toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" })
                : "Saturday, February 7"}
            </BandEyebrow>
            <BandTitle size="hero" light={`${api ? timeGreeting() : "Good morning"},`} strong={greetingName} className="mt-5" />
            <p className="mt-4 max-w-xl text-base leading-relaxed text-blue-100 sm:text-lg">
              {!api
                ? "Six sessions today · first one starts in 45 minutes."
                : live.loading
                  ? "Loading today's schedule…"
                  : live.error
                    ? "We couldn't load your appointments."
                    : `${todays.length} session${todays.length === 1 ? "" : "s"} today · ${requests.length} request${requests.length === 1 ? "" : "s"} waiting.`}
            </p>
            <div className="mt-7 grid gap-2.5 min-[30rem]:grid-cols-2 sm:flex sm:flex-wrap">
              <Button href={api ? "/therapist/profile" : "/therapist/calendar"} variant="glass" size="md">
                <CalendarCheck size={16} />
                {api ? "Hours & profile" : "Calendar"}
              </Button>
              <Button href="/therapist/appointments" variant="glass" size="md">
                <CalendarPlus size={16} />
                {api ? "Appointments" : "New appointment"}
              </Button>
            </div>
          </div>

          {/* Up next: a white card on the band, like the homepage's booking card */}
          <div className="min-w-0 rounded-[1.5rem] bg-white text-ink-900 shadow-[0_32px_64px_-32px_rgba(0,0,0,0.55)]">
            {api && live.loading ? (
              <LoadingState label="Loading today's sessions…" />
            ) : api && live.error ? (
              <ErrorState message={live.error} onRetry={() => void live.refresh()} />
            ) : !upNext ? (
              <EmptyState
                icon={<CalendarCheck size={26} />}
                title="No more sessions today"
                body={api && requests.length > 0 ? "Booking requests are waiting for your answer." : "Your later sessions are in Appointments."}
                action={
                  <Button href="/therapist/appointments" variant="magenta" size="md" glow>
                    {api && requests.length > 0 ? "Review requests" : "All appointments"}
                    <ArrowRight size={15} />
                  </Button>
                }
              />
            ) : (
              <div className="p-6">
                <p className="flex items-center gap-2 text-[0.6875rem] font-bold tracking-[0.12em] text-accent-ink uppercase">
                  <span className="relative flex h-1.5 w-1.5">
                    <span className="absolute inline-flex h-full w-full motion-safe:animate-[var(--animate-pulse-ring)] rounded-full bg-accent" />
                    <span className="relative inline-flex h-1.5 w-1.5 rounded-full bg-accent" />
                  </span>
                  Up next today
                </p>
                <div className="mt-4 flex items-end justify-between gap-4">
                  <p className="font-display text-[2.5rem] leading-none font-bold tracking-[-0.03em] tabular-nums">{upNext.time}</p>
                  <p className="pb-1 text-sm font-semibold text-ink-600">{upNext.duration} minutes</p>
                </div>
                <div className="mt-5 flex items-center gap-3">
                  <Avatar name={upNext.patient} size="md" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold">{upNext.patient}</p>
                    <p className="truncate text-sm text-ink-500">{upNext.reason}</p>
                  </div>
                </div>
                <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-ink-100 pt-4">
                  <Badge tone={upNext.type === "Video" ? "violet" : "blue"}>{upNext.type}</Badge>
                  <Button
                    href={api ? "/therapist/appointments" : upNext.type === "Video" ? "/therapist/video" : "/therapist/patients"}
                    variant="magenta"
                    size="md"
                    glow
                  >
                    {!api && upNext.type === "Video" ? "Join session" : "Open"}
                    <ArrowRight size={15} />
                  </Button>
                </div>
              </div>
            )}
          </div>
        </div>
      </Band>

      {/* Stats */}
      {api ? (
        <div className="grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Today's sessions" value={display(todays.length)} delta="Confirmed for today" trend="flat" icon={CalendarCheck} tone="magenta" />
          <StatCard label="Pending requests" value={display(requests.length)} delta="Awaiting your answer" trend="flat" icon={Clock} tone="amber" />
          <StatCard label="Upcoming sessions" value={display(upcomingCount)} delta="Confirmed" trend="flat" icon={CalendarPlus} tone="violet" />
          <StatCard label="Patients" value={display(patientCount)} delta="With a booked session" trend="flat" icon={Users} tone="blue" />
        </div>
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Revenue this month"
          value={currency(monthRevenue, { compact: true })}
          delta="+12.4% vs. January"
          trend="up"
          icon={Wallet}
          tone="magenta"
        />
        <StatCard
          label="Active patients"
          value={String(PATIENTS.filter((p) => p.status === "active").length)}
          delta="2 new this week"
          trend="up"
          icon={Users}
          tone="blue"
        />
        <StatCard
          label="Sessions this week"
          value="38"
          delta="5 cancellations"
          trend="flat"
          icon={CalendarCheck}
          tone="violet"
        />
        <StatCard
          label="Average rating"
          value="4.9"
          delta="218 reviews"
          trend="up"
          icon={Star}
          tone="amber"
        />
      </div>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="min-w-0 space-y-6">
          {/* Today's schedule */}
          <Card>
            <CardHeader
              title="Today's schedule"
              subtitle={
                api
                  ? ready
                    ? `${todays.length} session${todays.length === 1 ? "" : "s"} · ${todays.reduce((m, a) => m + a.duration, 0)} minutes`
                    : live.error
                      ? "Couldn't load today's sessions"
                      : "Loading…"
                  : "6 sessions · 4h 30m of clinical time"
              }
              icon={<Clock size={17} />}
              action={
                <Button href={api ? "/therapist/appointments" : "/therapist/calendar"} variant="ghost" size="sm">
                  {api ? "All appointments" : "Full calendar"}
                  <ChevronRight size={15} />
                </Button>
              }
            />
            <CardBody className="space-y-2.5">
              {api && live.loading && <LoadingState label="Loading today's sessions…" />}
              {api && live.error && <ErrorState message={live.error} onRetry={() => void live.refresh()} />}
              {api && !live.loading && !live.error && schedule.length === 0 && (
                <p className="py-6 text-center text-sm text-ink-500">No sessions today.</p>
              )}
              {schedule.map((s) => {
                const meta = TYPE_META[s.type] ?? TYPE_META["In-person"];
                const isBreak = s.type === "Break";
                return (
                  <div
                    key={s.key}
                    className={cn(
                      "group flex flex-wrap items-center gap-3.5 rounded-xl border p-3.5 transition-all",
                      s.status === "completed"
                        ? "border-ink-100 bg-ink-50/60"
                        : isBreak
                          ? "border-dashed border-ink-200"
                          : "border-ink-100 hover:border-magenta-200 hover:bg-magenta-50/30",
                    )}
                  >
                    <div className="flex w-[4.75rem] shrink-0 flex-col items-center">
                      <span className="font-display text-sm font-bold whitespace-nowrap">{s.time}</span>
                      <span className="text-[0.6875rem] font-semibold text-ink-400">
                        {s.duration}m
                      </span>
                    </div>

                    {/* The type Badge already labels this, so drop the chip on
                        mobile — it was squeezing the patient name to an ellipsis. */}
                    <span
                      className={cn(
                        "hidden h-10 w-10 shrink-0 items-center justify-center rounded-xl sm:flex",
                        meta.tone,
                      )}
                    >
                      <meta.icon size={17} />
                    </span>

                    {isBreak ? (
                      <div className="min-w-0 flex-1">
                        <p className="text-[0.8125rem] font-bold text-ink-400">{s.reason}</p>
                      </div>
                    ) : (
                      <>
                        <Avatar name={s.patient} size="sm" className="shrink-0" />
                        <div className="min-w-[7rem] flex-1">
                          <p className="truncate text-[0.9375rem] font-bold">{s.patient}</p>
                          <p className="truncate text-xs text-ink-500">{s.reason}</p>
                        </div>
                        {/* Full-width on mobile so it wraps to its own line
                            instead of crushing the name column. */}
                        <div className="flex w-full shrink-0 items-center justify-end gap-2 sm:w-auto">
                          {s.status === "completed" ? (
                            <Badge tone="mint" dot>
                              Done
                            </Badge>
                          ) : (
                            <>
                              <Badge tone={s.type === "Video" ? "violet" : "blue"}>
                                {s.type}
                              </Badge>
                              {api ? (
                                <Button href="/therapist/appointments" size="sm" variant="outline">
                                  Open
                                </Button>
                              ) : (
                                <Button
                                  href={s.type === "Video" ? "/therapist/video" : "/therapist/patients"}
                                  size="sm"
                                  variant={s.type === "Video" ? "blue" : "outline"}
                                >
                                  {s.type === "Video" ? "Join" : "Open"}
                                </Button>
                              )}
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                );
              })}
            </CardBody>
          </Card>

          {/* Sample figures: demo only */}
          {!api && (
          <>
          {/* Revenue chart */}
          <Card>
            <CardHeader
              title="Revenue"
              subtitle="Consultations and program fees, last seven months"
              icon={<Wallet size={17} />}
              action={
                <Button href="/therapist/earnings" variant="ghost" size="sm">
                  Details
                  <ChevronRight size={15} />
                </Button>
              }
            />
            <CardBody>
              <AreaChart
                labels={REVENUE_SERIES.labels}
                series={[
                  {
                    name: "Consultations",
                    values: REVENUE_SERIES.consultations,
                    color: CATEGORICAL[0],
                  },
                  {
                    name: "Programs",
                    values: REVENUE_SERIES.programs,
                    color: CATEGORICAL[1],
                  },
                ]}
                height={260}
                valueFormat={(v) => `$${v >= 1000 ? `${(v / 1000).toFixed(0)}k` : v}`}
              />
            </CardBody>
          </Card>

          {/* Sessions bar */}
          <Card>
            <CardHeader
              title="Sessions this week"
              subtitle="Completed against cancelled, by day"
              icon={<CalendarCheck size={17} />}
            />
            <CardBody>
              <BarChart
                labels={SESSION_SERIES.labels}
                series={[
                  { name: "Completed", values: SESSION_SERIES.completed, color: CATEGORICAL[0] },
                  { name: "Cancelled", values: SESSION_SERIES.cancelled, color: CATEGORICAL[1] },
                ]}
                height={220}
              />
            </CardBody>
          </Card>
          </>
          )}
        </div>

        {/* ------------------------------- Rail ------------------------------- */}
        <div className="min-w-0 space-y-6">
          {api && (
            <Card>
              <CardHeader
                title="Booking requests"
                subtitle="Awaiting your answer"
                icon={<Clock size={17} />}
                action={<Badge tone="amber">{display(requests.length)}</Badge>}
              />
              <CardBody className="space-y-3">
                {live.loading ? (
                  <LoadingState label="Loading requests…" />
                ) : live.error ? (
                  <ErrorState message={live.error} onRetry={() => void live.refresh()} />
                ) : requests.length === 0 ? (
                  <p className="py-6 text-center text-sm text-ink-500">All requests handled.</p>
                ) : (
                  requests.slice(0, 3).map((r) => (
                    <Link
                      key={r.id}
                      href="/therapist/appointments"
                      className="flex items-center gap-3 rounded-xl border border-ink-100 p-3.5 transition-colors hover:border-magenta-200 hover:bg-magenta-50/30"
                    >
                      <Avatar name={r.patient} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-[0.8125rem] font-bold">{r.patient}</p>
                        <p className="truncate text-xs text-ink-500">
                          {r.day} · {r.time}
                        </p>
                      </div>
                    </Link>
                  ))
                )}
                <Button href="/therapist/appointments" variant="outline" size="sm" fullWidth>
                  {requests.length > 0 ? "Review requests" : "All appointments"}
                  <ArrowRight size={14} />
                </Button>
              </CardBody>
            </Card>
          )}

          {!api && (
          <>
          {/* Quick actions: image-card style, an accent icon and an arrow chip (MASTER §4.3) */}
          <div>
            <h2 className="mb-3 flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-ink-600 uppercase">
              <span aria-hidden className="h-px w-6 bg-accent" />
              Quick actions
            </h2>
            <div className="grid grid-cols-2 gap-3">
              {QUICK.map((q) => (
                <Link
                  key={q.label}
                  href={q.href}
                  className="group flex min-h-[8.5rem] flex-col justify-between gap-4 rounded-[1.25rem] border border-ink-100 bg-white p-4 transition-[border-color,box-shadow,transform] duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:border-accent-line hover:shadow-[var(--shadow-lift)] sm:p-5"
                >
                  <span className="flex items-start justify-between gap-2">
                    <span className="flex h-11 w-11 items-center justify-center rounded-full bg-accent-soft text-accent">
                      <q.icon size={19} aria-hidden />
                    </span>
                    <span className="flex h-8 w-8 items-center justify-center rounded-full border border-ink-200 text-ink-500 transition-colors duration-200 group-hover:border-accent group-hover:bg-accent group-hover:text-white">
                      <ArrowUpRight size={15} aria-hidden />
                    </span>
                  </span>
                  <span className="font-display text-[0.9375rem] leading-snug font-bold text-ink-900">{q.label}</span>
                </Link>
              ))}
            </div>
          </div>

          {/* Needs attention */}
          <Card>
            <CardHeader
              title="Needs attention"
              subtitle="Adherence below 80% this week"
              icon={<AlertTriangle size={17} />}
              action={<Badge tone="amber">{attention.length}</Badge>}
            />
            <CardBody className="space-y-3">
              {attention.map((p) => (
                <Link
                  key={p.id}
                  href="/therapist/patients"
                  className="flex items-center gap-3 rounded-xl border border-amber-100 bg-amber-50/50 p-3.5 transition-colors hover:bg-amber-50"
                >
                  <Avatar name={p.name} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-bold">{p.name}</p>
                    <p className="truncate text-xs text-ink-500">{p.condition}</p>
                    <Progress value={p.adherence} tone="flame" size="sm" className="mt-1.5" />
                  </div>
                  <span className="shrink-0 font-display text-sm font-bold text-amber-600">
                    {p.adherence}%
                  </span>
                </Link>
              ))}
              <Button href="/therapist/patients" variant="outline" size="sm" fullWidth>
                View all patients
                <ArrowRight size={14} />
              </Button>
            </CardBody>
          </Card>

          {/* Caseload mix */}
          <Card>
            <CardHeader
              title="Caseload by condition"
              subtitle="148 active patients"
              icon={<Users size={17} />}
            />
            <CardBody>
              <DonutChart
                data={PATIENT_MIX}
                size={156}
                thickness={20}
                centerValue="148"
                centerLabel="patients"
              />
            </CardBody>
          </Card>

          {/* Payout */}
          <Card className="overflow-hidden">
            <div className="bg-blue-950 bg-[radial-gradient(60%_120%_at_90%_0%,rgb(206_30_134/0.35),transparent_70%),radial-gradient(45%_110%_at_0%_100%,rgb(43_91_169/0.4),transparent_70%)] p-5 text-white">
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-[0.6875rem] font-bold tracking-wider text-magenta-100 uppercase">
                    Next payout
                  </p>
                  <p className="mt-1.5 font-display text-3xl font-bold text-white">
                    $2,840
                  </p>
                  <p className="mt-1 text-xs text-magenta-100">
                    Releases Friday 13 February
                  </p>
                </div>
                <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-white/20">
                  <Wallet size={20} />
                </span>
              </div>
              <div className="mt-5 flex items-center gap-2 border-t border-white/20 pt-4 text-xs">
                <CheckCircle2 size={14} className="text-white" />
                <span className="text-magenta-100">
                  32 sessions settled · 2 awaiting claim
                </span>
              </div>
              <Button
                href="/therapist/earnings"
                variant="glass"
                size="sm"
                fullWidth
                className="mt-4"
              >
                Revenue dashboard
                <TrendingUp size={14} />
              </Button>
            </div>
          </Card>
          </>
          )}
        </div>
      </div>
    </div>
  );
}
