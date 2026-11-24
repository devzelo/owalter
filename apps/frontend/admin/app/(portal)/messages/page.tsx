"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Check, Inbox, Loader2, Mail, Phone, RefreshCw } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { AdminContactRequest, AdminContactRequestsQuery } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

const VIEWS: { key: string; label: string; query: AdminContactRequestsQuery }[] = [
  { key: "new", label: "New", query: { status: "new" } },
  { key: "all", label: "All", query: {} },
];

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });

/**
 * Messages from the website's contact form (plan §5.2). The practice is
 * emailed only that one is waiting; what it says is read here. Reading the
 * list and marking a message handled are both recorded in the audit log.
 */
export default function MessagesPage() {
  const { toast } = useToast();
  const [view, setView] = useState("new");
  const [requests, setRequests] = useState<AdminContactRequest[]>([]);
  const [cursor, setCursor] = useState<string | null>(null);
  const [unhandled, setUnhandled] = useState(0);
  const [loading, setLoading] = useState(Boolean(api));
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [marking, setMarking] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  const query = VIEWS.find((v) => v.key === view)?.query ?? {};

  // Each load (and each "Load older") belongs to the tab it started in: switching tabs
  // drops any answer still on its way, so "All" never lands in "New" (QA F11).
  const generation = useRef(0);
  const load = useCallback(async () => {
    if (!api) return;
    const mine = ++generation.current;
    setLoading(true);
    setLoadingOlder(false);
    try {
      const page = await api.adminContactRequests(VIEWS.find((v) => v.key === view)?.query ?? {});
      if (mine !== generation.current) return;
      setRequests(page.requests);
      setCursor(page.nextBefore);
      setUnhandled(page.unhandled);
      setError(null);
    } catch (err) {
      if (mine === generation.current) setError(failed(err));
    } finally {
      if (mine === generation.current) setLoading(false);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [view]);

  useEffect(() => {
    void load();
  }, [load]);

  const loadOlder = async () => {
    if (!api || !cursor) return;
    const mine = generation.current;
    setLoadingOlder(true);
    try {
      const page = await api.adminContactRequests({ ...query, before: cursor });
      if (mine !== generation.current) return;
      setRequests((all) => [...all, ...page.requests]);
      setCursor(page.nextBefore);
      setUnhandled(page.unhandled);
    } catch (err) {
      const message = mine === generation.current ? failed(err) : null;
      if (message) toast({ title: "Couldn't load older messages", body: message, tone: "warning" });
    } finally {
      if (mine === generation.current) setLoadingOlder(false);
    }
  };

  const markHandled = async (r: AdminContactRequest) => {
    if (!api) return;
    setMarking(r.id);
    try {
      const { request } = await api.adminMarkContactHandled(r.id);
      // In "New" it leaves the list; in "All" it stays, marked.
      setRequests((all) => (view === "new" ? all.filter((x) => x.id !== r.id) : all.map((x) => (x.id === r.id ? request : x))));
      setUnhandled((n) => Math.max(0, n - 1));
      toast({ title: "Marked as handled", body: r.name, tone: "success" });
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "Couldn't mark it handled", body: message, tone: "warning" });
    } finally {
      setMarking(null);
    }
  };

  return (
    <>
      <PageHeading
        title="Website messages"
        subtitle="Sent through the contact form on the website, newest first, and kept 400 days. Reading them is recorded in the audit log."
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={VIEWS.map((v) => ({ key: v.key, label: v.label, ...(v.key === "new" ? { count: unhandled } : {}) }))}
            value={view}
            onChange={setView}
          />
        </div>

        {!api ? (
          <p className="px-6 py-14 text-center text-sm text-ink-600">This build isn&apos;t connected to the Owalter API.</p>
        ) : loading ? (
          <p role="status" className="flex items-center justify-center gap-2 px-6 py-16 text-sm text-ink-500">
            <Loader2 size={16} className="animate-spin" aria-hidden />
            Loading messages…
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
        ) : requests.length === 0 ? (
          <EmptyState
            icon={<Inbox size={26} />}
            title={view === "new" ? "Nothing waiting" : "No messages yet"}
            body={view === "new" ? "Every message from the website has been handled." : "Messages from the website's contact form appear here."}
          />
        ) : (
          <>
            <ul className="divide-y divide-ink-100">
              {requests.map((r) => (
                <li key={r.id} className="grid gap-4 p-5 sm:p-6 lg:grid-cols-[16rem_1fr_auto] lg:gap-6">
                  <div className="min-w-0 space-y-1.5 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold text-ink-900">{r.name}</span>
                      {r.status === "new" ? <Badge tone="flame">New</Badge> : <Badge tone="mint">Handled</Badge>}
                    </div>
                    <p className="text-xs text-ink-500">{when(r.createdAt)}</p>
                    <a href={`mailto:${r.email}`} className="flex items-center gap-1.5 break-all text-accent-ink hover:underline">
                      <Mail size={14} className="shrink-0" aria-hidden />
                      {r.email}
                    </a>
                    {r.phone && (
                      <a href={`tel:${r.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-1.5 text-accent-ink hover:underline">
                        <Phone size={14} className="shrink-0" aria-hidden />
                        {r.phone}
                      </a>
                    )}
                    {r.area && <Badge>{r.area}</Badge>}
                  </div>
                  <p className="min-w-0 text-sm leading-relaxed break-words whitespace-pre-line text-ink-700">{r.message}</p>
                  <div className="flex items-start lg:justify-end">
                    {r.status === "new" ? (
                      <Button size="sm" variant="outline" disabled={marking === r.id} onClick={() => void markHandled(r)}>
                        {marking === r.id ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Check size={15} aria-hidden />}
                        Mark handled
                      </Button>
                    ) : (
                      r.handledAt && <p className="text-xs text-ink-500">Handled {when(r.handledAt)}</p>
                    )}
                  </div>
                </li>
              ))}
            </ul>
            {cursor && (
              <div className="flex justify-center border-t border-ink-100 p-4">
                <Button size="sm" variant="outline" disabled={loadingOlder} onClick={() => void loadOlder()}>
                  {loadingOlder ? "Loading…" : "Load older messages"}
                </Button>
              </div>
            )}
          </>
        )}
      </Card>
    </>
  );
}
