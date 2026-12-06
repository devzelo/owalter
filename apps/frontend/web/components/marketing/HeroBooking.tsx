"use client";

import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CalendarCheck,
  Check,
  ChevronLeft,
  ChevronRight,
  Home,
  Loader2,
  Lock,
  Mail,
  MapPin,
  Phone,
  Stethoscope,
  User,
  Video,
  type LucideIcon,
} from "lucide-react";
import { ApiError } from "@owalter/api-client";
import {
  MAX_ADVANCE_DAYS,
  SERVICE_LABELS,
  type PublicBookingResponse,
  type ServiceType,
  type SessionUser,
  type SlotsResponse,
} from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { TextInput } from "@owalter/ui/components/Field";
import { cn } from "@owalter/ui/lib/utils";
import { api } from "@/lib/api";
import { formatDay, formatTime, viewerTimeZoneName } from "@/lib/appointments";
import { draftReason, saveBookingDraft } from "@/lib/booking-draft";
import { cachedBookingInfo, loadBookingInfo, loadSlots, peekSlots } from "@/lib/public-booking";
import { CONDITIONS, PRACTICE } from "@/lib/data/site";
import { addDays, dayLabel, daysFrom, DAYS_SHOWN, localDate, slotRange } from "@/lib/slot-days";
import { HeroBookingForm } from "./HeroBookingForm";
import { telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

const STEPS = ["Visit", "Time", "Details"] as const;

const SERVICE_ICON: Record<ServiceType, LucideIcon> = {
  in_person: MapPin,
  assessment: Stethoscope,
  home_visit: Home,
  video: Video,
};

const SERVICE_HINT: Record<ServiceType, string> = {
  in_person: "At the clinic",
  assessment: "First evaluation",
  home_visit: "We come to you",
  video: "From anywhere",
};

/** Short chip labels; the appointment keeps the full condition name. */
const AREA_LABEL: Record<string, string> = {
  "head-neck": "Neck",
  "shoulder-arm": "Shoulder & arm",
  "back-sciatica": "Back",
  "knee-hip": "Knee & hip",
  "foot-ankle": "Foot & ankle",
};

const CARD = "rounded-[1.75rem] bg-white p-6 text-ink-900 shadow-[0_40px_90px_-30px_rgba(8,19,42,0.55)] sm:p-7";
const RADIO_RING = "has-[:focus-visible]:ring-3 has-[:focus-visible]:ring-blue-400";

type Errors = Partial<Record<"name" | "email" | "phone", string>>;

/**
 * Booking from the hero (docs/design/MASTER.md §4.1). Live: real open times
 * from the API; someone without an account picks a time, then signs up and
 * the time is requested once their email is confirmed (lib/booking-draft.ts).
 * Demo: the email-app form, since there is nothing to book against.
 */
export function HeroBooking({ className }: { className?: string }) {
  return api ? <LiveHeroBooking className={className} /> : <HeroBookingForm className={className} />;
}

function LiveHeroBooking({ className }: { className?: string }) {
  const practice = usePractice();
  const client = api!;
  const router = useRouter();
  const [info, setInfo] = useState<PublicBookingResponse | null>(null);
  const [loadFailed, setLoadFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  const [step, setStep] = useState(0);
  const [forward, setForward] = useState(true);
  const [therapistId, setTherapistId] = useState("");
  const [serviceId, setServiceId] = useState("");
  const [area, setArea] = useState("");

  const [from, setFrom] = useState<string>();
  const [slots, setSlots] = useState<SlotsResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [refresh, setRefresh] = useState(0);
  const [day, setDay] = useState<string | null>(null);
  const [slot, setSlot] = useState<string | null>(null);

  const [contact, setContact] = useState({ name: "", email: "", phone: "" });
  const [errors, setErrors] = useState<Errors>({});
  /** Who's signed in, checked on reaching the last step. Undefined until then. */
  const [viewer, setViewer] = useState<SessionUser | null>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  const [booked, setBooked] = useState(false);

  const headingRef = useRef<HTMLHeadingElement>(null);
  const moved = useRef(false);

  // Keeps the visitor's choice when fresher data arrives, unless it's gone.
  const selection = useRef({ therapistId, serviceId });
  selection.current = { therapistId, serviceId };
  const preferred = useRef<string | null>(null);

  useEffect(() => {
    let stale = false;
    // "Book with …" on a team card links here with ?with=<therapist id>.
    preferred.current ??= new URLSearchParams(window.location.search).get("with");
    const apply = (res: PublicBookingResponse) => {
      if (stale) return;
      const t = res.therapists.find((x) => x.id === (selection.current.therapistId || preferred.current)) ?? res.therapists[0];
      setInfo(res);
      setLoadFailed(false);
      setTherapistId(t?.id ?? "");
      setServiceId(t?.services.some((x) => x.id === selection.current.serviceId) ? selection.current.serviceId : (t?.services[0]?.id ?? ""));
    };
    // Last answer first, so the form shows at once; then the current one.
    const cached = cachedBookingInfo();
    if (cached) apply(cached);
    loadBookingInfo()
      .then(apply)
      .catch(() => {
        if (!stale && !cached) setLoadFailed(true);
      });
    return () => {
      stale = true;
    };
  }, [attempt]);

  const therapist = info?.therapists.find((t) => t.id === therapistId);
  const service = therapist?.services.find((s) => s.id === serviceId);
  const today = localDate(new Date());
  const start = from ?? today;
  const wantSlots = step >= 1;

  // While they choose a visit type, fetch its open times in the background.
  useEffect(() => {
    if (therapistId && serviceId) void loadSlots(therapistId, { serviceId, ...slotRange(today) }).catch(() => undefined);
  }, [therapistId, serviceId, today]);

  useEffect(() => {
    if (!wantSlots || !therapistId || !serviceId) return;
    let stale = false;
    const q = { serviceId, ...slotRange(start) };
    const show = (res: SlotsResponse) => {
      setSlots(res);
      const open = daysFrom(start, res).filter((d) => d.slots.length > 0);
      setDay((current) => (open.some((d) => d.date === current) ? current : (open[0]?.date ?? null)));
    };
    const ready = refresh === 0 ? peekSlots(therapistId, q) : undefined;
    if (ready) {
      show(ready);
      setLoadingSlots(false);
      return;
    }
    setLoadingSlots(true);
    setError(undefined);
    loadSlots(therapistId, q, refresh > 0)
      .then((res) => {
        if (!stale) show(res);
      })
      .catch((err) => {
        if (!stale) setError(err instanceof ApiError ? err.message : "We couldn't load open times. Please try again.");
      })
      .finally(() => {
        if (!stale) setLoadingSlots(false);
      });
    return () => {
      stale = true;
    };
  }, [wantSlots, therapistId, serviceId, start, refresh]);

  useEffect(() => {
    if (step !== 2 || viewer !== undefined) return;
    client
      .me()
      .then((res) => setViewer(res?.user ?? null))
      .catch(() => setViewer(null));
  }, [client, step, viewer]);

  // Keyboard and screen-reader users land on the new step, not back at the top.
  useEffect(() => {
    if (moved.current) headingRef.current?.focus({ preventScroll: true });
  }, [step, booked]);

  const days = useMemo(() => (slots ? daysFrom(start, slots) : []), [start, slots]);
  const times = days.find((d) => d.date === day)?.slots ?? [];
  const lastDay = addDays(today, MAX_ADVANCE_DAYS);

  const go = (next: number) => {
    moved.current = true;
    setForward(next > step);
    setError(undefined);
    setStep(next);
  };

  const pickService = (id: string) => {
    setServiceId(id);
    setSlots(null);
    setSlot(null);
    setFrom(undefined);
  };

  const shiftWeek = (by: number) => {
    setSlot(null);
    setFrom(addDays(start, by));
  };

  const conditionName = CONDITIONS.find((c) => c.id === area)?.name ?? "";

  const draft = (withContact: boolean) =>
    therapist && service && slot
      ? saveBookingDraft({
          therapistId,
          serviceId,
          startsAt: slot,
          therapistName: therapist.name,
          serviceLabel: `${SERVICE_LABELS[service.type]} · ${service.durationMinutes} min`,
          area: conditionName,
          ...(withContact
            ? { contact: { name: contact.name.trim(), email: contact.email.trim(), phone: contact.phone.trim() } }
            : {}),
        })
      : false;

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!slot) return go(1);

    if (viewer?.role === "patient") {
      setBusy(true);
      setError(undefined);
      try {
        await client.createAppointment({ therapistId, serviceId, startsAt: slot, reason: draftReason(conditionName) });
        moved.current = true;
        setBooked(true);
      } catch (err) {
        setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
        if (err instanceof ApiError && err.code === "slot_unavailable") {
          setSlot(null);
          setRefresh((n) => n + 1);
          go(1);
        }
      } finally {
        setBusy(false);
      }
      return;
    }

    const next: Errors = {};
    if (contact.name.trim().length < 2) next.name = "Enter your full name";
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(contact.email.trim())) next.email = "Enter an email for your confirmation code";
    if (contact.phone.replace(/\D/g, "").length < 7) next.phone = "Enter a phone number";
    setErrors(next);
    if (Object.keys(next).length > 0) return;

    if (!draft(true)) {
      setError("Your browser didn't let us hold this time. Create your account, then book from your portal.");
      return;
    }
    router.push("/signup");
  };

  const signInInstead = () => {
    draft(false);
    router.push("/login?portal=patient");
  };

  /* ----------------------------- Closed or unreachable ----------------------------- */

  if (loadFailed || (info && (!info.open || info.therapists.length === 0))) {
    return (
      <div className={cn(CARD, className)}>
        <Header subtitle={loadFailed ? "We couldn't load open times just now." : "Online booking is opening soon."} />
        <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-700">
          Call and we&apos;ll find a time together, in the clinic or at your home. If we miss you, we call back the same
          day.
        </p>
        <div className="mt-6 grid gap-3">
          <Button href={telHref(practice.phone)} size="lg" pill fullWidth>
            <Phone size={18} aria-hidden />
            Call {practice.phone}
          </Button>
          {loadFailed ? (
            <Button variant="outline" size="lg" pill fullWidth onClick={() => setAttempt((n) => n + 1)}>
              Try again
            </Button>
          ) : (
            <Button href={`mailto:${practice.email}`} variant="outline" size="lg" pill fullWidth>
              <Mail size={18} aria-hidden />
              Email the practice
            </Button>
          )}
        </div>
      </div>
    );
  }

  /* ------------------------------------ Booked ------------------------------------ */

  if (booked && slot && service) {
    const at = new Date(slot);
    return (
      <div className={cn(CARD, "text-center", className)}>
        <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-mint-50 text-mint-600 motion-safe:animate-scale-in">
          <Check size={30} aria-hidden />
        </span>
        <h2 ref={headingRef} tabIndex={-1} className="mt-5 font-display text-2xl font-bold outline-none">
          Time requested
        </h2>
        <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-700">
          {SERVICE_LABELS[service.type]} on {formatDay(at)} at {formatTime(at)}. {therapist?.name} confirms it before
          it&apos;s final; you can follow it in your portal.
        </p>
        <Button href="/patient/appointments" size="lg" pill fullWidth className="mt-6">
          View my appointments
          <ArrowRight size={18} aria-hidden />
        </Button>
      </div>
    );
  }

  /* ------------------------------------ Steps ------------------------------------ */

  const at = slot ? new Date(slot) : null;
  const stepTitle = "font-display text-lg font-bold text-ink-900 outline-none";

  return (
    <form onSubmit={submit} noValidate aria-labelledby="quick-book-title" className={cn(CARD, "flex flex-col", className)}>
      <Header
        subtitle={therapist ? `Real open times with ${therapist.name}.` : "Real open times, about a minute to book."}
      />

      <ol aria-label="Booking steps" className="mt-5 grid grid-cols-3 gap-2">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? "step" : undefined}>
            <span aria-hidden className="block h-1 overflow-hidden rounded-full bg-ink-100">
              <span
                className={cn(
                  "block h-full origin-left rounded-full bg-flame-550 transition-transform duration-500 ease-out",
                  i < step ? "scale-x-100" : i === step ? "scale-x-50" : "scale-x-0",
                )}
              />
            </span>
            <span className={cn("mt-2 flex items-center gap-1.5 text-xs font-semibold", i <= step ? "text-ink-900" : "text-ink-500")}>
              {i < step ? <Check size={13} className="text-flame-600" aria-hidden /> : <span aria-hidden>{i + 1}</span>}
              {label}
              {i < step && <span className="sr-only">(done)</span>}
            </span>
          </li>
        ))}
      </ol>

      <div
        key={step}
        className={cn("mt-6 flex min-h-[19rem] flex-1 flex-col", forward ? "motion-safe:animate-slide-left" : "motion-safe:animate-fade-in")}
      >
        {/* ------------------------------ 1. Visit ------------------------------ */}
        {step === 0 && (
          <>
            <h3 ref={headingRef} tabIndex={-1} id="hb-visit" className={stepTitle}>
              What kind of visit?
            </h3>
            {!info ? (
              <div className="mt-3 grid gap-2 sm:grid-cols-2" role="status" aria-label="Loading visit types">
                {[0, 1].map((i) => (
                  <span key={i} className="h-[4.5rem] animate-pulse rounded-2xl bg-ink-50" />
                ))}
              </div>
            ) : (
              <>
                {info.therapists.length > 1 && (
                  <div role="radiogroup" aria-label="Therapist" className="mt-3 flex flex-wrap gap-2">
                    {info.therapists.map((t) => (
                      <label key={t.id} className={cn("inline-flex min-h-11 cursor-pointer items-center rounded-full border border-ink-200 px-4 text-[0.8125rem] font-semibold text-ink-700 transition-colors hover:border-ink-300 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50 has-[:checked]:text-blue-700", RADIO_RING)}>
                        <input
                          type="radio"
                          name="hb-therapist"
                          className="sr-only"
                          checked={therapistId === t.id}
                          onChange={() => {
                            setTherapistId(t.id);
                            pickService(t.services[0]?.id ?? "");
                          }}
                        />
                        {t.name}
                      </label>
                    ))}
                  </div>
                )}
                <div role="radiogroup" aria-labelledby="hb-visit" className="mt-3 grid gap-2">
                  {therapist?.services.map((s) => {
                    const Icon = SERVICE_ICON[s.type];
                    return (
                      <label
                        key={s.id}
                        className={cn(
                          "group flex min-h-14 cursor-pointer items-center gap-3 rounded-2xl border-2 border-ink-100 py-2 pr-4 pl-2.5 transition-[border-color,background-color,transform] duration-200 hover:-translate-y-0.5 hover:border-blue-200 has-[:checked]:border-blue-500 has-[:checked]:bg-blue-50/70 motion-reduce:hover:translate-y-0",
                          RADIO_RING,
                        )}
                      >
                        <input type="radio" name="hb-service" className="sr-only" checked={serviceId === s.id} onChange={() => pickService(s.id)} />
                        <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-50 text-ink-600 transition-colors group-has-[:checked]:bg-blue-500 group-has-[:checked]:text-white">
                          <Icon size={18} aria-hidden />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-bold text-ink-900">{SERVICE_LABELS[s.type]}</span>
                          <span className="block text-xs text-ink-600">{SERVICE_HINT[s.type]}</span>
                        </span>
                        <span className="shrink-0 rounded-full bg-ink-50 px-2.5 py-1 text-xs font-semibold text-ink-700 group-has-[:checked]:bg-white">
                          {s.durationMinutes} min
                        </span>
                      </label>
                    );
                  })}
                </div>
              </>
            )}

            <p id="hb-area" className="mt-6 text-[0.8125rem] font-semibold text-ink-700">
              Where does it hurt? <span className="font-normal text-ink-500">(optional)</span>
            </p>
            <div role="radiogroup" aria-labelledby="hb-area" className="mt-2 flex flex-wrap gap-2">
              {[...CONDITIONS.map((c) => ({ id: c.id, label: AREA_LABEL[c.id] ?? c.name })), { id: "", label: "Not sure" }].map((a) => (
                <label
                  key={a.id || "none"}
                  className={cn(
                    "inline-flex min-h-11 cursor-pointer items-center rounded-full border border-ink-200 px-4 text-[0.8125rem] font-semibold text-ink-700 transition-colors hover:border-ink-300 has-[:checked]:border-flame-550 has-[:checked]:bg-flame-550 has-[:checked]:text-white",
                    RADIO_RING,
                  )}
                >
                  <input type="radio" name="hb-area" className="sr-only" checked={area === a.id} onChange={() => setArea(a.id)} />
                  {a.label}
                </label>
              ))}
            </div>

            <div className="mt-auto pt-6">
              <Button type="button" size="lg" pill glow fullWidth disabled={!service} onClick={() => go(1)}>
                See open times
                <ArrowRight size={18} aria-hidden />
              </Button>
            </div>
          </>
        )}

        {/* ------------------------------ 2. Time ------------------------------ */}
        {step === 1 && (
          <>
            <div className="flex items-center justify-between gap-3">
              <h3 ref={headingRef} tabIndex={-1} id="hb-time" className={stepTitle}>
                Pick a time
              </h3>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  aria-label="Earlier dates"
                  disabled={start <= today || loadingSlots}
                  onClick={() => shiftWeek(-DAYS_SHOWN)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-ink-50 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none disabled:opacity-35"
                >
                  <ChevronLeft size={18} aria-hidden />
                </button>
                <button
                  type="button"
                  aria-label="Later dates"
                  disabled={addDays(start, DAYS_SHOWN) > lastDay || loadingSlots}
                  onClick={() => shiftWeek(DAYS_SHOWN)}
                  className="flex h-10 w-10 items-center justify-center rounded-full text-ink-600 transition-colors hover:bg-ink-50 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none disabled:opacity-35"
                >
                  <ChevronRight size={18} aria-hidden />
                </button>
              </div>
            </div>

            <div className="mt-3 grid grid-cols-7 gap-1.5">
              {(days.length ? days : Array.from({ length: DAYS_SHOWN }, (_, i) => ({ date: addDays(start, i), slots: [] }))).map((d) => {
                const [weekday, date] = dayLabel(d.date);
                const empty = d.slots.length === 0;
                const chosen = day === d.date;
                return (
                  <button
                    key={d.date}
                    type="button"
                    disabled={empty || loadingSlots}
                    aria-pressed={chosen}
                    aria-label={`${formatDay(new Date(`${d.date}T12:00:00`))}${empty && !loadingSlots ? ", nothing open" : ""}`}
                    onClick={() => {
                      setDay(d.date);
                      setSlot(null);
                    }}
                    className={cn(
                      "relative flex min-h-14 flex-col items-center justify-center rounded-xl border text-center transition-[background-color,border-color,color] duration-200 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none",
                      loadingSlots
                        ? "animate-pulse cursor-wait border-transparent bg-ink-50 text-ink-400"
                        : chosen
                          ? "border-blue-500 bg-blue-500 text-white shadow-[0_10px_24px_-10px_rgba(43,91,169,0.8)]"
                          : empty
                            ? "cursor-not-allowed border-transparent bg-ink-50 text-ink-400"
                            : "border-ink-200 text-ink-800 hover:border-blue-300 hover:bg-blue-50/60",
                    )}
                  >
                    <span className="text-[0.6875rem] font-semibold">{weekday}</span>
                    <span className="font-display text-base leading-tight font-bold">{date}</span>
                    {!empty && !chosen && !loadingSlots && <span aria-hidden className="absolute bottom-1.5 h-1 w-1 rounded-full bg-flame-500" />}
                  </button>
                );
              })}
            </div>

            <p id="hb-times" className="mt-5 text-[0.8125rem] font-semibold text-ink-700">
              {day ? formatDay(new Date(`${day}T12:00:00`)) : "Open times"}{" "}
              <span className="font-normal text-ink-500">· your time ({viewerTimeZoneName()})</span>
            </p>
            {loadingSlots ? (
              <p role="status" className="mt-2 flex items-center gap-2 py-3 text-sm text-ink-600">
                <Loader2 size={15} className="animate-spin" aria-hidden />
                Checking open times…
              </p>
            ) : times.length === 0 ? (
              <div className="mt-2 rounded-2xl bg-ink-50 px-4 py-4 text-sm text-ink-700">
                Nothing open on these dates.{" "}
                {addDays(start, DAYS_SHOWN) <= lastDay && (
                  <button type="button" onClick={() => shiftWeek(DAYS_SHOWN)} className="font-semibold text-blue-700 underline underline-offset-2">
                    Show the next week
                  </button>
                )}
              </div>
            ) : (
              <div role="radiogroup" aria-labelledby="hb-times" className="mt-2 grid max-h-[7.5rem] grid-cols-3 gap-2 overflow-y-auto p-0.5 sm:grid-cols-4">
                {times.map((iso) => (
                  <label
                    key={iso}
                    className={cn(
                      "flex min-h-11 cursor-pointer items-center justify-center rounded-xl border-2 border-ink-100 px-2 text-[0.8125rem] font-bold text-ink-800 transition-colors hover:border-flame-300 has-[:checked]:border-flame-550 has-[:checked]:bg-flame-550 has-[:checked]:text-white",
                      RADIO_RING,
                    )}
                  >
                    <input type="radio" name="hb-slot" className="sr-only" checked={slot === iso} onChange={() => setSlot(iso)} />
                    {formatTime(new Date(iso))}
                  </label>
                ))}
              </div>
            )}

            {error && <ErrorNote>{error}</ErrorNote>}

            <div className="mt-auto flex gap-2 pt-6">
              <Button type="button" variant="outline" size="lg" pill onClick={() => go(0)} aria-label="Back to visit type">
                <ArrowLeft size={18} aria-hidden />
              </Button>
              <Button type="button" size="lg" pill fullWidth disabled={!slot} onClick={() => go(2)}>
                Continue
                <ArrowRight size={18} aria-hidden />
              </Button>
            </div>
          </>
        )}

        {/* ------------------------------ 3. Details ------------------------------ */}
        {step === 2 && at && service && (
          <>
            <h3 ref={headingRef} tabIndex={-1} className={stepTitle}>
              {viewer?.role === "patient" ? `Book as ${viewer.name}` : "Your details"}
            </h3>

            <div className="mt-3 flex items-center gap-3 rounded-2xl bg-blue-50 px-4 py-3">
              <CalendarCheck size={20} className="shrink-0 text-blue-600" aria-hidden />
              <div className="min-w-0 flex-1 text-sm leading-snug">
                <p className="font-bold text-ink-900">
                  {formatDay(at)} · {formatTime(at)}
                </p>
                <p className="truncate text-ink-600">
                  {SERVICE_LABELS[service.type]} · {service.durationMinutes} min
                  {conditionName && ` · ${conditionName}`}
                </p>
              </div>
              <button type="button" onClick={() => go(1)} className="shrink-0 rounded-md px-1 text-sm font-semibold text-blue-700 underline underline-offset-2 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none">
                Change
              </button>
            </div>

            {viewer?.role === "patient" ? (
              <p className="mt-4 text-sm leading-relaxed text-ink-700">
                You&apos;re signed in, so this goes straight to {therapist?.name}, who confirms it before it&apos;s final.
              </p>
            ) : viewer?.role === "therapist" ? (
              <p className="mt-4 rounded-2xl bg-amber-50 px-4 py-3 text-sm leading-relaxed text-ink-800">
                You&apos;re signed in to a therapist account. Sign out first to book as a patient.
              </p>
            ) : (
              <div className="mt-4 grid gap-3">
                <TextInput
                  name="name"
                  label="Full name"
                  autoComplete="name"
                  icon={<User size={18} />}
                  value={contact.name}
                  error={errors.name}
                  onChange={(e) => setContact({ ...contact, name: e.target.value })}
                />
                <div className="grid gap-3 sm:grid-cols-2">
                  <TextInput
                    name="email"
                    type="email"
                    label="Email"
                    autoComplete="email"
                    icon={<Mail size={18} />}
                    value={contact.email}
                    error={errors.email}
                    onChange={(e) => setContact({ ...contact, email: e.target.value })}
                  />
                  <TextInput
                    name="phone"
                    type="tel"
                    label="Phone"
                    autoComplete="tel"
                    icon={<Phone size={18} />}
                    value={contact.phone}
                    error={errors.phone}
                    onChange={(e) => setContact({ ...contact, phone: e.target.value })}
                  />
                </div>
              </div>
            )}

            {error && <ErrorNote>{error}</ErrorNote>}

            <div className="mt-auto flex gap-2 pt-6">
              <Button type="button" variant="outline" size="lg" pill onClick={() => go(1)} aria-label="Back to times">
                <ArrowLeft size={18} aria-hidden />
              </Button>
              <Button type="submit" size="lg" pill fullWidth disabled={busy || viewer?.role === "therapist"}>
                {busy ? (
                  <>
                    <Loader2 size={18} className="animate-spin" aria-hidden />
                    Requesting…
                  </>
                ) : viewer?.role === "patient" ? (
                  <>
                    <CalendarCheck size={18} aria-hidden />
                    Request this time
                  </>
                ) : (
                  <>
                    Continue to sign up
                    <ArrowRight size={18} aria-hidden />
                  </>
                )}
              </Button>
            </div>

            {!viewer && (
              <p className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-ink-600">
                <Lock size={13} className="mt-0.5 shrink-0" aria-hidden />
                <span>
                  Next, a free patient account. We request this time as soon as you confirm your email. Have one?{" "}
                  <button type="button" onClick={signInInstead} className="font-semibold text-blue-700 underline underline-offset-2">
                    Log in
                  </button>
                </span>
              </p>
            )}
          </>
        )}
      </div>
    </form>
  );
}

function Header({ subtitle }: { subtitle: string }) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div>
        <h2 id="quick-book-title" className="font-display text-2xl font-bold">
          Book an evaluation
        </h2>
        <p className="mt-1 text-sm text-ink-600">{subtitle}</p>
      </div>
      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame-50 text-flame-600">
        <CalendarCheck size={20} aria-hidden />
      </span>
    </div>
  );
}

function ErrorNote({ children }: { children: string }) {
  return (
    <p role="alert" className="mt-4 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600">
      {children}
    </p>
  );
}

