"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Hash, Lock, Mail, MailCheck } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { verifyEmailInputSchema } from "@owalter/contracts";
import { AuthShell } from "@/components/auth/AuthShell";
import { BookingDraftSummary } from "@/components/auth/BookingDraftSummary";
import { Button } from "@owalter/ui/components/Button";
import { PasswordInput, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { api } from "@/lib/api";
import { completeBookingDraft, readBookingDraft, type BookingDraft } from "@/lib/booking-draft";
import { readPendingEmail, clearPendingEmail } from "@/lib/pending-email";

type Errors = Partial<Record<"email" | "code" | "password", string>>;

export default function VerifyEmailPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [email, setEmail] = useState("");
  const [knownEmail, setKnownEmail] = useState(false);
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);
  const [draft, setDraft] = useState<BookingDraft | null>(null);

  useEffect(() => {
    setDraft(readBookingDraft());
    const pending = readPendingEmail();
    if (pending) {
      setEmail(pending);
      setKnownEmail(true);
    }
  }, []);

  const verify = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(undefined);
    const parsed = verifyEmailInputSchema.safeParse({ email, code, password });
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    if (!api) return;
    setBusy(true);
    try {
      const { user } = await api.verifyEmail(parsed.data);
      clearPendingEmail();
      if (user.role === "therapist") return router.replace("/therapist/profile");
      // They picked a time on the website before signing up: request it now.
      router.replace((await completeBookingDraft(api)) ?? "/patient");
    } catch (err) {
      setBusy(false);
      if (err instanceof ApiError && err.code === "invalid_code") setErrors({ code: err.message });
      else setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  const resend = async () => {
    setFormError(undefined);
    if (!email.trim()) return setErrors({ email: "Enter your email address" });
    if (!api) return;
    try {
      await api.resendVerification({ email });
      toast({ title: "Code sent", body: "If that account needs confirming, a new code is on its way.", tone: "success" });
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <AuthShell
      panel={{
        eyebrow: "Almost there",
        title: "One quick check, then you're in",
        body: "We confirm every email address, so your account and your care details stay yours.",
      }}
      livePanel={{
        eyebrow: "Almost there",
        title: "One quick check, then you're in",
        body: "We confirm every email address, so your account and your appointments stay yours.",
      }}
    >
      <div className="mb-8 lg:hidden">
        <LogoMark className="h-16 w-auto" idSuffix="-verify" />
      </div>

      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-50 text-mint-600">
        <MailCheck size={22} aria-hidden />
      </span>
      <h1 className="mt-5 font-display text-[1.75rem] leading-tight font-extrabold">Confirm your email</h1>
      <p className="mt-2 text-sm leading-relaxed text-ink-500">
        {knownEmail ? (
          <>
            If <span className="font-bold text-ink-800">{email}</span> is new to Owalter, we&apos;ve emailed
            it a 6-digit code. If it already has an account, we&apos;ve sent instructions instead.
          </>
        ) : (
          "Enter your email, the 6-digit code we sent you, and your password."
        )}
      </p>

      {draft && <BookingDraftSummary draft={draft} note="We'll request this time as soon as your email is confirmed." />}

      <form onSubmit={verify} noValidate className="mt-7 space-y-3.5">
        {!knownEmail && (
          <TextInput
            type="email"
            name="email"
            label="Email"
            autoComplete="email"
            icon={<Mail size={19} />}
            value={email}
            error={errors.email}
            onChange={(e) => setEmail(e.target.value)}
          />
        )}
        <TextInput
          name="code"
          label="Code from the email"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={6}
          placeholder="6-digit code"
          icon={<Hash size={19} />}
          value={code}
          error={errors.code}
          onChange={(e) => setCode(e.target.value.replace(/\D/g, ""))}
        />
        <PasswordInput
          name="password"
          label="Your password"
          autoComplete="current-password"
          hint="The one you chose when you signed up. It proves the account is yours."
          icon={<Lock size={19} />}
          value={password}
          error={errors.password}
          onChange={(e) => setPassword(e.target.value)}
        />

        {formError && (
          <p
            role="alert"
            className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
          >
            {formError}
          </p>
        )}

        <Button type="submit" variant="coral" size="lg" fullWidth disabled={busy} className="mt-3">
          {busy ? (draft ? "Confirming and booking…" : "Confirming…") : draft ? "Confirm and book" : "Confirm email"}
          <ArrowRight size={18} aria-hidden />
        </Button>
      </form>

      <div className="mt-6 rounded-2xl border border-ink-100 bg-ink-50/70 p-5">
        <p className="text-[0.8125rem] font-bold text-ink-800">Didn&apos;t get anything?</p>
        <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-500">
          Check your spam folder. Codes expire after 30 minutes, and any code from that time still works.
        </p>
        <Button size="sm" variant="outline" className="mt-3" onClick={() => void resend()}>
          Send a new code
        </Button>
      </div>

      <p className="mt-8 text-center text-sm text-ink-500">
        Already confirmed?{" "}
        <Link href="/login" className="font-bold text-flame-600 transition-colors hover:text-flame-700">
          Log In here
        </Link>
      </p>
    </AuthShell>
  );
}
