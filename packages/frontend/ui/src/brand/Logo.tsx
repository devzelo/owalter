import { cn } from "../lib/utils";

/**
 * The practice's name as the wordmark shows it ("Ow" + the rest, in the accent).
 * Keep in step with BRAND in @owalter/contracts (client feedback 2026-12-03, P.S.).
 */
export const WORDMARK = "Owalters";

/**
 * The Owalter "OW" monogram.
 *
 * Proportions follow the master artwork: a heavy royal-blue ring on the left
 * and a vermilion W that is noticeably wider than the O and sits at the same
 * cap height. Where the two cross, the ring is redrawn in periwinkle through a
 * mask of the W — the translucent lens in the original mark.
 *
 * viewBox is 480 × 260 (≈1.85:1), so set a height and let width follow.
 */

const W_PATH = "M175 57 L247 203 L309 88 L371 203 L437 57";
const W_STROKE = 62;

const O = { cx: 118, cy: 130, r: 78, stroke: 56 };

export function LogoMark({
  className,
  tone = "brand",
  idSuffix = "",
}: {
  className?: string;
  tone?: "brand" | "white" | "ink";
  idSuffix?: string;
}) {
  const maskId = `ow-w-mask${idSuffix}`;

  const palette =
    tone === "white"
      ? { o: "#ffffff", w: "#ffffff", overlap: "rgba(255,255,255,0.55)" }
      : tone === "ink"
        ? { o: "#14171b", w: "#14171b", overlap: "rgba(255,255,255,0.32)" }
        : { o: "#2b5ba9", w: "#e8511f", overlap: "#a5c0e3" };

  return (
    <svg
      viewBox="0 0 480 260"
      fill="none"
      role="img"
      aria-label={WORDMARK}
      className={cn("block", className)}
    >
      <defs>
        <mask
          id={maskId}
          maskUnits="userSpaceOnUse"
          x="0"
          y="0"
          width="480"
          height="260"
        >
          <rect width="480" height="260" fill="black" />
          <path
            d={W_PATH}
            stroke="white"
            strokeWidth={W_STROKE}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
        </mask>
      </defs>

      {/* The O */}
      <circle
        cx={O.cx}
        cy={O.cy}
        r={O.r}
        stroke={palette.o}
        strokeWidth={O.stroke}
      />

      {/* The W — wider than the O, same cap height */}
      <path
        d={W_PATH}
        stroke={palette.w}
        strokeWidth={W_STROKE}
        strokeLinecap="round"
        strokeLinejoin="round"
      />

      {/* Overlap lens — the O redrawn, clipped to the W */}
      <circle
        cx={O.cx}
        cy={O.cy}
        r={O.r}
        stroke={palette.overlap}
        strokeWidth={O.stroke}
        mask={`url(#${maskId})`}
      />
    </svg>
  );
}

export function Logo({
  className,
  markClassName,
  tone = "brand",
  showWordmark = true,
  idSuffix = "",
}: {
  className?: string;
  markClassName?: string;
  tone?: "brand" | "white" | "ink";
  showWordmark?: boolean;
  idSuffix?: string;
}) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <LogoMark
        className={cn("h-9 w-auto", markClassName)}
        tone={tone}
        idSuffix={idSuffix}
      />
      {showWordmark && (
        <span
          className={cn(
            "font-display text-[1.45rem] leading-none font-extrabold tracking-tight",
            tone === "white" ? "text-white" : "text-ink-900",
          )}
        >
          {WORDMARK.slice(0, 2)}
          <span className={tone === "white" ? "text-white/75" : "text-flame-500"}>
            {WORDMARK.slice(2)}
          </span>
        </span>
      )}
    </span>
  );
}
