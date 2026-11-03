import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export type BadgeTone =
  | "neutral"
  | "flame"
  | "blue"
  | "magenta"
  | "mint"
  | "amber"
  | "rose"
  | "violet"
  | "coral";

const TONES: Record<BadgeTone, string> = {
  neutral: "bg-ink-100 text-ink-600 ring-ink-200",
  flame: "bg-flame-50 text-flame-700 ring-flame-200",
  blue: "bg-blue-50 text-blue-700 ring-blue-200",
  magenta: "bg-magenta-50 text-magenta-700 ring-magenta-200",
  mint: "bg-mint-50 text-mint-600 ring-mint-100",
  amber: "bg-amber-50 text-amber-600 ring-amber-100",
  rose: "bg-rose-50 text-rose-600 ring-rose-100",
  violet: "bg-violet-50 text-violet-600 ring-violet-100",
  coral: "bg-coral-100 text-coral-600 ring-coral-200",
};

export function Badge({
  tone = "neutral",
  children,
  className,
  dot,
}: {
  tone?: BadgeTone;
  children: ReactNode;
  className?: string;
  dot?: boolean;
}) {
  return (
    <span
      className={cn(
        "inline-flex max-w-full items-center gap-1.5 truncate rounded-full px-2.5 py-1 text-[0.6875rem] font-bold tracking-wide whitespace-nowrap ring-1 ring-inset",
        TONES[tone],
        className,
      )}
    >
      {dot && <span className="h-1.5 w-1.5 rounded-full bg-current" />}
      {children}
    </span>
  );
}

/** Maps a domain status string onto a consistent tone across the app. */
export const STATUS_TONE: Record<string, BadgeTone> = {
  upcoming: "blue",
  confirmed: "mint",
  requested: "amber",
  declined: "rose",
  completed: "mint",
  pending: "amber",
  cancelled: "rose",
  "no-show": "rose",
  active: "mint",
  paused: "amber",
  draft: "neutral",
  paid: "mint",
  processing: "amber",
  new: "flame",
};

export function StatusBadge({ status }: { status: string }) {
  const key = status.toLowerCase();
  return (
    <Badge tone={STATUS_TONE[key] ?? "neutral"} dot>
      {status[0].toUpperCase() + status.slice(1)}
    </Badge>
  );
}
