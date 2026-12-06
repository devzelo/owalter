"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type ReactNode,
} from "react";
import {
  Menu,
  X,
  Bell,
  Search,
  ChevronDown,
  LogOut,
  Settings,
  User,
  LifeBuoy,
  Check,
  CalendarClock,
  MessageSquare,
  Dumbbell,
  CreditCard,
  Info,
  PanelLeftClose,
  PanelLeft,
  Phone,
} from "lucide-react";
import { Logo, LogoMark } from "@owalter/ui/brand/Logo";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { Dropdown, MenuItem, MenuDivider } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import type { Notification } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { ComingSoon } from "./ComingSoon";
import { LiveNotificationBell } from "./LiveNotificationBell";
import { useUnreadMessages } from "@/lib/use-unread-messages";
import { BRAND, telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

export type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  badge?: number;
  /** Label in the phone tab bar, where there's room for one short word. */
  short?: string;
};

export type NavGroup = { title?: string; items: NavItem[] };

const KIND_ICON = {
  appointment: CalendarClock,
  message: MessageSquare,
  program: Dumbbell,
  billing: CreditCard,
  system: Info,
};

const KIND_TONE = {
  appointment: "bg-blue-50 text-blue-600",
  message: "bg-accent-soft text-accent-ink",
  program: "bg-violet-50 text-violet-600",
  billing: "bg-mint-50 text-mint-600",
  system: "bg-ink-100 text-ink-500",
};

/**
 * Screens connected to real data. In live mode every other portal screen is
 * replaced by "coming soon" and dropped from the menus, so a signed-in person
 * never meets a sample record or a pretend action. Add a path here when its
 * screen is wired to the API.
 */
export const LIVE_SCREENS = new Set([
  "/patient",
  "/patient/appointments",
  "/patient/find-therapist",
  "/patient/exercises",
  "/patient/messages",
  "/patient/notifications",
  "/patient/profile",
  "/patient/programs",
  "/patient/settings",
  "/therapist",
  "/therapist/appointments",
  "/therapist/calendar",
  "/therapist/exercises",
  "/therapist/messages",
  "/therapist/notifications",
  "/therapist/patients",
  "/therapist/programs",
  "/therapist/profile",
  "/therapist/settings",
]);

export const isLiveScreen = (path: string) => LIVE_SCREENS.has(path.replace(/\/$/, ""));

export function AppShell({
  children,
  groups,
  role,
  user,
  notifications,
  accent,
  mode = "demo",
  onSignOut,
  notice,
}: {
  children: ReactNode;
  groups: NavGroup[];
  role: "patient" | "therapist";
  user: { name: string; subtitle: string };
  notifications: Notification[];
  accent: "flame" | "magenta";
  /** `live` = signed in through the API; `demo` = the sample-data prototype. */
  mode?: "demo" | "live";
  /** Live mode: ends the session. Without it, "Logout" just links to /login. */
  onSignOut?: () => void;
  /** Shown above the page: e.g. an account awaiting approval. */
  notice?: ReactNode;
}) {
  const practice = usePractice();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);
  const [seen, setSeen] = useState<string[]>([]);

  useEffect(() => setMobileOpen(false), [pathname]);

  // The phone menu is a dialog (QA F15): focus goes to its close button and back to Menu
  // afterwards; Esc closes it; Tab stays inside while it's open.
  const drawer = useRef<HTMLElement>(null);
  const drawerClose = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!mobileOpen) return;
    const opener = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const frame = requestAnimationFrame(() => drawerClose.current?.focus());
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setMobileOpen(false);
        return;
      }
      if (e.key !== "Tab" || !drawer.current) return;
      const items = [...drawer.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])")];
      const first = items[0];
      const last = items[items.length - 1];
      if (!first || !last) return;
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
      if (opener && document.contains(opener)) opener.focus({ preventScroll: true });
    };
  }, [mobileOpen]);

  const live = mode === "live";
  const navGroups = live
    ? groups
        .map((g) => ({ ...g, items: g.items.filter((i) => isLiveScreen(i.href)) }))
        .filter((g) => g.items.length > 0)
    : groups;
  const comingSoon = live && !isLiveScreen(pathname)
    ? groups.flatMap((g) => g.items).find((i) => pathname.startsWith(i.href) && i.href !== `/${role}`)?.label ?? "This page"
    : null;
  const unread = notifications.filter((n) => n.unread && !seen.includes(n.id));
  // Live, only Messages has a badge, and its count is real (plan §6.4); the demo keeps its sample badges.
  const unreadMessages = useUnreadMessages(live);
  const badgeOf = (item: NavItem) => (live ? (item.href === `/${role}/messages` ? unreadMessages : 0) : (item.badge ?? 0));
  // The portal's accent (flame or magenta) comes from data-accent (docs/plan §4.2).
  const accentBg = "bg-accent";
  const accentSoft = "bg-accent-soft text-accent-ink";

  // Dialogs render outside the shell, so <html> carries the accent too.
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.accent = accent;
    return () => {
      delete root.dataset.accent;
    };
  }, [accent]);

  /** Phones: the first four screens as tabs, then "More" for the rest. */
  const tabs = navGroups.flatMap((g) => g.items).slice(0, 4);

  const sidebar = (
    <div className="flex h-full flex-col">
      {/* Brand */}
      <div
        className={cn(
          "flex h-18 shrink-0 items-center border-b border-ink-100",
          collapsed ? "justify-center px-2" : "px-5",
        )}
      >
        <Link href="/" aria-label={`${BRAND} home`}>
          {collapsed ? (
            /* The mark is ~1.85:1, so the collapsed 76px rail caps it at h-7. */
            <LogoMark className="h-7 w-auto" idSuffix="-side-c" />
          ) : (
            <Logo markClassName="h-10" idSuffix="-side" />
          )}
        </Link>
      </div>

      {/* Nav */}
      <nav className="scroll-slim flex-1 overflow-y-auto px-3 py-5">
        {navGroups.map((group, gi) => (
          <div key={gi} className={gi > 0 ? "mt-6" : ""}>
            {group.title && !collapsed && (
              // The public eyebrow, quieter: caps after a short rule.
              <p className="mb-2 flex items-center gap-2.5 px-3 text-[0.6875rem] font-bold tracking-[0.14em] text-ink-500 uppercase">
                <span aria-hidden className="h-px w-4 bg-ink-300" />
                {group.title}
              </p>
            )}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active =
                  item.href === `/${role}`
                    ? pathname === item.href
                    : pathname.startsWith(item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={collapsed ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "group relative flex items-center gap-3 rounded-full py-2.5 text-sm font-semibold transition-colors duration-200",
                        collapsed ? "justify-center px-2" : "px-3.5",
                        active
                          ? accentSoft
                          : "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
                      )}
                    >
                      <item.icon size={18} className={cn("shrink-0", active && "text-accent")} />
                      {!collapsed && <span className="flex-1 truncate">{item.label}</span>}
                      {!collapsed && badgeOf(item) ? (
                        <span
                          className={cn(
                            "flex h-5 min-w-5 items-center justify-center rounded-full px-1.5 text-[0.6875rem] font-bold text-white",
                            accentBg,
                          )}
                        >
                          {badgeOf(item)}
                        </span>
                      ) : null}
                      {collapsed && badgeOf(item) ? (
                        <span
                          className={cn(
                            "absolute top-1.5 right-1.5 h-2 w-2 rounded-full ring-2 ring-white",
                            accentBg,
                          )}
                        />
                      ) : null}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Patients: the practice's phone, always true and always useful. Outside the nav: it isn't a screen. */}
      {!collapsed && role === "patient" && (
        <div className="shrink-0 px-3 pb-3">
          <div className="relative isolate overflow-hidden rounded-2xl bg-blue-950 p-4 text-white">
            <svg aria-hidden viewBox="0 0 200 200" className="pointer-events-none absolute -top-16 -right-16 -z-10 h-44 w-44">
              {[96, 72, 48].map((r, i) => (
                <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="white" strokeOpacity={0.06 + i * 0.03} />
              ))}
            </svg>
            <p className="font-display text-[0.9375rem] leading-snug">
              <span className="font-light">Questions about</span> <span className="font-bold">your care?</span>
            </p>
            <p className="mt-1 text-xs leading-relaxed text-blue-100">
              Call the practice, {practice.hoursShort}.
            </p>
            <a
              href={telHref(practice.phone)}
              className="mt-3 flex min-h-10 items-center justify-center gap-2 rounded-full border border-white/25 bg-white/10 px-3 text-[0.8125rem] font-semibold text-white transition-colors hover:border-white/50 hover:bg-white/20"
            >
              <Phone size={14} aria-hidden />
              {practice.phone}
            </a>
          </div>
        </div>
      )}

      {/* Logout */}
      <div className="shrink-0 border-t border-ink-100 p-3">
        {onSignOut ? (
          <button
            type="button"
            onClick={onSignOut}
            title={collapsed ? "Logout" : undefined}
            aria-label={collapsed ? "Logout" : undefined}
            className={cn(
              "flex w-full items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-ink-500 transition-colors hover:bg-rose-50 hover:text-rose-600",
              collapsed ? "justify-center px-2" : "px-3",
            )}
          >
            <LogOut size={18} className="shrink-0" />
            {!collapsed && "Logout"}
          </button>
        ) : (
          <Link
            href="/login"
            title={collapsed ? "Logout" : undefined}
            className={cn(
              "flex items-center gap-3 rounded-xl py-2.5 text-sm font-semibold text-ink-500 transition-colors hover:bg-rose-50 hover:text-rose-600",
              collapsed ? "justify-center px-2" : "px-3",
            )}
          >
            <LogOut size={18} className="shrink-0" />
            {!collapsed && "Logout"}
          </Link>
        )}
      </div>
    </div>
  );

  return (
    <div data-accent={accent} className="flex min-h-dvh bg-cream-50">
      {/* ---------------------------- Desktop rail --------------------------- */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden shrink-0 border-r border-ink-100 bg-white transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:block",
          collapsed ? "w-[4.75rem]" : "w-[16.5rem]",
        )}
      >
        {sidebar}
      </aside>

      {/* ---------------------------- Mobile drawer -------------------------- */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden">
          <div
            aria-hidden
            onClick={() => setMobileOpen(false)}
            className="absolute inset-0 animate-[var(--animate-fade-in)] bg-ink-900/50 backdrop-blur-[2px]"
          />
          <aside
            ref={drawer}
            role="dialog"
            aria-modal="true"
            aria-label="Menu"
            className="relative h-full w-[17rem] animate-[var(--animate-slide-down)] bg-white shadow-2xl"
          >
            <button
              ref={drawerClose}
              onClick={() => setMobileOpen(false)}
              aria-label="Close menu"
              className="absolute top-5 right-4 z-10 rounded-lg p-2 text-ink-400 hover:bg-ink-100"
            >
              <X size={18} />
            </button>
            {sidebar}
          </aside>
        </div>
      )}

      {/* -------------------------------- Main ------------------------------- */}
      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[padding] duration-300 ease-[var(--ease-out-soft)]",
          collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[16.5rem]",
        )}
      >
        {/* Topbar */}
        <header className="sticky top-0 z-30 flex h-18 shrink-0 items-center gap-3 border-b border-ink-100 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-600 hover:bg-ink-100 lg:hidden"
          >
            <Menu size={20} />
          </button>

          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 lg:flex"
          >
            {collapsed ? <PanelLeft size={19} /> : <PanelLeftClose size={19} />}
          </button>

          {/* Search: demo only until it searches real records */}
          {mode === "demo" && (
            <div className="hidden min-w-0 flex-1 md:block">
              <div className="group flex h-10 max-w-md items-center gap-2.5 rounded-xl border border-ink-200 bg-ink-50/70 px-3.5 transition-all focus-within:border-accent-line focus-within:bg-white focus-within:ring-4 focus-within:ring-accent/10">
                <Search size={16} className="shrink-0 text-ink-400" />
                <input
                  type="search"
                  placeholder={
                    role === "patient"
                      ? "Search therapists, exercises, messages…"
                      : "Search patients, sessions, programs…"
                  }
                  className="h-full w-full bg-transparent text-sm text-ink-900 outline-none placeholder:text-ink-400 [&::-webkit-search-cancel-button]:appearance-none"
                />
                <kbd className="hidden shrink-0 rounded-md border border-ink-200 bg-white px-1.5 py-0.5 text-[0.6875rem] font-semibold text-ink-400 lg:block">
                  ⌘K
                </kbd>
              </div>
            </div>
          )}

          <div className="ml-auto flex items-center gap-1.5">
            {mode === "demo" && (
              <button
                aria-label="Search"
                className="flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-500 hover:bg-ink-100 md:hidden"
              >
                <Search size={19} />
              </button>
            )}

            {/* Live, the bell reads the real feed (plan §6.2) */}
            {live && <LiveNotificationBell role={role} />}
            {!live && (
            <Dropdown
              panelClassName="w-[21rem] sm:w-[24rem] p-0 overflow-hidden"
              trigger={
                <button
                  aria-label={`Notifications, ${unread.length} unread`}
                  className="relative flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900"
                >
                  <Bell size={19} />
                  {unread.length > 0 && (
                    <span
                      className={cn(
                        "absolute top-1.5 right-1.5 flex h-4 min-w-4 items-center justify-center rounded-full px-1 text-[0.6875rem] font-bold text-white ring-2 ring-white",
                        accentBg,
                      )}
                    >
                      {unread.length}
                    </span>
                  )}
                </button>
              }
            >
              {(close) => (
                <>
                  <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      <h3 className="text-sm font-bold">Notifications</h3>
                      {unread.length > 0 && (
                        <Badge tone={accent === "flame" ? "flame" : "magenta"}>
                          {unread.length} new
                        </Badge>
                      )}
                    </div>
                    <button
                      onClick={() => setSeen(notifications.map((n) => n.id))}
                      className="flex items-center gap-1 text-[0.6875rem] font-bold text-ink-500 transition-colors hover:text-accent-ink"
                    >
                      <Check size={12} />
                      Mark all read
                    </button>
                  </div>

                  <div className="scroll-slim max-h-[24rem] overflow-y-auto">
                    {notifications.slice(0, 6).map((n) => {
                      const Icon = KIND_ICON[n.kind];
                      const isUnread = n.unread && !seen.includes(n.id);
                      return (
                        <Link
                          key={n.id}
                          href={n.href ?? "#"}
                          onClick={close}
                          className={cn(
                            "flex gap-3 border-b border-ink-100 px-4 py-3.5 transition-colors last:border-0 hover:bg-ink-50",
                            isUnread && "bg-accent-soft/40",
                          )}
                        >
                          <span
                            className={cn(
                              "flex h-9 w-9 shrink-0 items-center justify-center rounded-xl",
                              KIND_TONE[n.kind],
                            )}
                          >
                            <Icon size={16} />
                          </span>
                          <div className="min-w-0 flex-1">
                            <p className="flex items-center gap-1.5 text-[0.8125rem] leading-snug font-bold text-ink-900">
                              <span className="truncate">{n.title}</span>
                              {isUnread && (
                                <span
                                  className={cn(
                                    "h-1.5 w-1.5 shrink-0 rounded-full",
                                    accentBg,
                                  )}
                                />
                              )}
                            </p>
                            <p className="mt-0.5 line-clamp-2 text-xs leading-relaxed text-ink-500">
                              {n.body}
                            </p>
                            <p className="mt-1 text-[0.6875rem] font-semibold text-ink-400">
                              {n.time}
                            </p>
                          </div>
                        </Link>
                      );
                    })}
                  </div>

                  <div className="border-t border-ink-100 p-2">
                    <Button
                      href={`/${role}/notifications`}
                      variant="ghost"
                      size="sm"
                      fullWidth
                      onClick={close}
                    >
                      View all notifications
                    </Button>
                  </div>
                </>
              )}
            </Dropdown>
            )}

            {/* Profile */}
            <Dropdown
              panelClassName="w-64"
              trigger={
                <button className="ml-1 flex items-center gap-2.5 rounded-xl p-1 pr-2 transition-colors hover:bg-ink-100">
                  <Avatar name={user.name} size="sm" status={live ? undefined : "online"} />
                  <span className="hidden text-left sm:block">
                    <span className="block max-w-[9rem] truncate text-[0.8125rem] leading-tight font-bold text-ink-900">
                      {user.name}
                    </span>
                    <span className="block max-w-[9rem] truncate text-[0.6875rem] text-ink-500">
                      {user.subtitle}
                    </span>
                  </span>
                  <ChevronDown size={15} className="hidden shrink-0 text-ink-400 sm:block" />
                </button>
              }
            >
              {(close) => (
                <>
                  <div className="flex items-center gap-3 px-3 py-3">
                    <Avatar name={user.name} size="md" />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-bold">{user.name}</p>
                      <p className="truncate text-xs text-ink-500">{user.subtitle}</p>
                    </div>
                  </div>
                  <MenuDivider />
                  {(!live || isLiveScreen(`/${role}/profile`)) && (
                    <MenuItem icon={<User size={16} />} href={`/${role}/profile`} onClick={close}>
                      My profile
                    </MenuItem>
                  )}
                  {(!live || isLiveScreen(`/${role}/settings`)) && (
                    <MenuItem icon={<Settings size={16} />} href={`/${role}/settings`} onClick={close}>
                      Settings
                    </MenuItem>
                  )}
                  <MenuItem
                    icon={<Bell size={16} />}
                    href={`/${role}/notifications`}
                    onClick={close}
                    meta={!live && unread.length ? String(unread.length) : undefined}
                  >
                    Notifications
                  </MenuItem>
                  <MenuItem icon={<LifeBuoy size={16} />} href="/contact" onClick={close}>
                    Help &amp; support
                  </MenuItem>
                  <MenuDivider />
                  <MenuItem
                    icon={<LogOut size={16} />}
                    href={onSignOut ? undefined : "/login"}
                    tone="danger"
                    onClick={() => {
                      close();
                      onSignOut?.();
                    }}
                  >
                    Logout
                  </MenuItem>
                </>
              )}
            </Dropdown>
          </div>
        </header>

        {/* Page body */}
        {/* Bottom padding on phones keeps content clear of the tab bar. */}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 p-4 pb-28 sm:p-6 sm:pb-28 lg:p-8">
          <div className="mx-auto max-w-[86rem] animate-[var(--animate-fade-in)]">
            {notice}
            {/* Keeps sample data unmistakably separate from real records */}
            {!live && (
              <div className="mb-5 flex items-start gap-3 rounded-2xl border border-blue-100 bg-blue-50 px-4 py-3">
                <Info size={16} className="mt-0.5 shrink-0 text-blue-600" />
                <p className="text-xs leading-relaxed text-blue-900">
                  <span className="font-bold">Demonstration data.</span> This portal
                  runs on sample patients, sessions and figures so every screen can
                  be explored without an account. It is not connected to a backend,
                  and none of the records here are real.
                </p>
              </div>
            )}
            {/* Live mode never renders an unbuilt screen, so its sample code can't run */}
            {comingSoon ? <ComingSoon feature={comingSoon} role={role} /> : children}
          </div>
        </main>
      </div>

      {/* ------------------------- Phones: bottom tab bar ------------------------- */}
      <nav
        aria-label="Portal sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {tabs.map((item) => {
            const active = item.href === `/${role}` ? pathname === item.href : pathname.startsWith(item.href);
            return (
              <li key={item.href}>
                <Link
                  href={item.href}
                  aria-current={active ? "page" : undefined}
                  className={cn(
                    "flex min-h-16 flex-col items-center justify-center gap-1 px-1 text-[0.6875rem] font-semibold transition-colors focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500",
                    active ? "text-accent-ink" : "text-ink-600 hover:text-ink-900",
                  )}
                >
                  <span className={cn("flex h-8 w-12 items-center justify-center rounded-full transition-colors duration-200", active && "bg-accent-soft")}>
                    <item.icon size={19} />
                  </span>
                  <span className="max-w-full truncate">{item.short ?? item.label}</span>
                </Link>
              </li>
            );
          })}
          <li>
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              className="flex min-h-16 w-full flex-col items-center justify-center gap-1 px-1 text-[0.6875rem] font-semibold text-ink-600 transition-colors hover:text-ink-900 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-blue-500"
            >
              <span className="flex h-8 w-12 items-center justify-center rounded-full">
                <Menu size={19} />
              </span>
              More
            </button>
          </li>
        </ul>
      </nav>
    </div>
  );
}
