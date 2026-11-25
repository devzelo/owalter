import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export function Card({
  className,
  children,
  hover,
  as: Tag = "div",
}: {
  className?: string;
  children: ReactNode;
  hover?: boolean;
  as?: "div" | "section" | "article" | "li";
}) {
  return (
    <Tag
      className={cn(
        // min-w-0: a Card is often a direct grid item, and grid/flex items are
        // min-width:auto — so a wide child (chart, min-width table) would set a
        // floor the track can't shrink below and blow the page out sideways.
        "min-w-0 rounded-2xl border border-ink-100 bg-white shadow-[var(--shadow-soft)]",
        hover &&
          "transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:border-accent-line hover:shadow-[var(--shadow-lift)]",
        className,
      )}
    >
      {children}
    </Tag>
  );
}

export function CardHeader({
  title,
  subtitle,
  action,
  icon,
  className,
}: {
  title: ReactNode;
  subtitle?: ReactNode;
  action?: ReactNode;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        // On a phone the action drops under the title rather than squeezing it to "Today's s…" (QA V4).
        "flex flex-wrap items-start justify-between gap-x-4 gap-y-3 border-b border-ink-100 px-5 py-4",
        className,
      )}
    >
      <div className="flex min-w-[min(100%,12rem)] flex-1 items-center gap-3">
        {icon && (
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-accent-soft text-accent">
            {icon}
          </span>
        )}
        <div className="min-w-0">
          <h2 className="font-display text-base font-bold tracking-[-0.01em] break-words">{title}</h2>
          {subtitle && (
            /* Wraps rather than truncating — on mobile these were being cut to
               things like "6 sessions · 4h 30m …". */
            <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{subtitle}</p>
          )}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function CardBody({
  className,
  children,
}: {
  className?: string;
  children: ReactNode;
}) {
  return <div className={cn("p-5", className)}>{children}</div>;
}
