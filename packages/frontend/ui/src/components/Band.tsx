import type { ReactNode } from "react";
import { cn } from "../lib/utils";

/**
 * The brand-dark band that opens every portal page (docs/design/MASTER.md,
 * Portals): the public hero's depth, still. A blue glow top right, the
 * portal's accent bottom left, a dot grid fading downwards and the rings.
 * Text on it is white; buttons on it are `glass` or the one filled action.
 */
export function Band({
  as: Tag = "section",
  className,
  children,
}: {
  as?: "section" | "header" | "div";
  className?: string;
  children: ReactNode;
}) {
  return (
    <Tag className={cn("relative isolate overflow-hidden rounded-[1.75rem] bg-blue-950 text-white", className)}>
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(55%_85%_at_96%_0%,rgb(43_91_169/0.55),transparent_65%),radial-gradient(40%_75%_at_0%_100%,color-mix(in_srgb,var(--accent,#d14415)_24%,transparent),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,#000,transparent_85%)]"
      />
      <svg
        aria-hidden
        viewBox="0 0 800 800"
        className="pointer-events-none absolute top-1/2 -right-64 -z-10 h-[36rem] w-[36rem] -translate-y-1/2 sm:-right-44"
      >
        {[390, 320, 250, 180, 110].map((r, i) => (
          <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="white" strokeOpacity={0.04 + i * 0.015} strokeWidth="1.5" />
        ))}
      </svg>
      {children}
    </Tag>
  );
}

/** The headline voice on a band: a light lead-in, then the bold point (MASTER §2). */
export function BandTitle({
  as: Tag = "h1",
  light,
  strong,
  size = "page",
  className,
}: {
  as?: "h1" | "h2";
  light?: ReactNode;
  strong: ReactNode;
  /** `page` for inner pages, `hero` for a dashboard's greeting. */
  size?: "page" | "hero";
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        "font-display text-balance text-white",
        size === "page"
          ? "text-[1.875rem] leading-[1.08] tracking-[-0.025em] sm:text-[2.5rem]"
          : "text-[2.25rem] leading-[1.04] tracking-[-0.03em] sm:text-[3rem]",
        className,
      )}
    >
      {light && <span className="font-light">{light} </span>}
      <span className="font-bold">{strong}</span>
    </Tag>
  );
}

/** Small caps label with a rule before it, light on a band (MASTER §2 eyebrow). */
export function BandEyebrow({ children, className }: { children: ReactNode; className?: string }) {
  return (
    <p className={cn("flex items-center gap-3 text-xs font-bold tracking-[0.14em] text-white/75 uppercase", className)}>
      <span aria-hidden className="h-px w-6 bg-white/40" />
      {children}
    </p>
  );
}
