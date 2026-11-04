"use client";

import { useEffect, useRef } from "react";
import { cn } from "@owalter/ui/lib/utils";

/**
 * A statement whose words light up as it scrolls through the middle of the
 * screen, so it reads like it's being said. Screen readers get the plain
 * sentence; with reduced motion, or before scripts run, every word is lit
 * (`--lit` falls back to 1).
 * `accent` is the closing phrase, drawn bold in vermilion.
 */
export function ScrollHighlight({ text, accent, className }: { text: string; accent: string; className?: string }) {
  const ref = useRef<HTMLParagraphElement>(null);
  const words = text.split(/\s+/).filter(Boolean);
  const accentWords = accent.split(/\s+/).filter(Boolean);

  useEffect(() => {
    const el = ref.current;
    if (!el || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const spans = Array.from(el.querySelectorAll<HTMLSpanElement>("[data-word]"));
    let frame = 0;
    const update = () => {
      frame = 0;
      const box = el.getBoundingClientRect();
      // 0 when the statement's top reaches 85% of the screen, 1 when its bottom reaches 45%.
      const startY = window.innerHeight * 0.85;
      const endY = window.innerHeight * 0.45;
      const progress = Math.min(1, Math.max(0, (startY - box.top) / (startY - endY + box.height)));
      const lit = progress * spans.length;
      spans.forEach((span, i) => {
        span.style.setProperty("--lit", Math.min(1, Math.max(0, lit - i)).toFixed(2));
      });
    };
    let near = false;
    const schedule = () => {
      if (near && !frame) frame = requestAnimationFrame(update);
    };
    // Measures only near the viewport (as useParallax does), with one last update on the way
    // out so the words settle fully lit or unlit.
    const watch = new IntersectionObserver(
      ([entry]) => {
        const was = near;
        near = Boolean(entry?.isIntersecting);
        if ((near || was) && !frame) frame = requestAnimationFrame(update);
      },
      { rootMargin: "25% 0px" },
    );
    watch.observe(el);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", schedule);
    return () => {
      watch.disconnect();
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", schedule);
      cancelAnimationFrame(frame);
    };
  }, []);

  // Unlit words are white at 35%: still 3.1:1 on the navy, enough for text this large.
  const word = (w: string, i: number, accented: boolean) => (
    <span key={`${accented ? "a" : "t"}${i}`}>
      <span
        data-word
        className={cn("transition-[color] duration-200", accented && "font-bold")}
        style={{
          color: `color-mix(in srgb, ${accented ? "var(--color-flame-400)" : "#fff"} calc(var(--lit, 1) * 100%), rgb(255 255 255 / 0.35))`,
        }}
      >
        {w}
      </span>{" "}
    </span>
  );

  return (
    <p ref={ref} className={className}>
      <span className="sr-only">{`${text} ${accent}`}</span>
      <span aria-hidden>
        &ldquo;{words.map((w, i) => word(w, i, false))}
        {accentWords.map((w, i) => word(w, i, true))}
        <span className="-ml-[0.25em]">&rdquo;</span>
      </span>
    </p>
  );
}
