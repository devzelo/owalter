import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, Phone, ShieldCheck, Quote, Star } from "lucide-react";
import { Logo, LogoMark } from "@owalter/ui/brand/Logo";
import { Avatar } from "@owalter/ui/components/Avatar";
import { api } from "@/lib/api";
import { PRACTICE, TESTIMONIALS } from "@/lib/data/site";

type PanelCopy = { eyebrow: string; title: string; body: string };

type Panel = PanelCopy & {
  quote?: { text: string; name: string; role: string };
  stats?: { value: string; label: string }[];
};

/** Live mode shows only what the practice itself publishes (lib/data/site). */
const PRACTICE_STATS = [
  { value: "15+", label: "Years licensed" },
  { value: "1:1", label: "Every session" },
  { value: "Mon–Fri", label: "8 AM – 7 PM" },
];

const REVIEW = TESTIMONIALS[0]!;

/**
 * Split auth layout: a brand panel that carries the mobile app's
 * gradient identity, and a clean form column on the right.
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
  const panel: Panel | undefined = api
    ? livePanel && {
        ...livePanel,
        stats: PRACTICE_STATS,
        quote: {
          text: REVIEW.translation ?? REVIEW.quote,
          name: REVIEW.name,
          role: REVIEW.translation ? "Review on orlandowalters.com, translated from Spanish" : "Review on orlandowalters.com",
        },
      }
    : demoPanel;

  return (
    <div className="flex min-h-dvh">
      {/* ------------------------------ Brand panel ---------------------- */}
      <aside className="relative hidden w-[46%] shrink-0 overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-ink-900 lg:flex lg:flex-col xl:w-[44%]">
        <div className="pointer-events-none absolute -top-32 -right-24 h-[26rem] w-[26rem] animate-[var(--animate-blob)] rounded-full bg-flame-500/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-24 h-[24rem] w-[24rem] animate-[var(--animate-blob)] rounded-full bg-magenta-500/25 blur-3xl [animation-delay:-7s]" />
        <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-[0.07]" />

        <div className="relative flex flex-1 flex-col p-10 xl:p-14">
          <Link href="/" className="w-fit">
            <Logo markClassName="h-11" tone="white" idSuffix="-auth" />
          </Link>

          {panel && (
            <div className="mt-auto">
              <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/8 px-3.5 py-1.5 text-[0.6875rem] font-bold tracking-[0.12em] text-flame-300 uppercase">
                <span className="h-1.5 w-1.5 rounded-full bg-flame-400" />
                {panel.eyebrow}
              </span>
              <h2 className="mt-6 max-w-md font-display text-[2.1rem] leading-[1.14] font-extrabold text-balance text-white xl:text-[2.5rem]">
                {panel.title}
              </h2>
              <p className="mt-4 max-w-md text-[0.9375rem] leading-relaxed text-blue-100/80">
                {panel.body}
              </p>

              {panel.stats && (
                <div className="mt-9 grid max-w-md grid-cols-3 gap-4">
                  {panel.stats.map((s) => (
                    <div key={s.label}>
                      <p className="font-display text-2xl font-extrabold text-white">
                        {s.value}
                      </p>
                      <p className="mt-0.5 text-[0.6875rem] font-medium text-blue-200/80">
                        {s.label}
                      </p>
                    </div>
                  ))}
                </div>
              )}

              {panel.quote && (
                <figure className="mt-10 max-w-md rounded-2xl border border-white/10 bg-white/8 p-6 backdrop-blur-sm">
                  <Quote size={22} className="text-flame-300" />
                  <blockquote className="mt-3 text-sm leading-relaxed text-blue-50">
                    {panel.quote.text}
                  </blockquote>
                  <figcaption className="mt-5 flex items-center gap-3">
                    <Avatar name={panel.quote.name} size="sm" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-xs font-bold text-white">
                        {panel.quote.name}
                      </p>
                      <p className="truncate text-[0.6875rem] text-blue-200/80">
                        {panel.quote.role}
                      </p>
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
            <p className="mt-10 flex items-center gap-2 text-[0.6875rem] text-blue-200/80">
              <Phone size={13} aria-hidden />
              Questions about your account? Call{" "}
              <a href={PRACTICE.phoneHref} className="font-semibold text-white underline-offset-2 hover:underline">
                {PRACTICE.phone}
              </a>
            </p>
          ) : (
            <p className="mt-10 flex items-center gap-2 text-[0.6875rem] text-blue-200/70">
              <ShieldCheck size={13} />
              Frontend demonstration · no real accounts, no data stored
            </p>
          )}
        </div>
      </aside>

      {/* -------------------------------- Form --------------------------- */}
      <main id="main" tabIndex={-1} className="relative flex flex-1 flex-col overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-6 sm:px-10">
          <Link href="/" className="lg:hidden">
            <LogoMark className="h-11 w-auto" idSuffix="-auth-m" />
          </Link>
          <Link
            href="/"
            className="ml-auto inline-flex items-center gap-2 rounded-xl px-3 py-2 text-[0.8125rem] font-semibold text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900"
          >
            <ArrowLeft size={16} />
            Back to Home
          </Link>
        </div>

        <div className="flex flex-1 items-center justify-center px-6 pb-14 sm:px-10">
          <div className="w-full max-w-[26rem] animate-[var(--animate-fade-up)]">
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
