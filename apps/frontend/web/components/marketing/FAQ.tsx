"use client";

import { useId, useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";

export function FAQ({
  items,
}: {
  items: { q: string; a: string }[];
}) {
  const [open, setOpen] = useState<number | null>(0);
  const id = useId();

  return (
    <div className="divide-y divide-ink-100 overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q}>
            <button
              id={`${id}-q${i}`}
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              aria-controls={`${id}-a${i}`}
              className="flex w-full items-center gap-4 px-6 py-5 text-left transition-colors hover:bg-ink-50/60 focus-visible:bg-ink-50/60 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none focus-visible:ring-inset sm:px-7"
            >
              <span aria-hidden className={cn("w-6 shrink-0 font-display text-sm font-bold tabular-nums transition-colors", isOpen ? "text-flame-600" : "text-ink-500")}>
                {String(i + 1).padStart(2, "0")}
              </span>
              <span
                className={cn(
                  "flex-1 font-display text-[0.9375rem] font-bold transition-colors sm:text-base",
                  isOpen ? "text-flame-600" : "text-ink-900",
                )}
              >
                {item.q}
              </span>
              <span
                className={cn(
                  "flex h-8 w-8 shrink-0 items-center justify-center rounded-full transition-all duration-300",
                  isOpen
                    ? "rotate-45 bg-flame-500 text-white"
                    : "bg-ink-100 text-ink-500",
                )}
              >
                <Plus size={16} strokeWidth={2.5} aria-hidden />
              </span>
            </button>
            <div
              id={`${id}-a${i}`}
              role="region"
              aria-labelledby={`${id}-q${i}`}
              inert={!isOpen}
              className="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <p className="pr-6 pb-6 pl-16 text-sm leading-relaxed text-ink-600 sm:pr-20 sm:pl-[4.25rem]">
                  {item.a}
                </p>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
}
