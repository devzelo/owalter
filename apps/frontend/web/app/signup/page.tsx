"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState, type FormEvent } from "react";
import {
  User,
  Mail,
  Phone,
  Lock,
  ArrowRight,
  ArrowLeft,
  Stethoscope,
  HeartPulse,
  Check,
  BadgeCheck,
  Briefcase,
  CircleUserRound,
} from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { BRAND, DISCIPLINES, signupInputSchema } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";
import { AuthShell } from "@/components/auth/AuthShell";
import { BookingDraftSummary } from "@/components/auth/BookingDraftSummary";
import { Button } from "@owalter/ui/components/Button";
import {
  TextInput,
  PasswordInput,
  SelectInput,
  Checkbox,
} from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { cn } from "@owalter/ui/lib/utils";
import { api } from "@/lib/api";
import { forgetDraftContact, readBookingDraft, type BookingDraft } from "@/lib/booking-draft";
import { rememberPendingEmail } from "@/lib/pending-email";

type Role = "therapist" | "patient";

/* Password strength is a visual only — no policy is enforced anywhere. */
function strengthOf(pw: string) {
  let score = 0;
  if (pw.length >= 10) score++;
  if (/[A-Z]/.test(pw)) score++;
  if (/[0-9]/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;
  return score;
}

const STRENGTH_META = [
  { label: "Too short", tone: "bg-ink-200", text: "text-ink-500" },
  { label: "Weak", tone: "bg-rose-500", text: "text-rose-600" },
  { label: "Fair", tone: "bg-amber-500", text: "text-amber-600" },
  { label: "Good", tone: "bg-blue-500", text: "text-blue-600" },
  { label: "Strong", tone: "bg-mint-500", text: "text-mint-600" },
];

export default function SignUpPage() {
  const practice = usePractice();
  const router = useRouter();
  const { toast } = useToast();
  const [role, setRole] = useState<Role | null>(null);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [formError, setFormError] = useState<string>();
  // Consent is an active choice in live mode; the demo keeps its pre-ticked box.
  const [termsAccepted, setTermsAccepted] = useState(!api);
  const [form, setForm] = useState({
    name: "",
    email: "",
    phone: "",
    gender: "",
    password: "",
    confirm: "",
    profession: "",
    registration: "",
  });

  const strength = useMemo(() => strengthOf(form.password), [form.password]);

  // Booked a time on the website first: they're a patient, and we already know who they are.
  const [draft, setDraft] = useState<BookingDraft | null>(null);
  useEffect(() => {
    const waiting = api ? readBookingDraft() : null;
    if (!waiting) return;
    setDraft(waiting);
    setRole("patient");
    if (waiting.contact) setForm((f) => ({ ...f, ...waiting.contact }));
  }, []);

  /** Live sign-up: the same rules as the API, then on to the emailed code. */
  const submitLive = async () => {
    const client = api;
    if (!client || !role) return;
    setFormError(undefined);
    const parsed = signupInputSchema.safeParse({
      role,
      name: form.name,
      email: form.email,
      phone: form.phone,
      gender: form.gender,
      password: form.password,
      acceptTerms: termsAccepted,
      ...(role === "therapist"
        ? { discipline: form.profession || undefined, registrationNumber: form.registration || undefined }
        : {}),
    });
    const next: Record<string, string> = {};
    if (!parsed.success) {
      const fieldFor: Record<string, string> = { discipline: "profession", registrationNumber: "registration" };
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]);
        next[fieldFor[key] ?? key] ??= issue.message;
      }
    }
    if (!form.confirm) next.confirm = "Confirm your password";
    else if (form.confirm !== form.password) next.confirm = "Passwords don't match";
    setErrors(next);
    if (!parsed.success || Object.keys(next).length) return;

    setBusy(true);
    try {
      await client.signup(parsed.data);
      rememberPendingEmail(parsed.data.email);
      forgetDraftContact();
      router.push("/verify-email");
    } catch (err) {
      setBusy(false);
      setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (api) {
      void submitLive();
      return;
    }
    const next: Record<string, string> = {};
    if (!form.name.trim()) next.name = "Enter your full name";
    if (!form.email.trim()) next.email = "Enter your email address";
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(form.email))
      next.email = "That doesn't look like a valid email";
    if (!form.phone.trim()) next.phone = "Enter a contact number";
    if (!form.gender) next.gender = "Select an option";
    if (!form.password) next.password = "Choose a password";
    else if (form.password.length < 8) next.password = "At least 8 characters";
    if (!form.confirm) next.confirm = "Confirm your password";
    else if (form.confirm !== form.password) next.confirm = "Passwords don't match";
    if (role === "therapist") {
      if (!form.profession) next.profession = "Select your discipline";
      if (!form.registration.trim())
        next.registration = "Enter your registration number";
    }

    setErrors(next);
    if (Object.keys(next).length) {
      toast({
        title: "Almost there",
        body: "A few fields need attention before you can continue.",
        tone: "warning",
      });
      return;
    }

    setBusy(true);
    toast({
      title: "Account created",
      body: "This is a demo — opening your portal with sample data.",
      tone: "success",
    });
    setTimeout(
      () => router.push(role === "therapist" ? "/therapist" : "/patient"),
      600,
    );
  };

  /* ------------------------- Step 1: Continue as? ------------------------ */
  if (!role) {
    return (
      <AuthShell
        panel={{
          eyebrow: "Get started",
          title: "Two portals, built for two very different jobs",
          body: "Patients get their program and progress. Therapists get their caseload, calendar and outcomes. Pick the one that fits.",
          stats: [
            { value: "Free", label: "For patients" },
            { value: "30 days", label: "Therapist trial" },
            { value: "0%", label: "Commission" },
          ],
        }}
        livePanel={{
          eyebrow: "Get started",
          title: `Create your ${BRAND} account`,
          body: "Patients book and manage sessions online. Therapists set their hours, services and prices once the practice approves their account.",
        }}
      >
        <div className="mb-8 lg:hidden">
          <LogoMark className="h-16 w-auto" idSuffix="-signup" />
        </div>

        <h1 className="font-display text-[2rem] leading-tight font-bold">
          Continue as?
        </h1>
        <p className="mt-1.5 text-sm text-ink-600">Select who you are</p>

        <div className="mt-8 grid gap-3">
          {(
            [
              {
                key: "patient",
                title: "Patient",
                body: api ? "Book, move and cancel your sessions online" : "Your program, progress and sessions",
                icon: HeartPulse,
                chip: "bg-flame-50 text-flame-600 group-hover:bg-flame-550 group-hover:text-white",
                hover: "hover:border-flame-300",
              },
              {
                key: "therapist",
                title: "Therapist",
                body: api ? "Requests, hours and services, once the practice approves you" : "Manage your caseload, calendar and earnings",
                icon: Stethoscope,
                chip: "bg-magenta-50 text-magenta-600 group-hover:bg-magenta-500 group-hover:text-white",
                hover: "hover:border-magenta-300",
              },
            ] as const
          ).map((r) => (
            <button
              key={r.key}
              type="button"
              onClick={() => setRole(r.key)}
              className={cn(
                "group flex items-center gap-4 rounded-[1.5rem] border-2 border-ink-100 bg-white p-5 text-left transition-[border-color,box-shadow,transform] duration-200 hover:-translate-y-0.5 hover:shadow-[var(--shadow-soft)] focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none motion-reduce:hover:translate-y-0",
                r.hover,
              )}
            >
              <span className={cn("flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl transition-colors duration-200", r.chip)}>
                <r.icon size={22} aria-hidden />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-display text-lg font-bold text-ink-900">{r.title}</span>
                <span className="mt-0.5 block text-[0.8125rem] leading-snug text-ink-600">{r.body}</span>
              </span>
              <ArrowRight size={18} aria-hidden className="shrink-0 text-ink-500 transition-transform duration-200 group-hover:translate-x-0.5" />
            </button>
          ))}
        </div>

        <div className="mt-8 space-y-3 rounded-2xl border border-ink-100 bg-ink-50/70 p-5">
          {/* Live accounts only see what is true today; the marketplace offers stay in the demo */}
          {(api
            ? [
                { icon: CircleUserRound, text: "Patients request, move and cancel sessions online" },
                { icon: BadgeCheck, text: "The practice reviews new therapist accounts before patients can book them" },
                { icon: Briefcase, text: "We email you a code to confirm your address" },
              ]
            : [
                { icon: CircleUserRound, text: "Free forever for patients — pay only per session" },
                { icon: BadgeCheck, text: "Therapists verified against their professional council" },
                { icon: Briefcase, text: "30-day therapist trial, no card required" },
              ]
          ).map((r) => (
            <div key={r.text} className="flex items-start gap-3">
              <r.icon size={16} className="mt-0.5 shrink-0 text-flame-500" />
              <span className="text-[0.8125rem] leading-relaxed text-ink-600">
                {r.text}
              </span>
            </div>
          ))}
        </div>

        <p className="mt-8 text-center text-sm text-ink-600">
          Already have an account?{" "}
          <Link
            href="/login"
            className="font-bold text-flame-600 transition-colors hover:text-flame-700"
          >
            Log in here
          </Link>
        </p>
      </AuthShell>
    );
  }

  /* --------------------------- Step 2: The form -------------------------- */
  const isTherapist = role === "therapist";

  return (
    <AuthShell
      panel={{
        eyebrow: isTherapist ? "Therapist sign-up" : "Patient sign-up",
        title: isTherapist
          ? "Your calendar, caseload and outcomes in one place"
          : "Everything your recovery needs, in your pocket",
        body: isTherapist
          ? "Verification usually completes within two business days. Your first 30 days are free and no card is required."
          : "Free forever. Browse therapists, message them and follow your program — you only pay for the sessions you book.",
        quote: isTherapist
          ? {
              text: "Homework completion went from roughly half my caseload to almost all of it. Not because I nag — because the thing is sitting there on their phone.",
              name: "Dr. Priya Raghunath",
              role: "Clinical Psychologist",
            }
          : {
              text: "Nine years of flare-ups and this is the first tool that didn't tell me to just push through.",
              name: "Amelia Santos",
              role: "Chronic lower back pain",
            },
      }}
      livePanel={
        isTherapist
          ? {
              eyebrow: "Therapist sign-up",
              title: "Join the practice's booking portal",
              body: "Confirm your email, then set your hours, services and prices. The practice reviews new therapist accounts before patients can book you.",
            }
          : {
              eyebrow: "Patient sign-up",
              title: "Book and manage your sessions online",
              body: "Confirm your email with the code we send you, then request a time that works for you.",
            }
      }
    >
      <button
        onClick={() => {
          setRole(null);
          setErrors({});
        }}
        className="mb-6 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-600 transition-colors hover:text-flame-600"
      >
        <ArrowLeft size={15} />
        Change role
      </button>

      <div className="mb-6 lg:hidden">
        <LogoMark className="h-16 w-auto" idSuffix="-signup2" />
      </div>

      <div className="flex items-center gap-3">
        <span
          className={cn(
            "flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl text-white",
            isTherapist ? "bg-magenta-500" : "bg-flame-500",
          )}
        >
          {isTherapist ? <Stethoscope size={20} /> : <HeartPulse size={20} />}
        </span>
        <div>
          <h1 className="font-display text-[1.75rem] leading-tight font-bold">
            Sign up
          </h1>
          <p className="text-sm text-ink-600">
            Please enter your details.{" "}
            <span className={isTherapist ? "text-magenta-600" : "text-flame-600"}>
              {isTherapist ? "Therapist" : "Patient"} account
            </span>
          </p>
        </div>
      </div>

      {draft && !isTherapist && (
        <BookingDraftSummary draft={draft} note="Create your account and confirm your email, and we'll request this time for you straight away." />
      )}

      <form onSubmit={submit} noValidate>
      <div className="mt-7 space-y-3.5">
        <TextInput
          name="name"
          placeholder="Name"
          aria-label="Name"
          autoComplete="name"
          icon={<User size={19} />}
          value={form.name}
          error={errors.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
        <TextInput
          type="email"
          name="email"
          placeholder="Email"
          aria-label="Email"
          autoComplete="email"
          icon={<Mail size={19} />}
          value={form.email}
          error={errors.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
        <TextInput
          type="tel"
          name="phone"
          placeholder="Phone Number"
          aria-label="Phone number"
          autoComplete="tel"
          icon={<Phone size={19} />}
          value={form.phone}
          error={errors.phone}
          onChange={(e) => setForm({ ...form, phone: e.target.value })}
        />

        <SelectInput
          name="gender"
          aria-label="Gender"
          icon={
            <svg width="19" height="19" viewBox="0 0 24 24" fill="currentColor" aria-hidden>
              {/* Venus + Mars — matches the gender glyph in the mobile app */}
              <path d="M9.5 2a4.5 4.5 0 0 0-1 8.89V13H7v2h1.5v2h2v-2H12v-2h-1.5v-2.11A4.5 4.5 0 0 0 9.5 2Zm0 2a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z" />
              <path d="M22 3h-5v2h1.59l-2.3 2.3a4.5 4.5 0 1 0 1.41 1.41L20 6.41V8h2V3Zm-6.5 8a2.5 2.5 0 1 1 0 5 2.5 2.5 0 0 1 0-5Z" />
            </svg>
          }
          value={form.gender}
          error={errors.gender}
          onChange={(e) => setForm({ ...form, gender: e.target.value })}
          className={form.gender ? "" : "text-ink-500"}
        >
          <option value="">Gender</option>
          <option value="female">Female</option>
          <option value="male">Male</option>
          <option value="non-binary">Non-binary</option>
          <option value="self-describe">Prefer to self-describe</option>
          <option value="undisclosed">Prefer not to say</option>
        </SelectInput>

        {isTherapist && (
          <>
            <SelectInput
              name="discipline"
              aria-label="Discipline"
              icon={<Stethoscope size={19} />}
              value={form.profession}
              error={errors.profession}
              onChange={(e) => setForm({ ...form, profession: e.target.value })}
              className={form.profession ? "" : "text-ink-500"}
            >
              <option value="">Discipline</option>
              {/* Only what the practice offers (admin portal, Practice details; client feedback 2026-12-03, 1.10). */}
              {(api ? practice.disciplines : DISCIPLINES).map((d) => (
                <option key={d}>{d}</option>
              ))}
            </SelectInput>
            <TextInput
              name="registration"
              placeholder="Professional registration number"
              aria-label="Professional registration number"
              icon={<BadgeCheck size={19} />}
              value={form.registration}
              error={errors.registration}
              hint={
                !errors.registration
                  ? "The practice checks this before approving your account"
                  : undefined
              }
              onChange={(e) => setForm({ ...form, registration: e.target.value })}
            />
          </>
        )}

        <div>
          <PasswordInput
            name="password"
            placeholder="Password"
            aria-label="Password"
            hint={api && !errors.password ? "At least 10 characters" : undefined}
            autoComplete="new-password"
            icon={<Lock size={19} />}
            value={form.password}
            error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {form.password && !errors.password && (
            <div className="mt-2 flex items-center gap-2.5">
              <div className="flex flex-1 gap-1">
                {[1, 2, 3, 4].map((i) => (
                  <span
                    key={i}
                    className={cn(
                      "h-1 flex-1 rounded-full transition-colors duration-300",
                      i <= strength ? STRENGTH_META[strength].tone : "bg-ink-100",
                    )}
                  />
                ))}
              </div>
              <span
                className={cn(
                  "text-[0.6875rem] font-bold",
                  STRENGTH_META[strength].text,
                )}
              >
                {STRENGTH_META[strength].label}
              </span>
            </div>
          )}
        </div>

        <PasswordInput
          name="confirm"
          placeholder="Confirm Password"
          aria-label="Confirm password"
          autoComplete="new-password"
          icon={<Lock size={19} />}
          value={form.confirm}
          error={errors.confirm}
          onChange={(e) => setForm({ ...form, confirm: e.target.value })}
        />
        {form.confirm && form.confirm === form.password && !errors.confirm && (
          <p className="flex items-center gap-1.5 text-xs font-medium text-mint-600">
            <Check size={13} />
            Passwords match
          </p>
        )}
      </div>

      <div className="mt-5">
        <Checkbox
          label="I agree to the Terms of Service and Privacy Policy"
          checked={termsAccepted}
          onChange={setTermsAccepted}
        />
        {/* Links can't sit inside the checkbox (it's a button), so they follow it. */}
        <p className="mt-1 pl-7 text-xs text-ink-500">
          Read the{" "}
          <Link href="/terms" target="_blank" className="font-semibold text-blue-700 underline underline-offset-2">
            Terms of Service
          </Link>{" "}
          and{" "}
          <Link href="/privacy" target="_blank" className="font-semibold text-blue-700 underline underline-offset-2">
            Privacy Policy
          </Link>{" "}
          (each opens in a new tab).
        </p>
        {errors.acceptTerms && (
          <p role="alert" className="mt-1.5 text-xs text-rose-600">
            {errors.acceptTerms}
          </p>
        )}
      </div>

      {formError && (
        <p
          role="alert"
          className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
        >
          {formError}
        </p>
      )}

      <Button
        type="submit"
        variant={isTherapist ? "magenta" : "primary"}
        pill
        size="lg"
        fullWidth
        disabled={busy}
        className="mt-6"
      >
        {busy ? "Creating your account…" : "Sign up"}
        <ArrowRight size={18} />
      </Button>
      </form>

      <p className="mt-7 text-center text-sm text-ink-600">
        Already have an account?{" "}
        <Link
          href="/login"
          className="font-bold text-flame-600 transition-colors hover:text-flame-700"
        >
          Log in here
        </Link>
      </p>
    </AuthShell>
  );
}
