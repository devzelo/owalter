import { Play } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";
import { HUB_TONE, Rings, type HubTone } from "./HubCover";

/**
 * A poster for a video series: brand colour, rings and a play button. Used
 * instead of a photo, since no series has its own artwork yet.
 */
export function VideoCover({
  tone,
  number,
  size = "md",
  className,
}: {
  tone: HubTone;
  /** Shown as "Series 01". */
  number?: number;
  size?: "md" | "lg";
  className?: string;
}) {
  return (
    <div className={cn("relative flex items-center justify-center overflow-hidden", HUB_TONE[tone], className)}>
      <Rings className={size === "lg" ? "h-[34rem] w-[34rem]" : "h-80 w-80"} />
      {number !== undefined && (
        <span aria-hidden className="absolute top-4 left-5 text-xs font-semibold tracking-[0.12em] uppercase">
          Series {String(number).padStart(2, "0")}
        </span>
      )}
      <span
        className={cn(
          "relative flex items-center justify-center rounded-full shadow-xl transition-transform duration-300 group-hover/card:scale-110 motion-reduce:group-hover/card:scale-100",
          tone === "cream" ? "bg-flame-550 text-white" : "bg-white text-blue-950",
          size === "lg" ? "h-20 w-20" : "h-14 w-14",
        )}
      >
        <Play size={size === "lg" ? 30 : 20} aria-hidden className="ml-1 fill-current" />
      </span>
    </div>
  );
}
