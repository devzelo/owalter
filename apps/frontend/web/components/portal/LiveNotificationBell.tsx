"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Bell, CalendarClock, Check, ShieldCheck } from "lucide-react";
import { Badge } from "@owalter/ui/components/Badge";
import { Dropdown } from "@owalter/ui/components/Bits";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { describeNotification, notificationAge } from "@/lib/notifications";
import { useApi } from "@/lib/use-api";

const CHANGED = "owalter:notifications";

/** Tells the bell to count again, e.g. after notifications are marked read on the page. */
export const notificationsChanged = () => window.dispatchEvent(new Event(CHANGED));

/** How often the bell counts unread notifications while the tab is in view. */
const POLL_MS = 60_000;

/**
 * The header bell, live (plan §6.2). It polls only the unread count, a bare
 * number; the latest notifications load when it's opened.
 */
export function LiveNotificationBell({ role }: { role: "patient" | "therapist" }) {
  const pathname = usePathname();
  const [unread, setUnread] = useState(0);

  const count = useCallback(async () => {
    if (!api) return;
    try {
      setUnread((await api.notificationsUnread()).unread);
    } catch {
      // A missed count is harmless: the next one catches up, and the portal gate handles an ended session.
    }
  }, []);

  useEffect(() => {
    const onVisible = () => {
      if (document.visibilityState === "visible") void count();
    };
    const timer = window.setInterval(onVisible, POLL_MS);
    document.addEventListener("visibilitychange", onVisible);
    window.addEventListener(CHANGED, onVisible);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
      window.removeEventListener(CHANGED, onVisible);
    };
  }, [count]);

  // On every screen change too: acting on an appointment usually means the other side was told.
  useEffect(() => {
    void count();
  }, [count, pathname]);

  return (
    <Dropdown
      panelClassName="w-[21rem] sm:w-[24rem] p-0 overflow-hidden"
      trigger={
        <button
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
          className="relative flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900"
        >
          <Bell size={19} />
          {unread > 0 && (
            <span className="absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-accent px-1 text-[0.6875rem] font-bold text-white ring-2 ring-white">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </button>
      }
    >
      {(close) => <BellPanel role={role} close={close} onChange={() => void count()} />}
    </Dropdown>
  );
}

/** Mounted only while the bell is open, so the list loads then and not before. */
function BellPanel({ role, close, onChange }: { role: "patient" | "therapist"; close: () => void; onChange: () => void }) {
  const feed = useApi(api?.notifications ?? null);
  const latest = feed.data?.notifications.slice(0, 6) ?? [];
  const unread = feed.data?.unread ?? 0;

  const markAll = async () => {
    if (!api) return;
    try {
      await api.markAllNotificationsRead();
    } finally {
      await feed.refresh();
      onChange();
    }
  };

  return (
    <>
      <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3.5">
        <div className="flex items-center gap-2">
          <h3 className="font-display text-sm font-bold">Notifications</h3>
          {unread > 0 && <Badge tone={role === "patient" ? "flame" : "magenta"}>{unread} new</Badge>}
        </div>
        {unread > 0 && (
          <button
            type="button"
            onClick={() => void markAll()}
            className="flex min-h-9 items-center gap-1 text-[0.6875rem] font-bold text-ink-500 transition-colors hover:text-accent-ink"
          >
            <Check size={12} aria-hidden />
            Mark all read
          </button>
        )}
      </div>

      <div className="scroll-slim max-h-[24rem] overflow-y-auto">
        {feed.loading && !feed.data ? (
          <LoadingState label="Loading notifications…" />
        ) : feed.error ? (
          <ErrorState message={feed.error} onRetry={() => void feed.refresh()} />
        ) : latest.length === 0 ? (
          <p className="px-4 py-10 text-center text-sm text-ink-500">Nothing yet. Changes to your appointments and account show up here.</p>
        ) : (
          latest.map((n) => {
            const line = describeNotification(n, role);
            const Icon = line.kind === "appointment" ? CalendarClock : ShieldCheck;
            return (
              <Link
                key={n.id}
                href={line.href}
                onClick={() => {
                  if (!n.read && api) void api.markNotificationRead(n.id).then(onChange, () => undefined);
                  close();
                }}
                className={cn(
                  "flex gap-3 border-b border-ink-100 px-4 py-3.5 transition-colors last:border-0 hover:bg-ink-50",
                  !n.read && "bg-accent-soft/40",
                )}
              >
                <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent-soft text-accent">
                  <Icon size={16} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="flex items-center gap-1.5 text-[0.8125rem] leading-snug font-bold text-ink-900">
                    <span className="truncate">{line.title}</span>
                    {!n.read && (
                      <>
                        <span aria-hidden className="h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                        <span className="sr-only">(unread)</span>
                      </>
                    )}
                  </span>
                  <span className="mt-0.5 line-clamp-2 block text-xs leading-relaxed text-ink-500">{line.body}</span>
                  <span className="mt-1 block text-[0.6875rem] font-semibold text-ink-500">{notificationAge(n.createdAt)}</span>
                </span>
              </Link>
            );
          })
        )}
      </div>

      <div className="border-t border-ink-100 p-2">
        {/* A plain link: Button drops onClick when it has an href, and the panel must close. */}
        <Link
          href={`/${role}/notifications`}
          onClick={close}
          className="flex min-h-10 items-center justify-center rounded-full text-[0.8125rem] font-semibold text-ink-600 transition-colors hover:bg-ink-100 hover:text-ink-900"
        >
          View all notifications
        </Link>
      </div>
    </>
  );
}
