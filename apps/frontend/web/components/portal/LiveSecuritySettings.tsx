"use client";

import { useState, type FormEvent } from "react";
import { Copy, Hash, KeyRound, Lock, ShieldCheck } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { mfaChangeInputSchema, type MfaSetupResponse } from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { PageHeading } from "@owalter/ui/components/Bits";
import { PasswordInput, TextInput } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { QrCode } from "@/components/portal/QrCode";
import { api } from "@/lib/api";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

type Errors = Partial<Record<"password" | "code", string>>;

/** "ABCD EFGH …": easier to type into an app by hand. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/**
 * Settings, live: two-step sign-in. Setting up shows a secret that does
 * nothing until a code from the app confirms it; turning it on or off takes
 * the password and a current code.
 */
export function LiveSecuritySettings() {
  const { toast } = useToast();
  const status = useApi(api?.mfaStatus ?? null);
  const enabled = status.data?.enabled ?? false;
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [form, setForm] = useState({ password: "", code: "" });
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const reset = () => {
    setSetup(null);
    setTurningOff(false);
    setForm({ password: "", code: "" });
    setErrors({});
  };

  const startSetup = async () => {
    if (!api) return;
    setBusy(true);
    try {
      setSetup(await api.mfaSetup());
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "Couldn't start setup", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!api) return;
    const parsed = mfaChangeInputSchema.safeParse(form);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Errors] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (enabled) {
        await api.mfaDisable(parsed.data);
        toast({ title: "Two-step sign-in is off", body: "We've emailed you a notice.", tone: "warning" });
      } else {
        await api.mfaEnable(parsed.data);
        toast({ title: "Two-step sign-in is on", body: "You'll be asked for a code each time you sign in.", tone: "success" });
      }
      reset();
      await status.refresh();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && err.code === "invalid_code") setErrors({ code: err.message });
      else toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const copySecret = async () => {
    if (!setup) return;
    try {
      await navigator.clipboard.writeText(setup.secret);
      toast({ title: "Key copied", tone: "success" });
    } catch {
      toast({ title: "Couldn't copy", body: "Select the key and copy it by hand.", tone: "warning" });
    }
  };

  const confirmFields = (
    <>
      <TextInput
        name="code"
        label="Code from your authenticator app"
        inputMode="numeric"
        autoComplete="one-time-code"
        maxLength={6}
        placeholder="6-digit code"
        icon={<Hash size={19} />}
        value={form.code}
        error={errors.code}
        onChange={(e) => setForm({ ...form, code: e.target.value.replace(/\D/g, "") })}
      />
      <PasswordInput
        name="password"
        label="Your password"
        autoComplete="current-password"
        icon={<Lock size={19} />}
        value={form.password}
        error={errors.password}
        onChange={(e) => setForm({ ...form, password: e.target.value })}
      />
    </>
  );

  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Sign-in security"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Settings" }]}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Two-step sign-in" icon={<ShieldCheck size={17} />} />
          <CardBody className="space-y-5">
            {status.loading ? (
              <LoadingState label="Checking your sign-in settings…" />
            ) : status.error ? (
              <ErrorState message={status.error} onRetry={() => void status.refresh()} />
            ) : (
              <>
                <div className={cn("rounded-2xl p-5", enabled ? "bg-mint-50" : "bg-amber-50")}>
                  <div className="flex items-start gap-3">
                    <span
                      className={cn(
                        "flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white",
                        enabled ? "bg-mint-500" : "bg-amber-500",
                      )}
                    >
                      <ShieldCheck size={18} aria-hidden />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className={cn("text-[0.9375rem] font-bold", enabled ? "text-mint-700" : "text-amber-700")}>
                        {enabled ? "Two-step sign-in is on" : "Two-step sign-in is off"}
                      </p>
                      <p className={cn("mt-1 text-xs leading-relaxed", enabled ? "text-mint-700" : "text-amber-800")}>
                        {enabled
                          ? "Each sign-in asks for your password and a code from your authenticator app."
                          : "Add a code from an authenticator app to every sign-in. Strongly recommended: your account can see patients' appointments."}
                      </p>
                    </div>
                  </div>
                  {!setup && !turningOff && (
                    <Button
                      variant={enabled ? "outline" : "magenta"}
                      size="md"
                      fullWidth
                      className="mt-4"
                      disabled={busy}
                      onClick={() => (enabled ? setTurningOff(true) : void startSetup())}
                    >
                      {enabled ? "Turn off" : busy ? "Starting…" : "Set up two-step sign-in"}
                    </Button>
                  )}
                </div>

                {setup && (
                  <form onSubmit={submit} noValidate className="space-y-4">
                    <div>
                      <p className="text-[0.8125rem] font-bold text-ink-800">1. Add Owalter to your authenticator app</p>
                      <p className="mt-1 text-xs leading-relaxed text-ink-500">
                        Scan this with Google Authenticator, Microsoft Authenticator, 1Password or a similar app.
                      </p>
                      <div className="mt-3 flex flex-col items-center gap-3 sm:flex-row sm:items-start">
                        <QrCode value={setup.otpauthUri} label="QR code for your authenticator app" />
                        <div className="min-w-0 text-center sm:text-left">
                          <p className="text-xs text-ink-500">Can&apos;t scan it? Enter this key instead:</p>
                          <p className="mt-1.5 font-mono text-sm font-bold break-all text-ink-800">{grouped(setup.secret)}</p>
                          <Button type="button" size="sm" variant="outline" className="mt-2.5" onClick={() => void copySecret()}>
                            <Copy size={14} aria-hidden />
                            Copy key
                          </Button>
                        </div>
                      </div>
                    </div>
                    <div className="space-y-3.5">
                      <p className="text-[0.8125rem] font-bold text-ink-800">2. Confirm with a code and your password</p>
                      {confirmFields}
                    </div>
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="ghost" size="md" onClick={reset}>
                        Cancel
                      </Button>
                      <Button type="submit" variant="magenta" size="md" disabled={busy}>
                        <KeyRound size={16} aria-hidden />
                        {busy ? "Turning on…" : "Turn on"}
                      </Button>
                    </div>
                  </form>
                )}

                {turningOff && (
                  <form onSubmit={submit} noValidate className="space-y-3.5">
                    <p className="text-[0.8125rem] leading-relaxed text-ink-600">
                      To turn it off, enter a current code and your password.
                    </p>
                    {confirmFields}
                    <div className="flex flex-wrap justify-end gap-2">
                      <Button type="button" variant="ghost" size="md" onClick={reset}>
                        Keep it on
                      </Button>
                      <Button type="submit" variant="danger" size="md" disabled={busy}>
                        {busy ? "Turning off…" : "Turn off"}
                      </Button>
                    </div>
                  </form>
                )}
              </>
            )}
          </CardBody>
        </Card>

        <Card>
          <CardHeader title="Lost your authenticator?" icon={<KeyRound size={17} />} />
          <CardBody>
            <p className="text-sm leading-relaxed text-ink-600">
              Contact the practice. Once they&apos;ve checked it&apos;s you, they can remove the authenticator from
              your account, and you&apos;ll sign in with your password and set it up again. If you&apos;ve forgotten
              your password, use &ldquo;Forgot Password&rdquo; on the sign-in page.
            </p>
          </CardBody>
        </Card>
      </div>
    </>
  );
}
