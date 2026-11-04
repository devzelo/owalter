import type { ReactNode } from "react";
import { cn } from "@owalter/ui/lib/utils";

/**
 * Eyebrow: plain small caps after a short rule (docs/design/MASTER.md §2).
 * At most two per page.
 */
export function Eyebrow({ children, tone = "flame", className }: { children: ReactNode; tone?: "flame" | "light"; className?: string }) {
  return (
    <p
      className={cn(
        "flex items-center gap-3 text-xs font-bold tracking-[0.14em] uppercase",
        tone === "flame" ? "text-flame-700" : "text-white/70",
        className,
      )}
    >
      <span aria-hidden className={cn("h-px w-6", tone === "flame" ? "bg-flame-500" : "bg-white/40")} />
      {children}
    </p>
  );
}

/**
 * The headline voice: a light lead-in and a bold point, at most one word in
 * solid vermilion. `light` is the quiet part, `strong` the point.
 */
export function Headline({
  as: Tag = "h2",
  light,
  strong,
  accent,
  size = "h2",
  tone = "ink",
  className,
}: {
  as?: "h1" | "h2" | "h3";
  light?: ReactNode;
  strong: ReactNode;
  /** One word or short phrase after `strong`, in vermilion. */
  accent?: ReactNode;
  size?: "xl" | "l" | "h2";
  tone?: "ink" | "white";
  className?: string;
}) {
  return (
    <Tag
      className={cn(
        "font-display text-balance",
        size === "xl" && "text-[2.75rem] leading-[1.02] tracking-[-0.035em] sm:text-[3.5rem] lg:text-[4rem]",
        size === "l" && "text-[2.5rem] leading-[1.04] tracking-[-0.03em] sm:text-[3.5rem]",
        size === "h2" && "text-[2rem] leading-[1.08] tracking-[-0.025em] sm:text-[2.75rem]",
        tone === "ink" ? "text-ink-900" : "text-white",
        className,
      )}
    >
      {light && <span className="font-light">{light} </span>}
      <span className="font-bold">{strong}</span>
      {accent && <span className="font-bold text-flame-500"> {accent}</span>}
    </Tag>
  );
}

/** Standard page width and section rhythm (MASTER §3). */
export function Section({
  id,
  tone = "white",
  className,
  children,
}: {
  id?: string;
  tone?: "white" | "cream" | "dark";
  className?: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      className={cn(
        // Off-screen sections skip layout and paint until they're near the viewport
        // (plan §5.7): most of a long page's first layout, and its relayout when the
        // web fonts arrive. `auto` remembers each section's real height once seen.
        "py-16 [contain-intrinsic-size:auto_56rem] [content-visibility:auto] sm:py-24 lg:py-28",
        tone === "cream" && "bg-cream-100",
        tone === "dark" && "bg-blue-950 text-white",
        className,
      )}
    >
      <div className="mx-auto max-w-[84rem] px-5 sm:px-8">{children}</div>
    </section>
  );
}
