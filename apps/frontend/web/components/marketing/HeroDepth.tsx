"use client";

import { useEffect, useRef } from "react";
import { Parallax } from "./Parallax";

/**
 * The homepage hero's background (docs/design/MASTER.md §4.1): layers that
 * move at different speeds as you scroll, and a faint light that follows the
 * pointer on desktop. All decoration, behind the content; nothing moves for
 * people who prefer reduced motion.
 */
export function HeroDepth() {
  const lightRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const light = lightRef.current;
    const hero = light?.parentElement;
    if (!light || !hero) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce), (pointer: coarse)").matches) return;
    let frame = 0;
    let x = 0;
    let y = 0;
    const paint = () => {
      frame = 0;
      light.style.setProperty("--x", `${x}px`);
      light.style.setProperty("--y", `${y}px`);
      light.style.opacity = "1";
    };
    const move = (e: PointerEvent) => {
      const box = hero.getBoundingClientRect();
      x = e.clientX - box.left;
      y = e.clientY - box.top;
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const leave = () => {
      light.style.opacity = "0";
    };
    hero.addEventListener("pointermove", move, { passive: true });
    hero.addEventListener("pointerleave", leave);
    return () => {
      hero.removeEventListener("pointermove", move);
      hero.removeEventListener("pointerleave", leave);
      cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <>
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {/* Base light: blue behind the booking card, a warm hint bottom left. */}
        <div className="absolute inset-0 bg-[radial-gradient(50%_70%_at_78%_20%,rgb(43_91_169/0.5),transparent_70%),radial-gradient(45%_55%_at_0%_100%,rgb(232_81_31/0.15),transparent_70%)]" />
        {/* A fine dot grid, fading out downwards. */}
        <div className="absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,#000,transparent_80%)]" />

        {/* Rings behind the card, the furthest layer: they barely move. */}
        <Parallax speed={0.04} className="absolute top-1/2 right-[-14rem] -translate-y-1/2 sm:right-[-10rem] lg:right-[-6rem]">
          <svg viewBox="0 0 800 800" className="h-[46rem] w-[46rem] lg:h-[54rem] lg:w-[54rem]">
            {[390, 320, 250, 180].map((r, i) => (
              <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="white" strokeOpacity={0.04 + i * 0.015} strokeWidth="1.5" />
            ))}
          </svg>
        </Parallax>

        {/* Soft orbs, nearer: they drift further. */}
        <Parallax speed={0.12} className="absolute top-[-6rem] right-[18%]">
          <div className="h-80 w-80 rounded-full bg-blue-500/25 blur-3xl motion-safe:animate-blob" />
        </Parallax>
        <Parallax speed={-0.1} className="absolute bottom-[-8rem] left-[22%]">
          <div className="h-96 w-96 rounded-full bg-flame-500/12 blur-3xl motion-safe:animate-blob [animation-delay:-9s]" />
        </Parallax>

        {/* A hairline horizon where the hero meets the page. */}
        <div className="absolute inset-x-0 bottom-0 h-px bg-gradient-to-r from-transparent via-white/15 to-transparent" />
      </div>

      <div
        ref={lightRef}
        aria-hidden
        className="pointer-events-none absolute inset-0 -z-10 opacity-0 transition-opacity duration-500 [background:radial-gradient(28rem_circle_at_var(--x)_var(--y),rgb(255_255_255/0.06),transparent_70%)]"
      />
    </>
  );
}
