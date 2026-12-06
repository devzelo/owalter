"use client";

import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import type { Testimonial } from "@owalter/contracts";
import { ArrowLeft, Phone, ShieldCheck, Star } from "lucide-react";
import { Logo, LogoMark } from "@owalter/ui/brand/Logo";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Eyebrow } from "@/components/marketing/Section";
import { api } from "@/lib/api";
import { badgeParts, telHref, type PracticeDetails } from "@owalter/contracts";
import { usePractice } from "@/components/practice/PracticeProvider";

type PanelCopy = { eyebrow: string; title: string; body: string };

type Panel = PanelCopy & {
  quote?: { text: string; name: string; role: string };
  stats?: { value: string; label: string }[];
};

/** Live mode shows only what the practice itself publishes (admin portal, Practice details). */
const practiceStats = (practice: PracticeDetails) => {
  const badge = badgeParts(practice.experience.badge);
  const [days = practice.hoursShort, ...time] = practice.hoursShort.split(" ");
  return [
    { value: badge.figure, label: badge.words },
    // "1:1" waits for the practice's choice of wording (client feedback 2026-12-03, 1.7).
    { value: "1:1", label: "Every session" },
    { value: days, label: time.join(" ") },
  ];
};

/**
 * Split auth layout: a brand-dark panel with the homepage hero's depth, and a
 * clean form column on the right.
 *
 * `panel` is the client-approved demo copy. Real accounts get `livePanel`
 * instead, with practice facts and a published review rather than sample
 * statistics, so nothing on these screens is invented.
 */
export function AuthShell({
  children,
  panel: demoPanel,
  livePanel,
}: {
  children: ReactNode;
  panel?: Panel;
  livePanel?: PanelCopy;
}) {
  const practice = usePractice();
  // The first review the practice shows on its site (admin portal, plan §7.1); none if it shows none.
  const [review, setReview] = useState<Testimonial | null>(null);
  const showsLivePanel = Boolean(api && livePanel);
  useEffect(() => {
    if (!showsLivePanel || !api) return;
    let current = true;
    api
      .publicTestimonials()
      .then(({ testimonials }) => current && setReview(testimonials[0] ?? null))
      .catch(() => undefined);
    return () => {
      current = false;
    };
  }, [showsLivePanel]);

  const panel: Panel | undefined = api
    ? livePanel && {
        ...livePanel,
        stats: practiceStats(practice),
        quote: review
          ? {
              text: review.translation ?? review.quote,
              name: review.name,
              role: review.translation ? "Review on orlandowalters.com, translated" : "Review on orlandowalters.com",
            }
          : undefined,
      }
    : demoPanel;

  return (
    <div className="flex min-h-dvh">
      {/* ------------------------------ Brand panel ---------------------- */}
      {/* The homepage hero's brand dark and depth (docs/design/MASTER.md §4.1). */}
      <aside className="relative isolate hidden w-[46%] shrink-0 overflow-hidden bg-blue-950 lg:flex lg:flex-col xl:w-[44%]">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(60%_50%_at_85%_10%,rgb(43_91_169/0.55),transparent_70%),radial-gradient(50%_45%_at_0%_100%,rgb(232_81_31/0.18),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,#000,transparent_75%)]" />
          <svg viewBox="0 0 800 800" className="absolute -top-56 -right-64 h-[44rem] w-[44rem]">
            {[390, 320, 250, 180].map((r, i) => (
              <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="white" strokeOpacity={0.04 + i * 0.015} strokeWidth="1.5" />
            ))}
          </svg>
          <div className="absolute -bottom-32 left-[20%] h-80 w-80 rounded-full bg-flame-500/12 blur-3xl motion-safe:animate-blob" />
        </div>

        <div className="relative flex flex-1 flex-col p-10 xl:p-14">
          <Link href="/" className="w-fit">
            <Logo markClassName="h-11" tone="white" idSuffix="-auth" />
          </Link>

          {panel && (
            <div className="mt-auto">
              <Eyebrow tone="light">{panel.eyebrow}</Eyebrow>
              <h2 className="mt-6 max-w-md font-display text-[2.25rem] leading-[1.08] font-bold tracking-[-0.03em] text-balance text-white xl:text-[2.75rem]">
                {panel.title}
              </h2>
              <p className="mt-5 max-w-md text-[0.9375rem] leading-relaxed text-blue-100">{panel.body}</p>

              {panel.stats && (
                <ul className="mt-9 grid max-w-md grid-cols-3 gap-px overflow-hidden rounded-[1.25rem] border border-white/10 bg-white/10">
                  {panel.stats.map((s) => (
                    <li key={s.label} className="bg-blue-950 px-4 py-4">
                      <p className="font-display text-2xl font-bold text-white">{s.value}</p>
                      <p className="mt-0.5 text-xs text-blue-100">{s.label}</p>
                    </li>
                  ))}
                </ul>
              )}

              {panel.quote && (
                <figure className="mt-8 max-w-md rounded-[1.5rem] border border-white/10 bg-white/[0.06] p-6 backdrop-blur-sm">
                  <svg aria-hidden viewBox="0 0 48 36" className="h-6 w-8 text-flame-400">
                    <path
                      fill="currentColor"
                      d="M0 36V22.4C0 9.6 6.4 2.1 19.2 0l2 4.4C14.3 6.3 10.9 10 10.6 15.6H19V36H0Zm27 0V22.4C27 9.6 33.4 2.1 46.2 0l1.8 4.4c-6.9 1.9-10.3 5.6-10.6 11.2H46V36H27Z"
                    />
                  </svg>
                  <blockquote className="mt-4 font-display text-[1.0625rem] leading-snug font-light text-white">{panel.quote.text}</blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Avatar name={panel.quote.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-white">{panel.quote.name}</p>
                      <p className="truncate text-xs text-blue-100">{panel.quote.role}</p>
                    </div>
                    {/* The practice publishes no star ratings, so live mode shows none */}
                    {!api && (
                      <span className="flex gap-0.5">
                        {[0, 1, 2, 3, 4].map((i) => (
                          <Star key={i} size={11} className="fill-amber-500 text-amber-500" />
                        ))}
                      </span>
                    )}
                  </figcaption>
                </figure>
              )}
            </div>
          )}

          {api ? (
            <p className="mt-10 flex items-center gap-2 text-xs text-blue-100">
              <Phone size={13} aria-hidden />
              Questions about your account? Call{" "}
              <a href={telHref(practice.phone)} className="font-semibold text-white underline-offset-2 hover:underline">
                {practice.phone}
              </a>
            </p>
          ) : (
            <p className="mt-10 flex items-center gap-2 text-xs text-blue-100">
              <ShieldCheck size={13} aria-hidden />
              Frontend demonstration · no real accounts, no data stored
            </p>
          )}
        </div>
      </aside>

      {/* -------------------------------- Form --------------------------- */}
      <main id="main" tabIndex={-1} className="relative flex flex-1 flex-col overflow-y-auto bg-white">
        <div className="flex items-center justify-between px-6 py-6 sm:px-10">
          <Link href="/" className="lg:hidden">
            <LogoMark className="h-11 w-auto" idSuffix="-auth-m" />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex min-h-11 items-center gap-2 rounded-full border border-ink-200 px-4 text-[0.8125rem] font-semibold text-ink-700 transition-colors hover:border-ink-300 hover:bg-ink-50 hover:text-ink-900 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none"
          >
            <ArrowLeft size={16} aria-hidden />
            Back to Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-14 sm:px-10">
          <div className="w-full max-w-[26rem] motion-safe:animate-[var(--animate-fade-up)]">{children}</div>
        </div>
      </main>
    </div>
  );
}
