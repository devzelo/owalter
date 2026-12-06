"use client";

import { useEffect, useState, type FormEvent } from "react";
import { AtSign, Bell, Copy, Hash, KeyRound, Laptop, Lock, LogOut, ShieldCheck, Smartphone } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import {
  BRAND,
  changePasswordInputSchema,
  emailChangeConfirmInputSchema,
  emailChangeStartInputSchema,
  mfaChangeInputSchema,
  type AccountSession,
  type MfaSetupResponse,
  type Portal,
} from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { PasswordInput, TextInput, Toggle } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { QrCode } from "@owalter/ui/components/QrCode";
import { api } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/appointments";
import { useSessionRefresh } from "@/lib/session";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

/** "ABCD EFGH …": easier to type into an app by hand. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

/** The first message per field from a failed parse. */
function fieldErrors<K extends string>(issues: { path: PropertyKey[]; message: string }[]) {
  const next: Partial<Record<K, string>> = {};
  for (const issue of issues) next[String(issue.path[0]) as K] ??= issue.message;
  return next;
}

/** "Active now", "12 minutes ago", "Today, 9:30 AM", "Tue, Nov 3, 9:30 AM". */
function lastActive(iso: string, now = Date.now()) {
  const at = new Date(iso);
  const minutes = Math.round((now - at.getTime()) / 60_000);
  if (minutes < 2) return "Active now";
  if (minutes < 60) return `${minutes} minutes ago`;
  return `${new Date(now).toDateString() === at.toDateString() ? "Today" : formatDay(at)}, ${formatTime(at)}`;
}

/**
 * Settings, live (plan §6.1), for patients and therapists: the password,
 * two-step sign-in, the browsers signed in, and which emails to get.
 */
export function LiveSettings({ role }: { role: Portal }) {
  const [tab, setTab] = useState("security");
  const fill = role === "therapist" ? "magenta" : "primary";
  // `?tab=emails` opens on the email choices (linked from Notifications). Read after load: no Suspense needed.
  useEffect(() => {
    if (new URLSearchParams(window.location.search).get("tab") === "emails") setTab("emails");
  }, []);
  const sessions = useApi(api?.accountSessions ?? null);

  return (
    <>
      <PageHeading
        title="Settings"
        subtitle="Your password, two-step sign-in, where you're signed in and the emails we send you"
        crumbs={[{ label: role === "therapist" ? "Therapist" : "Patient", href: `/${role}` }, { label: "Settings" }]}
      />

      <Tabs
        variant="underline"
        className="mb-6"
        tabs={[
          { key: "security", label: "Sign-in & security" },
          { key: "emails", label: "Emails" },
        ]}
        value={tab}
        onChange={setTab}
      />

      {tab === "security" ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <PasswordCard fill={fill} onChanged={() => void sessions.refresh()} />
          <EmailChangeCard fill={fill} onChanged={() => void sessions.refresh()} />
          <TwoStepCard role={role} fill={fill} />
          <SessionsCard sessions={sessions} />
          <Card>
            <CardHeader title="Lost your authenticator?" icon={<KeyRound size={17} />} />
            <CardBody>
              <p className="text-sm leading-relaxed text-ink-600">
                Contact the practice. Once they&apos;ve checked it&apos;s you, they can remove the authenticator from
                your account, and you&apos;ll sign in with your password and set it up again. If you&apos;ve forgotten
                your password, use &ldquo;Forgot password&rdquo; on the sign-in page.
              </p>
            </CardBody>
          </Card>
        </div>
      ) : (
        <EmailsCard />
      )}
    </>
  );
}

/* --------------------------------- Password --------------------------------- */

type PasswordErrors = Partial<Record<"currentPassword" | "newPassword" | "confirm", string>>;

function PasswordCard({ fill, onChanged }: { fill: "magenta" | "primary"; onChanged: () => void }) {
  const { toast } = useToast();
  const empty = { currentPassword: "", newPassword: "", confirm: "" };
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<PasswordErrors>({});
  const [busy, setBusy] = useState(false);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!api) return;
    const parsed = changePasswordInputSchema.safeParse(form);
    const next: PasswordErrors = parsed.success ? {} : fieldErrors(parsed.error.issues);
    if (form.confirm !== form.newPassword) next.confirm = "The two new passwords don't match";
    if (!parsed.success || next.confirm) {
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.changePassword(parsed.data);
      setForm(empty);
      toast({ title: "Password changed", body: "Any other browser signed in to your account was signed out.", tone: "success" });
      onChanged();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && err.code === "invalid_credentials") setErrors({ currentPassword: err.message });
      else toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader title="Change password" subtitle="Signs out every other browser" icon={<Lock size={17} />} />
      <CardBody>
        <form onSubmit={submit} noValidate className="space-y-3.5">
          <PasswordInput
            name="currentPassword"
            label="Current password"
            autoComplete="current-password"
            value={form.currentPassword}
            error={errors.currentPassword}
            onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
          />
          <PasswordInput
            name="newPassword"
            label="New password"
            hint="At least 10 characters"
            autoComplete="new-password"
            value={form.newPassword}
            error={errors.newPassword}
            onChange={(e) => setForm({ ...form, newPassword: e.target.value })}
          />
          <PasswordInput
            name="confirm"
            label="New password again"
            autoComplete="new-password"
            value={form.confirm}
            error={errors.confirm}
            onChange={(e) => setForm({ ...form, confirm: e.target.value })}
          />
          <Button type="submit" variant={fill} size="md" fullWidth disabled={busy}>
            {busy ? "Changing…" : "Change password"}
          </Button>
        </form>
      </CardBody>
    </Card>
  );
}

/* ----------------------------- Sign-in email ------------------------------ */

type EmailErrors = Partial<Record<"newEmail" | "currentPassword" | "code", string>>;

/**
 * The email someone signs in with (plan §6.1): their password, then a code
 * sent to the new address. Nothing changes until the code is entered; the old
 * address is told, and other browsers are signed out.
 */
function EmailChangeCard({ fill, onChanged }: { fill: "magenta" | "primary"; onChanged: () => void }) {
  const { toast } = useToast();
  const refreshSession = useSessionRefresh();
  const account = useApi(api?.account ?? null);
  const [step, setStep] = useState<"ask" | "confirm">("ask");
  const [form, setForm] = useState({ newEmail: "", currentPassword: "", code: "" });
  const [errors, setErrors] = useState<EmailErrors>({});
  const [busy, setBusy] = useState(false);

  const start = async (e: FormEvent) => {
    e.preventDefault();
    if (!api) return;
    const parsed = emailChangeStartInputSchema.safeParse(form);
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await api.startEmailChange(parsed.data);
      setForm((f) => ({ ...f, newEmail: parsed.data.newEmail, currentPassword: "", code: "" }));
      setStep("confirm");
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && err.code === "invalid_credentials") setErrors({ currentPassword: err.message });
      else if (err instanceof ApiError && err.code === "invalid_input") setErrors({ newEmail: err.message });
      else toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const confirm = async (e: FormEvent) => {
    e.preventDefault();
    if (!api) return;
    const parsed = emailChangeConfirmInputSchema.safeParse({ newEmail: form.newEmail, code: form.code });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error.issues));
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      const { account: updated } = await api.confirmEmailChange(parsed.data);
      setForm({ newEmail: "", currentPassword: "", code: "" });
      setStep("ask");
      toast({ title: "Email changed", body: `You sign in with ${updated.email} now. Any other browser was signed out.`, tone: "success" });
      await account.refresh();
      await refreshSession?.();
      onChanged();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && (err.code === "invalid_input" || err.code === "invalid_state")) setErrors({ code: err.message });
      else toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <Card>
      <CardHeader
        title="Email you sign in with"
        subtitle={account.data ? account.data.account.email : undefined}
        icon={<AtSign size={17} />}
      />
      <CardBody>
        {step === "ask" ? (
          <form onSubmit={start} noValidate className="space-y-3.5">
            <TextInput
              name="newEmail"
              label="New email"
              type="email"
              autoComplete="email"
              value={form.newEmail}
              error={errors.newEmail}
              onChange={(e) => setForm({ ...form, newEmail: e.target.value })}
            />
            <PasswordInput
              name="emailPassword"
              label="Current password"
              autoComplete="current-password"
              value={form.currentPassword}
              error={errors.currentPassword}
              onChange={(e) => setForm({ ...form, currentPassword: e.target.value })}
            />
            <Button type="submit" variant="outline" size="md" fullWidth disabled={busy}>
              {busy ? "Sending…" : "Send a code to the new address"}
            </Button>
          </form>
        ) : (
          <form onSubmit={confirm} noValidate className="space-y-3.5">
            <p role="status" className="text-sm leading-relaxed text-ink-600">
              If <strong className="font-semibold text-ink-900 [overflow-wrap:anywhere]">{form.newEmail}</strong> can be used, a 6-digit code is on its
              way there. Nothing changes until you enter it.
            </p>
            <TextInput
              name="emailCode"
              label="Code from the email"
              inputMode="numeric"
              autoComplete="one-time-code"
              maxLength={6}
              value={form.code}
              error={errors.code}
              onChange={(e) => setForm({ ...form, code: e.target.value.replace(/[^0-9]/g, "") })}
            />
            <Button type="submit" variant={fill} size="md" fullWidth disabled={busy}>
              {busy ? "Changing…" : "Change email"}
            </Button>
            <Button
              variant="ghost"
              size="md"
              fullWidth
              onClick={() => {
                setStep("ask");
                setErrors({});
                setForm({ newEmail: "", currentPassword: "", code: "" });
              }}
            >
              Use a different address
            </Button>
          </form>
        )}
      </CardBody>
    </Card>
  );
}

/* ------------------------------ Two-step sign-in ----------------------------- */

type CodeErrors = Partial<Record<"password" | "code", string>>;

/**
 * Setting up shows a secret that does nothing until a code from the app
 * confirms it; turning it on or off takes the password and a current code.
 */
function TwoStepCard({ role, fill }: { role: Portal; fill: "magenta" | "primary" }) {
  const { toast } = useToast();
  const status = useApi(api?.mfaStatus ?? null);
  const enabled = status.data?.enabled ?? false;
  const [setup, setSetup] = useState<MfaSetupResponse | null>(null);
  const [turningOff, setTurningOff] = useState(false);
  const [form, setForm] = useState({ password: "", code: "" });
  const [errors, setErrors] = useState<CodeErrors>({});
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
      setErrors(fieldErrors(parsed.error.issues));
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
                      : role === "therapist"
                        ? "Add a code from an authenticator app to every sign-in. Strongly recommended: your account can see patients' appointments."
                        : "Add a code from an authenticator app to every sign-in, so a stolen password alone can't open your account."}
                  </p>
                </div>
              </div>
              {!setup && !turningOff && (
                <Button
                  variant={enabled ? "outline" : fill}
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
                  <p className="text-[0.8125rem] font-bold text-ink-800">1. Add {BRAND} to your authenticator app</p>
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
                  <Button type="submit" variant={fill} size="md" disabled={busy}>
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
  );
}

/* ------------------------------ Signed-in browsers ---------------------------- */

function SessionsCard({ sessions }: { sessions: ReturnType<typeof useApi<{ sessions: AccountSession[] }>> }) {
  const { toast } = useToast();
  const [busy, setBusy] = useState<string | null>(null);
  const list = sessions.data?.sessions ?? [];
  const others = list.filter((s) => !s.current);

  const signOut = async (id: string | "others") => {
    if (!api) return;
    setBusy(id);
    try {
      if (id === "others") {
        const { revoked } = await api.revokeOtherSessions();
        toast({ title: revoked === 1 ? "1 browser signed out" : `${revoked} browsers signed out`, tone: "success" });
      } else {
        await api.revokeAccountSession(id);
        toast({ title: "That browser is signed out", tone: "success" });
      }
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      // Already gone (signed out elsewhere, or timed out): the list below catches up.
      if (!(err instanceof ApiError && err.code === "not_found")) {
        toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
      }
    } finally {
      setBusy(null);
      await sessions.refresh();
    }
  };

  return (
    <Card className="lg:col-span-2">
      <CardHeader
        title="Where you're signed in"
        subtitle="Browsers signed in to your account. Each one signs out by itself after 30 minutes without use."
        icon={<Laptop size={17} />}
        action={
          others.length > 0 ? (
            <Button variant="outline" size="sm" disabled={busy !== null} onClick={() => void signOut("others")}>
              <LogOut size={14} aria-hidden />
              {busy === "others" ? "Signing out…" : "Sign out everywhere else"}
            </Button>
          ) : undefined
        }
      />
      <CardBody>
        {sessions.loading && !sessions.data ? (
          <LoadingState label="Loading where you're signed in…" />
        ) : sessions.error ? (
          <ErrorState message={sessions.error} onRetry={() => void sessions.refresh()} />
        ) : (
          <ul className="divide-y divide-ink-100">
            {list.map((s) => {
              const Icon = /iOS|Android/.test(s.device) ? Smartphone : Laptop;
              return (
                <li key={s.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3.5 first:pt-0 last:pb-0">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                    <Icon size={18} aria-hidden />
                  </span>
                  <div className="min-w-[10rem] flex-1">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      {s.device}
                      {s.current && <Badge tone="mint">This browser</Badge>}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {s.current ? "Active now" : lastActive(s.lastSeenAt)}
                      {s.ip && ` · ${s.ip}`} · signed in {formatDay(new Date(s.signedInAt))}
                    </p>
                  </div>
                  {!s.current && (
                    <Button variant="ghost" size="sm" disabled={busy !== null} onClick={() => void signOut(s.id)}>
                      {busy === s.id ? "Signing out…" : "Sign out"}
                    </Button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {!sessions.loading && !sessions.error && others.length === 0 && (
          <p className="mt-4 text-xs text-ink-500">This is the only browser signed in to your account.</p>
        )}
      </CardBody>
    </Card>
  );
}

/* ----------------------------------- Emails ---------------------------------- */

function EmailsCard() {
  const { toast } = useToast();
  const account = useApi(api?.account ?? null);
  const [saving, setSaving] = useState(false);
  const prefs = account.data?.account.notifications ?? { appointmentEmails: true, messageEmails: true };
  const LABEL = { appointmentEmails: "Appointment emails", messageEmails: "Message emails" } as const;

  const setChoice = async (key: keyof typeof LABEL, value: boolean) => {
    if (!api) return;
    setSaving(true);
    try {
      await api.updateAccount({ notifications: { [key]: value } });
      toast({ title: `${LABEL[key]} are ${value ? "on" : "off"}`, tone: "success" });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setSaving(false);
      await account.refresh();
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <Card>
        <CardHeader title="Email notifications" subtitle={account.data ? `Sent to ${account.data.account.email}` : undefined} icon={<Bell size={17} />} />
        <CardBody>
          {account.loading && !account.data ? (
            <LoadingState label="Loading your email choices…" />
          ) : account.error ? (
            <ErrorState message={account.error} onRetry={() => void account.refresh()} />
          ) : (
            <div className="divide-y divide-ink-100">
              {/* Toggles report their own state; `saving` only stops a second change racing the first. */}
              <div className={cn(saving && "pointer-events-none opacity-70")}>
                <Toggle
                  label="Appointment updates"
                  description="A short email when an appointment is requested, confirmed, moved or cancelled. It never says who, when or why: sign in to see."
                  checked={prefs.appointmentEmails}
                  onChange={(v) => void setChoice("appointmentEmails", v)}
                />
                <Toggle
                  label="New messages"
                  description="One short email when a conversation has something new for you, not one per message. It never includes the message."
                  checked={prefs.messageEmails}
                  onChange={(v) => void setChoice("messageEmails", v)}
                />
              </div>
              <div className="flex items-start justify-between gap-6 py-3.5">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-800">Security notices</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-ink-500">
                    When your password changes or two-step sign-in is turned on or off. Always sent, so you&apos;d know if
                    it wasn&apos;t you.
                  </p>
                </div>
                <Badge tone="neutral">Always on</Badge>
              </div>
            </div>
          )}
        </CardBody>
      </Card>
      <Card>
        <CardHeader title="What we never email" icon={<ShieldCheck size={17} />} />
        <CardBody>
          <p className="text-sm leading-relaxed text-ink-600">
            Emails from {BRAND} are notices only. They never include your health details, who you&apos;re seeing, the reason
            for a visit or its time. Everything else stays in your account, behind your sign-in.
          </p>
        </CardBody>
      </Card>
    </div>
  );
}
