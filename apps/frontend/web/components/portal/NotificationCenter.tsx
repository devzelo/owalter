"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import {
  Bell,
  CalendarClock,
  MessageSquare,
  Dumbbell,
  CreditCard,
  Info,
  Check,
  Trash2,
  BellOff,
  Settings,
  ArrowRight,
} from "lucide-react";
import { Card } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { PageHeading, Tabs, EmptyState, Dropdown, MenuItem } from "@owalter/ui/components/Bits";
import { useToast } from "@owalter/ui/components/Toast";
import type { Notification } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";

const KIND_ICON = {
  appointment: CalendarClock,
  message: MessageSquare,
  program: Dumbbell,
  billing: CreditCard,
  system: Info,
};

const KIND_TONE: Record<string, string> = {
  appointment: "bg-blue-50 text-blue-600",
  message: "bg-accent-soft text-accent-ink",
  program: "bg-violet-50 text-violet-600",
  billing: "bg-mint-50 text-mint-600",
  system: "bg-ink-100 text-ink-500",
};

const KIND_LABEL = {
  appointment: "Appointments",
  message: "Messages",
  program: "Programs",
  billing: "Billing",
  system: "System",
};

export function NotificationCenter({
  notifications,
  role,
  accent,
}: {
  notifications: Notification[];
  role: "patient" | "therapist";
  accent: "flame" | "magenta";
}) {
  const { toast } = useToast();
  const [tab, setTab] = useState("all");
  const [read, setRead] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);

  const live = notifications.filter((n) => !removed.includes(n.id));
  const unreadIds = live.filter((n) => n.unread && !read.includes(n.id)).map((n) => n.id);

  const filtered = useMemo(() => {
    if (tab === "all") return live;
    if (tab === "unread") return live.filter((n) => unreadIds.includes(n.id));
    return live.filter((n) => n.kind === tab);
  }, [tab, live, unreadIds]);

  const kinds = useMemo(() => {
    const set = new Map<string, number>();
    live.forEach((n) => set.set(n.kind, (set.get(n.kind) ?? 0) + 1));
    return [...set.entries()];
  }, [live]);

  const accentBg = accent === "flame" ? "bg-accent" : "bg-magenta-500";

  return (
    <>
      <PageHeading
        title="Notifications"
        subtitle={
          unreadIds.length
            ? `${unreadIds.length} unread · everything from your care team`
            : "You're all caught up"
        }
        crumbs={[
          { label: role === "patient" ? "Patient" : "Therapist", href: `/${role}` },
          { label: "Notifications" },
        ]}
        action={
          <>
            <Button
              variant="outline"
              size="md"
              onClick={() => {
                setRead(live.map((n) => n.id));
                toast({ title: "All marked as read", tone: "success" });
              }}
              disabled={unreadIds.length === 0}
            >
              <Check size={16} />
              Mark all read
            </Button>
            <Button href={`/${role}/settings`} size="md" variant={accent === "flame" ? "primary" : "magenta"}>
              <Settings size={16} />
              Preferences
            </Button>
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1fr_17rem]">
        <div className="min-w-0">
          <Card>
            <div className="border-b border-ink-100 p-4">
              <Tabs
                variant="underline"
                tabs={[
                  { key: "all", label: "All", count: live.length },
                  { key: "unread", label: "Unread", count: unreadIds.length },
                  ...kinds.map(([k, c]) => ({
                    key: k,
                    label: KIND_LABEL[k as keyof typeof KIND_LABEL],
                    count: c,
                  })),
                ]}
                value={tab}
                onChange={setTab}
              />
            </div>

            {filtered.length === 0 ? (
              <EmptyState
                icon={<BellOff size={26} />}
                title={tab === "unread" ? "Nothing unread" : "No notifications here"}
                body="When something needs your attention it will show up in this list."
                action={
                  tab !== "all" ? (
                    <Button size="md" onClick={() => setTab("all")}>
                      Show all
                    </Button>
                  ) : undefined
                }
              />
            ) : (
              <div className="divide-y divide-ink-100">
                {filtered.map((n) => {
                  const Icon = KIND_ICON[n.kind];
                  const isUnread = unreadIds.includes(n.id);
                  return (
                    <div
                      key={n.id}
                      className={cn(
                        "group flex gap-4 p-4 transition-colors hover:bg-ink-50/70 sm:p-5",
                        isUnread && "bg-accent-soft/30",
                      )}
                    >
                      <span
                        className={cn(
                          "flex h-11 w-11 shrink-0 items-center justify-center rounded-xl",
                          KIND_TONE[n.kind],
                        )}
                      >
                        <Icon size={18} />
                      </span>

                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-[0.9375rem] font-bold">{n.title}</h2>
                          {isUnread && (
                            <span
                              className={cn("h-2 w-2 shrink-0 rounded-full", accentBg)}
                            />
                          )}
                          <Badge tone="neutral" className="ml-auto sm:ml-0">
                            {KIND_LABEL[n.kind]}
                          </Badge>
                        </div>
                        <p className="mt-1 text-sm leading-relaxed text-ink-500">{n.body}</p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-3">
                          <span className="text-[0.6875rem] font-semibold text-ink-400">
                            {n.time}
                          </span>
                          {n.href && (
                            <Link
                              href={n.href}
                              onClick={() => setRead((r) => [...r, n.id])}
                              className="inline-flex items-center gap-1 text-[0.6875rem] font-bold text-accent-ink transition-colors hover:text-accent-ink pointer-coarse:-my-3 pointer-coarse:py-3"
                            >
                              View
                              <ArrowRight size={11} />
                            </Link>
                          )}
                        </div>
                      </div>

                      <Dropdown
                        trigger={
                          <button
                            aria-label="Notification actions"
                            className="h-9 w-9 shrink-0 rounded-lg text-ink-400 opacity-0 transition-all group-hover:opacity-100 hover:bg-ink-100 hover:text-ink-800 focus:opacity-100"
                          >
                            ⋯
                          </button>
                        }
                      >
                        {(close) => (
                          <>
                            <MenuItem
                              icon={<Check size={15} />}
                              onClick={() => {
                                setRead((r) =>
                                  isUnread ? [...r, n.id] : r.filter((x) => x !== n.id),
                                );
                                close();
                              }}
                            >
                              Mark as {isUnread ? "read" : "unread"}
                            </MenuItem>
                            <MenuItem
                              icon={<Trash2 size={15} />}
                              tone="danger"
                              onClick={() => {
                                setRemoved((r) => [...r, n.id]);
                                close();
                                toast({ title: "Notification removed", tone: "info" });
                              }}
                            >
                              Remove
                            </MenuItem>
                          </>
                        )}
                      </Dropdown>
                    </div>
                  );
                })}
              </div>
            )}
          </Card>
        </div>

        {/* Rail */}
        <aside className="min-w-0 space-y-5">
          <Card className="p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold">
              <Bell size={15} className="text-accent" />
              Summary
            </h3>
            <div className="mt-4 space-y-3">
              {kinds.map(([k, c]) => {
                const Icon = KIND_ICON[k as keyof typeof KIND_ICON];
                return (
                  <button
                    key={k}
                    onClick={() => setTab(k)}
                    className="flex w-full items-center gap-3 rounded-xl p-2 transition-colors hover:bg-ink-50"
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        KIND_TONE[k],
                      )}
                    >
                      <Icon size={14} />
                    </span>
                    <span className="flex-1 text-left text-[0.8125rem] font-semibold text-ink-700">
                      {KIND_LABEL[k as keyof typeof KIND_LABEL]}
                    </span>
                    <span className="text-[0.8125rem] font-bold text-ink-900">{c}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          <Card className="p-5">
            <h3 className="text-sm font-bold">Quiet hours</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
              Push notifications are paused between 21:00 and 06:30. Urgent session
              changes still come through.
            </p>
            <Button
              href={`/${role}/settings`}
              variant="outline"
              size="sm"
              fullWidth
              className="mt-4"
            >
              Change schedule
            </Button>
          </Card>
        </aside>
      </div>
    </>
  );
}
