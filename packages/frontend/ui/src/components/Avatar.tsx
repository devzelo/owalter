import { cn, initials, tintFor } from "../lib/utils";

const SIZES = {
  xs: "h-7 w-7 text-[0.6875rem]",
  sm: "h-9 w-9 text-xs",
  md: "h-11 w-11 text-sm",
  lg: "h-14 w-14 text-base",
  xl: "h-20 w-20 text-xl",
  "2xl": "h-28 w-28 text-3xl",
};

export type AvatarSize = keyof typeof SIZES;

export function Avatar({
  name,
  size = "md",
  status,
  className,
  ring,
}: {
  name: string;
  size?: AvatarSize;
  status?: "online" | "away" | "offline";
  className?: string;
  ring?: boolean;
}) {
  return (
    // Rounded too, so a ring passed in className follows the circle, not a square box.
    <span className={cn("relative inline-flex shrink-0 rounded-full", className)}>
      <span
        className={cn(
          "inline-flex items-center justify-center rounded-full font-bold",
          SIZES[size],
          tintFor(name),
          ring && "ring-2 ring-white",
        )}
      >
        {initials(name)}
      </span>
      {status && (
        <span
          className={cn(
            "absolute right-0 bottom-0 rounded-full ring-2 ring-white",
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

export function AvatarStack({
  names,
  max = 4,
  size = "sm",
}: {
  names: string[];
  max?: number;
  size?: AvatarSize;
}) {
  const shown = names.slice(0, max);
  const rest = names.length - shown.length;
  return (
    <div className="flex items-center -space-x-2.5">
      {shown.map((n) => (
        <Avatar key={n} name={n} size={size} ring />
      ))}
      {rest > 0 && (
        <span
          className={cn(
            "inline-flex items-center justify-center rounded-full bg-ink-800 font-bold text-white ring-2 ring-white",
            SIZES[size],
          )}
        >
          +{rest}
        </span>
      )}
    </div>
  );
}
