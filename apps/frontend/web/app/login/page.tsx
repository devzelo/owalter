"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { Mail, Lock, ArrowRight, Sparkles, HeartPulse, Stethoscope, Info, CheckCircle2, Hash } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { loginInputSchema } from "@owalter/contracts";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@owalter/ui/components/Button";
import { TextInput, PasswordInput, Checkbox } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { cn } from "@owalter/ui/lib/utils";
import { api } from "@/lib/api";
import { completeBookingDraft } from "@/lib/booking-draft";

type Role = "patient" | "therapist";
type Notice = { tone: "info" | "success"; text: string };

const NOTICES: Record<"expired" | "signedout" | "reset", Notice> = {
  expired: {
    tone: "info",
    text: "For your security, you were signed out after a period of inactivity. Please sign in again.",
  },
  signedout: { tone: "success", text: "You've signed out." },
  reset: { tone: "success", text: "Your password was updated. Sign in with your new password." },
};

/** Post-sign-in destination: only a path inside the user's own portal (no open redirects). */
function destinationFor(role: Role, next: string | null) {
  const home = `/${role}`;
  if (next && (next === home || next.startsWith(`${home}/`)) && /^[\w\-/]+$/.test(next)) return next;
  return home;
}

export default function LoginPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [role, setRole] = useState<Role>("patient");
  const [form, setForm] = useState({ email: "", password: "", code: "" });
  /** The password was right and the account has two-step sign-in: ask for the code. */
  const [needCode, setNeedCode] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string>();
  /** After a refused sign-in, point to email confirmation. Shown for every refusal, so it reveals nothing. */
  const [confirmHint, setConfirmHint] = useState(false);
  const [notice, setNotice] = useState<Notice>();
  const [busy, setBusy] = useState(false);

  // Read once on the client; keeps this page statically renderable.
  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    const portal = q.get("portal");
    if (portal === "patient" || portal === "therapist") setRole(portal);
    for (const key of ["expired", "signedout", "reset"] as const) {
      if (q.has(key)) setNotice(NOTICES[key]);
    }
  }, []);

  const signIn = async (e?: FormEvent) => {
    e?.preventDefault();
    setFormError(undefined);
    setConfirmHint(false);
    const parsed = loginInputSchema.safeParse({
      email: form.email,
      password: form.password,
      portal: role,
      ...(needCode ? { code: form.code } : {}),
    });
    if (!parsed.success) {
      const next: Record<string, string> = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0])] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);

    if (!api) {
      // Demo mode: the prototype has no accounts.
      toast({ title: "Signing you in…", body: `Opening the ${role} portal.`, tone: "info" });
      setTimeout(() => router.push(`/${role}`), 550);
      return;
    }

    try {
      await api.login(parsed.data);
      // A time picked on the website before signing in is requested now.
      const booked = role === "patient" ? await completeBookingDraft(api) : null;
      router.replace(booked ?? destinationFor(role, new URLSearchParams(window.location.search).get("next")));
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.code === "mfa_required") {
        setNeedCode(true);
        return;
      }
      if (err instanceof ApiError && err.code === "invalid_code") {
        setErrors({ code: err.message });
        return;
      }
      // An unconfirmed account gets the same refusal as a wrong password, so
      // the way to confirm is offered after every one.
      setConfirmHint(err instanceof ApiError && err.code === "invalid_credentials");
      setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  const demoLogin = () => {
    setBusy(true);
    toast({
      title: "Demo session started",
      body: `You're browsing the ${role} portal with sample data.`,
      tone: "success",
    });
    setTimeout(() => router.push(`/${role}`), 450);
  };

  return (
    <AuthShell
      panel={{
        eyebrow: "Welcome back",
        title: "Pick up exactly where your recovery left off",
        body: "Your program, your progress and your therapist — all still here, all still in sync.",
        stats: [
          { value: "12,400+", label: "Patients in care" },
          { value: "860", label: "Verified therapists" },
          { value: "94%", label: "Adherence" },
        ],
        quote: {
          text: "The difference is that my physio can see what I actually did, so the plan changes before I fall off it.",
          name: "Jordan Meyer",
          role: "ACL reconstruction · 9 weeks post-op",
        },
      }}
      livePanel={{
        eyebrow: "Welcome back",
        // A non-breaking space keeps "Dr." with the name on narrow lines (QA V11).
        title: "Your appointments with Dr.\u00a0Walters' practice",
        body: "Patients can request, move and cancel sessions. Therapists manage requests, hours and services.",
      }}
    >
      <div className="mb-8 lg:hidden">
        <LogoMark className="h-16 w-auto" idSuffix="-login" />
      </div>

      <h1 className="font-display text-[2rem] leading-tight font-bold">Log in</h1>
      <p className="mt-1.5 text-sm text-ink-600">
        Welcome back. Please enter your details.
      </p>

      {notice && (
        <p
          role="status"
          className={cn(
            "mt-5 flex items-start gap-2.5 rounded-xl border px-4 py-3 text-[0.8125rem] leading-relaxed font-medium",
            notice.tone === "info"
              ? "border-blue-100 bg-blue-50 text-blue-900"
              : "border-mint-100 bg-mint-50 text-mint-700",
          )}
        >
          {notice.tone === "info" ? (
            <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
          ) : (
            <CheckCircle2 size={16} className="mt-0.5 shrink-0" aria-hidden />
          )}
          {notice.text}
        </p>
      )}

      {/* Role switch */}
      <div className="mt-7 grid grid-cols-2 gap-2.5" role="group" aria-label="Sign in as">
        {(
          [
            { key: "patient", label: "Patient Login", icon: HeartPulse, hint: "Client" },
            { key: "therapist", label: "Therapist Login", icon: Stethoscope, hint: "Clinician" },
          ] as const
        ).map((r) => (
          <button
            key={r.key}
            type="button"
            aria-pressed={role === r.key}
            onClick={() => {
              setRole(r.key);
              setFormError(undefined);
            }}
            className={cn(
              "group relative overflow-hidden rounded-2xl border-2 p-4 text-left transition-all duration-200",
              role === r.key
                ? r.key === "patient"
                  ? "border-flame-500 bg-flame-50"
                  : "border-magenta-500 bg-magenta-50"
                : "border-ink-100 bg-white hover:border-ink-200",
            )}
          >
            <span
              className={cn(
                "flex h-9 w-9 items-center justify-center rounded-xl transition-colors",
                role === r.key
                  ? r.key === "patient"
                    ? "bg-flame-550 text-white"
                    : "bg-magenta-500 text-white"
                  : "bg-ink-100 text-ink-600",
              )}
            >
              <r.icon size={17} />
            </span>
            <p
              className={cn(
                "mt-2.5 text-[0.8125rem] font-bold",
                role === r.key
                  ? r.key === "patient"
                    ? "text-flame-700"
                    : "text-magenta-700"
                  : "text-ink-700",
              )}
            >
              {r.label}
            </p>
            <p className="mt-0.5 text-[0.6875rem] text-ink-500">{r.hint}</p>
          </button>
        ))}
      </div>

      <form onSubmit={signIn} noValidate>
        <div className="mt-6 space-y-3.5">
          <TextInput
            type="email"
            name="email"
            placeholder="Email"
            aria-label="Email"
            autoComplete="email"
            icon={<Mail size={19} />}
            value={form.email}
            error={errors.email}
            onChange={(e) => {
              setForm({ ...form, email: e.target.value, code: "" });
              setNeedCode(false);
            }}
          />
          <PasswordInput
            name="password"
            placeholder="Password"
            aria-label="Password"
            autoComplete="current-password"
            icon={<Lock size={19} />}
            value={form.password}
            error={errors.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
          />
          {needCode && (
            <TextInput
              name="code"
              label="Code from your authenticator app"
              hint="Two-step sign-in is on for this account."
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              icon={<Hash size={19} />}
              autoFocus
              value={form.code}
              error={errors.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, "") })}
            />
          )}
        </div>

        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          {/* Live sessions follow the practice's timeout policy, so there's no "remember me". */}
          {api ? <span /> : <Checkbox label="Remember me" defaultChecked />}
          <Link
            href="/forgot-password"
            className="text-[0.8125rem] font-bold text-flame-600 transition-colors hover:text-flame-700 pointer-coarse:-my-3 pointer-coarse:py-3"
          >
            Forgot password?
          </Link>
        </div>

        {formError && (
          <div
            role="alert"
            className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
          >
            <p>{formError}</p>
            {confirmHint && (
              <p className="mt-1.5 text-rose-700">
                Signed up recently?{" "}
                <Link href="/verify-email" className="font-bold underline underline-offset-2 hover:text-rose-800">
                  Confirm your email
                </Link>{" "}
                before you sign in.
              </p>
            )}
          </div>
        )}

        <Button type="submit" size="lg" pill fullWidth disabled={busy} className="mt-6">
          {busy ? "Signing in…" : "Log in"}
          <ArrowRight size={18} />
        </Button>
      </form>

      {!api && (
        <>
          {/* Demo shortcut — only in the sample-data prototype */}
          <div className="my-6 flex items-center gap-3">
            <span className="h-px flex-1 bg-ink-100" />
            <span className="text-[0.6875rem] font-bold tracking-wider text-ink-500 uppercase">
              or
            </span>
            <span className="h-px flex-1 bg-ink-100" />
          </div>

          <button
            type="button"
            onClick={demoLogin}
            disabled={busy}
            className="group flex w-full items-center gap-3.5 rounded-2xl border-2 border-dashed border-blue-200 bg-blue-50/60 p-4 text-left transition-all duration-200 hover:border-blue-400 hover:bg-blue-50 disabled:opacity-60"
          >
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500 text-white transition-transform group-hover:scale-105">
              <Sparkles size={18} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-[0.8125rem] font-bold text-blue-800">
                Continue with demo account
              </span>
              <span className="mt-0.5 block text-xs text-blue-600/80">
                Skip the form — explore the {role} portal with sample data
              </span>
            </span>
            <ArrowRight
              size={17}
              className="shrink-0 text-blue-500 transition-transform group-hover:translate-x-0.5"
            />
          </button>
        </>
      )}

      <p className="mt-8 text-center text-sm text-ink-600">
        Don&apos;t have an account?{" "}
        <Link
          href="/signup"
          className="font-bold text-flame-600 transition-colors hover:text-flame-700"
        >
          Sign up here
        </Link>
      </p>
    </AuthShell>
  );
}
