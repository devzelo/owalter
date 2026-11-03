"use client";

import { useEffect, useRef, useState } from "react";
import { Avatar, type AvatarSize } from "@owalter/ui/components/Avatar";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

/**
 * Dr. Walters' portrait.
 *
 * Drop the file into `public/images/` as `orlando-walters.<ext>` — the list
 * below is tried in order, so .jpg, .jpeg, .png and .webp all work with no
 * code change. Until one of them exists every usage falls back to the initials
 * monogram / brand gradient, and the image is only revealed once it has
 * actually decoded, so a missing file never flashes alt text or a broken-image
 * glyph.
 */
const PHOTO_CANDIDATES = [
  "/images/orlando-walters.jpg",
  "/images/orlando-walters.jpeg",
  "/images/orlando-walters.png",
  "/images/orlando-walters.webp",
];

const ALT = `${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — ${PRACTICE.practitioner.title}`;


/**
 * An <img> can finish loading before React hydrates and attaches onLoad — the
 * event is then missed and the image would stay hidden forever. After mount we
 * re-check `complete`/`naturalWidth` to catch that race.
 */
function useDecoded(
  ref: React.RefObject<HTMLImageElement | null>,
  src: string,
  onDone: () => void,
  onFail: () => void,
) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (el.complete) {
      el.naturalWidth > 0 ? onDone() : onFail();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [src]);
}

type Status = "loading" | "loaded" | "failed";

const PX: Record<AvatarSize, number> = {
  xs: 28,
  sm: 36,
  md: 44,
  lg: 56,
  xl: 80,
  "2xl": 112,
};

/** Fixed-size circular/rounded portrait — avatars, bylines, profile cards. */
export function PractitionerPhoto({
  size = "md",
  className,
  rounded = "full",
  status,
  priority,
}: {
  size?: AvatarSize;
  className?: string;
  rounded?: "full" | "2xl" | "3xl";
  status?: "online" | "away" | "offline";
  priority?: boolean;
}) {
  const [state, setState] = useState<Status>("loading");
  const [idx, setIdx] = useState(0);
  const src = PHOTO_CANDIDATES[idx];
  const nextCandidate = () =>
    idx < PHOTO_CANDIDATES.length - 1 ? setIdx(idx + 1) : setState("failed");
  const imgRef = useRef<HTMLImageElement>(null);
  useDecoded(imgRef, src, () => setState("loaded"), nextCandidate);
  const px = PX[size];
  const radius =
    rounded === "full" ? "rounded-full" : rounded === "2xl" ? "rounded-2xl" : "rounded-3xl";

  return (
    <span
      className={cn("relative inline-flex shrink-0", className)}
      style={{ width: px, height: px }}
    >
      {/* Fallback sits underneath and is simply covered once the photo loads */}
      {state !== "loaded" && (
        <Avatar name={PRACTICE.practitioner.name} size={size} status={status} />
      )}

      {state !== "failed" && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={src}
          ref={imgRef}
          src={src}
          alt={state === "loaded" ? ALT : ""}
          width={px}
          height={px}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setState("loaded")}
          onError={nextCandidate}
          className={cn(
            "absolute inset-0 h-full w-full bg-ink-100 object-cover object-top",
            radius,
            state === "loaded" ? "opacity-100" : "opacity-0",
          )}
        />
      )}

      {status && state === "loaded" && (
        <span
          className={cn(
            "absolute right-0 bottom-0 z-10 rounded-full ring-2 ring-white",
            size === "xs" || size === "sm" ? "h-2.5 w-2.5" : "h-3 w-3",
            status === "online"
              ? "bg-mint-500"
              : status === "away"
                ? "bg-amber-500"
                : "bg-ink-300",
          )}
        />
      )}
    </span>
  );
}

/**
 * Fluid portrait that fills its container — hero blocks, video posters,
 * podcast artwork. Falls back to a branded gradient panel with the monogram.
 */
export function PractitionerImage({
  className,
  rounded = "rounded-3xl",
  overlay = true,
  showMonogram = true,
  priority,
}: {
  className?: string;
  rounded?: string;
  overlay?: boolean;
  showMonogram?: boolean;
  priority?: boolean;
}) {
  const [state, setState] = useState<Status>("loading");
  const [idx, setIdx] = useState(0);
  const src = PHOTO_CANDIDATES[idx];
  const nextCandidate = () =>
    idx < PHOTO_CANDIDATES.length - 1 ? setIdx(idx + 1) : setState("failed");
  const imgRef = useRef<HTMLImageElement>(null);
  useDecoded(imgRef, src, () => setState("loaded"), nextCandidate);

  return (
    <span
      className={cn(
        "relative block overflow-hidden bg-gradient-to-br from-blue-600 via-blue-700 to-ink-900",
        rounded,
        className,
      )}
    >
      {state !== "loaded" && showMonogram && (
        <span className="absolute inset-0 flex items-center justify-center">
          <span className="font-display text-3xl font-extrabold text-white/25">
            OW
          </span>
        </span>
      )}

      {state !== "failed" && (
        /* eslint-disable-next-line @next/next/no-img-element */
        <img
          key={src}
          ref={imgRef}
          src={src}
          alt={state === "loaded" ? ALT : ""}
          loading={priority ? "eager" : "lazy"}
          decoding="async"
          onLoad={() => setState("loaded")}
          onError={nextCandidate}
          className={cn(
            "h-full w-full object-cover object-top transition-opacity duration-300",
            state === "loaded" ? "opacity-100" : "opacity-0",
          )}
        />
      )}

      {overlay && state === "loaded" && (
        <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/70 via-transparent to-transparent" />
      )}
    </span>
  );
}
