import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";

/**
 * One row in a list of articles, episodes or series: title and meta, with an
 * arrow that slides in on hover or keyboard focus (as on the homepage).
 */
export function HubLink({
  href,
  title,
  meta,
  icon,
  className,
}: {
  href: string;
  title: string;
  meta?: ReactNode;
  /** A small icon in a chip before the title. */
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <Link
      href={href}
      className={cn(
        "group flex items-start gap-3 rounded-xl py-3.5 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none",
        className,
      )}
    >
      {icon && (
        <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-cream-100 text-flame-600 transition-colors duration-200 group-hover:bg-flame-550 group-hover:text-white">
          {icon}
        </span>
      )}
      <span className="min-w-0 flex-1">
        <span className="block text-[0.9375rem] leading-snug font-semibold text-ink-800 underline-offset-2 group-hover:text-blue-600 group-focus-visible:underline">
          {title}
        </span>
        {meta && <span className="mt-1 block text-[0.8125rem] text-ink-500">{meta}</span>}
      </span>
      <ArrowUpRight
        size={16}
        aria-hidden
        className="mt-0.5 shrink-0 -translate-x-1 text-blue-600 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
      />
    </Link>
  );
}
