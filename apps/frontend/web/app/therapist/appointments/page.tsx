"use client";

import { useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  Video,
  Stethoscope,
  Home,
  FileText,
  Check,
  X,
  Plus,
  MoreVertical,
  MessageSquare,
  CheckCircle2,
  XCircle,
  CalendarClock,
  Bell,
  UserPlus,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  EmptyState,
  Pagination,
  Dropdown,
  MenuItem,
  MenuDivider,
} from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { BookingModal } from "@/components/portal/BookingModal";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { toPortalAppointment, type PortalAppointment } from "@/lib/appointments";
import { PATIENTS } from "@/lib/data/people";
import { THERAPIST_SCHEDULE } from "@/lib/data/clinical";
import { useAppointments } from "@/lib/use-appointments";
import { apiErrorMessage, redirectIfSessionEnded } from "@/lib/use-api";
import { cn } from "@owalter/ui/lib/utils";

type Row = {
  id: string;
  patient: string;
  reason: string;
  type: "In-person session" | "Video consultation" | "Home visit" | "Assessment";
  day: string;
  time: string;
  duration: number;
  status: "upcoming" | "completed" | "cancelled";
  fee: number;
  statusLabel?: string;
  reference?: string;
  /** The API record, for actions. Absent in demo mode. */
  live?: PortalAppointment["live"];
};

const toRow = (a: PortalAppointment): Row => ({
  id: a.id,
  patient: a.patient,
  reason: a.reason,
  type: a.type,
  day: a.date === "Today" ? `Today · ${a.day}` : a.day,
  time: a.time,
  duration: a.duration,
  status: a.status,
  fee: a.fee,
  statusLabel: a.statusLabel,
  reference: a.reference,
  live: a.live,
});

const ROWS: Row[] = [
  { id: "s-3301", patient: "Jordan Meyer", reason: "Knee rehab — Phase 2", type: "In-person session", day: "Today · Sat 7 Feb", time: "09:30", duration: 45, status: "upcoming", fee: 95 },
  { id: "s-3302", patient: "Amelia Santos", reason: "Back pain flare review", type: "Video consultation", day: "Today · Sat 7 Feb", time: "11:00", duration: 30, status: "upcoming", fee: 70 },
  { id: "s-3303", patient: "Tunde Bakare", reason: "Discharge planning", type: "In-person session", day: "Today · Sat 7 Feb", time: "14:00", duration: 45, status: "upcoming", fee: 95 },
  { id: "s-3304", patient: "Eli Fischer", reason: "Hamstring — eccentric block", type: "In-person session", day: "Today · Sat 7 Feb", time: "15:30", duration: 45, status: "upcoming", fee: 95 },
  { id: "s-3305", patient: "Nadia Khoury", reason: "Home program review", type: "Video consultation", day: "Today · Sat 7 Feb", time: "16:30", duration: 30, status: "upcoming", fee: 70 },
  { id: "s-3306", patient: "Omar Haddad", reason: "Shoulder mobility", type: "In-person session", day: "Wed 11 Feb", time: "08:30", duration: 45, status: "upcoming", fee: 95 },
  { id: "s-3290", patient: "Omar Haddad", reason: "Shoulder mobility", type: "In-person session", day: "Today · Sat 7 Feb", time: "08:00", duration: 45, status: "completed", fee: 95 },
  { id: "s-3288", patient: "Jordan Meyer", reason: "Quad activation + ROM", type: "In-person session", day: "Tue 3 Feb", time: "09:30", duration: 45, status: "completed", fee: 95 },
  { id: "s-3285", patient: "Nadia Khoury", reason: "Kitchen adaptation review", type: "Home visit", day: "Sun 1 Feb", time: "10:00", duration: 60, status: "completed", fee: 140 },
  { id: "s-3281", patient: "Eli Fischer", reason: "Intake assessment", type: "Assessment", day: "Thu 29 Jan", time: "13:00", duration: 60, status: "completed", fee: 130 },
  { id: "s-3277", patient: "Grace Mabaso", reason: "Knee replacement — week 6", type: "In-person session", day: "Thu 22 Jan", time: "13:00", duration: 45, status: "cancelled", fee: 95 },
  { id: "s-3270", patient: "Sofia Lindqvist", reason: "Postnatal core review", type: "Video consultation", day: "Mon 19 Jan", time: "11:30", duration: 30, status: "cancelled", fee: 70 },
];

const REQUESTS = [
  { name: "Priya Naidoo", reason: "Neck pain after a fall", when: "Wed 11 Feb · 15:00", type: "Assessment", new: true },
  { name: "Michael Botha", reason: "Post-op ankle rehab", when: "Thu 12 Feb · 09:00", type: "In-person", new: true },
  { name: "Zanele Dube", reason: "Tennis elbow", when: "Fri 13 Feb · 16:30", type: "Video", new: false },
];

const TYPE_ICON = {
  "In-person session": Stethoscope,
  "Video consultation": Video,
  "Home visit": Home,
  Assessment: FileText,
};

const TYPE_TONE = {
  "In-person session": "blue",
  "Video consultation": "violet",
  "Home visit": "amber",
  Assessment: "magenta",
} as const;

const PER_PAGE = 6;

export default function TherapistAppointmentsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState("upcoming");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [detail, setDetail] = useState<Row | null>(null);
  const [handled, setHandled] = useState<string[]>([]);
  const [rescheduling, setRescheduling] = useState<Row | null>(null);
  const [cancelling, setCancelling] = useState<Row | null>(null);
  // Marking a session held can't be undone and tells the patient: it's confirmed first (QA F14).
  const [completing, setCompleting] = useState<Row | null>(null);
  const [acting, setActing] = useState(false);

  // Live: this therapist's appointments from the API. Demo: the sample rows.
  const live = useAppointments();
  // Until real data arrives (or if it can't), never show zeros or "all clear".
  const ready = !api || (!live.loading && !live.error);
  const display = (value: number | string) => (ready ? String(value) : "—");
  /** History counts are a floor while older pages are still unloaded. */
  const displayHistory = (value: number) => display(live.hasOlder ? `${value}+` : value);
  const rows: Row[] = useMemo(
    () => (api ? live.appointments.map((a) => toRow(toPortalAppointment(a))) : ROWS),
    [live.appointments],
  );
  const loadOlder = () =>
    live.loadOlder().catch((err: unknown) => {
      if (!redirectIfSessionEnded(err)) {
        toast({ title: "Couldn't load older appointments", body: apiErrorMessage(err), tone: "warning" });
      }
    });
  const requests = rows.filter((r) => r.live?.status === "requested" && r.status === "upcoming");
  const todayRows = rows.filter((r) => r.day.startsWith("Today") && r.live?.status === "confirmed");

  /** Runs an appointment action, then reloads, so what's on screen is what's saved. */
  const act = async (run: () => Promise<unknown>, success: { title: string; body?: string }) => {
    setActing(true);
    try {
      await run();
      toast({ ...success, tone: "success" });
      await live.refresh();
      return true;
    } catch (err) {
      if (!redirectIfSessionEnded(err)) {
        toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
        await live.refresh();
      }
      return false;
    } finally {
      setActing(false);
    }
  };

  const counts = {
    upcoming: rows.filter((r) => r.status === "upcoming").length,
    completed: rows.filter((r) => r.status === "completed").length,
    cancelled: rows.filter((r) => r.status === "cancelled").length,
  };

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const matches = rows.filter(
      (r) =>
        r.status === tab &&
        (!q || r.patient.toLowerCase().includes(q) || r.reason.toLowerCase().includes(q)),
    );
    return api && tab !== "upcoming" ? [...matches].reverse() : matches;
  }, [rows, tab, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const todayRevenue = THERAPIST_SCHEDULE.filter((s) => s.patient !== "—").length * 88;

  const rowActions = (r: Row) => (
    <div className="flex items-center justify-end gap-1.5">
      {!api && r.status === "upcoming" && r.type === "Video consultation" && (
        <Button href="/therapist/video" size="sm" variant="blue">
          Join
        </Button>
      )}
      <Button variant="ghost" size="sm" onClick={() => setDetail(r)}>
        Open
      </Button>
      <Dropdown
        trigger={
          <button
            aria-label="Session actions"
            aria-haspopup="menu"
            className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-ink-400 hover:bg-ink-100 hover:text-ink-800"
          >
            <MoreVertical size={15} />
          </button>
        }
      >
        {(close) => (
          <>
            <MenuItem icon={<FileText size={15} />} onClick={() => { setDetail(r); close(); }}>
              Session details
            </MenuItem>
            {!api && (
              <MenuItem icon={<MessageSquare size={15} />} href="/therapist/messages" onClick={close}>
                Message patient
              </MenuItem>
            )}
            {r.status === "upcoming" && (
              <MenuItem
                icon={<Clock size={15} />}
                onClick={() => {
                  close();
                  if (r.live) setRescheduling(r);
                  else toast({ title: "Reschedule request sent", body: r.patient, tone: "info" });
                }}
              >
                {api ? "Move to a new time" : "Propose new time"}
              </MenuItem>
            )}
            {r.live?.status === "confirmed" && new Date(r.live.startsAt) <= new Date() && (
              <MenuItem
                icon={<CheckCircle2 size={15} />}
                onClick={() => {
                  close();
                  setCompleting(r);
                }}
              >
                Mark as completed
              </MenuItem>
            )}
            {(!api || r.status === "upcoming") && (
              <>
                <MenuDivider />
                <MenuItem
                  icon={<XCircle size={15} />}
                  tone="danger"
                  onClick={() => {
                    close();
                    if (r.live) setCancelling(r);
                    else toast({ title: "Session cancelled", body: `${r.patient} has been notified.`, tone: "warning" });
                  }}
                >
                  Cancel session
                </MenuItem>
              </>
            )}
          </>
        )}
      </Dropdown>
    </div>
  );

  const typeBadge = (r: Row) => {
    const Icon = TYPE_ICON[r.type];
    return (
      <Badge tone={TYPE_TONE[r.type]}>
        <Icon size={10} />
        {r.type.replace(" session", "").replace(" consultation", "")}
      </Badge>
    );
  };

  return (
    <>
      <PageHeading
        title="Appointment Management"
        subtitle="Confirm requests, manage sessions and keep the day running"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Appointments" }]}
        action={
          !api && (
            <>
              <Button href="/therapist/calendar" variant="glass" size="md">
                <CalendarDays size={16} />
                Calendar view
              </Button>
              <Button variant="magenta" size="md" onClick={() => setCreating(true)}>
                <Plus size={16} />
                New appointment
              </Button>
            </>
          )
        }
      />

      {api ? (
        <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
          <StatCard label="Today's sessions" value={display(todayRows.length)} delta="Confirmed for today" trend="flat" icon={CalendarClock} tone="magenta" />
          <StatCard label="Pending requests" value={display(requests.length)} delta="Awaiting your answer" trend="flat" icon={Bell} tone="amber" />
          <StatCard label="Completed" value={displayHistory(counts.completed)} delta="All time" trend="flat" icon={CheckCircle2} tone="mint" />
          <StatCard label="Expected today" value={display(`$${todayRows.reduce((sum, r) => sum + r.fee, 0)}`)} delta="Session fees" trend="flat" icon={FileText} tone="blue" />
        </div>
      ) : (
        <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard label="Today's sessions" value="6" delta="4h 30m clinical time" trend="flat" icon={CalendarClock} tone="magenta" />
          <StatCard label="Pending requests" value={String(REQUESTS.filter((r) => !handled.includes(r.name)).length)} delta="2 are new" trend="up" icon={Bell} tone="amber" />
          <StatCard label="Completed this week" value="38" delta="+4 vs. last week" trend="up" icon={CheckCircle2} tone="mint" />
          <StatCard label="Expected today" value={`$${todayRevenue}`} delta="6 billable sessions" trend="up" icon={FileText} tone="blue" />
        </div>
      )}

      {/* The rail only sits beside the table when both fit; before that, requests come first. */}
      <div className="grid gap-6 min-[106rem]:grid-cols-[1fr_20rem]">
        <div className="min-w-0">
          <Card>
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
              <Tabs
                tabs={[
                  // No number until the list has loaded, or while older history is unloaded: it would undercount.
                  { key: "upcoming", label: "Upcoming", count: ready ? counts.upcoming : undefined },
                  { key: "completed", label: "Completed", count: ready && !live.hasOlder ? counts.completed : undefined },
                  { key: "cancelled", label: "Cancelled", count: ready && !live.hasOlder ? counts.cancelled : undefined },
                ]}
                value={tab}
                onChange={(k) => {
                  setTab(k);
                  setPage(1);
                }}
              />
              <SearchInput
                placeholder="Search sessions…"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setPage(1);
                }}
                wrapClassName="ml-auto w-full sm:w-64"
              />
            </div>

            {api && live.loading ? (
              <LoadingState label="Loading your sessions…" />
            ) : live.error ? (
              <ErrorState message={live.error} onRetry={() => void live.refresh()} />
            ) : shown.length === 0 ? (
              <EmptyState
                icon={<CalendarDays size={26} />}
                title={`No ${tab} sessions`}
                body="Nothing to show with the current filters."
              />
            ) : (
              <>
                {/* Below xl, cards: a session's status and actions shouldn't be a sideways scroll away */}
                <ul className="divide-y divide-ink-100 xl:hidden">
                  {shown.map((r) => (
                    <li key={r.id} className="space-y-3 p-4">
                      <div className="flex items-start gap-3">
                        <Avatar name={r.patient} size="sm" className="shrink-0" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm font-bold text-ink-900">{r.patient}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{r.reason}</p>
                        </div>
                        <p className="shrink-0 font-semibold text-ink-800">${r.fee}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-[0.8125rem] font-bold whitespace-nowrap text-ink-900">
                          {r.day} · {r.time}
                        </span>
                        {typeBadge(r)}
                        <StatusBadge status={r.statusLabel ?? r.status} />
                      </div>
                      {rowActions(r)}
                    </li>
                  ))}
                </ul>
                <Table
                  className="hidden xl:block"
                  label="Sessions"
                  head={["Time", "Patient", "Session", "Type", "Fee", "Status", ""]}
                >
                  {shown.map((r) => (
                    <Tr key={r.id}>
                      <Td>
                        <div>
                          <p className="font-display text-sm font-bold whitespace-nowrap text-ink-900">
                            {r.time}
                          </p>
                          <p className="text-[0.6875rem] whitespace-nowrap text-ink-400">
                            {r.day.split(" · ")[0]}
                          </p>
                        </div>
                      </Td>
                      <Td>
                        <div className="flex items-center gap-2.5">
                          <Avatar name={r.patient} size="xs" />
                          <span className="font-semibold whitespace-nowrap text-ink-900">
                            {r.patient}
                          </span>
                        </div>
                      </Td>
                      <Td className="max-w-[9rem] truncate">{r.reason}</Td>
                      <Td>{typeBadge(r)}</Td>
                      <Td className="font-semibold text-ink-800">${r.fee}</Td>
                      <Td>
                        <StatusBadge status={r.statusLabel ?? r.status} />
                      </Td>
                      <Td className="text-right">{rowActions(r)}</Td>
                    </Tr>
                  ))}
                </Table>
                <Pagination page={current} pages={pages} onChange={setPage} total={filtered.length} perPage={PER_PAGE} />
              </>
            )}
            {api && live.hasOlder && tab !== "upcoming" && !live.loading && !live.error && (
              <div className="flex justify-center border-t border-ink-100 p-4">
                <Button size="sm" variant="outline" disabled={live.loadingOlder} onClick={() => void loadOlder()}>
                  {live.loadingOlder ? "Loading…" : "Load older appointments"}
                </Button>
              </div>
            )}
          </Card>
        </div>

        {/* Requests rail */}
        <div className="order-first grid min-w-0 items-start gap-5 lg:grid-cols-2 min-[106rem]:order-none min-[106rem]:grid-cols-1">
          {api ? (
            <Card>
              <CardHeader
                title="Booking requests"
                subtitle="Awaiting your confirmation"
                icon={<UserPlus size={17} />}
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
                  requests.map((r) => (
                    <div key={r.id} className="rounded-2xl border border-ink-100 p-4 transition-colors hover:border-magenta-200">
                      <div className="flex items-start gap-3">
                        <Avatar name={r.patient} size="sm" />
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-[0.8125rem] font-bold">{r.patient}</p>
                          <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{r.reason}</p>
                          <div className="mt-1.5 flex flex-wrap items-center gap-2">
                            <Badge tone="neutral">{r.type}</Badge>
                            <span className="text-[0.6875rem] font-semibold text-ink-500">
                              {r.day} · {r.time}
                            </span>
                          </div>
                        </div>
                      </div>
                      <div className="mt-3 flex gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          disabled={acting}
                          onClick={() => void act(() => api!.declineAppointment(r.id), { title: "Request declined", body: r.patient })}
                        >
                          <X size={13} />
                          Decline
                        </Button>
                        <Button
                          variant="magenta"
                          size="sm"
                          className="flex-1"
                          disabled={acting}
                          onClick={() => void act(() => api!.confirmAppointment(r.id, { startsAt: r.live!.startsAt }), { title: "Appointment confirmed", body: `${r.patient} · ${r.day} · ${r.time}` })}
                        >
                          <Check size={13} />
                          Accept
                        </Button>
                      </div>
                    </div>
                  ))
                )}
              </CardBody>
            </Card>
          ) : (
          <Card>
            <CardHeader
              title="Booking requests"
              subtitle="Awaiting your confirmation"
              icon={<UserPlus size={17} />}
              action={
                <Badge tone="amber">
                  {REQUESTS.filter((r) => !handled.includes(r.name)).length}
                </Badge>
              }
            />
            <CardBody className="space-y-3">
              {REQUESTS.filter((r) => !handled.includes(r.name)).length === 0 ? (
                <p className="py-6 text-center text-sm text-ink-400">
                  All requests handled.
                </p>
              ) : (
                REQUESTS.filter((r) => !handled.includes(r.name)).map((r) => (
                  <div
                    key={r.name}
                    className="rounded-2xl border border-ink-100 p-4 transition-colors hover:border-magenta-200"
                  >
                    <div className="flex items-start gap-3">
                      <Avatar name={r.name} size="sm" />
                      <div className="min-w-0 flex-1">
                        <p className="flex items-center gap-1.5 truncate text-[0.8125rem] font-bold">
                          {r.name}
                          {r.new && <span className="h-1.5 w-1.5 rounded-full bg-accent" />}
                        </p>
                        <p className="mt-0.5 truncate text-xs text-ink-500">{r.reason}</p>
                        <div className="mt-1.5 flex flex-wrap items-center gap-2">
                          <Badge tone="neutral">{r.type}</Badge>
                          <span className="text-[0.6875rem] font-semibold text-ink-400">
                            {r.when}
                          </span>
                        </div>
                      </div>
                    </div>
                    <div className="mt-3 flex gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setHandled((h) => [...h, r.name]);
                          toast({ title: "Request declined", body: r.name, tone: "info" });
                        }}
                      >
                        <X size={13} />
                        Decline
                      </Button>
                      <Button
                        variant="magenta"
                        size="sm"
                        className="flex-1"
                        onClick={() => {
                          setHandled((h) => [...h, r.name]);
                          toast({
                            title: "Appointment confirmed",
                            body: `${r.name} · ${r.when}`,
                            tone: "success",
                          });
                        }}
                      >
                        <Check size={13} />
                        Accept
                      </Button>
                    </div>
                  </div>
                ))
              )}
            </CardBody>
          </Card>
          )}

          {api ? (
            <Card>
              <CardHeader title="Availability" icon={<Clock size={17} />} />
              <CardBody className="space-y-3">
                <p className="text-sm leading-relaxed text-ink-600">
                  Patients can request times inside your weekly hours. Change your hours, services and
                  prices on your profile.
                </p>
                <Button href="/therapist/profile" variant="outline" size="sm" fullWidth>
                  Edit availability
                </Button>
              </CardBody>
            </Card>
          ) : (
          <Card>
            <CardHeader title="Availability" icon={<Clock size={17} />} />
            <CardBody className="space-y-3">
              {[
                { day: "Monday – Thursday", hours: "07:00 – 17:00", open: true },
                { day: "Friday", hours: "07:00 – 13:00", open: true },
                { day: "Saturday", hours: "08:00 – 17:00", open: true },
                { day: "Sunday", hours: "Closed", open: false },
              ].map((d) => (
                <div
                  key={d.day}
                  className="flex items-center justify-between rounded-xl border border-ink-100 p-3"
                >
                  <span className="text-[0.8125rem] font-semibold text-ink-700">{d.day}</span>
                  <span
                    className={cn(
                      "text-xs font-bold",
                      d.open ? "text-mint-600" : "text-ink-400",
                    )}
                  >
                    {d.hours}
                  </span>
                </div>
              ))}
              <Button href="/therapist/settings" variant="outline" size="sm" fullWidth>
                Edit availability
              </Button>
            </CardBody>
          </Card>
          )}
        </div>
      </div>

      {api && (
        <BookingModal
          open={!!rescheduling}
          reschedule={rescheduling?.live}
          onClose={() => setRescheduling(null)}
          onDone={() => {
            const name = rescheduling?.patient;
            setRescheduling(null);
            toast({ title: "Appointment moved", body: `${name} has been told.`, tone: "success" });
            void live.refresh();
          }}
        />
      )}

      <Modal
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title="Cancel this session?"
        subtitle={cancelling ? `${cancelling.day} at ${cancelling.time} with ${cancelling.patient}` : ""}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setCancelling(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={acting}
              onClick={() => {
                const row = cancelling;
                if (!row) return;
                void act(() => api!.cancelAppointment(row.id), { title: "Session cancelled", body: `${row.patient} has been told.` }).then(() =>
                  setCancelling(null),
                );
              }}
            >
              {acting ? "Cancelling…" : "Yes, cancel"}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          The patient will be told, and the time opens up for other bookings.
        </p>
      </Modal>

      <Modal
        open={!!completing}
        onClose={() => setCompleting(null)}
        title="Mark this session as held?"
        subtitle={completing ? `${completing.day} at ${completing.time} with ${completing.patient}` : ""}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setCompleting(null)}>
              Not yet
            </Button>
            <Button
              size="md"
              disabled={acting}
              onClick={() => {
                const row = completing;
                if (!row) return;
                void act(() => api!.completeAppointment(row.id), { title: "Marked as completed", body: row.patient }).then(() => setCompleting(null));
              }}
            >
              {acting ? "Saving…" : "Yes, it was held"}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">The patient is told, and this can&apos;t be changed back.</p>
      </Modal>

      {/* --------------------------- New appointment --------------------------- */}
      <Modal
        open={creating}
        onClose={() => setCreating(false)}
        title="New appointment"
        subtitle="Book directly into your calendar"
        size="lg"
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
                toast({
                  title: "Appointment created",
                  body: "The patient has been notified.",
                  tone: "success",
                });
              }}
            >
              Create appointment
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <SelectInput label="Patient">
            {PATIENTS.map((p) => (
              <option key={p.id}>
                {p.name} — {p.condition}
              </option>
            ))}
          </SelectInput>
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectInput label="Session type">
              <option>In-person session (45 min)</option>
              <option>Video consultation (30 min)</option>
              <option>Assessment (60 min)</option>
              <option>Home visit (60 min)</option>
            </SelectInput>
            <SelectInput label="Room / location">
              <option>Pembroke Pines office · Room 3</option>
              <option>Pembroke Pines office · Gym floor</option>
              <option>Owalter secure video</option>
              <option>Patient&apos;s home</option>
            </SelectInput>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput label="Date" type="date" defaultValue="2026-02-09" />
            <SelectInput label="Time">
              {["08:00", "09:30", "11:00", "14:00", "15:30", "16:30"].map((t) => (
                <option key={t}>{t}</option>
              ))}
            </SelectInput>
          </div>
          <TextInput label="Session focus" placeholder="e.g. Progressive loading review" />
          <TextArea label="Pre-session notes" rows={3} placeholder="Anything to prepare or check before they arrive." />
          <div className="flex items-center gap-3 rounded-2xl bg-magenta-50 p-4">
            <CheckCircle2 size={17} className="shrink-0 text-magenta-600" />
            <p className="text-[0.8125rem] text-magenta-800">
              The patient gets a confirmation plus reminders at 24 hours and 1 hour.
            </p>
          </div>
        </div>
      </Modal>

      {/* ---------------------------- Session detail ---------------------------- */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.reason}
        subtitle={detail ? `${detail.day} · ${detail.time} · ${detail.duration} minutes` : ""}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDetail(null)}>
              Close
            </Button>
            {!api && (
              <Button
                variant="magenta"
                size="md"
                onClick={() => {
                  setDetail(null);
                  toast({ title: "Note saved to the record", tone: "success" });
                }}
              >
                Save note
              </Button>
            )}
          </>
        }
      >
        {detail && (
          <div className="min-w-0 space-y-5">
            <div className="flex items-center gap-3.5 rounded-2xl bg-ink-50 p-4">
              <Avatar name={detail.patient} size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-bold">{detail.patient}</p>
                {!api && (
                  <p className="text-xs text-ink-500">
                    {PATIENTS.find((p) => p.name === detail.patient)?.condition ?? "—"}
                  </p>
                )}
                <StatusBadge status={detail.statusLabel ?? detail.status} />
              </div>
            </div>

            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                { k: "Reference", v: detail.reference ?? detail.id.toUpperCase() },
                { k: "Type", v: detail.type },
                { k: "Duration", v: `${detail.duration} minutes` },
                { k: "Session fee", v: `$${detail.fee}` },
              ].map((row) => (
                <div key={row.k}>
                  <dt className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    {row.k}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-ink-800">{row.v}</dd>
                </div>
              ))}
            </dl>

            {!api && (
            <TextArea
              label="SOAP note"
              rows={6}
              placeholder={`S: \nO: \nA: \nP: `}
              defaultValue={
                detail.status === "completed"
                  ? "S: Reports stiffness the morning after loading, no sharp pain.\nO: Full extension. Flexion 132°. Single-leg press 4×8 at 45kg.\nA: Progressing well, quad symmetry improving.\nP: Continue Phase 2. Hop battery at next session."
                  : ""
              }
            />
            )}
          </div>
        )}
      </Modal>
    </>
  );
}
