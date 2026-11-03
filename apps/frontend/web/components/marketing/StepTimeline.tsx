"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { cn } from "@owalter/ui/lib/utils";

export type TimelineStep = { icon: ReactNode; title: string; body: string };

/**
 * Numbered steps joined by a line that fills as you read down, each step
 * lighting up when it reaches the reading line (60% down the viewport). With
 * reduced motion, or before scripts run, everything shows as reached.
 */
export function StepTimeline({ steps }: { steps: TimelineStep[] }) {
  const listRef = useRef<HTMLOListElement>(null);
  const trackRef = useRef<HTMLSpanElement>(null);
  const fillRef = useRef<HTMLSpanElement>(null);
  const [reached, setReached] = useState(steps.length);

  useEffect(() => {
    const list = listRef.current;
    const track = trackRef.current;
    if (!list || !track) return;
    const animate = !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = list.getBoundingClientRect();
      const icons = Array.from(list.querySelectorAll("[data-step-icon]"), (el) => el.getBoundingClientRect());
      if (icons.length === 0) return;
      // From the first icon's centre to the last one's.
      const top = icons[0]!.top + icons[0]!.height / 2 - box.top;
      const height = icons.at(-1)!.top + icons.at(-1)!.height / 2 - box.top - top;
      track.style.top = `${top}px`;
      track.style.height = `${height}px`;
      if (!animate) return;
      const line = window.innerHeight * 0.6;
      const progress = height > 0 ? Math.min(1, Math.max(0, (line - box.top - top) / height)) : 1;
      if (fillRef.current) fillRef.current.style.transform = `scaleY(${progress.toFixed(3)})`;
      setReached(icons.filter((r) => r.top + r.height / 2 < line).length);
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    if (animate) window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <ol ref={listRef} className="relative space-y-5">
      {/* Runs through the centre of each step's icon; placed by the effect above. */}
      <span ref={trackRef} aria-hidden className="absolute top-12 bottom-12 left-[3.75rem] z-[1] w-0.5 -translate-x-1/2 rounded-full bg-ink-100 sm:left-[4.25rem]">
        <span ref={fillRef} className="absolute inset-0 origin-top rounded-full bg-gradient-to-b from-flame-500 to-blue-500" />
      </span>
      {steps.map((step, i) => {
        const on = i < reached;
        return (
          // No fade-in wrapper: its stacking context would put the line over the icons.
          <li key={step.title}>
            <div
              className={cn(
                "flex gap-5 rounded-[1.75rem] border bg-white p-6 transition-[border-color,box-shadow] duration-500 sm:gap-6 sm:p-8",
                on ? "border-flame-100 shadow-[var(--shadow-lift)]" : "border-ink-100",
              )}
            >
              <span
                data-step-icon
                className={cn(
                  "relative z-[2] flex h-[4.5rem] w-[4.5rem] shrink-0 items-center justify-center rounded-full ring-8 ring-white transition-[background-color,color,scale] duration-500",
                  on ? "scale-100 bg-flame-550 text-white" : "scale-95 bg-cream-100 text-flame-600",
                )}
              >
                {step.icon}
                <span className="absolute -top-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full bg-blue-950 text-xs font-bold text-white ring-2 ring-white">
                  {i + 1}
                </span>
              </span>
              <div className="min-w-0">
                <h3 className="font-display text-2xl font-bold text-ink-900">{step.title}</h3>
                <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-600">{step.body}</p>
              </div>
            </div>
          </li>
        );
      })}
    </ol>
  );
}
