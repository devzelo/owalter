"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";

export function FAQ({
  items,
}: {
  items: { q: string; a: string }[];
}) {
  const [open, setOpen] = useState<number | null>(0);

  return (
    <div className="divide-y divide-ink-100 overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
      {items.map((item, i) => {
        const isOpen = open === i;
        return (
          <div key={item.q}>
            <button
              onClick={() => setOpen(isOpen ? null : i)}
              aria-expanded={isOpen}
              className="flex w-full items-center justify-between gap-5 px-6 py-5 text-left transition-colors hover:bg-ink-50/60 sm:px-7"
            >
              <span
                className={cn(
                  "font-display text-[0.9375rem] font-bold transition-colors sm:text-base",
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
                <Plus size={16} strokeWidth={2.5} />
              </span>
            </button>
            <div
              className="grid transition-[grid-template-rows] duration-300 ease-[var(--ease-out-soft)]"
              style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}
            >
              <div className="overflow-hidden">
                <p className="px-6 pb-6 text-sm leading-relaxed text-ink-500 sm:px-7 sm:pr-20">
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
