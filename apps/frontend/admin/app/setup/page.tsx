"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState, type FormEvent } from "react";
import { ArrowRight, KeyRound, Lock, Smartphone } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { BRAND, ADMIN_SETUP_HOURS, newPasswordSchema, sixDigitCodeSchema, type AdminSetupStartResponse } from "@owalter/contracts";
import { Logo } from "@owalter/ui/brand/Logo";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { PasswordInput, TextInput } from "@owalter/ui/components/Field";
import { QrCode } from "@owalter/ui/components/QrCode";
import { api } from "@/lib/api";

type Errors = Partial<Record<"password" | "code", string>>;

/** "ABCD EFGH …": easier to type into an app by hand. */
const grouped = (secret: string) => secret.replace(/(.{4})/g, "$1 ").trim();

/**
 * Setting up an admin's sign-in from an emailed link (plan §7.5): scan the
 * authenticator code, then choose a password (an invitation) or confirm
 * yours (an authenticator reset), with the first 6-digit code. Signed in
 * once it's done.
 */
export default function AdminSetupPage() {
  const router = useRouter();
  const [token, setToken] = useState<string | null>(null);
  const [setup, setSetup] = useState<AdminSetupStartResponse | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [form, setForm] = useState({ password: "", code: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [formError, setFormError] = useState<string>();
  const [busy, setBusy] = useState(false);

  // The token rides in the fragment, so it never reaches a server; take it and clear the address bar.
  useEffect(() => {
    const found = new URLSearchParams(window.location.hash.slice(1)).get("token");
    window.history.replaceState(null, "", "/setup");
    if (!found) {
      setLoadError("This link isn't complete. Open it from the email again.");
      return;
    }
    if (!api) {
      setLoadError("This build isn't connected to the Owalter API.");
      return;
    }
    setToken(found);
    api
      .adminSetupStart({ token: found })
      .then(setSetup)
      .catch((err) => setLoadError(err instanceof ApiError ? err.message : "Something went wrong. Please try again."));
  }, []);

  const isNew = setup?.kind === "new";

  const finish = async (e: FormEvent) => {
    e.preventDefault();
    if (!api || !token || !setup) return;
    setFormError(undefined);
    const next: Errors = {};
    const password = isNew ? newPasswordSchema.safeParse(form.password) : { success: form.password.length > 0, error: undefined };
    if (!password.success) next.password = isNew ? (password.error?.issues[0]?.message ?? "Choose a password") : "Enter your password";
    if (!sixDigitCodeSchema.safeParse(form.code).success) next.code = "Enter the 6-digit code from the app";
    setErrors(next);
    if (Object.keys(next).length) return;
    setBusy(true);
    try {
      await api.adminSetupFinish({ token, password: form.password, code: form.code });
      router.replace("/");
    } catch (err) {
      setBusy(false);
      setForm((f) => ({ ...f, code: "" }));
      setFormError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    }
  };

  return (
    <main id="main" tabIndex={-1} className="flex min-h-dvh items-center justify-center bg-cream-50 px-4 py-10">
      <div className="w-full max-w-md">
        <div className="mb-6 flex items-center justify-between gap-4">
          <Logo markClassName="h-8" />
          <Badge tone="magenta">Admin</Badge>
        </div>
        <Card className="p-6 sm:p-8">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-magenta-50 text-magenta-600">
            <KeyRound size={22} aria-hidden />
          </span>
          <h1 className="mt-5 font-display text-[1.75rem] leading-tight font-bold">
            {!setup ? "Set up your sign-in" : isNew ? `Welcome, ${setup.name.split(" ")[0]}` : "Set up your authenticator again"}
          </h1>

          {loadError ? (
            <p role="alert" className="mt-5 rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600">
              {loadError}
            </p>
          ) : !setup ? (
            <p className="mt-3 text-sm text-ink-500">Opening your link…</p>
          ) : (
            <>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
                {isNew ? `You're joining the ${BRAND} admin portal as ` : "For "}
                <span className="font-semibold text-ink-800">{setup.email}</span>. Every sign-in needs a password and a code from an authenticator app.
              </p>

              <ol className="mt-6 space-y-5">
                <li>
                  <p className="text-sm font-semibold text-ink-800">1. Scan this with an authenticator app</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-500">Google Authenticator, Microsoft Authenticator, 1Password and others all work.</p>
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    <QrCode value={setup.otpauthUri} label="QR code for your authenticator app" size={160} />
                    <div className="min-w-0 flex-1">
                      <p className="text-xs text-ink-500">Can&apos;t scan it? Type this key:</p>
                      <p className="mt-1 font-mono text-sm font-semibold break-words text-ink-900" data-testid="setup-key">
                        {grouped(setup.secret)}
                      </p>
                    </div>
                  </div>
                </li>
                <li>
                  <p className="text-sm font-semibold text-ink-800">2. {isNew ? "Choose a password, and enter the code" : "Enter your password and the code"}</p>
                  <form onSubmit={finish} noValidate className="mt-3 space-y-3.5">
                    {/* For password managers: the account this password is for. */}
                    <input type="email" name="username" autoComplete="username" value={setup.email} readOnly hidden />
                    <PasswordInput
                      name="password"
                      label={isNew ? "New password" : "Your password"}
                      hint={isNew ? "At least 10 characters" : undefined}
                      autoComplete={isNew ? "new-password" : "current-password"}
                      icon={<Lock size={19} />}
                      value={form.password}
                      error={errors.password}
                      onChange={(e) => setForm({ ...form, password: e.target.value })}
                    />
                    <TextInput
                      name="code"
                      label="Code from the app"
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
                      <p role="alert" className="rounded-xl border border-rose-100 bg-rose-50 px-4 py-3 text-[0.8125rem] leading-relaxed font-medium text-rose-600">
                        {formError}
                      </p>
                    )}
                    <Button type="submit" variant="magenta" size="lg" fullWidth disabled={busy} className="mt-3">
                      {busy ? "Setting up…" : "Finish and sign in"}
                      <ArrowRight size={18} />
                    </Button>
                  </form>
                </li>
              </ol>
            </>
          )}
        </Card>
        <p className="mt-6 text-center text-xs leading-relaxed text-ink-500">
          The link works once, for {ADMIN_SETUP_HOURS} hours from when it was sent. Lost it? Ask another admin to send a new one.
        </p>
      </div>
    </main>
  );
}
