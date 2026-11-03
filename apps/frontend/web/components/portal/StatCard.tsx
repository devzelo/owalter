import type { ComponentType, ReactNode } from "react";
import { TrendingUp, TrendingDown, Minus } from "lucide-react";
import { Sparkline } from "@owalter/ui/charts";
import { cn } from "@owalter/ui/lib/utils";

const TONE: Record<string, { chip: string; spark: string }> = {
  flame: { chip: "bg-flame-50 text-flame-600", spark: "#e8511f" },
  blue: { chip: "bg-blue-50 text-blue-600", spark: "#2b5ba9" },
  mint: { chip: "bg-mint-50 text-mint-600", spark: "#16a86a" },
  violet: { chip: "bg-violet-50 text-violet-600", spark: "#7355d6" },
  magenta: { chip: "bg-magenta-50 text-magenta-600", spark: "#ce1e86" },
  amber: { chip: "bg-amber-50 text-amber-600", spark: "#e0930a" },
};

/**
 * A stat tile, not a chart — the number is the headline and the sparkline
 * is decorative shape only, so it carries no axis, legend or hover layer.
 */
export function StatCard({
  label,
  value,
  delta,
  trend = "flat",
  icon: Icon,
  tone = "flame",
  spark,
  footer,
}: {
  label: string;
  value: string;
  delta?: string;
  trend?: "up" | "down" | "flat";
  icon?: ComponentType<{ size?: number | string; className?: string }>;
  tone?: keyof typeof TONE;
  spark?: number[];
  footer?: ReactNode;
}) {
  const TrendIcon =
    trend === "up" ? TrendingUp : trend === "down" ? TrendingDown : Minus;

  return (
    <div className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-[var(--shadow-soft)] transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          {Icon && (
            <span
              className={cn(
                "mb-3 flex h-10 w-10 items-center justify-center rounded-xl",
                TONE[tone].chip,
              )}
            >
              <Icon size={18} />
            </span>
          )}
          <p className="text-[0.6875rem] font-bold tracking-[0.06em] text-ink-400 uppercase">
            {label}
          </p>
          <p className="mt-1.5 font-display text-[1.75rem] leading-none font-extrabold tracking-tight text-ink-900">
            {value}
          </p>
        </div>
        {spark && (
          <div className="shrink-0 pt-1 opacity-90">
            <Sparkline values={spark} color={TONE[tone].spark} width={82} height={38} />
          </div>
        )}
      </div>

      {delta && (
        <p
          className={cn(
            "mt-3 inline-flex items-center gap-1.5 text-xs font-semibold",
            trend === "up"
              ? "text-mint-600"
              : trend === "down"
                ? "text-blue-600"
                : "text-ink-500",
          )}
        >
          <TrendIcon size={13} />
          {delta}
        </p>
      )}

      {footer && <div className="mt-3 border-t border-ink-100 pt-3">{footer}</div>}
    </div>
  );
}
