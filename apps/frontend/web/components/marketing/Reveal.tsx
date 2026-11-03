"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@owalter/ui/lib/utils";

/** Fades content up as it enters the viewport. Staggers via `delay`. */
export function Reveal({
  children,
  delay = 0,
  className,
  as: Tag = "div",
  instant = false,
}: {
  children: ReactNode;
  delay?: number;
  className?: string;
  as?: "div" | "section" | "li" | "span";
  /** Above the fold: animate on first paint with CSS, without waiting for scripts. */
  instant?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [seen, setSeen] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el || instant) return;
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setSeen(true);
          io.disconnect();
        }
      },
      { threshold: 0.12, rootMargin: "0px 0px -60px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [instant]);

  return (
    <Tag
      ref={ref as never}
      className={cn("reveal min-w-0", instant ? "reveal-instant" : seen && "reveal-in", className)}
      style={instant ? { animationDelay: `${delay}ms` } : { transitionDelay: `${delay}ms` }}
    >
      {children}
    </Tag>
  );
}

export function SectionLabel({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-2 rounded-full border border-flame-200 bg-flame-50 px-3.5 py-1.5 text-[0.6875rem] font-bold tracking-[0.12em] text-flame-600 uppercase">
      <span className="h-1.5 w-1.5 rounded-full bg-flame-500" />
      {children}
    </span>
  );
}
