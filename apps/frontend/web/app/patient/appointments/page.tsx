"use client";

import { useEffect, useMemo, useState } from "react";
import {
  CalendarDays,
  Clock,
  MapPin,
  Video,
  MessageSquare,
  MoreVertical,
  Plus,
  Download,
  FileText,
  RotateCcw,
  XCircle,
  CheckCircle2,
  Home,
  Stethoscope,
  CalendarPlus,
} from "lucide-react";
import { Card } from "@owalter/ui/components/Card";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  EmptyState,
  Dropdown,
  MenuItem,
  MenuDivider,
  Pagination,
} from "@owalter/ui/components/Bits";
import { SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { BookingModal } from "@/components/portal/BookingModal";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { dayParts, toPortalAppointment, type PortalAppointment } from "@/lib/appointments";
import { APPOINTMENTS } from "@/lib/data/clinical";
import { THERAPISTS } from "@/lib/data/people";
import { useAppointments } from "@/lib/use-appointments";
import { apiErrorMessage, redirectIfSessionEnded } from "@/lib/use-api";
import { cn } from "@owalter/ui/lib/utils";

const TYPE_ICON = {
  "Video consultation": Video,
  "In-person session": Stethoscope,
  "Home visit": Home,
  Assessment: FileText,
};

const TYPE_TONE = {
  "Video consultation": "violet",
  "In-person session": "blue",
  "Home visit": "amber",
  Assessment: "magenta",
} as const;

const PER_PAGE = 5;

export default function AppointmentsPage() {
  const { toast } = useToast();
  const [tab, setTab] = useState("upcoming");
  const [query, setQuery] = useState("");
  const [page, setPage] = useState(1);
  const [booking, setBooking] = useState(false);
  const [detail, setDetail] = useState<PortalAppointment | null>(null);
  const [cancelling, setCancelling] = useState<PortalAppointment | null>(null);
  const [rescheduling, setRescheduling] = useState<PortalAppointment | null>(null);
  const [cancelBusy, setCancelBusy] = useState(false);

  // Live: this patient's appointments from the API. Demo: the sample data.
  const live = useAppointments();
  // Until real data arrives (or if it can't), never show zeros or "all clear".
  const ready = !api || (!live.loading && !live.error);
  const display = (value: number | string) => (ready ? String(value) : "—");
  /** History counts are a floor while older pages are still unloaded. */
  const displayHistory = (value: number) => display(live.hasOlder ? `${value}+` : value);
  const appointments: PortalAppointment[] = useMemo(
    () => (api ? live.appointments.map((a) => toPortalAppointment(a)) : APPOINTMENTS),
    [live.appointments],
  );
  // Arrived from a booking made on the website while signing up (lib/booking-draft.ts).
  useEffect(() => {
    if (!api) return;
    const q = new URLSearchParams(window.location.search);
    const outcome = q.has("booked") ? "booked" : q.get("book");
    if (!outcome) return;
    window.history.replaceState(null, "", window.location.pathname);
    if (outcome === "booked") {
      toast({ title: "Appointment requested", body: "Your therapist will confirm it shortly.", tone: "success" });
      return;
    }
    toast({
      title: outcome === "retry" ? "That time was just taken" : "We couldn't request that time",
      body: "Your account is ready. Pick another time below.",
      tone: "warning",
    });
    setBooking(true);
  }, [toast]);

  const loadOlder = () =>
    live.loadOlder().catch((err: unknown) => {
      if (!redirectIfSessionEnded(err)) {
        toast({ title: "Couldn't load older appointments", body: apiErrorMessage(err), tone: "warning" });
      }
    });

  const counts = useMemo(
    () => ({
      upcoming: appointments.filter((a) => a.status === "upcoming").length,
      completed: appointments.filter((a) => a.status === "completed").length,
      cancelled: appointments.filter((a) => a.status === "cancelled").length,
    }),
    [appointments],
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const rows = appointments.filter(
      (a) =>
        a.status === tab &&
        (!q ||
          a.reason.toLowerCase().includes(q) ||
          a.therapist.toLowerCase().includes(q) ||
          a.type.toLowerCase().includes(q)),
    );
    // Soonest first when looking ahead, most recent first when looking back.
    return api && tab !== "upcoming" ? [...rows].reverse() : rows;
  }, [appointments, tab, query]);

  const cancelAppointment = async () => {
    if (!cancelling) return;
    if (!api || !cancelling.live) {
      setCancelling(null);
      toast({
        title: "Appointment cancelled",
        body: "No fee applied — you cancelled outside the 24-hour window.",
        tone: "success",
      });
      return;
    }
    setCancelBusy(true);
    try {
      await api.cancelAppointment(cancelling.live.id);
      toast({ title: "Appointment cancelled", body: "Your therapist has been told.", tone: "success" });
      setCancelling(null);
      await live.refresh();
    } catch (err) {
      if (!redirectIfSessionEnded(err)) {
        toast({ title: "Couldn't cancel", body: apiErrorMessage(err), tone: "warning" });
      }
    } finally {
      setCancelBusy(false);
    }
  };

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  return (
    <>
      <PageHeading
        lead="My"
        title="Appointments"
        subtitle="Every session you've booked, attended or cancelled"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Appointments" }]}
        action={
          <>
            {!api && (
              <Button variant="glass" size="md" onClick={() => toast({ title: "Calendar exported", body: "An .ics file would download here.", tone: "info" })}>
                <Download size={16} />
                Export
              </Button>
            )}
            <Button size="md" onClick={() => setBooking(true)}>
              <Plus size={16} />
              Book Appointment
            </Button>
          </>
        }
      />

      {/* Summary tiles */}
      <div className="mb-6 grid gap-4 sm:grid-cols-3">
        {[
          { label: "Upcoming", value: display(counts.upcoming), icon: CalendarDays, tone: "bg-blue-50 text-blue-600" },
          { label: "Completed", value: displayHistory(counts.completed), icon: CheckCircle2, tone: "bg-mint-50 text-mint-600" },
          { label: "Cancelled", value: displayHistory(counts.cancelled), icon: XCircle, tone: "bg-rose-50 text-rose-500" },
        ].map((s) => (
          <button
            key={s.label}
            onClick={() => {
              setTab(s.label.toLowerCase());
              setPage(1);
            }}
            className={cn(
              "flex items-center gap-4 rounded-2xl border bg-white p-5 text-left transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]",
              tab === s.label.toLowerCase()
                ? "border-accent-line ring-4 ring-accent/10"
                : "border-ink-100",
            )}
          >
            <span className={cn("flex h-12 w-12 items-center justify-center rounded-xl", s.tone)}>
              <s.icon size={20} />
            </span>
            <div>
              <p className="font-display text-2xl font-bold">{s.value}</p>
              <p className="text-xs font-semibold text-ink-500">{s.label}</p>
            </div>
          </button>
        ))}
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "upcoming", label: "Upcoming", count: counts.upcoming },
              // No number while older history is unloaded: it would undercount.
              { key: "completed", label: "Completed", count: live.hasOlder ? undefined : counts.completed },
              { key: "cancelled", label: "Cancelled", count: live.hasOlder ? undefined : counts.cancelled },
            ]}
            value={tab}
            onChange={(k) => {
              setTab(k);
              setPage(1);
            }}
          />
          <SearchInput
            placeholder="Search appointments…"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setPage(1);
            }}
            wrapClassName="ml-auto w-full sm:w-72"
          />
        </div>

        {api && live.loading ? (
          <LoadingState label="Loading your appointments…" />
        ) : live.error ? (
          <ErrorState message={live.error} onRetry={() => void live.refresh()} />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<CalendarDays size={26} />}
            title={`No ${tab} appointments`}
            body={
              query
                ? "Nothing matches that search. Try a different term."
                : "When you book a session it will appear here."
            }
            action={
              <Button size="md" onClick={() => setBooking(true)}>
                <Plus size={16} />
                Book Appointment
              </Button>
            }
          />
        ) : (
          <>
            <div className="divide-y divide-ink-100">
              {shown.map((a) => {
                const Icon = TYPE_ICON[a.type];
                return (
                  <div
                    key={a.id}
                    className="group flex flex-wrap items-center gap-4 p-4 transition-colors hover:bg-ink-50/60 sm:p-5"
                  >
                    {/* Date block */}
                    <div
                      className={cn(
                        "flex w-16 shrink-0 flex-col items-center justify-center rounded-xl py-2.5",
                        a.status === "upcoming"
                          ? "bg-blue-500 text-white"
                          : a.status === "completed"
                            ? "bg-ink-100 text-ink-600"
                            : "bg-rose-50 text-rose-500",
                      )}
                    >
                      <span className="font-display text-base leading-none font-bold">
                        {dayParts(a.day).day}
                      </span>
                      <span className="mt-0.5 text-[0.6875rem] font-bold uppercase">
                        {dayParts(a.day).month || dayParts(a.day).weekday}
                      </span>
                    </div>

                    <div className="min-w-[11rem] flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-[0.9375rem] font-bold">{a.reason}</h2>
                        <StatusBadge status={a.statusLabel ?? a.status} />
                      </div>
                      <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-ink-500">
                        <span className="flex items-center gap-1.5">
                          <Clock size={12} />
                          {a.time} · {a.duration} min
                        </span>
                        <span className="flex items-center gap-1.5">
                          <MapPin size={12} />
                          {a.location}
                        </span>
                        <Badge tone={TYPE_TONE[a.type]}>
                          <Icon size={11} />
                          {a.type}
                        </Badge>
                      </div>
                      <div className="mt-2.5 flex items-center gap-2.5">
                        <Avatar name={a.therapist} size="xs" />
                        <div className="min-w-0">
                          <p className="truncate text-xs font-bold text-ink-700">
                            {a.therapist}
                          </p>
                          <p className="truncate text-[0.6875rem] text-ink-400">
                            {a.therapistTitle}
                          </p>
                        </div>
                      </div>
                    </div>

                    {/* Full width on mobile so it wraps below instead of
                        squeezing the title to one word per line. */}
                    <div className="flex w-full shrink-0 items-center justify-between gap-2 sm:w-auto sm:justify-end">
                      <div className="text-right">
                        <p className="font-display text-lg font-bold">${a.fee}</p>
                        <p className="text-[0.6875rem] text-ink-400">session fee</p>
                      </div>
                      {!api && a.status === "upcoming" && a.type === "Video consultation" && (
                        <Button href="/patient/video" size="sm" variant="blue">
                          <Video size={14} />
                          Join
                        </Button>
                      )}
                      <Button size="sm" variant="outline" onClick={() => setDetail(a)}>
                        Details
                      </Button>
                      <Dropdown
                        trigger={
                          <button
                            aria-label="More actions"
                            aria-haspopup="menu"
                            className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-ink-400 transition-colors hover:bg-ink-100 hover:text-ink-800"
                          >
                            <MoreVertical size={16} />
                          </button>
                        }
                      >
                        {(close) => (
                          <>
                            <MenuItem
                              icon={<FileText size={15} />}
                              onClick={() => {
                                setDetail(a);
                                close();
                              }}
                            >
                              View details
                            </MenuItem>
                            {!api && (
                              <MenuItem
                                icon={<MessageSquare size={15} />}
                                href="/patient/messages"
                                onClick={close}
                              >
                                Message therapist
                              </MenuItem>
                            )}
                            {a.status === "upcoming" && (
                              <MenuItem
                                icon={<RotateCcw size={15} />}
                                onClick={() => {
                                  close();
                                  if (a.live) {
                                    setRescheduling(a);
                                    return;
                                  }
                                  toast({
                                    title: "Reschedule requested",
                                    body: "Your therapist will confirm a new slot.",
                                    tone: "info",
                                  });
                                }}
                              >
                                Reschedule
                              </MenuItem>
                            )}
                            {a.status !== "upcoming" && (
                              <MenuItem
                                icon={<CalendarPlus size={15} />}
                                onClick={() => {
                                  close();
                                  setBooking(true);
                                }}
                              >
                                Book again
                              </MenuItem>
                            )}
                            {!api && (
                              <MenuItem
                                icon={<Download size={15} />}
                                onClick={() => {
                                  close();
                                  toast({ title: "Invoice downloaded", tone: "success" });
                                }}
                              >
                                Download invoice
                              </MenuItem>
                            )}
                            {a.status === "upcoming" && (
                              <>
                                <MenuDivider />
                                <MenuItem
                                  icon={<XCircle size={15} />}
                                  tone="danger"
                                  onClick={() => {
                                    close();
                                    setCancelling(a);
                                  }}
                                >
                                  Cancel appointment
                                </MenuItem>
                              </>
                            )}
                          </>
                        )}
                      </Dropdown>
                    </div>
                  </div>
                );
              })}
            </div>
            <Pagination
              page={current}
              pages={pages}
              onChange={setPage}
              total={filtered.length}
              perPage={PER_PAGE}
            />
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

      {/* ---------------------------- Booking modal --------------------------- */}
      {api && (
        <>
          <BookingModal
            open={booking}
            onClose={() => setBooking(false)}
            onDone={() => {
              setBooking(false);
              setTab("upcoming");
              toast({
                title: "Appointment requested",
                body: "Your therapist will confirm it shortly.",
                tone: "success",
              });
              void live.refresh();
            }}
          />
          <BookingModal
            open={!!rescheduling}
            reschedule={rescheduling?.live}
            onClose={() => setRescheduling(null)}
            onDone={() => {
              setRescheduling(null);
              toast({
                title: "Appointment moved",
                body: "Your therapist will confirm the new time.",
                tone: "success",
              });
              void live.refresh();
            }}
          />
        </>
      )}
      <Modal
        open={!api && booking}
        onClose={() => setBooking(false)}
        title="Book an appointment"
        subtitle="Pick a therapist, a mode and a time that works."
        size="lg"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setBooking(false)}>
              Cancel
            </Button>
            <Button
              size="md"
              onClick={() => {
                setBooking(false);
                toast({
                  title: "Appointment requested",
                  body: "Your therapist will confirm within a few hours.",
                  tone: "success",
                });
              }}
            >
              Confirm booking
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <SelectInput label="Therapist" icon={<Stethoscope size={18} />}>
            {THERAPISTS.filter((t) => t.accepting).map((t) => (
              <option key={t.id}>
                {t.name} — {t.specialty} (${t.rate})
              </option>
            ))}
          </SelectInput>

          <div>
            <p className="mb-2 text-[0.8125rem] font-semibold text-ink-700">
              Consultation mode
            </p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {[
                { label: "In-person", icon: Stethoscope, note: "At the clinic" },
                { label: "Video", icon: Video, note: "Secure call" },
                { label: "Home visit", icon: Home, note: "+$45 travel" },
              ].map((m, i) => (
                <label
                  key={m.label}
                  className="group flex cursor-pointer flex-col gap-2 rounded-2xl border-2 border-ink-100 p-4 transition-all has-[:checked]:border-accent has-[:checked]:bg-accent-soft"
                >
                  <input
                    type="radio"
                    name="mode"
                    defaultChecked={i === 0}
                    className="sr-only"
                  />
                  <m.icon size={19} className="text-ink-500 group-has-[:checked]:text-accent-ink" />
                  <span className="text-[0.8125rem] font-bold">{m.label}</span>
                  <span className="text-[0.6875rem] text-ink-400">{m.note}</span>
                </label>
              ))}
            </div>
          </div>

          <div>
            <p className="mb-2 text-[0.8125rem] font-semibold text-ink-700">
              Available times · Mon 9 Feb
            </p>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {["08:00", "09:30", "11:00", "12:30", "14:00", "15:30", "16:45", "17:30"].map(
                (t, i) => (
                  <label
                    key={t}
                    className={cn(
                      "cursor-pointer rounded-xl border-2 border-ink-100 py-2.5 text-center text-[0.8125rem] font-bold transition-all has-[:checked]:border-accent has-[:checked]:bg-accent has-[:checked]:text-white",
                      i === 3 && "pointer-events-none opacity-35 line-through",
                    )}
                  >
                    <input type="radio" name="slot" defaultChecked={i === 1} className="sr-only" />
                    {t}
                  </label>
                ),
              )}
            </div>
          </div>

          <TextArea
            label="Reason for visit (optional)"
            rows={3}
            placeholder="Anything your therapist should know before the session."
          />

          <div className="rounded-2xl bg-blue-50 p-4">
            <p className="text-[0.8125rem] font-bold text-blue-900">Estimated cost</p>
            <div className="mt-2 space-y-1 text-[0.8125rem] text-blue-800">
              <p className="flex justify-between">
                <span>Session fee</span>
                <span className="font-bold">$95.00</span>
              </p>
              <p className="flex justify-between">
                <span>Insurance (estimated coverage)</span>
                <span className="font-bold">−$66.50</span>
              </p>
              <p className="flex justify-between border-t border-blue-200 pt-1.5 font-bold">
                <span>You pay</span>
                <span>$28.50</span>
              </p>
            </div>
          </div>
        </div>
      </Modal>

      {/* ---------------------------- Detail modal ---------------------------- */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.reason}
        subtitle={`${detail?.day} · ${detail?.time} · ${detail?.duration} minutes`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDetail(null)}>
              Close
            </Button>
            {!api && (
              <Button href="/patient/messages" size="md">
                <MessageSquare size={15} />
                Message therapist
              </Button>
            )}
          </>
        }
      >
        {detail && (
          <div className="min-w-0 space-y-5">
            <div className="flex items-center gap-3.5 rounded-2xl bg-ink-50 p-4">
              <Avatar name={detail.therapist} size="lg" />
              <div className="min-w-0">
                <p className="text-sm font-bold">{detail.therapist}</p>
                <p className="text-xs text-ink-500">{detail.therapistTitle}</p>
                <StatusBadge status={detail.statusLabel ?? detail.status} />
              </div>
            </div>

            <dl className="grid gap-4 sm:grid-cols-2">
              {[
                { k: "Reference", v: detail.reference ?? detail.id.toUpperCase() },
                { k: "Type", v: detail.type },
                { k: "Location", v: detail.location },
                { k: "Duration", v: `${detail.duration} minutes` },
                { k: "Session fee", v: `$${detail.fee}` },
                { k: "Date", v: detail.day },
              ].map((row) => (
                <div key={row.k}>
                  <dt className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                    {row.k}
                  </dt>
                  <dd className="mt-1 text-sm font-semibold text-ink-800">{row.v}</dd>
                </div>
              ))}
            </dl>

            {detail.notes && (
              <div className="rounded-2xl border border-ink-100 p-4">
                <p className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                  Session notes
                </p>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{detail.notes}</p>
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* ---------------------------- Cancel modal ---------------------------- */}
      <Modal
        open={!!cancelling}
        onClose={() => setCancelling(null)}
        title="Cancel this appointment?"
        subtitle={`${cancelling?.day} at ${cancelling?.time} with ${cancelling?.therapist}`}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setCancelling(null)}>
              Keep it
            </Button>
            <Button variant="danger" size="md" disabled={cancelBusy} onClick={() => void cancelAppointment()}>
              {cancelBusy ? "Cancelling…" : "Yes, cancel"}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          {api
            ? "Your therapist will be told, and the time opens up for other patients."
            : "You're cancelling more than 24 hours ahead, so no cancellation fee applies. Your therapist will be notified and the slot released to the waitlist."}
        </p>
      </Modal>
    </>
  );
}
