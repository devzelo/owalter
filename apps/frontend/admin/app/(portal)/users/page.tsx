"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Loader2, RefreshCw, Users } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { AccountStatus, AdminUser, AdminUsersQuery, AdminUsersResponse } from "@owalter/contracts";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Pagination, SearchInput, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { TextInput } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { Table, Td, Tr } from "@owalter/ui/components/Table";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

const PER_PAGE = 20;

const VIEWS: { key: string; label: string; query: AdminUsersQuery }[] = [
  { key: "all", label: "All", query: {} },
  { key: "pending", label: "Awaiting approval", query: { role: "therapist", status: "pending" } },
  { key: "patients", label: "Patients", query: { role: "patient" } },
  { key: "therapists", label: "Therapists", query: { role: "therapist" } },
  { key: "suspended", label: "Suspended", query: { status: "suspended" } },
];

type Change = { user: AdminUser; status: Extract<AccountStatus, "approved" | "rejected" | "suspended"> };

const COPY: Record<Change["status"], { verb: string; title: string; body: (name: string) => string; done: string }> = {
  approved: {
    verb: "Approve",
    title: "Approve this account?",
    body: (name) => `${name} will be able to sign in and, if they're a therapist with a schedule, take bookings.`,
    done: "Account approved",
  },
  rejected: {
    verb: "Reject",
    title: "Reject this therapist?",
    body: (name) => `${name} won't be able to sign in, and any open session ends now.`,
    done: "Account rejected",
  },
  suspended: {
    verb: "Suspend",
    title: "Suspend this account?",
    body: (name) => `${name} is signed out everywhere now and can't sign in until the account is reactivated.`,
    done: "Account suspended",
  },
};

/** Help for someone locked out. Admins never see or set a password. */
type Help = { user: AdminUser; action: "password" | "mfa" };

const HELP_COPY: Record<Help["action"], { verb: string; title: string; body: (name: string) => string; done: string }> = {
  password: {
    verb: "Send reset",
    title: "Send a password reset?",
    body: (name) =>
      `${name} gets an email with a reset code, just like "Forgot Password". Their current password keeps working until they choose a new one.`,
    done: "Reset email sent",
  },
  mfa: {
    verb: "Remove authenticator",
    title: "Remove their authenticator?",
    body: (name) =>
      `Only do this once you're sure it's really ${name} asking. They're signed out everywhere, and can sign in with just their password until they set up two-step sign-in again.`,
    done: "Authenticator removed",
  },
};

const dateOf = (iso: string) =>
  new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });

export default function AdminUsersPage() {
  const { toast } = useToast();
  const [view, setView] = useState("all");
  const [search, setSearch] = useState("");
  const [q, setQ] = useState("");
  const [page, setPage] = useState(1);
  const [data, setData] = useState<AdminUsersResponse | null>(null);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);
  const [change, setChange] = useState<Change | null>(null);
  const [help, setHelp] = useState<Help | null>(null);
  const [deleting, setDeleting] = useState<AdminUser | null>(null);
  const [confirmEmail, setConfirmEmail] = useState("");
  const [saving, setSaving] = useState(false);

  // Search as the person pauses typing, not on every keystroke.
  useEffect(() => {
    const timer = setTimeout(() => {
      setQ(search.trim());
      setPage(1);
    }, 300);
    return () => clearTimeout(timer);
  }, [search]);

  // Only the newest request's answer is shown: a slow one for the tab just left can't land
  // under the new one (QA W16).
  const latest = useRef(0);
  const load = useCallback(async () => {
    if (!api) return;
    const request = ++latest.current;
    setLoading(true);
    try {
      const query = VIEWS.find((v) => v.key === view)?.query ?? {};
      const res = await api.adminUsers({ ...query, q: q || undefined, page });
      if (request !== latest.current) return;
      // The last account on a later page was just approved or moved: show the page before.
      if (res.users.length === 0 && page > 1) {
        setPage(Math.max(1, Math.min(page - 1, res.pages)));
        return;
      }
      setData(res);
      setError(null);
    } catch (err) {
      if (request !== latest.current) return;
      if (err instanceof ApiError && err.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      if (request === latest.current) setLoading(false);
    }
  }, [view, q, page]);

  useEffect(() => {
    void load();
  }, [load]);

  const applyChange = async () => {
    if (!change || !api) return;
    setSaving(true);
    try {
      await api.adminSetUserStatus(change.user.id, { status: change.status });
      toast({ title: COPY[change.status].done, body: change.user.name, tone: "success" });
      setChange(null);
      await load();
    } catch (err) {
      toast({
        title: "That didn't work",
        body: err instanceof ApiError ? err.message : "Please try again.",
        tone: "warning",
      });
    } finally {
      setSaving(false);
    }
  };

  const applyHelp = async () => {
    if (!help || !api) return;
    setSaving(true);
    try {
      if (help.action === "password") await api.adminSendPasswordReset(help.user.id);
      else await api.adminResetMfa(help.user.id);
      toast({ title: HELP_COPY[help.action].done, body: help.user.name || help.user.email, tone: "success" });
      setHelp(null);
      await load();
    } catch (err) {
      toast({
        title: "That didn't work",
        body: err instanceof ApiError ? err.message : "Please try again.",
        tone: "warning",
      });
    } finally {
      setSaving(false);
    }
  };

  /** Downloads everything held about the person, as a JSON file. */
  const exportData = async (u: AdminUser) => {
    if (!api) return;
    try {
      const data = await api.adminExportUser(u.id);
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `owalter-account-${u.id}-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
      toast({
        title: "Export downloaded",
        body: "It contains patient information: keep it somewhere secure, and delete it when you're done.",
        tone: "success",
      });
    } catch (err) {
      toast({ title: "Couldn't export", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
    }
  };

  const applyDelete = async () => {
    if (!deleting || !api) return;
    setSaving(true);
    try {
      await api.adminDeleteUser(deleting.id, { confirmEmail });
      toast({ title: "Account deleted", body: deleting.name || deleting.email, tone: "success" });
      setDeleting(null);
      setConfirmEmail("");
      await load();
    } catch (err) {
      toast({ title: "That didn't work", body: err instanceof ApiError ? err.message : "Please try again.", tone: "warning" });
    } finally {
      setSaving(false);
    }
  };

  /** Ways to help someone locked out of an account they can otherwise use. */
  const helpFor = (u: AdminUser) => (
    <>
      <Button size="sm" variant="ghost" onClick={() => setHelp({ user: u, action: "password" })}>
        Send reset
      </Button>
      {u.mfaEnabled && (
        <Button size="sm" variant="ghost" onClick={() => setHelp({ user: u, action: "mfa" })}>
          Remove authenticator
        </Button>
      )}
    </>
  );

  const actionsFor = (u: AdminUser) => {
    if (u.status === "pending") {
      if (!u.emailVerified) return <span className="text-xs text-ink-500">Email not confirmed</span>;
      return (
        <>
          <Button size="sm" variant="ghost" onClick={() => setChange({ user: u, status: "rejected" })}>
            Reject
          </Button>
          <Button size="sm" variant="magenta" onClick={() => setChange({ user: u, status: "approved" })}>
            Approve
          </Button>
        </>
      );
    }
    if (u.status === "approved") {
      return (
        <>
          {helpFor(u)}
          <Button size="sm" variant="outline" onClick={() => setChange({ user: u, status: "suspended" })}>
            Suspend
          </Button>
        </>
      );
    }
    // Suspended or rejected: the records request and deletion tools live here,
    // so deleting always takes two deliberate steps.
    return (
      <>
        <Button size="sm" variant="ghost" onClick={() => void exportData(u)}>
          Export data
        </Button>
        <Button size="sm" variant="ghost" onClick={() => { setConfirmEmail(""); setDeleting(u); }}>
          Delete
        </Button>
        <Button size="sm" variant="outline" onClick={() => setChange({ user: u, status: "approved" })}>
          Reactivate
        </Button>
      </>
    );
  };

  return (
    <>
      <PageHeading
        title="Users"
        subtitle="Approve therapists, suspend or reactivate accounts, and help people who are locked out. Every change is logged."
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={VIEWS.map((v) => ({
              key: v.key,
              label: v.label,
              ...(v.key === "pending" && data ? { count: data.pendingTherapists } : {}),
            }))}
            value={view}
            onChange={(k) => {
              setView(k);
              setPage(1);
            }}
          />
          <SearchInput
            placeholder="Search name or email…"
            aria-label="Search users"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapClassName="ml-auto w-full sm:w-72"
          />
        </div>

        {!api ? (
          <p className="px-6 py-14 text-center text-sm text-ink-600">
            This build isn&apos;t connected to the Owalter API.
          </p>
        ) : loading ? (
          <p role="status" className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-500">
            <Loader2 size={16} className="animate-spin" aria-hidden />
            Loading accounts…
          </p>
        ) : error ? (
          <div className="flex flex-col items-center gap-4 px-6 py-14 text-center">
            <p role="alert" className="max-w-sm text-sm text-ink-600">
              {error}
            </p>
            <Button variant="outline" size="md" onClick={() => void load()}>
              <RefreshCw size={15} aria-hidden />
              Try again
            </Button>
          </div>
        ) : !data || data.users.length === 0 ? (
          <EmptyState
            icon={<Users size={26} />}
            title="No accounts here"
            body={q ? "Nothing matches that search." : "Accounts appear here as people sign up."}
          />
        ) : (
          <>
            {/* Below lg, cards: approving someone shouldn't take a sideways scroll */}
            <ul className="divide-y divide-ink-100 lg:hidden">
              {data.users.map((u) => (
                <li key={u.id} className="space-y-3 p-4">
                  <div className="min-w-0">
                    <p className="font-semibold break-words text-ink-900">{u.name || "—"}</p>
                    <p className="text-xs break-all text-ink-500">{u.email}</p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge tone={u.role === "therapist" ? "magenta" : "blue"}>{u.role}</Badge>
                    <StatusBadge status={u.status} />
                    <span className="text-xs text-ink-500">Joined {dateOf(u.createdAt)}</span>
                  </div>
                  {u.discipline && (
                    <p className="text-xs text-ink-600">
                      {u.discipline} · {u.registrationNumber || "No number given"}
                    </p>
                  )}
                  <div className="flex flex-wrap items-center justify-end gap-2">{actionsFor(u)}</div>
                </li>
              ))}
            </ul>
            <Table
              className="hidden lg:block"
              label="User accounts"
              head={["Person", "Role", "Status", "Credentials", "Joined", ""]}
            >
              {data.users.map((u) => (
                <Tr key={u.id}>
                  <Td>
                    <p className="font-semibold whitespace-nowrap text-ink-900">{u.name || "—"}</p>
                    <p className="text-xs whitespace-nowrap text-ink-500">{u.email}</p>
                  </Td>
                  <Td>
                    <Badge tone={u.role === "therapist" ? "magenta" : "blue"}>{u.role}</Badge>
                  </Td>
                  <Td>
                    <StatusBadge status={u.status} />
                  </Td>
                  <Td>
                    {u.discipline ? (
                      <>
                        <p className="whitespace-nowrap text-ink-800">{u.discipline}</p>
                        <p className="text-xs whitespace-nowrap text-ink-500">{u.registrationNumber || "No number given"}</p>
                      </>
                    ) : (
                      <span className="text-ink-500">—</span>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">{dateOf(u.createdAt)}</Td>
                  <Td>
                    <div className="flex items-center justify-end gap-2">{actionsFor(u)}</div>
                  </Td>
                </Tr>
              ))}
            </Table>
            <Pagination page={data.page} pages={data.pages} onChange={setPage} total={data.total} perPage={PER_PAGE} />
          </>
        )}
      </Card>

      <Modal
        open={!!change}
        onClose={() => setChange(null)}
        title={
          change
            ? change.status === "approved" && change.user.status !== "pending"
              ? "Reactivate this account?"
              : COPY[change.status].title
            : undefined
        }
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setChange(null)}>
              Keep as is
            </Button>
            <Button
              variant={change?.status === "approved" ? "magenta" : "danger"}
              size="md"
              disabled={saving}
              onClick={() => void applyChange()}
            >
              {saving
                ? "Saving…"
                : change?.status === "approved" && change.user.status !== "pending"
                  ? "Reactivate"
                  : change
                    ? COPY[change.status].verb
                    : ""}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          {change ? COPY[change.status].body(change.user.name || change.user.email) : ""}
        </p>
      </Modal>

      <Modal
        open={!!help}
        onClose={() => setHelp(null)}
        title={help ? HELP_COPY[help.action].title : undefined}
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setHelp(null)}>
              Cancel
            </Button>
            <Button
              variant={help?.action === "mfa" ? "danger" : "magenta"}
              size="md"
              disabled={saving}
              onClick={() => void applyHelp()}
            >
              {saving ? "Working…" : help ? HELP_COPY[help.action].verb : ""}
            </Button>
          </>
        }
      >
        <p className="text-sm leading-relaxed text-ink-600">
          {help ? HELP_COPY[help.action].body(help.user.name || help.user.email) : ""}
        </p>
      </Modal>

      <Modal
        open={!!deleting}
        onClose={() => setDeleting(null)}
        title="Delete this account for good?"
        size="sm"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDeleting(null)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              size="md"
              disabled={saving || !deleting || confirmEmail.trim().toLowerCase() !== deleting.email}
              onClick={() => void applyDelete()}
            >
              {saving ? "Deleting…" : "Delete account"}
            </Button>
          </>
        }
      >
        <div className="space-y-3 text-sm leading-relaxed text-ink-600">
          <p>
            This can&apos;t be undone. {deleting?.name || "Their"} sign-in, profile and sessions are removed, and any
            upcoming appointments are cancelled with a notice to the other person. Their appointment history is
            kept without their identity, or removed, as the practice&apos;s retention rule says.
          </p>
          <p>If their records may be needed, export their data first.</p>
          <TextInput
            name="confirmEmail"
            label={`Type ${deleting?.email ?? "their email"} to confirm`}
            autoComplete="off"
            value={confirmEmail}
            onChange={(e) => setConfirmEmail(e.target.value)}
          />
        </div>
      </Modal>
    </>
  );
}
