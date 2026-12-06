"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import {
  Menu,
  X,
  ChevronDown,
  CalendarCheck,
  FileText,
  Mic,
  PlayCircle,
  Dumbbell,
  ClipboardList,
  Phone,
} from "lucide-react";
import { Logo } from "@owalter/ui/brand/Logo";
import { Button } from "@owalter/ui/components/Button";
import { cn } from "@owalter/ui/lib/utils";
import { BRAND, telHref } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

const RESOURCES = [
  { label: "Blog", href: "/blog", icon: FileText, blurb: "Articles on pain, movement and recovery" },
  { label: "Podcasts", href: "/podcasts", icon: Mic, blurb: "The OW Podcast — every episode" },
  { label: "Videos", href: "/videos", icon: PlayCircle, blurb: "Stretches, clips and interviews" },
  { label: "Exercises", href: "/exercises", icon: Dumbbell, blurb: "Follow-along routines you can do at home" },
  { label: "Programs", href: "/programs", icon: ClipboardList, blurb: "Structured plans by condition" },
];

const LINKS = [
  { label: "Home", href: "/" },
  { label: "About", href: "/about" },
  { label: "Physical Therapy", href: "/physical-therapy" },
  { label: "For Patients", href: "/for-patients" },
  { label: "For Therapists", href: "/for-therapists" },
  { label: "Reviews", href: "/reviews" },
  { label: "Contact", href: "/contact" },
];

export function Navbar() {
  const practice = usePractice();
  // Vercel's background refresh renders the home page as "/index": without
  // this, no link is active in that HTML, and hydration has to repair it.
  const raw = usePathname();
  const pathname = raw === "/index" ? "/" : raw;
  const [scrolled, setScrolled] = useState(false);
  const [open, setOpen] = useState(false);
  const [resOpen, setResOpen] = useState(false);
  const [mobileRes, setMobileRes] = useState(false);
  const resRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    setOpen(false);
    setResOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!resOpen) return;
    const onDoc = (e: MouseEvent) => {
      if (resRef.current && !resRef.current.contains(e.target as Node))
        setResOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, [resOpen]);

  const isResource = RESOURCES.some((r) => pathname.startsWith(r.href));

  return (
    <header
      className={cn(
        // Solid at every scroll position. A transparent bar let the hero
        // gradient bleed through the nav row, which read as a half-painted
        // header until you scrolled; only the shadow now changes on scroll.
        "fixed inset-x-0 top-0 z-50 bg-white transition-shadow duration-300",
        scrolled
          ? "border-b border-ink-100 shadow-[0_1px_20px_-8px_rgba(20,23,27,0.18)]"
          : "border-b border-ink-100/70",
      )}
    >
      {/* Utility strip — the practice phone number, as on the original site */}
      <div className="hidden bg-blue-950 text-white lg:block">
        <div className="mx-auto flex h-9 max-w-[84rem] items-center justify-end gap-6 px-8 text-[0.75rem]">
          <a
            href={telHref(practice.phone)}
            className="inline-flex items-center gap-1.5 font-semibold transition-colors hover:text-flame-300"
          >
            <Phone size={12} />
            {practice.phone}
          </a>
          <span className="text-ink-300">{practice.area.short}</span>
        </div>
      </div>

      <div className="mx-auto flex h-18 max-w-[84rem] items-center gap-4 px-5 sm:px-8">
        <Link href="/" className="shrink-0" aria-label={`${BRAND} home`}>
          <Logo markClassName="h-10" />
        </Link>

        <nav className="mx-auto hidden items-center gap-0.5 xl:flex">
          {LINKS.slice(0, 5).map((l) => {
            const active =
              l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-[0.8125rem] font-semibold transition-colors",
                  active
                    ? "text-flame-600"
                    : "text-ink-600 hover:bg-ink-50 hover:text-ink-900",
                )}
              >
                {l.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-flame-500" />
                )}
              </Link>
            );
          })}

          {/* Resources menu */}
          <div ref={resRef} className="relative">
            <button
              onClick={() => setResOpen((o) => !o)}
              aria-expanded={resOpen}
              className={cn(
                "relative flex items-center gap-1 rounded-lg px-3 py-2 text-[0.8125rem] font-semibold transition-colors",
                isResource
                  ? "text-flame-600"
                  : "text-ink-600 hover:bg-ink-50 hover:text-ink-900",
              )}
            >
              Resources
              <ChevronDown
                size={14}
                className={cn("transition-transform", resOpen && "rotate-180")}
              />
              {isResource && (
                <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-flame-500" />
              )}
            </button>

            {resOpen && (
              <div className="absolute left-1/2 z-50 mt-3 w-[22rem] -translate-x-1/2 animate-[var(--animate-slide-down)] rounded-2xl border border-ink-100 bg-white p-2 shadow-[var(--shadow-lift)]">
                {RESOURCES.map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    onClick={() => setResOpen(false)}
                    className="group flex items-start gap-3 rounded-xl p-3 transition-colors hover:bg-flame-50"
                  >
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-600 transition-colors group-hover:bg-flame-500 group-hover:text-white">
                      <r.icon size={16} />
                    </span>
                    <span className="min-w-0">
                      <span className="block text-[0.8125rem] font-bold text-ink-900">
                        {r.label}
                      </span>
                      <span className="mt-0.5 block text-[0.6875rem] leading-relaxed text-ink-500">
                        {r.blurb}
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            )}
          </div>

          {LINKS.slice(5).map((l) => {
            const active = pathname.startsWith(l.href);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={cn(
                  "relative rounded-lg px-3 py-2 text-[0.8125rem] font-semibold transition-colors",
                  active
                    ? "text-flame-600"
                    : "text-ink-600 hover:bg-ink-50 hover:text-ink-900",
                )}
              >
                {l.label}
                {active && (
                  <span className="absolute inset-x-3 -bottom-0.5 h-0.5 rounded-full bg-flame-500" />
                )}
              </Link>
            );
          })}
        </nav>

        <div className="ml-auto hidden items-center gap-2.5 xl:flex">
          <Button href="/login" variant="ghost" size="sm" pill>
            Log in
          </Button>
          <Button href="/#book" variant="primary" size="sm" pill>
            <CalendarCheck size={15} />
            Book an evaluation
          </Button>
        </div>

        {/* Below xl: the call button is always one tap away (MASTER §4). */}
        <a
          href={telHref(practice.phone)}
          aria-label={`Call ${practice.phone}`}
          className="ml-auto flex h-11 w-11 items-center justify-center rounded-full bg-flame-550 text-white xl:hidden"
        >
          <Phone size={18} aria-hidden />
        </a>
        <button
          onClick={() => setOpen((o) => !o)}
          aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open}
          className="ml-2 flex h-11 w-11 items-center justify-center rounded-full border border-ink-200 text-ink-700 xl:hidden"
        >
          {open ? <X size={19} /> : <Menu size={19} />}
        </button>
      </div>

      {/* --------------------------- Mobile drawer --------------------------- */}
      {open && (
        <div className="max-h-[calc(100dvh-4.5rem)] animate-[var(--animate-slide-down)] overflow-y-auto border-t border-ink-100 bg-white px-5 pt-3 pb-8 shadow-lg xl:hidden">
          <nav className="flex flex-col">
            {LINKS.map((l) => {
              const active =
                l.href === "/" ? pathname === "/" : pathname.startsWith(l.href);
              return (
                <Link
                  key={l.href}
                  href={l.href}
                  className={cn(
                    "flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition-colors",
                    active ? "bg-flame-50 text-flame-600" : "text-ink-700 hover:bg-ink-50",
                  )}
                >
                  {l.label}
                  <ChevronDown size={15} className="-rotate-90 text-ink-300" />
                </Link>
              );
            })}

            <button
              onClick={() => setMobileRes((v) => !v)}
              aria-expanded={mobileRes}
              className={cn(
                "flex items-center justify-between rounded-xl px-3 py-3 text-sm font-semibold transition-colors",
                isResource ? "bg-flame-50 text-flame-600" : "text-ink-700 hover:bg-ink-50",
              )}
            >
              Resources
              <ChevronDown
                size={15}
                className={cn("text-ink-300 transition-transform", mobileRes && "rotate-180")}
              />
            </button>
            {mobileRes && (
              <div className="mt-1 ml-3 flex flex-col gap-0.5 border-l-2 border-ink-100 pl-3">
                {RESOURCES.map((r) => (
                  <Link
                    key={r.href}
                    href={r.href}
                    className="flex items-center gap-2.5 rounded-lg px-3 py-2.5 text-[0.8125rem] font-semibold text-ink-600 transition-colors hover:bg-ink-50 hover:text-flame-600"
                  >
                    <r.icon size={15} />
                    {r.label}
                  </Link>
                ))}
              </div>
            )}
          </nav>

          <div className="mt-5 grid gap-2.5">
            <Button href="/login" variant="outline" size="md" fullWidth pill>
              Log in
            </Button>
            <Button href="/#book" variant="primary" size="md" fullWidth pill>
              <CalendarCheck size={16} />
              Book an evaluation
            </Button>
          </div>

          <a
            href={telHref(practice.phone)}
            className="mt-5 flex items-center justify-center gap-2 rounded-full bg-blue-950 py-3 text-sm font-bold text-white"
          >
            <Phone size={15} />
            {practice.phone}
          </a>
        </div>
      )}
    </header>
  );
}
