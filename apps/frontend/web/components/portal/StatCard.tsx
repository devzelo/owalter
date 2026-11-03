import type { ComponentType, ReactNode } from "react";
import { Minus, TrendingDown, TrendingUp } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";

const TONE: Record<string, string> = {
  accent: "bg-accent-soft text-accent",
  flame: "bg-flame-50 text-flame-700",
  blue: "bg-blue-50 text-blue-600",
  mint: "bg-mint-50 text-mint-600",
  violet: "bg-violet-50 text-violet-600",
  magenta: "bg-magenta-50 text-magenta-600",
  amber: "bg-amber-50 text-amber-600",
};

/**
 * One figure in a stat strip (docs/plan §4.6): the number is the headline.
 * No sparkline: a line with no axis or data behind it would imply a trend
 * nobody measured.
 */
export function StatCard({
  label,
  value,
  delta,
  trend = "flat",
  icon: Icon,
  tone = "accent",
  footer,
}: {
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "flat";
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  tone?: keyof typeof TONE;
  footer?: ReactNode;
}) {
  const TrendIcon = trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <div className="flex h-full flex-col rounded-[1.25rem] border border-ink-100 bg-white p-5 transition-[border-color,box-shadow] duration-300 hover:border-ink-200 hover:shadow-[var(--shadow-soft)]">
      <div className="flex items-start justify-between gap-3">
        <p className="text-xs font-semibold tracking-[0.04em] text-ink-600 uppercase">{label}</p>
        {Icon && (
          <span className={cn("flex h-9 w-9 shrink-0 items-center justify-center rounded-full", TONE[tone])}>
            <Icon size={17} aria-hidden />
          </span>
        )}
      </div>
      <p className="mt-3 font-display text-[1.875rem] leading-none font-bold tracking-[-0.02em] text-ink-900 tabular-nums">{value}</p>

      {delta && (
        <p
          className={cn(
            "mt-3 inline-flex items-center gap-1.5 text-xs font-semibold",
            trend === "up" ? "text-mint-700" : trend === "down" ? "text-blue-700" : "text-ink-600",
          )}
        >
          <TrendIcon size={13} aria-hidden />
          {delta}
        </p>
      )}

      {footer && (
        <div className="mt-auto pt-3">
          <div className="border-t border-ink-100 pt-3">{footer}</div>
        </div>
      )}
    </div>
  );
}
