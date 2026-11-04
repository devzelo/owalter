import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";

/* Coloured covers for cards without photos, the same three the homepage's
   resource cards use (docs/design/MASTER.md §1): cream with vermilion, the
   brand navy, and brand blue. */

export type HubTone = "cream" | "navy" | "blue";

export const HUB_TONE: Record<HubTone, string> = {
  cream: "bg-cream-100 text-flame-600",
  navy: "bg-blue-950 text-white",
  blue: "bg-blue-500 text-white",
};

/** Cycles cream → navy → blue, the homepage's order. */
export const hubTone = (i: number): HubTone => (["cream", "navy", "blue"] as const)[i % 3]!;

/** Faint concentric rings, echoing the homepage hero. */
export function Rings({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={cn("pointer-events-none absolute opacity-20", className)}>
      {[90, 66, 42].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

/**
 * The top of a hub card: colour, rings, an icon that grows a little when the
 * card (`group/card`) is hovered, and a one-word label.
 */
export function HubCover({
  tone,
  icon: Icon,
  label,
  className,
  children,
}: {
  tone: HubTone;
  icon?: LucideIcon;
  label?: string;
  className?: string;
  children?: ReactNode;
}) {
  return (
    <div className={cn("relative flex items-end justify-between overflow-hidden px-7 pb-5", HUB_TONE[tone], className)}>
      <Rings className="-top-16 -right-14 h-56 w-56" />
      {Icon && (
        <Icon
          size={34}
          aria-hidden
          className="relative transition-transform duration-300 group-hover/card:scale-110 motion-reduce:group-hover/card:scale-100"
        />
      )}
      {label && (
        <span aria-hidden className="relative text-xs font-semibold tracking-[0.12em] uppercase">
          {label}
        </span>
      )}
      {children}
    </div>
  );
}

/** Card shell shared by the hub pages: white, 28px radius, a lift on hover. */
export const HUB_CARD =
  "group/card flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0";
