import type { ReactNode } from "react";
import { cn } from "../lib/utils";

export function Table({
  head,
  children,
  className,
  label = "Table",
}: {
  head: ReactNode[];
  children: ReactNode;
  className?: string;
  /** Names the scroll region; it's focusable so keyboard users can scroll it. */
  label?: string;
}) {
  return (
    <div
      role="region"
      aria-label={label}
      tabIndex={0}
      className={cn("scroll-slim relative w-full overflow-x-auto", className)}
    >
      <table className="w-full min-w-[46rem] border-collapse text-left">
        <thead>
          <tr className="border-b border-ink-100">
            {head.map((h, i) => (
              <th
                key={i}
                className="px-5 py-3 text-[0.6875rem] font-bold tracking-[0.08em] text-ink-400 uppercase"
              >
                {h || <span className="sr-only">Actions</span>}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-ink-100">{children}</tbody>
      </table>
    </div>
  );
}

export function Tr({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <tr className={cn("group transition-colors hover:bg-ink-50/70", className)}>
      {children}
    </tr>
  );
}

export function Td({
  children,
  className,
  colSpan,
}: {
  children: ReactNode;
  className?: string;
  colSpan?: number;
}) {
  return (
    <td colSpan={colSpan} className={cn("px-5 py-4 text-sm text-ink-600", className)}>
      {children}
    </td>
  );
}
