"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, Info, Lock, Mail, ShieldCheck, Smartphone } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { adminLoginInputSchema } from "@owalter/contracts";
import { Logo } from "@owalter/ui/brand/Logo";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { PasswordInput, TextInput } from "@owalter/ui/components/Field";
import { api } from "@/lib/api";

type Errors = Partial<Record<"email" | "password" | "code", string>>;

const NOTICES = {
  expired: "For your security, you were signed out after 15 minutes of inactivity.",
  signedout: "You've signed out.",
} as const;

export default function AdminLoginPage() {
  const router = useRouter();
  const [form, setForm] = useState({ email: "", password: "", code: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [notice, setNotice] = useState<string>();
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const q = new URLSearchParams(window.location.search);
    if (q.has("expired")) setNotice(NOTICES.expired);
    else if (q.has("signedout")) setNotice(NOTICES.signedout);
  }, []);

  const signIn = async (e: FormEvent) => {
    e.preventDefault();
    setFormError(undefined);
    const parsed = adminLoginInputSchema.safeParse(form);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    if (!api) {
      setFormError("This build isn't connected to the Owalter API, so sign-in is unavailable.");
      return;
    }
    setBusy(true);
    try {
      await api.adminLogin(parsed.data);
      router.replace("/");
    } catch (err) {
      setBusy(false);
      // A wrong code is the commonest failure; clear it so the next one can go straight in.
      setForm((f) => ({ ...f, code: "" }));
      setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh items-center justify-center bg-ink-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Logo markClassName="h-8" />
          <Badge tone="magenta">Admin</Badge>
        </div>

        <Card className="p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-magenta-50 text-magenta-600">
            <ShieldCheck size={22} aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-[1.75rem] leading-tight font-extrabold">Admin sign-in</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
            Every sign-in needs your password and the 6-digit code from your authenticator app.
          </p>

          {notice && (
            <p
              role="status"
              className="mt-5 flex items-start gap-2.5 rounded-xl border border-blue-100 bg-blue-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-blue-900"
            >
              <Info size={16} className="mt-0.5 shrink-0" aria-hidden />
              {notice}
            </p>
          )}

          <form onSubmit={signIn} noValidate className="mt-6 space-y-3.5">
            <TextInput
              type="email"
              name="email"
              label="Email"
              autoComplete="username"
              icon={<Mail size={19} />}
              value={form.email}
              error={errors.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
            />
            <PasswordInput
              name="password"
              label="Password"
              autoComplete="current-password"
              icon={<Lock size={19} />}
              value={form.password}
              error={errors.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
            />
            <TextInput
              name="code"
              label="Authenticator code"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              placeholder="6-digit code"
              icon={<Smartphone size={19} />}
              value={form.code}
              error={errors.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, "") })}
            />

            {formError && (
              <p
                role="alert"
                className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600"
              >
                {formError}
              </p>
            )}

            <Button type="submit" variant="magenta" size="lg" fullWidth disabled={busy} className="mt-3">
              {busy ? "Signing in…" : "Sign in"}
              <ArrowRight size={18} />
            </Button>
          </form>
        </Card>

        <p className="mt-6 text-center text-xs leading-relaxed text-ink-500">
          Admin accounts are created by the practice; there is no public sign-up.
        </p>
      </div>
    </main>
  );
}
