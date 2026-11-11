"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { LogOut } from "lucide-react";
import { Logo } from "@owalter/ui/brand/Logo";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { cn } from "@owalter/ui/lib/utils";
import { useAdminSession } from "@/components/AdminGate";
import { WEBSITE_PATHS } from "@/components/Modules";

/** `within`: the screens the item is current on, besides its own (Website gathers the content modules). */
const NAV: { href: string; label: string; within?: string[] }[] = [
  { href: "/", label: "Overview" },
  { href: "/users", label: "Users" },
  { href: "/appointments", label: "Appointments" },
  { href: "/messages", label: "Messages" },
  { href: "/website", label: "Website", within: WEBSITE_PATHS },
  { href: "/exercises", label: "Exercises" },
  { href: "/team", label: "Team" },
  { href: "/audit", label: "Audit log" },
];

const under = (pathname: string, href: string) => pathname === href || pathname.startsWith(`${href}/`);

/** Header and navigation around every signed-in admin page. */
export function AdminShell({ children }: { children: ReactNode }) {
  const { user, signOut } = useAdminSession();
  const pathname = usePathname();

  return (
    <div className="min-h-dvh bg-cream-50">
      <header className="border-b border-ink-100 bg-white">
        <div className="mx-auto flex min-h-16 max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-2 sm:px-6">
          <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
            <Link href="/" aria-label="Owalter admin home">
              <Logo markClassName="h-8" />
            </Link>
            <nav aria-label="Admin" className="flex flex-wrap items-center gap-1">
              {NAV.map((item) => {
                // A section's own pages count too (the blog's editor is /blog/edit).
                const active = item.href === "/" ? pathname === "/" : [item.href, ...(item.within ?? [])].some((href) => under(pathname, href));
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    aria-current={active ? "page" : undefined}
                    className={cn(
                      "flex min-h-11 items-center rounded-full px-2.5 text-sm font-semibold transition-colors sm:px-3",
                      active ? "bg-accent-soft text-accent-ink" : "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
                    )}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
          <div className="flex items-center gap-3">
            <Badge tone="magenta">Admin</Badge>
            {user && signOut && (
              <>
                {/* Eight menu items leave room for the name only on the widest screens; it's in Sign out's name too. */}
                <span className="hidden text-sm font-semibold text-ink-700 2xl:inline">{user.name}</span>
                <Button size="sm" variant="ghost" onClick={() => void signOut()} aria-label={`Sign out ${user.name}`} title={`Signed in as ${user.name}`}>
                  <LogOut size={15} aria-hidden />
                  Sign out
                </Button>
              </>
            )}
          </div>
        </div>
      </header>
      <main id="main" tabIndex={-1} className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        {children}
      </main>
    </div>
  );
}
