"use client";

import Link from "next/link";
import {
  cloneElement,
  isValidElement,
  useEffect,
  useId,
  useRef,
  useState,
  type ReactNode,
  type ComponentProps,
} from "react";
import {
  ChevronRight,
  ChevronLeft,
  Search,
  Star,
  MoreHorizontal,
} from "lucide-react";
import { cn } from "../lib/utils";
import { Band, BandTitle } from "./Band";

/* ---------------------------------- Breadcrumbs --------------------------- */

export function Breadcrumbs({
  items,
  tone = "ink",
}: {
  items: { label: string; href?: string }[];
  /** `light` on a brand-dark band. */
  tone?: "ink" | "light";
}) {
  const light = tone === "light";
  return (
    <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs">
      {items.map((item, i) => (
        <span key={i} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={13} className={light ? "text-blue-300" : "text-ink-300"} />}
          {item.href && i < items.length - 1 ? (
            <Link
              href={item.href}
              className={cn(
                "font-medium underline-offset-4 transition-colors pointer-coarse:-my-3.5 pointer-coarse:py-3.5",
                light ? "text-blue-100 hover:text-white hover:underline" : "text-ink-500 hover:text-accent-ink",
              )}
            >
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className={cn("font-semibold", light ? "text-white" : "text-ink-800")}>
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/* ------------------------------- Search input ----------------------------- */

export function SearchInput({
  className,
  wrapClassName,
  ...props
}: { wrapClassName?: string } & ComponentProps<"input">) {
  return (
    <label
      className={cn(
        "group flex h-11 cursor-text items-center gap-2.5 rounded-xl border border-ink-200 bg-white px-3.5 transition-all focus-within:border-accent-line focus-within:ring-4 focus-within:ring-accent/10",
        wrapClassName,
      )}
    >
      <Search size={17} className="shrink-0 text-ink-400 group-focus-within:text-accent" />
      <input
        type="search"
        className={cn(
          "h-full w-full bg-transparent text-sm font-medium text-ink-900 outline-none placeholder:font-normal placeholder:text-ink-400 [&::-webkit-search-cancel-button]:appearance-none",
          className,
        )}
        {...props}
      />
    </label>
  );
}

/* ----------------------------------- Tabs --------------------------------- */

export function Tabs({
  tabs,
  value,
  onChange,
  className,
  variant = "pill",
}: {
  tabs: { key: string; label: string; count?: number }[];
  value: string;
  onChange: (k: string) => void;
  className?: string;
  variant?: "pill" | "underline";
}) {
  if (variant === "underline") {
    return (
      <div className={cn("flex gap-6 overflow-x-auto border-b border-ink-100", className)}>
        {tabs.map((t) => (
          <button
            key={t.key}
            type="button"
            aria-pressed={value === t.key}
            onClick={() => onChange(t.key)}
            className={cn(
              "relative -mb-px shrink-0 border-b-2 pb-3 pointer-coarse:pt-3 text-sm font-semibold transition-colors",
              value === t.key
                ? "border-accent text-accent-ink"
                : "border-transparent text-ink-500 hover:text-ink-800",
            )}
          >
            {t.label}
            {t.count !== undefined && (
              <span
                className={cn(
                  "ml-2 rounded-full px-1.5 py-0.5 text-[0.6875rem] font-bold",
                  value === t.key ? "bg-accent-soft text-accent-ink" : "bg-ink-100 text-ink-600",
                )}
              >
                {t.count}
              </span>
            )}
          </button>
        ))}
      </div>
    );
  }

  return (
    <div
      className={cn(
        // One row: on a phone it scrolls sideways inside itself rather than wrapping (QA V8).
        "scroll-slim inline-flex max-w-full gap-1 overflow-x-auto rounded-xl border border-ink-100 bg-ink-50 p-1",
        className,
      )}
    >
      {tabs.map((t) => (
        <button
          key={t.key}
          type="button"
          aria-pressed={value === t.key}
          onClick={() => onChange(t.key)}
          className={cn(
            "shrink-0 rounded-lg px-3.5 py-2 whitespace-nowrap pointer-coarse:min-h-11 text-[0.8125rem] font-semibold transition-all duration-200",
            value === t.key
              ? "bg-white text-ink-900 shadow-sm"
              : "text-ink-500 hover:text-ink-800",
          )}
        >
          {t.label}
          {t.count !== undefined && (
            <span className="ml-1.5 text-[0.6875rem] font-bold text-ink-400">{t.count}</span>
          )}
        </button>
      ))}
    </div>
  );
}

/* -------------------------------- Dropdown -------------------------------- */

export function Dropdown({
  trigger,
  children,
  align = "right",
  className,
  panelClassName,
}: {
  trigger: ReactNode;
  children: ReactNode | ((close: () => void) => ReactNode);
  align?: "left" | "right";
  className?: string;
  panelClassName?: string;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const triggerBox = useRef<HTMLDivElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const panelId = useId();
  const focusTrigger = () => triggerBox.current?.querySelector<HTMLElement>("button, a[href], [tabindex]")?.focus();

  useEffect(() => {
    if (!open) return;
    // Focus moves into the menu, so keyboard users land on its first item (QA F15).
    const frame = requestAnimationFrame(() => panel.current?.querySelector<HTMLElement>("a[href], button:not([disabled]), input, [tabindex]")?.focus());
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      setOpen(false);
      focusTrigger();
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  // The trigger says whether the menu is open, and which panel it opens.
  const labelledTrigger = isValidElement<Record<string, unknown>>(trigger)
    ? cloneElement(trigger, { "aria-expanded": open, "aria-controls": open ? panelId : undefined })
    : trigger;

  return (
    <div
      ref={ref}
      className={cn("relative", className)}
      // Tabbing out of the menu closes it.
      onBlur={(e) => {
        if (open && ref.current && e.relatedTarget instanceof Node && !ref.current.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <div ref={triggerBox} onClick={() => setOpen((o) => !o)}>
        {labelledTrigger}
      </div>
      {open && (
        <div
          ref={panel}
          id={panelId}
          className={cn(
            "absolute z-50 mt-2 min-w-[13rem] animate-[var(--animate-slide-down)] overflow-hidden rounded-2xl border border-ink-100 bg-white p-1.5 shadow-[var(--shadow-lift)]",
            align === "right" ? "right-0" : "left-0",
            panelClassName,
          )}
        >
          {typeof children === "function" ? children(() => setOpen(false)) : children}
        </div>
      )}
    </div>
  );
}

export function MenuItem({
  icon,
  children,
  onClick,
  href,
  tone = "default",
  meta,
}: {
  icon?: ReactNode;
  children: ReactNode;
  onClick?: () => void;
  href?: string;
  tone?: "default" | "danger";
  meta?: ReactNode;
}) {
  const cls = cn(
    "flex w-full items-center gap-2.5 rounded-xl px-3 py-2.5 text-left text-sm font-medium transition-colors",
    tone === "danger"
      ? "text-rose-600 hover:bg-rose-50"
      : "text-ink-700 hover:bg-ink-100 hover:text-ink-900",
  );
  const inner = (
    <>
      {icon && <span className="shrink-0 opacity-70">{icon}</span>}
      <span className="flex-1 truncate">{children}</span>
      {meta && <span className="shrink-0 text-xs text-ink-400">{meta}</span>}
    </>
  );
  if (href)
    return (
      <Link href={href} className={cls} onClick={onClick}>
        {inner}
      </Link>
    );
  return (
    <button type="button" onClick={onClick} className={cls}>
      {inner}
    </button>
  );
}

export function MenuDivider() {
  return <div className="my-1.5 h-px bg-ink-100" />;
}

/* ------------------------------- Pagination ------------------------------- */

export function Pagination({
  page,
  pages,
  onChange,
  total,
  perPage,
}: {
  page: number;
  pages: number;
  onChange: (p: number) => void;
  total?: number;
  perPage?: number;
}) {
  const nums: (number | "…")[] = [];
  for (let i = 1; i <= pages; i++) {
    if (i === 1 || i === pages || Math.abs(i - page) <= 1) nums.push(i);
    else if (nums[nums.length - 1] !== "…") nums.push("…");
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-4 border-t border-ink-100 px-5 py-3.5">
      {total !== undefined && perPage !== undefined ? (
        <p className="text-xs text-ink-500">
          Showing{" "}
          <span className="font-semibold text-ink-700">
            {total === 0 ? 0 : (page - 1) * perPage + 1}–{Math.min(page * perPage, total)}
          </span>{" "}
          of <span className="font-semibold text-ink-700">{total}</span>
        </p>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-1">
        <button
          onClick={() => onChange(Math.max(1, page - 1))}
          disabled={page === 1}
          aria-label="Previous page"
          className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <ChevronLeft size={16} />
        </button>
        {nums.map((n, i) =>
          n === "…" ? (
            <span key={`e${i}`} className="px-1 text-ink-300">
              <MoreHorizontal size={14} />
            </span>
          ) : (
            <button
              key={n}
              onClick={() => onChange(n)}
              className={cn(
                "h-9 min-w-9 pointer-coarse:h-11 pointer-coarse:min-w-11 rounded-lg px-2 text-sm font-semibold transition-colors",
                n === page
                  ? "bg-ink-900 text-white"
                  : "text-ink-600 hover:bg-ink-100",
              )}
            >
              {n}
            </button>
          ),
        )}
        <button
          onClick={() => onChange(Math.min(pages, page + 1))}
          disabled={page === pages || pages === 0}
          aria-label="Next page"
          className="flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg text-ink-500 transition-colors hover:bg-ink-100 disabled:opacity-35 disabled:hover:bg-transparent"
        >
          <ChevronRight size={16} />
        </button>
      </div>
    </div>
  );
}

/* ---------------------------------- Rating -------------------------------- */

export function Rating({
  value,
  count,
  size = 14,
  className,
}: {
  value: number;
  count?: number;
  size?: number;
  className?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-1.5", className)}>
      <span className="inline-flex items-center gap-0.5">
        {[0, 1, 2, 3, 4].map((i) => (
          <Star
            key={i}
            size={size}
            className={
              i < Math.round(value) ? "fill-amber-500 text-amber-500" : "text-ink-200 fill-ink-200"
            }
          />
        ))}
      </span>
      <span className="text-xs font-bold text-ink-800">{value.toFixed(1)}</span>
      {count !== undefined && (
        <span className="text-xs text-ink-400">({count})</span>
      )}
    </span>
  );
}

/* --------------------------------- Progress ------------------------------- */

export function Progress({
  value,
  tone = "accent",
  className,
  size = "md",
}: {
  value: number;
  tone?: "accent" | "flame" | "blue" | "mint" | "magenta" | "violet";
  className?: string;
  size?: "sm" | "md";
}) {
  const bar = {
    accent: "bg-accent",
    flame: "bg-flame-500",
    blue: "bg-blue-500",
    mint: "bg-mint-500",
    magenta: "bg-magenta-500",
    violet: "bg-violet-500",
  }[tone];
  return (
    <div
      className={cn(
        "w-full overflow-hidden rounded-full bg-ink-100",
        size === "sm" ? "h-1.5" : "h-2",
        className,
      )}
    >
      <div
        className={cn("h-full rounded-full transition-[width] duration-700 ease-[var(--ease-out-soft)]", bar)}
        style={{ width: `${Math.min(100, Math.max(0, value))}%` }}
      />
    </div>
  );
}

/* ------------------------------- Empty state ------------------------------ */

export function EmptyState({
  icon,
  title,
  body,
  action,
}: {
  icon: ReactNode;
  title: string;
  body?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center px-6 py-14 text-center">
      {/* A soft halo in the portal's accent, so an empty list looks designed rather than broken. */}
      <span className="mb-5 flex h-16 w-16 items-center justify-center rounded-full bg-accent-soft text-accent ring-8 ring-accent-soft/50">
        {icon}
      </span>
      <p className="font-display text-lg font-bold text-ink-900">{title}</p>
      {body && <p className="mt-1.5 max-w-sm text-sm leading-relaxed text-ink-600">{body}</p>}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

/* --------------------------------- Section -------------------------------- */

/**
 * The top of every portal page: a brand-dark band like the public PageHero
 * (docs/design/MASTER.md, Portals). `title` is the bold point; `lead`, when
 * given, is the light lead-in before it. Buttons in `action` sit on navy, so
 * pass `glass` for the secondary ones.
 */
export function PageHeading({
  title,
  lead,
  subtitle,
  crumbs,
  action,
}: {
  title: string;
  lead?: string;
  subtitle?: string;
  crumbs?: { label: string; href?: string }[];
  action?: ReactNode;
}) {
  return (
    <Band as="header" className="mb-6 px-5 py-7 sm:px-8 sm:py-8 lg:px-10">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-6">
        <div className="min-w-0 max-w-3xl">
          {crumbs && <Breadcrumbs items={crumbs} tone="light" />}
          <BandTitle light={lead} strong={title} className={crumbs ? "mt-4" : undefined} />
          {subtitle && <p className="mt-3 max-w-2xl text-[0.9375rem] leading-relaxed text-blue-100">{subtitle}</p>}
        </div>
        {action && (
          // Phones: each button keeps its label on one line, wraps to its own row if it must, then fills it.
          <div className="flex w-full flex-wrap items-center gap-2.5 sm:w-auto [&>*]:flex-auto [&>*]:whitespace-nowrap sm:[&>*]:flex-none">
            {action}
          </div>
        )}
      </div>
    </Band>
  );
}
