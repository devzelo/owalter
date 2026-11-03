"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import { Mail, ArrowRight, ArrowLeft, MailCheck, KeyRound, Lock, Hash } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { forgotPasswordInputSchema, resetPasswordInputSchema } from "@owalter/contracts";
import { AuthShell } from "@/components/auth/AuthShell";
import { Button } from "@owalter/ui/components/Button";
import { TextInput, PasswordInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { api } from "@/lib/api";

type Errors = Partial<Record<"email" | "code" | "password" | "confirm", string>>;

export default function ForgotPasswordPage() {
  const router = useRouter();
  const { toast } = useToast();
  const [step, setStep] = useState<"email" | "code">("email");
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  const fail = (err: unknown) => {
    setBusy(false);
    if (err instanceof ApiError && err.code === "invalid_code") setErrors({ code: err.message });
    else setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
  };

  const requestCode = async (e?: FormEvent) => {
    e?.preventDefault();
    setFormError(undefined);
    const parsed = forgotPasswordInputSchema.safeParse({ email });
    if (!parsed.success) return setErrors({ email: parsed.error.issues[0]?.message });
    setErrors({});
    setBusy(true);
    try {
      if (api) await api.forgotPassword(parsed.data);
      else toast({ title: "Code sent", body: "This is a demo — no email was actually sent.", tone: "success" });
      setStep("code");
    } catch (err) {
      return fail(err);
    }
    setBusy(false);
  };

  const resetPassword = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(undefined);
    const parsed = resetPasswordInputSchema.safeParse({ email, code, password });
    const next: Errors = {};
    if (!parsed.success) {
      for (const issue of parsed.error.issues) {
        const key = String(issue.path[0]) as keyof Errors;
        next[key] ??= issue.message;
      }
    }
    if (password && confirm !== password) next.confirm = "The passwords don't match";
    setErrors(next);
    if (!parsed.success || next.confirm) return;

    setBusy(true);
    try {
      if (api) await api.resetPassword(parsed.data);
      router.replace("/login?reset=1");
    } catch (err) {
      fail(err);
    }
  };

  return (
    <AuthShell
      panel={{
        eyebrow: "Account recovery",
        title: "Locked out? It takes about a minute to fix",
        body: "We'll email you a 6-digit code that works once and expires in 15 minutes. If you don't see it, check your spam folder before asking for another.",
        stats: [
          { value: "15 min", label: "Code validity" },
          { value: "1 use", label: "Per code" },
          { value: "24/7", label: "Self-service" },
        ],
      }}
      livePanel={{
        eyebrow: "Account recovery",
        title: "Locked out? We'll email you a code",
        body: "The 6-digit code works once and expires in 15 minutes. If you don't see it, check your spam folder before asking for another.",
      }}
    >
      <div className="mb-8 lg:hidden">
        <LogoMark className="h-16 w-auto" idSuffix="-forgot" />
      </div>

      {step === "code" ? (
        <form onSubmit={resetPassword} noValidate>
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-mint-50 text-mint-600">
            <MailCheck size={22} />
          </span>
          <h1 className="mt-5 font-display text-[1.75rem] leading-tight font-extrabold">
            Check your inbox
          </h1>
          <p className="mt-2 text-sm leading-relaxed text-ink-500">
            If an account exists for <span className="font-bold text-ink-800">{email}</span>,
            we&apos;ve emailed a 6-digit code. Enter it below with your new password.
          </p>

          <div className="mt-7 space-y-3.5">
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
              name="new-password"
              label="New password"
              autoComplete="new-password"
              placeholder="At least 10 characters"
              icon={<Lock size={19} />}
              value={password}
              error={errors.password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <PasswordInput
              name="confirm-password"
              label="Confirm new password"
              autoComplete="new-password"
              placeholder="Repeat it"
              icon={<Lock size={19} />}
              value={confirm}
              error={errors.confirm}
              onChange={(e) => setConfirm(e.target.value)}
            />
          </div>

          {formError && (
            <p
              role="alert"
              className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
            >
              {formError}
            </p>
          )}

          <Button type="submit" variant="coral" size="lg" fullWidth disabled={busy} className="mt-6">
            {busy ? "Saving…" : "Set new password"}
            <ArrowRight size={18} />
          </Button>

          <div className="mt-6 rounded-2xl border border-ink-100 bg-ink-50/70 p-5">
            <p className="text-[0.8125rem] font-bold text-ink-800">Didn&apos;t get anything?</p>
            <ul className="mt-2.5 space-y-1.5 text-[0.8125rem] text-ink-500">
              <li>· Check your spam or promotions folder</li>
              <li>· Confirm you typed the right address</li>
            </ul>
            <div className="mt-4 flex flex-wrap gap-2.5">
              <Button size="sm" variant="outline" disabled={busy} onClick={() => requestCode()}>
                Send a new code
              </Button>
              <Button
                size="sm"
                variant="ghost"
                onClick={() => {
                  setStep("email");
                  setCode("");
                  setErrors({});
                  setFormError(undefined);
                }}
              >
                Use a different email
              </Button>
            </div>
          </div>
        </form>
      ) : (
        <>
          <Link
            href="/login"
            className="mb-6 inline-flex items-center gap-1.5 text-[0.8125rem] font-semibold text-ink-500 transition-colors hover:text-flame-600 pointer-coarse:-my-3 pointer-coarse:py-3"
          >
            <ArrowLeft size={15} />
            Back to Log In
          </Link>

          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
            <KeyRound size={22} />
          </span>

          <h1 className="mt-5 font-display text-[2rem] leading-tight font-extrabold">
            Forgot Password
          </h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
            Enter the email address on your account and we&apos;ll send you a code to
            set a new password.
          </p>

          <form onSubmit={requestCode} noValidate>
            <div className="mt-7">
              <TextInput
                type="email"
                name="email"
                placeholder="Email"
                aria-label="Email"
                autoComplete="email"
                icon={<Mail size={19} />}
                value={email}
                error={errors.email}
                onChange={(e) => setEmail(e.target.value)}
              />
            </div>

            {formError && (
              <p
                role="alert"
                className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
              >
                {formError}
              </p>
            )}

            <Button type="submit" variant="coral" size="lg" fullWidth disabled={busy} className="mt-5">
              {busy ? "Sending…" : "Send code"}
              <ArrowRight size={18} />
            </Button>
          </form>

          <p className="mt-8 text-center text-sm text-ink-500">
            Remembered it?{" "}
            <Link
              href="/login"
              className="font-bold text-flame-600 transition-colors hover:text-flame-700"
            >
              Log In here
            </Link>
          </p>
        </>
      )}
    </AuthShell>
  );
}
