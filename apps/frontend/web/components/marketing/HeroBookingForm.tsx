"use client";

import { useState, type FormEvent } from "react";
import { CalendarCheck, Home, Mail, MapPin, Phone, User } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { SelectInput, TextInput } from "@owalter/ui/components/Field";
import { cn } from "@owalter/ui/lib/utils";
import { CONDITIONS, PRACTICE } from "@/lib/data/site";
import { bookingEmailHref, type BookingRequest } from "@/lib/booking-request";
import { telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

const EMPTY: BookingRequest = { name: "", phone: "", email: "", visit: "In the clinic", area: "", day: "", time: "", note: "" };

/**
 * Quick booking from the hero (docs/design/MASTER.md §4.1). It fills in an
 * email to the practice in the visitor's own email app: honest about what
 * happens, and nothing is stored or sent by the site.
 */
export function HeroBookingForm({ className }: { className?: string }) {
  const practice = usePractice();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof BookingRequest, string>>>({});
  const [opened, setOpened] = useState(false);
  const set = (key: keyof BookingRequest) => (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value });

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const next: typeof errors = {};
    if (form.name.trim().length < 2) next.name = "Your name, please";
    if (!form.phone.trim() && !form.email.trim()) next.phone = "A phone number or an email, so we can reply";
    if (form.email.trim() && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email.trim())) next.email = "That email doesn't look right";
    setErrors(next);
    if (Object.keys(next).length > 0) return;
    setOpened(true);
    window.location.href = bookingEmailHref(practice.email, form);
  };

  const today = new Date().toISOString().slice(0, 10);

  return (
    <form
      onSubmit={submit}
      noValidate
      aria-labelledby="quick-book-title"
      className={cn("rounded-[1.75rem] bg-white p-6 text-ink-900 shadow-[0_40px_90px_-30px_rgba(8,19,42,0.55)] sm:p-7", className)}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <h2 id="quick-book-title" className="font-display text-2xl font-bold">
            Book an evaluation
          </h2>
          <p className="mt-1 text-sm text-ink-600">Tell us when suits you. The practice replies personally.</p>
        </div>
        <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame-50 text-flame-600">
          <CalendarCheck size={20} aria-hidden />
        </span>
      </div>

      {/* Where: two large, obvious choices rather than a dropdown. */}
      <fieldset className="mt-5">
        <legend className="mb-2 text-[0.8125rem] font-semibold text-ink-700">Where</legend>
        <div className="grid grid-cols-2 gap-2">
          {[
            { value: "In the clinic", icon: MapPin },
            { value: "Home visit", icon: Home },
          ].map((o) => (
            <button
              key={o.value}
              type="button"
              aria-pressed={form.visit === o.value}
              onClick={() => setForm({ ...form, visit: o.value })}
              className={cn(
                "flex h-12 items-center justify-center gap-2 rounded-xl border text-sm font-semibold transition-colors focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none",
                form.visit === o.value ? "border-blue-500 bg-blue-50 text-blue-700" : "border-ink-200 text-ink-700 hover:border-ink-300",
              )}
            >
              <o.icon size={16} aria-hidden />
              {o.value}
            </button>
          ))}
        </div>
      </fieldset>

      <div className="mt-4 grid gap-3.5">
        <TextInput name="name" label="Name" autoComplete="name" icon={<User size={18} />} value={form.name} error={errors.name} onChange={set("name")} />
        <div className="grid gap-3.5 sm:grid-cols-2">
          <TextInput name="phone" type="tel" label="Phone" autoComplete="tel" icon={<Phone size={18} />} value={form.phone} error={errors.phone} onChange={set("phone")} />
          <TextInput name="email" type="email" label="Email" autoComplete="email" icon={<Mail size={18} />} value={form.email} error={errors.email} onChange={set("email")} />
        </div>
        <div className="grid gap-3.5 sm:grid-cols-2">
          <SelectInput name="area" label="Where it hurts" value={form.area} onChange={set("area")}>
            <option value="">Not sure / other</option>
            {CONDITIONS.map((c) => (
              <option key={c.id} value={c.name}>
                {c.name}
              </option>
            ))}
          </SelectInput>
          <SelectInput name="time" label="Best time" value={form.time} onChange={set("time")}>
            <option value="">Any time</option>
            <option>Morning</option>
            <option>Afternoon</option>
            <option>Evening</option>
            <option>Weekend</option>
          </SelectInput>
        </div>
        {/* Optional, so phones skip it: the form stays one screen long. */}
        <TextInput name="day" type="date" label="Preferred day (optional)" min={today} value={form.day} onChange={set("day")} wrapClassName="hidden sm:block" />
      </div>

      <Button type="submit" size="lg" pill fullWidth className="mt-6">
        <CalendarCheck size={18} aria-hidden />
        Request appointment
      </Button>

      <p role="status" className="mt-3 text-center text-xs leading-relaxed text-ink-500">
        {opened ? (
          <>
            Your email app should now be open with the request filled in: press send to finish. Nothing opened? Call{" "}
            <a href={telHref(practice.phone)} className="font-semibold text-blue-600 underline">
              {practice.phone}
            </a>
            .
          </>
        ) : (
          <>Opens your email app with this filled in. Prefer to talk? Call {practice.phone}.</>
        )}
      </p>
    </form>
  );
}
