/** Tiny classname joiner — keeps JSX readable without a clsx dependency. */
export function cn(...parts: Array<string | false | null | undefined>) {
  return parts.filter(Boolean).join(" ");
}

export function initials(name: string) {
  return name
    .replace(/^(Dr\.?|Mr\.?|Ms\.?|Mrs\.?)\s+/i, "")
    .split(/\s+/)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/** First name for greetings, dropping a leading title: "Dr. Alex Morgan" → "Alex". */
export function firstName(name: string) {
  return name.replace(/^(Dr|Mr|Ms|Mrs|Mx)\.?\s+/i, "").trim().split(/\s+/)[0] ?? "";
}

export function currency(value: number, opts: { compact?: boolean } = {}) {
  if (opts.compact && Math.abs(value) >= 1000) {
    return `$${(value / 1000).toFixed(value % 1000 === 0 ? 0 : 1)}k`;
  }
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: value % 1 === 0 ? 0 : 2,
  });
}

/** Deterministic avatar tint so the same person is always the same colour. */
const AVATAR_TINTS = [
  "bg-blue-100 text-blue-700",
  "bg-flame-100 text-flame-700",
  "bg-magenta-100 text-magenta-700",
  "bg-mint-100 text-mint-600",
  "bg-violet-100 text-violet-600",
  "bg-amber-100 text-amber-600",
];

export function tintFor(seed: string) {
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) >>> 0;
  return AVATAR_TINTS[h % AVATAR_TINTS.length];
}

export function pluralize(n: number, singular: string, plural?: string) {
  return `${n} ${n === 1 ? singular : plural ?? singular + "s"}`;
}
