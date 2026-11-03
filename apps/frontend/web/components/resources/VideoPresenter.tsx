import { IMAGE_BRIEFS } from "@/lib/data/images";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

/** "Presented by Dr. Orlando Walters, DPT", with the round portrait from the homepage name plate. */
export function VideoPresenter({ tone = "ink", className }: { tone?: "ink" | "white"; className?: string }) {
  return (
    <span className={cn("flex items-center gap-2.5 text-[0.8125rem]", tone === "white" ? "text-blue-100" : "text-ink-600", className)}>
      <span className="relative h-8 w-8 shrink-0 overflow-hidden rounded-full bg-ink-900">
        {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
        <img src={IMAGE_BRIEFS.portrait.src} alt="" loading="lazy" className="absolute top-0 left-[-18%] h-[175%] w-auto max-w-none" />
      </span>
      <span>
        Presented by{" "}
        <span className={cn("font-semibold", tone === "white" ? "text-white" : "text-ink-800")}>
          {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}
        </span>
      </span>
    </span>
  );
}
