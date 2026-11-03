"use client";

import { useEffect, useMemo, useState } from "react";
import { ChevronLeft, ChevronRight, Loader2 } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import {
  MAX_ADVANCE_DAYS,
  SERVICE_LABELS,
  type Appointment,
  type SlotsResponse,
  type TherapistListing,
} from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { SelectInput, TextArea } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { cn } from "@owalter/ui/lib/utils";
import { api } from "@/lib/api";
import { formatDay, formatTime, viewerTimeZoneName } from "@/lib/appointments";
import { apiErrorMessage, redirectIfSessionEnded } from "@/lib/use-api";

const DAYS_SHOWN = 7;

const addDays = (date: string, days: number) => {
  const d = new Date(`${date}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
};

/** The label for a calendar date, whatever zone the browser is in. */
const dayLabel = (date: string) => {
  const d = new Date(`${date}T12:00:00`);
  return formatDay(d).split(" ");
};

const money = (cents: number) => `$${(cents / 100).toLocaleString("en-US", { maximumFractionDigits: 2 })}`;

/** A date on the viewer's own calendar. */
const localDate = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

/** One day either side, because the viewer's week can overlap the therapist's by that much. */
const slotRange = (start: string) => ({ from: addDays(start, -1), days: DAYS_SHOWN + 2 });

/**
 * The API groups open times by the therapist's calendar, but people choose from
 * their own: 9 am in Florida is already tomorrow for someone further east.
 */
function daysFrom(start: string, res: SlotsResponse) {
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

export type BookingModalProps = {
  open: boolean;
  onClose: () => void;
  onDone: (appointment: Appointment) => void;
  /** New booking with this therapist. Leave unset to choose from the directory. */
  therapist?: TherapistListing | null;
  /** Reschedule this appointment instead of creating one. */
  reschedule?: Appointment | null;
};

/**
 * Live booking and rescheduling. Times come from the API, which checks them
 * again when the request arrives, so what's offered here can't be overbooked.
 */
export function BookingModal({ open, onClose, onDone, therapist, reschedule }: BookingModalProps) {
  const [directory, setDirectory] = useState<TherapistListing[] | null>(null);
  const [therapistId, setTherapistId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [from, setFrom] = useState<string | undefined>();
  const [slots, setSlots] = useState<SlotsResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();

  const chosen = therapist ?? directory?.find((t) => t.id === therapistId) ?? null;
  const services = chosen?.services ?? [];
  const service = services.find((s) => s.id === serviceId);
  const today = localDate(new Date());
  const start = from ?? today;

  // Start clean each time it opens.
  useEffect(() => {
    if (!open) return;
    setError(undefined);
    setReason("");
    setSlot(null);
    setDay(null);
    setFrom(undefined);
    setSlots(null);
    if (reschedule) {
      setTherapistId(reschedule.therapist.id);
      setServiceId(reschedule.serviceId);
    } else if (therapist) {
      setTherapistId(therapist.id);
      setServiceId(therapist.services[0]?.id ?? "");
    } else {
      setTherapistId("");
      setServiceId("");
      api
        ?.therapists()
        .then((res) => {
          setDirectory(res.therapists);
          const first = res.therapists.find((t) => t.acceptingPatients);
          setTherapistId(first?.id ?? "");
          setServiceId(first?.services[0]?.id ?? "");
        })
        .catch((err) => {
          if (!redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
        });
    }
  }, [open, therapist, reschedule]);

  useEffect(() => {
    if (!open || !therapistId || !serviceId || !api) return;
    let stale = false;
    setLoadingSlots(true);
    api
      .therapistSlots(therapistId, {
        serviceId,
        ...slotRange(start),
        excludeAppointment: reschedule?.id,
      })
      .then((res) => {
        if (stale) return;
        setSlots(res);
        setDay(daysFrom(start, res).find((d) => d.slots.length > 0)?.date ?? null);
        setSlot(null);
      })
      .catch((err) => {
        if (!stale && !redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
      })
      .finally(() => {
        if (!stale) setLoadingSlots(false);
      });
    return () => {
      stale = true;
    };
  }, [open, therapistId, serviceId, start, reschedule]);

  const days = useMemo(() => (slots ? daysFrom(start, slots) : []), [start, slots]);
  const times = days.find((d) => d.date === day)?.slots ?? [];

  const submit = async () => {
    if (!slot || !api) return;
    setBusy(true);
    setError(undefined);
    try {
      const { appointment } = reschedule
        ? await api.rescheduleAppointment(reschedule.id, { startsAt: slot })
        : await api.createAppointment({ therapistId, serviceId, startsAt: slot, reason });
      onDone(appointment);
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      setError(apiErrorMessage(err));
      // Someone else got there first: show what's still open.
      if (err instanceof ApiError && err.code === "slot_unavailable") {
        setSlot(null);
        const fresh = await api
          .therapistSlots(therapistId, { serviceId, ...slotRange(start), excludeAppointment: reschedule?.id })
          .catch(() => null);
        if (fresh) setSlots(fresh);
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      size="lg"
      title={reschedule ? "Choose a new time" : chosen ? `Book with ${chosen.name}` : "Book an appointment"}
      subtitle={
        reschedule
          ? `${SERVICE_LABELS[reschedule.serviceType]} · ${reschedule.durationMinutes} minutes`
          : service
            ? `${SERVICE_LABELS[service.type]} · ${service.durationMinutes} minutes · ${money(service.priceCents)}`
            : "Pick a therapist and a time that works."
      }
      footer={
        <>
          <Button variant="ghost" size="md" onClick={onClose}>
            Cancel
          </Button>
          <Button size="md" disabled={!slot || busy} onClick={() => void submit()}>
            {busy ? "Saving…" : reschedule ? "Move appointment" : "Request appointment"}
          </Button>
        </>
      }
    >
      <div className="min-w-0 space-y-5">
        {!therapist && !reschedule && (
          <SelectInput
            label="Therapist"
            value={therapistId}
            onChange={(e) => {
              const next = directory?.find((t) => t.id === e.target.value);
              setTherapistId(e.target.value);
              setServiceId(next?.services[0]?.id ?? "");
              setFrom(undefined);
            }}
          >
            {directory === null && <option value="">Loading…</option>}
            {directory?.length === 0 && <option value="">No therapists are taking bookings yet</option>}
            {directory
              ?.filter((t) => t.acceptingPatients)
              .map((t) => (
                <option key={t.id} value={t.id}>
                  {t.name}
                  {t.discipline ? ` — ${t.discipline}` : ""}
                </option>
              ))}
          </SelectInput>
        )}

        {!reschedule && services.length > 0 && (
          <SelectInput
            label="Type of session"
            value={serviceId}
            onChange={(e) => {
              setServiceId(e.target.value);
              setFrom(undefined);
            }}
          >
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {SERVICE_LABELS[s.type]} · {s.durationMinutes} min · {money(s.priceCents)}
              </option>
            ))}
          </SelectInput>
        )}

        <fieldset className="min-w-0">
          <div className="mb-2 flex items-center justify-between gap-3">
            <legend className="text-[0.8125rem] font-semibold text-ink-700">Date</legend>
            <div className="flex gap-1">
              <Button
                size="icon"
                variant="ghost"
                aria-label="Earlier dates"
                disabled={start <= today || loadingSlots}
                onClick={() => setFrom(addDays(start, -DAYS_SHOWN))}
              >
                <ChevronLeft size={16} aria-hidden />
              </Button>
              <Button
                size="icon"
                variant="ghost"
                aria-label="Later dates"
                disabled={addDays(start, DAYS_SHOWN) > addDays(today, MAX_ADVANCE_DAYS) || loadingSlots}
                onClick={() => setFrom(addDays(start, DAYS_SHOWN))}
              >
                <ChevronRight size={16} aria-hidden />
              </Button>
            </div>
          </div>
          <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
            {days.map((d) => {
              const [weekday, date, month] = dayLabel(d.date);
              const empty = d.slots.length === 0;
              return (
                <button
                  key={d.date}
                  type="button"
                  disabled={empty || loadingSlots}
                  aria-pressed={day === d.date}
                  onClick={() => {
                    setDay(d.date);
                    setSlot(null);
                  }}
                  className={cn(
                    "flex min-h-11 flex-col items-center rounded-xl border-2 px-1 py-2 text-center transition-colors",
                    day === d.date
                      ? "border-flame-550 bg-flame-50 text-flame-700"
                      : loadingSlots
                        ? "cursor-wait border-ink-100 text-ink-400"
                        : empty
                          ? "cursor-not-allowed border-ink-100 bg-ink-50 text-ink-400 line-through"
                          : "border-ink-100 text-ink-700 hover:border-flame-300",
                  )}
                >
                  <span className="text-[0.6875rem] font-semibold">{weekday}</span>
                  <span className="font-display text-sm font-extrabold">{date}</span>
                  <span className="text-[0.6875rem]">{month}</span>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="min-w-0">
          <legend className="mb-2 text-[0.8125rem] font-semibold text-ink-700">
            Available times <span className="font-normal text-ink-500">(your time zone, {viewerTimeZoneName()})</span>
          </legend>
          {loadingSlots ? (
            <p role="status" className="flex items-center gap-2 py-3 text-sm text-ink-500">
              <Loader2 size={15} className="animate-spin" aria-hidden />
              Checking open times…
            </p>
          ) : times.length === 0 ? (
            <p className="rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-600">
              No open times in these dates. Try later dates with the arrows above.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {times.map((iso) => (
                <label
                  key={iso}
                  className="flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 border-ink-100 px-2 text-center text-[0.8125rem] font-bold transition-colors hover:border-flame-300 has-[:checked]:border-flame-550 has-[:checked]:bg-flame-550 has-[:checked]:text-white has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-blue-500"
                >
                  <input
                    type="radio"
                    name="booking-slot"
                    className="sr-only"
                    checked={slot === iso}
                    onChange={() => setSlot(iso)}
                  />
                  {formatTime(new Date(iso))}
                </label>
              ))}
            </div>
          )}
        </fieldset>

        {!reschedule && (
          <TextArea
            label="What would you like to work on? (optional)"
            rows={3}
            maxLength={500}
            placeholder="A sentence or two helps your therapist prepare."
            value={reason}
            onChange={(e) => setReason(e.target.value)}
          />
        )}

        <p className="text-xs leading-relaxed text-ink-500">
          {reschedule
            ? "Moving an appointment may need your therapist to confirm the new time."
            : "This sends a request. Your therapist confirms it before it's final."}
        </p>

        {error && (
          <p
            role="alert"
            className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] font-medium text-rose-600"
          >
            {error}
          </p>
        )}
      </div>
    </Modal>
  );
}
