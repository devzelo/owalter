"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import Image from "next/image";
import { ImageIcon } from "lucide-react";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { cn } from "@owalter/ui/lib/utils";
import { IMAGE_BRIEFS, type ImageBrief, type ImageSlot } from "@/lib/data/images";
import { useParallax } from "@/lib/use-parallax";

const SHOW_BRIEFS = process.env.NODE_ENV !== "production";

/** How far a parallax layer overhangs its frame, top and bottom. */
const OVERHANG = 0.14;

/**
 * Every photo on the public site sits in one of these (docs/design/MASTER.md
 * §5): a fixed ratio, filled edge to edge. Until the practice supplies the
 * photo, a branded duotone stands in, and in development the slot also says
 * what's needed and how to brief it (docs/design/IMAGES.md), so a missing
 * photo is obvious before launch and invisible to visitors after.
 *
 * `parallax` (0.05–0.2) lets the picture drift against the scroll inside its
 * frame; the frame itself stays put, so layout never moves.
 *
 * Photos go through next/image (plan §5.7): each browser gets a file sized for
 * the frame, in WebP or AVIF. `sizes` says how wide the frame is drawn.
 */
export function MediaFrame({
  slot,
  ratio = "4/3",
  className,
  rounded = "rounded-[1.5rem]",
  priority = false,
  sizes = "(min-width: 1024px) 50vw, 100vw",
  parallax = 0,
  zoomOnHover = false,
  children,
}: {
  slot: ImageSlot;
  /** CSS aspect-ratio, e.g. "4/3", "3/4", "16/9". Omit with an explicit height. */
  ratio?: string;
  className?: string;
  rounded?: string;
  priority?: boolean;
  /** How wide the frame is drawn at each breakpoint (the `sizes` attribute). */
  sizes?: string;
  parallax?: number;
  /** Slow zoom when a parent `group` is hovered. */
  zoomOnHover?: boolean;
  /** Overlays: chips, captions, gradients. Drawn above the image. */
  children?: ReactNode;
}) {
  const brief: ImageBrief = IMAGE_BRIEFS[slot];
  const img = useRef<HTMLImageElement>(null);
  // The layer overhangs its frame by OVERHANG at each end; it never travels further.
  const layer = useParallax<HTMLDivElement>(parallax, (el) => (el.parentElement?.offsetHeight ?? 0) * OVERHANG);
  const [state, setState] = useState<"loading" | "loaded" | "failed">(brief.src ? "loading" : "failed");

  // An image can finish before React attaches onLoad; check once mounted.
  useEffect(() => {
    const el = img.current;
    if (el?.complete) setState(el.naturalWidth > 0 ? "loaded" : "failed");
  }, []);

  return (
    <div className={cn("relative isolate overflow-hidden bg-blue-900", rounded, className)} style={ratio ? { aspectRatio: ratio } : undefined}>
      <div
        ref={layer}
        className={cn(parallax ? "absolute inset-x-0 -top-[14%] -bottom-[14%] will-change-transform" : "absolute inset-0")}
      >
        {/* The stand-in: always underneath, so nothing flashes while a photo loads. */}
        <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_85%_10%,rgb(232_81_31/0.35),transparent_55%),linear-gradient(160deg,var(--color-blue-700),var(--color-blue-950))]">
          <LogoMark tone="white" className="absolute right-6 bottom-6 h-10 w-auto opacity-25" idSuffix={`-frame-${slot}`} />
        </div>

        {brief.src && state !== "failed" && (
          <Image
            ref={img}
            src={brief.src}
            alt={brief.alt}
            fill
            sizes={sizes}
            priority={priority}
            onLoad={() => setState("loaded")}
            onError={() => setState("failed")}
            className={cn(
              "object-cover transition-[opacity,transform] duration-700 ease-[var(--ease-out-soft)]",
              brief.position,
              // Priority photos are often the largest element on the page: show them from the first paint,
              // not after scripts run (that cost up to 4.6 s of LCP on a phone).
              priority || state === "loaded" ? "opacity-100" : "opacity-0",
              zoomOnHover && "group-hover:scale-[1.06]",
            )}
          />
        )}
      </div>

      {SHOW_BRIEFS && state === "failed" && (
        <div className="absolute inset-x-3 top-3 z-10 rounded-xl bg-white/92 p-3 text-left text-[0.6875rem] leading-snug text-ink-800 shadow-sm">
          <p className="flex items-center gap-1.5 font-bold text-flame-700">
            <ImageIcon size={12} aria-hidden /> Image needed · {slot}
          </p>
          <p className="mt-1 font-semibold">{brief.subject}</p>
          {brief.realOnly ? (
            <p className="mt-1 text-ink-500">Real photo from the practice only: no AI or stock.</p>
          ) : (
            brief.prompt && <p className="mt-1 line-clamp-3 text-ink-500">Prompt: {brief.prompt}</p>
          )}
        </div>
      )}

      {children}
    </div>
  );
}
