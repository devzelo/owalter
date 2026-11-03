"use client";

import { useEffect, useRef } from "react";

/**
 * A thin vermilion bar along the top of the window showing how far through the
 * article you are. It follows the scroll directly rather than animating, so it
 * behaves the same with reduced motion. Decorative: hidden from screen readers.
 */
export function ReadingProgress({ targetId }: { targetId: string }) {
  const bar = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const target = document.getElementById(targetId);
    if (!target || !bar.current) return;
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = target.getBoundingClientRect();
      const read = window.innerHeight * 0.35 - box.top;
      const progress = Math.min(1, Math.max(0, read / box.height));
      if (bar.current) bar.current.style.transform = `scaleX(${progress.toFixed(3)})`;
    };
    const schedule = () => {
      if (!frame) frame = requestAnimationFrame(update);
    };
    update();
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, [targetId]);

  return <div ref={bar} aria-hidden style={{ transform: "scaleX(0)" }} className="fixed inset-x-0 top-0 z-[70] h-1 origin-left bg-flame-550" />;
}
