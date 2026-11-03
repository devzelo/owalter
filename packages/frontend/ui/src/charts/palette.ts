/**
 * Chart palette — derived from the Owalter brand ramps.
 *
 * Categorical order is FIXED and never cycled; a 7th series folds into
 * "Other" rather than inventing a hue. Validated in light mode against
 * surface #ffffff:
 *   lightness band  PASS · chroma floor PASS
 *   CVD separation  PASS  (worst adjacent magenta↔mint ΔE 9.1 deutan)
 *   normal vision   PASS  (worst adjacent ΔE 29.1)
 *   contrast        WARN  (mint 2.99:1, amber 2.45:1) — relieved everywhere
 *                          by direct value labels + a legend on every chart.
 */
export const CATEGORICAL = [
  "#2b5ba9", // blue    — brand primary
  "#e8511f", // flame   — brand secondary
  "#7355d6", // violet
  "#16a86a", // mint
  "#ce1e86", // magenta
  "#e0930a", // amber
] as const;

/** Single-hue, light → dark. For magnitude (heatmaps, density). */
export const SEQUENTIAL = [
  "#dae5f7",
  "#b4c8ee",
  "#84a3de",
  "#527dc7",
  "#2b5ba9",
  "#1b3a70",
] as const;

/** Two poles + a neutral gray midpoint. Never a hue in the middle. */
export const DIVERGING = {
  negative: "#c94015",
  midpoint: "#c4cad3",
  positive: "#2b5ba9",
} as const;

/** Reserved for state. Never reused as "series 4". */
export const STATUS = {
  good: "#108a56",
  warning: "#b87508",
  serious: "#c94015",
  critical: "#b8232f",
} as const;

export const GRID = "#eef0f2";
export const AXIS_TEXT = "#949dab";
export const SURFACE = "#ffffff";
