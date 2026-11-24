"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { CalendarDays, ChevronLeft, ChevronRight, Info } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { APPOINTMENT_STATUSES, SERVICE_LABELS, type AdminAppointment, type AdminAppointmentsResponse, type AppointmentStatus } from "@owalter/contracts";
import { Badge, STATUS_TONE } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { SelectInput, TextInput } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

const STATUS_LABEL: Record<AppointmentStatus, string> = {
  requested: "Requested",
  confirmed: "Confirmed",
  completed: "Held",
  cancelled: "Cancelled",
  declined: "Declined",
};
const LENGTHS = [
  { days: 7, label: "1 week" },
  { days: 14, label: "2 weeks" },
  { days: 28, label: "4 weeks" },
];

/** Today, as this browser's calendar has it: YYYY-MM-DD. */
const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
const shiftDays = (isoDay: string, by: number) => {
  const d = new Date(`${isoDay}T00:00`);
  d.setDate(d.getDate() + by);
  return new Date(d.getTime() - d.getTimezoneOffset() * 60_000).toISOString().slice(0, 10);
};
const dayHeading = (iso: string) => new Date(iso).toLocaleDateString("en-US", { weekday: "long", month: "long", day: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" });
const dayKey = (iso: string) => new Date(iso).toLocaleDateString("en-CA");
const cancellable = (a: AdminAppointment) => (a.status === "requested" || a.status === "confirmed") && new Date(a.startsAt) > new Date();

/**
 * Appointments across the practice (plan §7.4), in this browser's time:
 * who sees whom, when, and where each stands. A range is fetched once (and
 * audited); the filters work on it here. Reasons patients give aren't
 * shown: they're for their therapist. An upcoming one can be cancelled for
 * the practice, and both sides are told.
 */
export default function AppointmentsPage() {
  const { toast } = useToast();
  const [start, setStart] = useState(today);
  const [days, setDays] = useState(7);
  const [therapist, setTherapist] = useState("");
  const [status, setStatus] = useState<"all" | AppointmentStatus>("all");
  const [data, setData] = useState<AdminAppointmentsResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);
  const [cancelling, setCancelling] = useState<AdminAppointment | null>(null);
  const [busy, setBusy] = useState(false);

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  // Earlier/Later pressed quickly: only the newest range's answer is shown (QA F11).
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!api) return;
    const request = ++latest.current;
    setLoading(true);
    try {
      const from = new Date(`${start}T00:00`);
      const to = new Date(`${shiftDays(start, days)}T00:00`);
      const res = await api.adminAppointments({ from: from.toISOString(), to: to.toISOString() });
      if (request !== latest.current) return;
      setData(res);
      setError(null);
    } catch (err) {
      if (request === latest.current) setError(failed(err));
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [start, days]);

  useEffect(() => {
    void load();
  }, [load]);

  const forTherapist = useMemo(() => (data?.appointments ?? []).filter((a) => !therapist || a.therapist.id === therapist), [data, therapist]);
  const shown = forTherapist.filter((a) => status === "all" || a.status === status);
  const byDay = useMemo(() => {
    const groups = new Map<string, AdminAppointment[]>();
    for (const a of shown) groups.set(dayKey(a.startsAt), [...(groups.get(dayKey(a.startsAt)) ?? []), a]);
    return [...groups.values()];
  }, [shown]);

  const cancel = async () => {
    if (!api || !cancelling) return;
    setBusy(true);
    try {
      const { appointment } = await api.adminCancelAppointment(cancelling.id);
      setData((d) => (d ? { ...d, appointments: d.appointments.map((a) => (a.id === appointment.id ? appointment : a)) } : d));
      toast({ title: "Appointment cancelled", body: `${appointment.patient.name} and ${appointment.therapist.name} are told.`, tone: "success" });
      setCancelling(null);
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't cancel", body: message, tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const ending = shiftDays(start, days - 1);

  return (
    <>
      <PageHeading
        title="Appointments"
        subtitle="Every booking across the practice, in your time zone. Viewing this is recorded in the audit log."
      />

      <Card className="mb-6">
        <div className="flex flex-wrap items-end gap-3 p-4 sm:p-5">
          <div className="flex items-end gap-1">
            <Button variant="ghost" size="sm" onClick={() => setStart(shiftDays(start, -days))} aria-label="Earlier">
              <ChevronLeft size={16} aria-hidden />
            </Button>
            <TextInput name="start" label="From" type="date" wrapClassName="w-44" value={start} onChange={(e) => e.target.value && setStart(e.target.value)} />
            <Button variant="ghost" size="sm" onClick={() => setStart(shiftDays(start, days))} aria-label="Later">
              <ChevronRight size={16} aria-hidden />
            </Button>
          </div>
          <SelectInput name="length" label="For" wrapClassName="w-36" value={String(days)} onChange={(e) => setDays(Number(e.target.value))}>
            {LENGTHS.map((l) => (
              <option key={l.days} value={l.days}>
                {l.label}
              </option>
            ))}
          </SelectInput>
          <SelectInput name="therapist" label="Therapist" wrapClassName="w-full sm:w-64" value={therapist} onChange={(e) => setTherapist(e.target.value)}>
            <option value="">Everyone</option>
            {(data?.therapists ?? []).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </SelectInput>
          <Button variant="ghost" size="sm" className="mb-1.5" onClick={() => setStart(today())}>
            Today
          </Button>
        </div>
        <div className="border-t border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "all", label: "All", count: forTherapist.length },
              ...APPOINTMENT_STATUSES.map((s) => ({ key: s, label: STATUS_LABEL[s], count: forTherapist.filter((a) => a.status === s).length })),
            ]}
            value={status}
            onChange={(k) => setStatus(k as typeof status)}
          />
        </div>
      </Card>

      {error ? (
        <Card>
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        </Card>
      ) : loading && !data ? (
        <Card>
          <p className="p-6 text-sm text-ink-500">Loading appointments…</p>
        </Card>
      ) : byDay.length === 0 ? (
        <Card>
          <EmptyState
            icon={<CalendarDays size={24} />}
            title="No appointments"
            body={`Nothing ${status === "all" ? "" : `${STATUS_LABEL[status].toLowerCase()} `}from ${dayHeading(`${start}T12:00`)} to ${dayHeading(`${ending}T12:00`)}.`}
          />
        </Card>
      ) : (
        <div className="space-y-6" aria-busy={loading}>
          {byDay.map((list) => (
            <Card key={dayKey(list[0]!.startsAt)}>
              <h2 className="border-b border-ink-100 px-4 py-3 font-display text-base font-bold sm:px-5">{dayHeading(list[0]!.startsAt)}</h2>
              <ul className="divide-y divide-ink-100">
                {list.map((a) => (
                  <li key={a.id} data-id={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:p-5">
                    <p className="w-28 shrink-0 font-display text-sm font-bold tabular-nums">
                      {time(a.startsAt)}
                      <span className="block text-xs font-normal text-ink-500">{a.durationMinutes} min</span>
                    </p>
                    <div className="min-w-[12rem] flex-1">
                      <p className="text-sm font-semibold text-ink-900">
                        {a.patient.name} <span className="font-normal text-ink-500">with</span> {a.therapist.name}
                      </p>
                      <p className="mt-0.5 text-xs text-ink-500">{SERVICE_LABELS[a.serviceType]}</p>
                    </div>
                    <Badge tone={STATUS_TONE[a.status] ?? "neutral"} dot>
                      {STATUS_LABEL[a.status]}
                      {a.cancelledBy === "practice" ? " by the practice" : ""}
                    </Badge>
                    {cancellable(a) && (
                      <Button variant="ghost" size="sm" onClick={() => setCancelling(a)} aria-label={`Cancel ${a.patient.name}'s appointment at ${time(a.startsAt)}`}>
                        Cancel
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </Card>
          ))}
        </div>
      )}
      <p className="mt-4 flex items-start gap-2 text-xs leading-relaxed text-ink-500">
        <Info size={14} className="mt-0.5 shrink-0" aria-hidden />
        Reasons patients give when they book aren&apos;t shown here: they&apos;re for their therapist.
      </p>

      <Modal
        open={Boolean(cancelling)}
        onClose={() => setCancelling(null)}
        title="Cancel this appointment?"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setCancelling(null)}>
              Keep it
            </Button>
            <Button variant="danger" size="md" disabled={busy} onClick={() => void cancel()}>
              {busy ? "Cancelling…" : "Cancel appointment"}
            </Button>
          </>
        }
      >
        {cancelling && (
          <p className="text-sm leading-relaxed text-ink-700">
            {cancelling.patient.name} with {cancelling.therapist.name}, {dayHeading(cancelling.startsAt)} at {time(cancelling.startsAt)}. Both are told
            it was cancelled by the practice, and the time opens up again.
          </p>
        )}
      </Modal>
    </>
  );
}
