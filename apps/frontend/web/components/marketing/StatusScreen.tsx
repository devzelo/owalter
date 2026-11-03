import type { ReactNode } from "react";
import { LogoMark } from "@owalter/ui/brand/Logo";

/**
 * Not found, errors and other dead ends: the homepage hero's brand dark and
 * depth, a big quiet number, plain words and the ways forward.
 */
export function StatusScreen({
  code,
  title,
  body,
  actions,
  children,
  logo = false,
  className = "",
}: {
  code?: string;
  title: string;
  body: ReactNode;
  actions: ReactNode;
  /** Extra links under the buttons. */
  children?: ReactNode;
  /** Show the mark on its own (pages without the site header). */
  logo?: boolean;
  className?: string;
}) {
  return (
    <main
      id="main"
      tabIndex={-1}
      className={`relative isolate flex flex-1 flex-col items-center justify-center overflow-hidden bg-blue-950 px-6 py-24 text-center text-white ${className}`}
    >
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute inset-0 bg-[radial-gradient(50%_60%_at_50%_0%,rgb(43_91_169/0.5),transparent_70%),radial-gradient(40%_50%_at_0%_100%,rgb(232_81_31/0.16),transparent_70%)]" />
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(60%_60%_at_50%_45%,#000,transparent)]" />
        <svg viewBox="0 0 800 800" className="absolute top-1/2 left-1/2 h-[52rem] w-[52rem] -translate-x-1/2 -translate-y-1/2">
          {[390, 320, 250, 180].map((r, i) => (
            <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="white" strokeOpacity={0.035 + i * 0.012} strokeWidth="1.5" />
          ))}
        </svg>
      </div>

      <div className="relative max-w-xl motion-safe:animate-[var(--animate-fade-up)]">
        {logo && <LogoMark tone="white" className="mx-auto mb-10 h-14 w-auto" idSuffix="-status" />}
        {code && (
          <p aria-hidden className="font-display text-[5.5rem] leading-none font-light tracking-[-0.04em] text-white/90 sm:text-[8rem]">
            {code.slice(0, -1)}
            <span className="font-bold text-flame-400">{code.slice(-1)}</span>
          </p>
        )}
        <h1 className="mt-5 font-display text-[1.75rem] leading-tight font-bold text-balance text-white sm:text-[2.25rem]">{title}</h1>
        <div className="mx-auto mt-4 max-w-md text-[0.9375rem] leading-relaxed text-blue-100">{body}</div>
        <div className="mt-9 flex flex-wrap justify-center gap-3">{actions}</div>
        {children}
      </div>
    </main>
  );
}
