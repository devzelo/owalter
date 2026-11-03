"use client";

import type { ReactNode } from "react";
import { useParallax } from "@/lib/use-parallax";

/** Floats its children against the scroll: for chips, cards and shapes over images. */
export function Parallax({ speed = 0.08, className, children }: { speed?: number; className?: string; children: ReactNode }) {
  const ref = useParallax<HTMLDivElement>(speed, 80);
  return (
    <div ref={ref} className={className}>
      {children}
    </div>
  );
}
