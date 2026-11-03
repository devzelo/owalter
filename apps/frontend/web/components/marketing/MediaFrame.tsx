"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";
import { ImageIcon } from "lucide-react";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { cn } from "@owalter/ui/lib/utils";
import { IMAGE_BRIEFS, type ImageBrief, type ImageSlot } from "@/lib/data/images";

const SHOW_BRIEFS = process.env.NODE_ENV !== "production";

/**
 * Every photo on the public site sits in one of these (docs/design/MASTER.md
 * §5): a fixed ratio, filled edge to edge. Until the practice supplies the
 * photo, a branded duotone stands in, and in development the slot also says
 * what's needed and how to brief it (docs/design/IMAGES.md), so a missing
 * photo is obvious before launch and invisible to visitors after.
 */
export function MediaFrame({
  slot,
  ratio = "4/3",
  className,
  rounded = "rounded-[1.5rem]",
  priority = false,
  children,
}: {
  slot: ImageSlot;
  /** CSS aspect-ratio, e.g. "4/3", "3/4", "16/9". */
  ratio?: string;
  className?: string;
  rounded?: string;
  priority?: boolean;
  /** Overlays: chips, captions. Drawn above the image. */
  children?: ReactNode;
}) {
  const brief: ImageBrief = IMAGE_BRIEFS[slot];
  const ref = useRef<HTMLImageElement>(null);
  const [state, setState] = useState<"loading" | "loaded" | "failed">(brief.src ? "loading" : "failed");

  // An image can finish before React attaches onLoad; check once mounted.
  useEffect(() => {
    const el = ref.current;
    if (el?.complete) setState(el.naturalWidth > 0 ? "loaded" : "failed");
  }, []);

  return (
    <div className={cn("relative isolate overflow-hidden bg-blue-900", rounded, className)} style={{ aspectRatio: ratio }}>
      {/* The stand-in: always underneath, so nothing flashes while a photo loads. */}
      <div aria-hidden className="absolute inset-0 bg-[radial-gradient(120%_90%_at_85%_10%,rgb(232_81_31/0.35),transparent_55%),linear-gradient(160deg,var(--color-blue-700),var(--color-blue-950))]">
        <LogoMark tone="white" className="absolute right-6 bottom-6 h-10 w-auto opacity-25" idSuffix={`-frame-${slot}`} />
      </div>

      {brief.src && state !== "failed" && (
        // eslint-disable-next-line @next/next/no-img-element -- static export: plain <img>, sized by its frame
        <img
          ref={ref}
          src={brief.src}
          alt={brief.alt}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          fetchPriority={priority ? "high" : undefined}
          onLoad={() => setState("loaded")}
          onError={() => setState("failed")}
          className={cn(
            "absolute inset-0 h-full w-full object-cover transition-opacity duration-500",
            brief.position,
            state === "loaded" ? "opacity-100" : "opacity-0",
          )}
        />
      )}

      {SHOW_BRIEFS && state === "failed" && (
        <div className="absolute inset-x-3 top-3 rounded-xl bg-white/92 p-3 text-left text-[0.6875rem] leading-snug text-ink-800 shadow-sm">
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
