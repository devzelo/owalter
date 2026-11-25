"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import { Download, Loader2, RefreshCw, ScrollText, Search } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { AUDIT_OUTCOMES, type AuditEntry, type AuditQuery } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { SelectInput, TextInput } from "@owalter/ui/components/Field";
import { Table, Td, Tr } from "@owalter/ui/components/Table";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Filters = { action: string; actorId: string; targetId: string; outcome: string; from: string; to: string };
const EMPTY: Filters = { action: "", actorId: "", targetId: "", outcome: "", from: "", to: "" };

const OUTCOME_TONE = { success: "mint", failure: "rose", denied: "amber" } as const;

/** Local calendar days, as the instants the API filters on: the "to" day is included. */
const startOf = (day: string) => new Date(`${day}T00:00`).toISOString();
const endOf = (day: string) => new Date(new Date(`${day}T00:00`).getTime() + 86_400_000).toISOString();

function queryFor(f: Filters): AuditQuery {
  return {
    action: f.action.trim() || undefined,
    actorId: f.actorId.trim() || undefined,
    targetId: f.targetId.trim() || undefined,
    outcome: (f.outcome || undefined) as AuditQuery["outcome"],
    from: f.from ? startOf(f.from) : undefined,
    to: f.to ? endOf(f.to) : undefined,
  };
}

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit", second: "2-digit" });

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const time = (iso: string) => new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", second: "2-digit" });

/** The entry's details, with any timestamps written the way the rest of the page writes them. */
const details = (e: AuditEntry) =>
  Object.entries(e.meta ?? {})
    .map(([k, v]) => `${k}: ${typeof v === "string" && /^\d{4}-\d{2}-\d{2}T/.test(v) ? when(v) : String(v)}`)
    .join(" · ");

/**
 * One CSV cell. Quoted, with a leading quote mark before anything a
 * spreadsheet would run as a formula: user agents and other values in the
 * log come from the internet.
 */
const cell = (value: string | null) => {
  const text = value ?? "";
  const safe = /^[=+\-@\t\r]/.test(text) ? `'${text}` : text;
  return `"${safe.replace(/"/g, '""')}"`;
};

function toCsv(entries: AuditEntry[]) {
  const head = ["time_utc", "event", "outcome", "actor_role", "actor_id", "target_type", "target_id", "ip", "request_id", "details"];
  const rows = entries.map((e) =>
    [e.at, e.action, e.outcome, e.actorRole, e.actorId, e.targetType, e.targetId, e.ip, e.requestId, details(e)].map(cell).join(","),
  );
  return [head.join(","), ...rows].join("\r\n");
}

/**
 * The audit log: sign-ins, admin actions and access to patient records
 * (Agreement §11.1, BAA §8.4). Read-only. Viewing and exporting it are
 * recorded in it too.
 */
export default function AuditPage() {
  const { toast } = useToast();
  const [form, setForm] = useState<Filters>(EMPTY);
  const [applied, setApplied] = useState<Filters>(EMPTY);
  const [entries, setEntries] = useState<AuditEntry[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [loading, setLoading] = useState(Boolean(api));
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  const load = useCallback(async () => {
    if (!api) return;
    setLoading(true);
    try {
      const page = await api.adminAudit(queryFor(applied));
      setEntries(page.entries);
      setCursor(page.olderCursor);
      setError(null);
    } catch (err) {
      setError(failed(err));
    } finally {
      setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [applied]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadOlder = async () => {
    if (!api || !cursor) return;
    setLoadingOlder(true);
    try {
      const page = await api.adminAudit({ ...queryFor(applied), before: cursor });
      setEntries((all) => [...all, ...page.entries]);
      setCursor(page.olderCursor);
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "Couldn't load older events", body: message, tone: "warning" });
    } finally {
      setLoadingOlder(false);
    }
  };

  const search = (e: FormEvent) => {
    e.preventDefault();
    setApplied(form);
  };

  const exportCsv = async () => {
    if (!api) return;
    if (!form.from || !form.to) {
      toast({ title: "Choose a period first", body: "Set both dates, then export.", tone: "warning" });
      return;
    }
    setExporting(true);
    try {
      const result = await api.adminAuditExport({ ...queryFor(form), from: startOf(form.from), to: endOf(form.to) });
      const url = URL.createObjectURL(new Blob([toCsv(result.entries)], { type: "text/csv;charset=utf-8" }));
      const link = document.createElement("a");
      link.href = url;
      link.download = `owalter-audit-${form.from}-to-${form.to}.csv`;
      link.click();
      URL.revokeObjectURL(url);
      toast(
        result.truncated
          ? { title: "Export is incomplete", body: `Only the newest ${result.entries.length} events fit. Export a shorter period.`, tone: "warning" }
          : { title: "Export downloaded", body: `${result.entries.length} events.`, tone: "success" },
      );
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "Couldn't export", body: message, tone: "warning" });
    } finally {
      setExporting(false);
    }
  };

  const field = (key: keyof Filters) => ({
    value: form[key],
    onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }),
  });

  return (
    <>
      <PageHeading
        title="Audit log"
        subtitle="Sign-ins, admin actions and access to patient records, kept 400 days. Viewing and exporting it are recorded here too."
      />

      <Card>
        <form onSubmit={search} className="grid gap-3 border-b border-ink-100 p-4 sm:grid-cols-2 lg:grid-cols-6 lg:items-end">
          <TextInput label="Event" name="action" placeholder="auth.login or admin." {...field("action")} />
          <TextInput label="Who (account id)" name="actorId" {...field("actorId")} />
          <TextInput label="Record id" name="targetId" {...field("targetId")} />
          <SelectInput label="Outcome" name="outcome" {...field("outcome")}>
            <option value="">Any</option>
            {AUDIT_OUTCOMES.map((o) => (
              <option key={o} value={o}>
                {o}
              </option>
            ))}
          </SelectInput>
          <TextInput label="From" name="from" type="date" {...field("from")} />
          <TextInput label="To" name="to" type="date" {...field("to")} />
          <div className="flex flex-wrap justify-end gap-2 sm:col-span-2 lg:col-span-6">
            <Button type="button" variant="ghost" size="md" onClick={() => { setForm(EMPTY); setApplied(EMPTY); }}>
              Clear
            </Button>
            <Button type="button" variant="outline" size="md" disabled={exporting} onClick={() => void exportCsv()}>
              <Download size={15} aria-hidden />
              {exporting ? "Exporting…" : "Export CSV"}
            </Button>
            <Button type="submit" variant="magenta" size="md">
              <Search size={15} aria-hidden />
              Search
            </Button>
          </div>
        </form>

        {!api ? (
          <p className="px-6 py-14 text-center text-sm text-ink-600">This build isn&apos;t connected to the Owalter API.</p>
        ) : loading ? (
          <p role="status" className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-500">
            <Loader2 size={16} className="animate-spin" aria-hidden />
            Loading events…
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
        ) : entries.length === 0 ? (
          <EmptyState icon={<ScrollText size={26} />} title="No events" body="Nothing matches these filters." />
        ) : (
          <>
            {/* Below lg, cards: no sideways scroll on a phone */}
            <ul className="divide-y divide-ink-100 lg:hidden">
              {entries.map((e) => (
                <li key={e.id} className="space-y-1.5 p-4 text-sm">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold break-all text-ink-900">{e.action}</span>
                    <Badge tone={OUTCOME_TONE[e.outcome]}>{e.outcome}</Badge>
                  </div>
                  <p className="text-xs text-ink-500">{when(e.at)}</p>
                  <p className="text-xs break-all text-ink-600">
                    {e.actorRole ?? "anonymous"} {e.actorId ?? ""}
                    {e.targetId ? ` → ${e.targetType ?? "record"} ${e.targetId}` : ""}
                  </p>
                  {details(e) && <p className="text-xs break-all text-ink-500">{details(e)}</p>}
                </li>
              ))}
            </ul>
            {/* Five columns that fit the card at desktop widths: nothing hides off its right edge (QA V2). */}
            <Table className="hidden lg:block" label="Audit events" head={["When", "Event", "Who", "Record", "Details"]}>
              {entries.map((e) => (
                <Tr key={e.id}>
                  <Td>
                    <p className="whitespace-nowrap text-ink-800">{day(e.at)}</p>
                    <p className="text-xs whitespace-nowrap text-ink-500">{time(e.at)}</p>
                  </Td>
                  <Td>
                    <p className="font-semibold break-all text-ink-900">{e.action}</p>
                    <Badge tone={OUTCOME_TONE[e.outcome]} className="mt-1">
                      {e.outcome}
                    </Badge>
                  </Td>
                  <Td className="max-w-[11rem]">
                    <p className="whitespace-nowrap text-ink-800">{e.actorRole ?? "anonymous"}</p>
                    <p className="font-mono text-xs break-all text-ink-500">{e.actorId ?? "—"}</p>
                  </Td>
                  <Td className="max-w-[11rem]">
                    {e.targetId ? (
                      <>
                        <p className="whitespace-nowrap text-ink-800">{e.targetType ?? "record"}</p>
                        <p className="font-mono text-xs break-all text-ink-500">{e.targetId}</p>
                      </>
                    ) : (
                      <span className="text-ink-500">—</span>
                    )}
                  </Td>
                  <Td className="max-w-[15rem] text-xs break-words text-ink-600">{details(e) || "—"}</Td>
                </Tr>
              ))}
            </Table>
            {cursor && (
              <div className="flex justify-center border-t border-ink-100 p-4">
                <Button size="sm" variant="outline" disabled={loadingOlder} onClick={() => void loadOlder()}>
                  {loadingOlder ? "Loading…" : "Load older events"}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
