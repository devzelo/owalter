"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ComponentType, type ReactNode } from "react";
import {
  CalendarClock,
  CalendarDays,
  Dumbbell,
  Globe,
  Inbox,
  LayoutDashboard,
  LogOut,
  Menu,
  PanelLeft,
  PanelLeftClose,
  ScrollText,
  ShieldCheck,
  Users,
  X,
} from "lucide-react";
import { Logo, LogoMark } from "@owalter/ui/brand/Logo";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge } from "@owalter/ui/components/Badge";
import { cn } from "@owalter/ui/lib/utils";
import { useAdminSession } from "@/components/AdminGate";
import { MODULES } from "@/components/Modules";
import { BRAND } from "@owalter/contracts";

type NavItem = {
  label: string;
  href: string;
  icon: ComponentType<{ size?: number | string; className?: string }>;
  /** Label in the phone tab bar, where there's room for one short word. */
  short?: string;
};

type NavGroup = { title?: string; items: NavItem[] };

/** The website's built screens, each with its own place in the menu. */
const WEBSITE_ITEMS: NavItem[] = MODULES.filter((m) => m.website && m.href).map((m) => ({
  label: m.title,
  href: m.href!,
  icon: m.icon,
}));

const GROUPS: NavGroup[] = [
  { items: [{ label: "Overview", short: "Home", href: "/", icon: LayoutDashboard }] },
  {
    title: "Practice",
    items: [
      { label: "Users", href: "/users", icon: Users },
      { label: "Appointments", short: "Sessions", href: "/appointments", icon: CalendarDays },
      { label: "Messages", href: "/messages", icon: Inbox },
      { label: "Exercises", href: "/exercises", icon: Dumbbell },
      { label: "Visit types", href: "/visit-types", icon: CalendarClock },
    ],
  },
  { title: "Website", items: [{ label: "All content", href: "/website", icon: Globe }, ...WEBSITE_ITEMS] },
  {
    title: "Administration",
    items: [
      { label: "Team", href: "/team", icon: ShieldCheck },
      { label: "Audit log", href: "/audit", icon: ScrollText },
    ],
  },
];

/** Phones: the first four screens as tabs, then "More" for the rest. */
const TABS = GROUPS.flatMap((g) => g.items).slice(0, 4);

/** A section's own pages count too (the blog's editor is /blog/edit). */
const isActive = (pathname: string, href: string) =>
  href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);

/** Sidebar, top bar and phone tab bar around every signed-in admin page (as in the patient and therapist portals). */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAdminSession();
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => setMobileOpen(false), [pathname]);

  // The phone menu is a dialog: focus goes to its close button and back to the opener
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

  // The drawer always shows the full menu, whatever the desktop rail's width.
  const sidebar = (narrow: boolean) => (
    <div className="flex h-full flex-col">
      <div className={cn("flex h-18 shrink-0 items-center border-b border-ink-100", narrow ? "justify-center px-2" : "px-5")}>
        <Link href="/" aria-label={`${BRAND} admin home`}>
          {narrow ? (
            <LogoMark className="h-7 w-auto" idSuffix="-admin-side-c" />
          ) : (
            <Logo markClassName="h-10" idSuffix="-admin-side" />
          )}
        </Link>
      </div>

      <nav aria-label="Admin" className="scroll-slim flex-1 overflow-y-auto px-3 py-5">
        {GROUPS.map((group, gi) => (
          <div key={gi} className={gi > 0 ? "mt-5" : ""}>
            {group.title &&
              (narrow ? (
                <span aria-hidden className="mx-auto mb-2 block h-px w-6 bg-ink-200" />
              ) : (
                <p className="mb-2 flex items-center gap-2.5 px-3 text-[0.6875rem] font-bold tracking-[0.14em] text-ink-500 uppercase">
                  <span aria-hidden className="h-px w-4 bg-ink-300" />
                  {group.title}
                </p>
              ))}
            <ul className="space-y-1">
              {group.items.map((item) => {
                const active = isActive(pathname, item.href);
                return (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      title={narrow ? item.label : undefined}
                      aria-label={narrow ? item.label : undefined}
                      aria-current={active ? "page" : undefined}
                      className={cn(
                        "flex min-h-10 items-center gap-3 rounded-full text-sm font-semibold transition-colors duration-200 pointer-coarse:min-h-11",
                        narrow ? "justify-center px-2" : "px-3.5",
                        active ? "bg-accent-soft text-accent-ink" : "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
                      )}
                    >
                      <item.icon size={18} className={cn("shrink-0", active && "text-accent")} />
                      {!narrow && <span className="flex-1 truncate">{item.label}</span>}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {user && signOut && (
        <div className="shrink-0 border-t border-ink-100 p-3">
          <button
            type="button"
            onClick={() => void signOut()}
            title={narrow ? "Sign out" : undefined}
            aria-label={`Sign out ${user.name}`}
            className={cn(
              "flex min-h-11 w-full items-center gap-3 rounded-xl text-sm font-semibold text-ink-500 transition-colors hover:bg-rose-50 hover:text-rose-600",
              narrow ? "justify-center px-2" : "px-3",
            )}
          >
            <LogOut size={18} className="shrink-0" aria-hidden />
            {!narrow && "Sign out"}
          </button>
        </div>
      )}
    </div>
  );

  return (
    <div className="flex min-h-dvh bg-cream-50">
      {/* Desktop rail */}
      <aside
        className={cn(
          "fixed inset-y-0 left-0 z-40 hidden shrink-0 border-r border-ink-100 bg-white transition-[width] duration-300 ease-[var(--ease-out-soft)] lg:block",
          collapsed ? "w-[4.75rem]" : "w-[16.5rem]",
        )}
      >
        {sidebar(collapsed)}
      </aside>

      {/* Phone and tablet drawer */}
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
              className="absolute top-4 right-3 z-10 flex h-11 w-11 items-center justify-center rounded-xl text-ink-400 hover:bg-ink-100"
            >
              <X size={18} />
            </button>
            {sidebar(false)}
          </aside>
        </div>
      )}

      <div
        className={cn(
          "flex min-w-0 flex-1 flex-col transition-[padding] duration-300 ease-[var(--ease-out-soft)]",
          collapsed ? "lg:pl-[4.75rem]" : "lg:pl-[16.5rem]",
        )}
      >
        {/* Top bar */}
        <header className="sticky top-0 z-30 flex h-18 shrink-0 items-center gap-3 border-b border-ink-100 bg-white/85 px-4 backdrop-blur-md sm:px-6">
          <button
            onClick={() => setMobileOpen(true)}
            aria-label="Open menu"
            className="flex h-11 w-11 items-center justify-center rounded-xl text-ink-600 hover:bg-ink-100 lg:hidden"
          >
            <Menu size={20} />
          </button>
          <button
            onClick={() => setCollapsed((c) => !c)}
            aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            title={collapsed ? "Expand sidebar" : "Collapse sidebar"}
            className="hidden h-10 w-10 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900 lg:flex"
          >
            {collapsed ? <PanelLeft size={19} /> : <PanelLeftClose size={19} />}
          </button>
          {/* Phones: the rail is hidden, so the logo sits in the bar */}
          <Link href="/" aria-label={`${BRAND} admin home`} className="lg:hidden">
            <LogoMark className="h-7 w-auto" idSuffix="-admin-top" />
          </Link>

          <div className="ml-auto flex items-center gap-3">
            <Badge tone="magenta">Admin</Badge>
            {user && (
              <span className="flex items-center gap-2.5" title={`Signed in as ${user.name}`}>
                <Avatar name={user.name} size="sm" />
                <span className="hidden max-w-[12rem] truncate text-[0.8125rem] font-bold text-ink-900 sm:block">{user.name}</span>
              </span>
            )}
          </div>
        </header>

        {/* Bottom padding on phones keeps content clear of the tab bar. */}
        <main id="main" tabIndex={-1} className="min-w-0 flex-1 px-4 pt-8 pb-28 sm:px-6 lg:px-8 lg:pb-10">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>

      {/* Phones: bottom tab bar */}
      <nav
        aria-label="Admin sections"
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-md lg:hidden"
      >
        <ul className="mx-auto grid max-w-lg grid-cols-5">
          {TABS.map((item) => {
            const active = isActive(pathname, item.href);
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
