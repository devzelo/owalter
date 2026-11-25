"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import { ArrowRight, BellOff, CalendarClock, Check, Mail, ShieldCheck } from "lucide-react";
import type { PortalNotification } from "@owalter/contracts";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { EmptyState, PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { notificationsChanged } from "@/components/portal/LiveNotificationBell";
import { api } from "@/lib/api";
import { describeNotification, notificationAge } from "@/lib/notifications";
import { apiErrorMessage, redirectIfSessionEnded } from "@/lib/use-api";

type Feed = { items: PortalNotification[]; unread: number; nextBefore: string | null };

/**
 * Notifications, live (plan §6.2): every change to the person's appointments
 * and account, newest first, kept 90 days. Opening one marks it read.
 */
export function LiveNotificationCenter({ role }: { role: "patient" | "therapist" }) {
  const { toast } = useToast();
  const [tab, setTab] = useState<"all" | "unread">("all");
  const [feed, setFeed] = useState<Feed | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [more, setMore] = useState(false);

  // A slow "All" answer arriving after "Unread" was chosen is dropped (QA F11).
  const generation = useRef(0);
  const load = useCallback(
    async (which: "all" | "unread") => {
      if (!api) return;
      const mine = ++generation.current;
      setError(null);
      try {
        const res = await api.notifications(which === "unread" ? { unread: "1" } : {});
        if (mine !== generation.current) return;
        setFeed({ items: res.notifications, unread: res.unread, nextBefore: res.nextBefore });
      } catch (err) {
        if (mine === generation.current && !redirectIfSessionEnded(err)) setError(apiErrorMessage(err));
      }
    },
    [],
  );

  useEffect(() => {
    setFeed(null);
    void load(tab);
  }, [load, tab]);

  const older = async () => {
    if (!api || !feed?.nextBefore) return;
    const mine = generation.current;
    setMore(true);
    try {
      const res = await api.notifications({ before: feed.nextBefore, ...(tab === "unread" ? { unread: "1" as const } : {}) });
      if (mine !== generation.current) return;
      setFeed({ items: [...feed.items, ...res.notifications], unread: res.unread, nextBefore: res.nextBefore });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "Couldn't load more", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setMore(false);
    }
  };

  const markRead = async (n: PortalNotification) => {
    if (!api || n.read || !feed) return;
    setFeed({ ...feed, unread: Math.max(0, feed.unread - 1), items: feed.items.map((x) => (x.id === n.id ? { ...x, read: true } : x)) });
    try {
      await api.markNotificationRead(n.id);
    } catch {
      // The line goes back to unread on the next load; nothing else depends on it.
    }
    notificationsChanged();
  };

  const markAll = async () => {
    if (!api) return;
    try {
      await api.markAllNotificationsRead();
      toast({ title: "All marked as read", tone: "success" });
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    }
    notificationsChanged();
    await load(tab);
  };

  const unread = feed?.unread ?? 0;

  return (
    <>
      <PageHeading
        title="Notifications"
        subtitle={!feed ? "Changes to your appointments and account" : unread ? `${unread} unread` : "You're all caught up"}
        crumbs={[{ label: role === "patient" ? "Patient" : "Therapist", href: `/${role}` }, { label: "Notifications" }]}
        action={
          <>
            <Button variant="glass" size="md" onClick={() => void markAll()} disabled={unread === 0}>
              <Check size={16} aria-hidden />
              Mark all read
            </Button>
            <Button href={`/${role}/settings?tab=emails`} size="md" variant={role === "patient" ? "primary" : "magenta"}>
              <Mail size={16} aria-hidden />
              Email choices
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <Card className="min-w-0">
          <div className="border-b border-ink-100 p-4">
            <Tabs
              variant="underline"
              tabs={[
                { key: "all", label: "All" },
                { key: "unread", label: "Unread", count: unread },
              ]}
              value={tab}
              onChange={(k) => setTab(k as "all" | "unread")}
            />
          </div>

          {error ? (
            <ErrorState message={error} onRetry={() => void load(tab)} />
          ) : !feed ? (
            <LoadingState label="Loading notifications…" />
          ) : feed.items.length === 0 ? (
            <EmptyState
              icon={<BellOff size={26} />}
              title={tab === "unread" ? "Nothing unread" : "Nothing here yet"}
              body="When an appointment of yours changes, or your sign-in does, it shows up in this list."
              action={
                tab === "unread" ? (
                  <Button size="md" variant={role === "patient" ? "primary" : "magenta"} onClick={() => setTab("all")}>
                    Show all
                  </Button>
                ) : undefined
              }
            />
          ) : (
            <>
              <ul className="divide-y divide-ink-100">
                {feed.items.map((n) => {
                  const line = describeNotification(n, role);
                  const Icon = line.kind === "appointment" ? CalendarClock : ShieldCheck;
                  return (
                    <li key={n.id} className={cn("flex gap-4 p-4 sm:p-5", !n.read && "bg-accent-soft/30")}>
                      <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                        <Icon size={18} aria-hidden />
                      </span>
                      <div className="min-w-0 flex-1">
                        {/* The unread dot leads the title, so a long title never leaves it alone on a line (QA V9). */}
                        <h2 className="flex items-baseline gap-2 font-display text-[0.9375rem] font-bold">
                          {!n.read && <span aria-hidden className="h-2 w-2 shrink-0 translate-y-[-0.1em] rounded-full bg-accent" />}
                          <span className="min-w-0">
                            {line.title}
                            {!n.read && <span className="sr-only"> (unread)</span>}
                          </span>
                        </h2>
                        <p className="mt-1 text-sm leading-relaxed text-ink-600">{line.body}</p>
                        <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1">
                          <span className="text-xs font-semibold whitespace-nowrap text-ink-500">{notificationAge(n.createdAt)}</span>
                          <Link
                            href={line.href}
                            onClick={() => void markRead(n)}
                            className="inline-flex min-h-8 items-center gap-1 text-xs font-bold text-accent-ink underline-offset-4 hover:underline pointer-coarse:min-h-11"
                          >
                            {line.kind === "appointment" ? "Open appointments" : "Open"}
                            <ArrowRight size={12} aria-hidden />
                          </Link>
                          {!n.read && (
                            <button
                              type="button"
                              onClick={() => void markRead(n)}
                              className="inline-flex min-h-8 items-center gap-1 text-xs font-semibold text-ink-500 transition-colors hover:text-ink-900 pointer-coarse:min-h-11"
                            >
                              <Check size={12} aria-hidden />
                              Mark as read
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
              {feed.nextBefore && (
                <div className="border-t border-ink-100 p-4 text-center">
                  <Button variant="outline" size="md" disabled={more} onClick={() => void older()}>
                    {more ? "Loading…" : "Show older notifications"}
                  </Button>
                </div>
              )}
            </>
          )}
        </Card>

        <aside className="min-w-0 space-y-5">
          <Card className="p-5">
            <h3 className="font-display text-sm font-bold">What shows up here</h3>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              {role === "therapist"
                ? "New booking requests, and patients moving or cancelling, plus changes to your sign-in and your account."
                : "Your appointments being confirmed, moved, declined or cancelled, plus changes to your sign-in."}{" "}
              Each line is kept for 90 days.
            </p>
          </Card>
          <Card className="p-5">
            <h3 className="font-display text-sm font-bold">Emails</h3>
            <p className="mt-2 text-xs leading-relaxed text-ink-600">
              Appointment emails are a short notice only, never the details. Turn them off in Settings; this list keeps
              working either way.
            </p>
            <Button href={`/${role}/settings?tab=emails`} variant="outline" size="sm" fullWidth className="mt-4">
              Email choices
            </Button>
          </Card>
        </aside>
      </div>
    </>
  );
}
