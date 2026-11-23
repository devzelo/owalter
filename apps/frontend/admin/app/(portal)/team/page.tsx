"use client";

import { useEffect, useState } from "react";
import { KeyRound, LockKeyhole, MailPlus, ShieldCheck, UserMinus, UserPlus, X } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { ADMIN_SETUP_HOURS, adminChangePasswordInputSchema, adminInviteInputSchema, type AdminTeamMember, type AdminTeamResponse } from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardHeader } from "@owalter/ui/components/Card";
import { TextInput } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Confirm = { admin: AdminTeamMember; action: "authenticator" | "remove" | "restore" };
type PasswordForm = { currentPassword: string; newPassword: string; code: string };
const NO_PASSWORD: PasswordForm = { currentPassword: "", newPassword: "", code: "" };

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (iso: string) => new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

const CONFIRM = {
  authenticator: {
    title: "Reset their authenticator?",
    body: (a: AdminTeamMember) =>
      `${a.name}'s current authenticator stops working now and they're signed out. A link to set up a new one goes to ${a.email}; they'll need their password.`,
    button: "Reset authenticator",
  },
  remove: {
    title: "Remove their access?",
    body: (a: AdminTeamMember) => `${a.name} is signed out now and can't sign in until an admin gives access back. Their account and history stay.`,
    button: "Remove access",
  },
  restore: {
    title: "Give their access back?",
    body: (a: AdminTeamMember) =>
      `${a.name} can sign in again once they set up a new authenticator: a link goes to ${a.email}, and they'll need their password. Their old authenticator doesn't come back.`,
    button: "Give access back",
  },
} as const;

/**
 * The admin team (plan §7.5): who can use the admin portal. Invite someone
 * by email; reset an admin's lost authenticator; remove access, or give it
 * back. Nobody can do the last two to themselves.
 */
export default function TeamPage() {
  const { toast } = useToast();
  const [team, setTeam] = useState<AdminTeamResponse | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [inviting, setInviting] = useState(false);
  const [invite, setInvite] = useState({ name: "", email: "" });
  const [errors, setErrors] = useState<{ name?: string; email?: string }>({});
  const [confirm, setConfirm] = useState<Confirm | null>(null);
  const [busy, setBusy] = useState(false);
  const [changingPassword, setChangingPassword] = useState(false);
  const [password, setPassword] = useState<PasswordForm>(NO_PASSWORD);
  const [passwordErrors, setPasswordErrors] = useState<Partial<Record<keyof PasswordForm, string>>>({});
  const [passwordError, setPasswordError] = useState<string>();

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  useEffect(() => {
    if (!api) return;
    api
      .adminTeam()
      .then(setTeam)
      .catch((err) => setError(failed(err)));
  }, []);

  /** Runs a change and shows the team as it is after it. */
  const run = async (change: () => Promise<AdminTeamResponse>, success: { title: string; body?: string }) => {
    setBusy(true);
    try {
      setTeam(await change());
      toast({ ...success, tone: "success" });
      return true;
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't work", body: message, tone: "warning" });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const sendInvite = async () => {
    if (!api) return;
    const parsed = adminInviteInputSchema.safeParse(invite);
    if (!parsed.success) {
      const next: typeof errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as "name" | "email"] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    const ok = await run(() => api!.adminInvite(parsed.data), { title: "Invitation sent", body: `${parsed.data.email} has ${ADMIN_SETUP_HOURS} hours to set up their sign-in.` });
    if (ok) {
      setInviting(false);
      setInvite({ name: "", email: "" });
    }
  };

  const confirmAction = async () => {
    if (!api || !confirm) return;
    const { admin: a, action } = confirm;
    const ok =
      action === "remove"
        ? await run(() => api!.adminRemoveAdmin(a.id), { title: "Access removed", body: `${a.name} is signed out.` })
        : action === "restore"
          ? await run(() => api!.adminRestoreAdmin(a.id), { title: "Access given back", body: `A link to set up a new authenticator went to ${a.email}.` })
          : await run(() => api!.adminResetAuthenticator(a.id), { title: "Authenticator reset", body: `A setup link went to ${a.email}.` });
    if (ok) setConfirm(null);
  };

  const closePassword = () => {
    setChangingPassword(false);
    setPassword(NO_PASSWORD);
    setPasswordErrors({});
    setPasswordError(undefined);
  };

  /** Your own password: the current one and an authenticator code; your other browsers are signed out. */
  const changePassword = async () => {
    if (!api) return;
    setPasswordError(undefined);
    const parsed = adminChangePasswordInputSchema.safeParse(password);
    if (!parsed.success) {
      const next: typeof passwordErrors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof PasswordForm] ??= issue.message;
      setPasswordErrors(next);
      return;
    }
    setPasswordErrors({});
    setBusy(true);
    try {
      await api.adminChangePassword(parsed.data);
      closePassword();
      toast({ title: "Password changed", body: "Any other browser signed in as you was signed out.", tone: "success" });
    } catch (err) {
      const message = failed(err);
      if (message) setPasswordError(message);
      setPassword((f) => ({ ...f, code: "" }));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeading
        title="Admin team"
        subtitle="Everyone who can use the admin portal. Each signs in with a password and an authenticator app; nobody can remove or reset their own access."
        action={
          api && (
            <Button variant="magenta" size="md" onClick={() => setInviting(true)}>
              <UserPlus size={16} aria-hidden />
              Invite an admin
            </Button>
          )
        }
      />

      {error ? (
        <Card>
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        </Card>
      ) : !team ? (
        <Card>
          <p className="p-6 text-sm text-ink-500">{api ? "Loading the team…" : "Not connected to the Owalter API."}</p>
        </Card>
      ) : (
        <div className="space-y-6">
          <Card>
            <CardHeader title="Admins" icon={<ShieldCheck size={17} />} subtitle={`${team.admins.filter((a) => a.status === "active").length} with access`} />
            <ul className="divide-y divide-ink-100">
              {team.admins.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:p-5">
                  <Avatar name={a.name} size="md" />
                  <div className="min-w-[12rem] flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display text-base font-bold">{a.name}</h2>
                      {a.you && <Badge tone="magenta">You</Badge>}
                      {a.status === "suspended" && <Badge tone="rose">Access removed</Badge>}
                      {a.authenticatorReset && <Badge tone="amber">Setting up a new authenticator</Badge>}
                    </div>
                    <p className="mt-0.5 text-xs text-ink-500 [overflow-wrap:anywhere]">
                      {a.email} · {a.lastLoginAt ? `last signed in ${when(a.lastLoginAt)}` : "never signed in"}
                    </p>
                  </div>
                  {a.you && (
                    <Button variant="ghost" size="sm" disabled={busy} onClick={() => setChangingPassword(true)}>
                      <LockKeyhole size={13} aria-hidden />
                      Change your password
                    </Button>
                  )}
                  {!a.you && (
                    <div className="flex flex-wrap gap-2">
                      {a.status === "active" ? (
                        <>
                          <Button variant="ghost" size="sm" disabled={busy} onClick={() => setConfirm({ admin: a, action: "authenticator" })} aria-label={`Reset ${a.name}'s authenticator`}>
                            <KeyRound size={13} aria-hidden />
                            Reset authenticator
                          </Button>
                          <Button variant="outline" size="sm" disabled={busy} onClick={() => setConfirm({ admin: a, action: "remove" })} aria-label={`Remove ${a.name}'s access`}>
                            <UserMinus size={13} aria-hidden />
                            Remove access
                          </Button>
                        </>
                      ) : (
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busy}
                          onClick={() => setConfirm({ admin: a, action: "restore" })}
                          aria-label={`Give ${a.name} access again`}
                        >
                          Give access back
                        </Button>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          </Card>

          <Card>
            <CardHeader title="Invitations waiting" icon={<MailPlus size={17} />} subtitle={`Each link works once, for ${ADMIN_SETUP_HOURS} hours`} />
            {team.invites.length === 0 ? (
              <EmptyState icon={<MailPlus size={24} />} title="None waiting" body="Invite an admin and the link waits here until they use it." />
            ) : (
              <ul className="divide-y divide-ink-100">
                {team.invites.map((i) => (
                  <li key={i.id} className="flex flex-wrap items-center gap-x-4 gap-y-2 p-4 sm:p-5">
                    <div className="min-w-[12rem] flex-1">
                      <h2 className="font-display text-base font-bold">{i.name}</h2>
                      <p className="mt-0.5 text-xs text-ink-500 [overflow-wrap:anywhere]">
                        {i.email} · sent {day(i.createdAt)} · works until {when(i.expiresAt)}
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => void run(() => api!.adminCancelInvite(i.id), { title: "Invitation cancelled", body: "Its link doesn't work any more." })}
                      aria-label={`Cancel the invitation to ${i.email}`}
                    >
                      <X size={13} aria-hidden />
                      Cancel
                    </Button>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>
      )}

      <Modal
        open={inviting}
        onClose={() => setInviting(false)}
        title="Invite an admin"
        subtitle={`They get an email with a link to choose a password and set up an authenticator. It works once, for ${ADMIN_SETUP_HOURS} hours.`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setInviting(false)}>
              Cancel
            </Button>
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void sendInvite()}>
              {busy ? "Sending…" : "Send invitation"}
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <TextInput name="name" label="Name" maxLength={80} value={invite.name} error={errors.name} onChange={(e) => setInvite({ ...invite, name: e.target.value })} />
          <TextInput name="email" label="Email" type="email" value={invite.email} error={errors.email} onChange={(e) => setInvite({ ...invite, email: e.target.value })} />
        </div>
      </Modal>

      <Modal
        open={Boolean(confirm)}
        onClose={() => setConfirm(null)}
        title={confirm ? CONFIRM[confirm.action].title : undefined}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setConfirm(null)}>
              Keep as is
            </Button>
            <Button variant={confirm?.action === "restore" ? "magenta" : "danger"} size="md" disabled={busy} onClick={() => void confirmAction()}>
              {confirm ? CONFIRM[confirm.action].button : ""}
            </Button>
          </>
        }
      >
        {confirm && <p className="text-sm leading-relaxed text-ink-700">{CONFIRM[confirm.action].body(confirm.admin)}</p>}
      </Modal>

      <Modal
        open={changingPassword}
        onClose={closePassword}
        title="Change your password"
        subtitle="You'll need your current password and a code from your authenticator app. Any other browser signed in as you is signed out."
        footer={
          <>
            <Button variant="ghost" size="md" onClick={closePassword}>
              Cancel
            </Button>
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void changePassword()}>
              {busy ? "Changing…" : "Change password"}
            </Button>
          </>
        }
      >
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault();
            void changePassword();
          }}
        >
          {passwordError && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm text-rose-800">
              {passwordError}
            </p>
          )}
          <TextInput
            name="currentPassword"
            label="Current password"
            type="password"
            autoComplete="current-password"
            value={password.currentPassword}
            error={passwordErrors.currentPassword}
            onChange={(e) => setPassword({ ...password, currentPassword: e.target.value })}
          />
          <TextInput
            name="newPassword"
            label="New password"
            type="password"
            autoComplete="new-password"
            value={password.newPassword}
            error={passwordErrors.newPassword}
            onChange={(e) => setPassword({ ...password, newPassword: e.target.value })}
          />
          <TextInput
            name="code"
            label="Authenticator code"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={6}
            value={password.code}
            error={passwordErrors.code}
            onChange={(e) => setPassword({ ...password, code: e.target.value.replace(/\D/g, "") })}
          />
          <button type="submit" hidden />
        </form>
      </Modal>
    </>
  );
}
