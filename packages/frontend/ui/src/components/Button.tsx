"use client";

import Link from "next/link";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "../lib/utils";

type Variant =
  | "primary"
  | "coral"
  | "blue"
  | "magenta"
  | "violet"
  | "outline"
  | "ghost"
  | "soft"
  | "dark"
  | "danger"
  /** For dark surfaces: white text on a faint glass fill. */
  | "glass";

type Size = "sm" | "md" | "lg" | "xl" | "icon";

const VARIANTS: Record<Variant, string> = {
  primary:
    "bg-flame-550 text-white hover:bg-flame-600 hover:shadow-[0_12px_28px_-12px_rgba(232,81,31,0.55)] active:bg-flame-700",
  coral:
    "bg-coral-400 text-ink-900 hover:bg-coral-300 active:bg-coral-500",
  blue: "bg-blue-500 text-white hover:bg-blue-600 hover:shadow-[0_12px_28px_-12px_rgba(43,91,169,0.55)] active:bg-blue-700",
  magenta:
    "bg-magenta-500 text-white hover:bg-magenta-600 hover:shadow-[0_12px_28px_-12px_rgba(206,30,134,0.5)] active:bg-magenta-700",
  violet:
    "bg-violet-500 text-white hover:bg-violet-600 active:bg-violet-600",
  outline:
    "border border-ink-200 bg-white text-ink-800 hover:border-accent-line hover:bg-accent-soft hover:text-accent-ink",
  ghost: "text-ink-600 hover:bg-ink-100 hover:text-ink-900",
  soft: "bg-accent-soft text-accent-ink hover:brightness-[0.97]",
  dark: "bg-ink-900 text-white hover:bg-ink-800",
  danger: "bg-rose-500 text-white hover:bg-rose-600",
  glass: "border border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20",
};

/* Compact sizes grow to the 44px touch minimum on touch screens only, so the
   dense desktop layouts keep their rhythm. */
const SIZES: Record<Size, string> = {
  sm: "h-9 pointer-coarse:h-11 px-3.5 text-[0.8125rem] gap-1.5",
  md: "h-11 px-5 text-sm gap-2",
  lg: "h-13 px-7 text-[0.9375rem] gap-2.5",
  xl: "h-15 px-9 text-base gap-3",
  icon: "h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11",
};

/* Buttons are pills (docs/design/MASTER.md §3); icon buttons stay rounded
   squares. Rounding is separate from size, so `pill` can replace it outright.
   (`cn` only joins classes; two radius classes would fight over CSS order.) */
const ROUNDING: Record<Size, string> = {
  sm: "rounded-full",
  md: "rounded-full",
  lg: "rounded-full",
  xl: "rounded-full",
  icon: "rounded-xl",
};

const BASE =
  "relative inline-flex select-none items-center justify-center text-center font-semibold transition-all duration-200 ease-[var(--ease-out-soft)] active:scale-[0.98] disabled:pointer-events-none disabled:opacity-50";

export type ButtonProps = {
  variant?: Variant;
  size?: Size;
  href?: string;
  className?: string;
  children?: ReactNode;
  fullWidth?: boolean;
  /** Fully rounded ends. Every text button is a pill now; this also rounds `icon` buttons. */
  pill?: boolean;
  /** Opens the link in a new tab; implies rel="noopener noreferrer". */
  external?: boolean;
  /** The page's one glowing button (docs/plan §4.3); every other filled button rests flat. */
  glow?: boolean;
} & Omit<ComponentProps<"button">, "ref">;

export function Button({
  variant = "primary",
  size = "md",
  href,
  className,
  children,
  fullWidth,
  pill,
  external,
  glow,
  ...props
}: ButtonProps) {
  const classes = cn(
    BASE,
    VARIANTS[variant],
    SIZES[size],
    pill ? "rounded-full" : ROUNDING[size],
    fullWidth && "w-full",
    glow && (variant === "magenta" ? "shadow-[0_12px_32px_-10px_rgba(206,30,134,0.5)]" : "shadow-[var(--shadow-glow-flame)]"),
    className,
  );

  if (href) {
    // A link keeps the attributes that mean the same on an anchor (an
    // accessible name, ids, data hooks); button-only ones don't apply.
    const linkProps = Object.fromEntries(
      Object.entries(props).filter(([key]) => key.startsWith("aria-") || key.startsWith("data-") || key === "id" || key === "title"),
    );
    // Off-site and protocol links (tel:, mailto:) are plain anchors — the
    // Next router has nothing to prefetch for them.
    const isExternal =
      external || /^(https?:|mailto:|tel:)/.test(href);

    if (isExternal) {
      return (
        <a
          href={href}
          className={classes}
          {...linkProps}
          {...(external || href.startsWith("http")
            ? { target: "_blank", rel: "noopener noreferrer" }
            : {})}
        >
          {children}
        </a>
      );
    }

    return (
      <Link href={href} className={classes} {...linkProps}>
        {children}
      </Link>
    );
  }

  return (
    <button type="button" className={classes} {...props}>
      {children}
    </button>
  );
}

/** Small circular / square icon button used across portal chrome. */
export function IconButton({
  label,
  className,
  children,
  ...props
}: { label: string } & Omit<ComponentProps<"button">, "ref">) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex h-10 w-10 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-xl text-ink-500 transition-colors hover:bg-ink-100 hover:text-ink-900",
        className,
      )}
      {...props}
    >
      {children}
    </button>
  );
}
