"use client";

import { useEffect, useRef } from "react";

/**
 * Moves an element against the scroll, for depth (docs/design/MASTER.md §6).
 * `speed` is the share of the scroll distance it lags by: 0.1 is subtle, 0.3
 * strong. `maxShift` caps the movement in px, for image layers that only
 * overhang their frame by so much. One passive listener per element, batched
 * per animation frame. Nothing moves for people who prefer reduced motion.
 */
export function useParallax<T extends HTMLElement>(
  speed: number,
  maxShift: number | ((el: T) => number) = Number.POSITIVE_INFINITY,
) {
  const ref = useRef<T>(null);
  const limit = useRef(maxShift);
  limit.current = maxShift;

  useEffect(() => {
    const el = ref.current;
    if (!el || !speed) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)");
    if (reduce.matches) return;

    const frameEl = el.parentElement ?? el;
    let frame = 0;
    let near = false;
    const update = () => {
      frame = 0;
      const box = frameEl.getBoundingClientRect();
      // Zero when the frame sits in the middle of the viewport.
      const fromCentre = box.top + box.height / 2 - window.innerHeight / 2;
      const cap = typeof limit.current === "function" ? limit.current(el) : limit.current;
      const shift = Math.max(-cap, Math.min(cap, -fromCentre * speed));
      el.style.transform = `translate3d(0, ${shift.toFixed(1)}px, 0)`;
    };
    const schedule = () => {
      if (near && !frame) frame = requestAnimationFrame(update);
    };
    // Measures only near the viewport: measuring a frame in an off-screen section
    // would make the browser lay that section out early (content-visibility, §5.7).
    const watch = new IntersectionObserver(
      ([entry]) => {
        near = Boolean(entry?.isIntersecting);
        schedule();
      },
      { rootMargin: "25% 0px" },
    );
    watch.observe(frameEl);

    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
      el.style.transform = "";
    };
  }, [speed]);

  return ref;
}
