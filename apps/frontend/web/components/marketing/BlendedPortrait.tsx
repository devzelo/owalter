import { BadgeCheck } from "lucide-react";
import { IMAGE_BRIEFS } from "@/lib/data/images";
import { PRACTICE } from "@/lib/data/site";
import { Parallax } from "./Parallax";

const portrait = IMAGE_BRIEFS.portrait;

/**
 * The studio portrait standing at the foot of a brand-dark band. Its dark
 * backdrop melts into the navy: `lighten` keeps whichever is brighter, and a
 * mask fades the edges. The whole photo shows (no crop through his arm); the
 * name printed on it sits under an opaque name chip that moves with the photo,
 * so the live text replaces the printed one.
 *
 * Give it a positioned parent with a height. It must not sit inside an element
 * that makes a stacking context (opacity, transform, filter), or the blend has
 * nothing to blend with and the photo's black backdrop shows.
 */
export function BlendedPortrait() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <Parallax speed={0.04} className="absolute bottom-0 left-1/2 h-full -translate-x-[45%] mix-blend-lighten">
        <div className="relative aspect-[640/718] h-full">
          <div className="absolute inset-0 [mask-image:radial-gradient(78%_72%_at_42%_40%,#000_62%,transparent_100%)] motion-safe:animate-fade-in">
            {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
            <img
              src={portrait.src}
              alt={portrait.alt}
              fetchPriority="high"
              // Contrast pushes the grey studio backdrop below the navy, so the blend hides it completely.
              className="h-full w-full object-cover [filter:contrast(1.15)_brightness(0.93)]"
            />
          </div>
          {/* Over the name printed on the photo (x 61–98%, y 49–57%): same place at every size. */}
          <div className="absolute top-[46.5%] right-[0.5%] flex min-h-[11%] min-w-[40%] items-center gap-3 rounded-2xl border border-white/15 bg-blue-950 py-2.5 pr-4 pl-2.5 whitespace-nowrap shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)]">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-flame-550 font-display text-[0.8125rem] font-bold text-white">
              {PRACTICE.practitioner.credential}
            </span>
            <span className="text-[0.8125rem] leading-tight">
              <span className="block font-bold text-white">{PRACTICE.practitioner.name}</span>
              <span className="text-blue-100">{PRACTICE.practitioner.title}</span>
            </span>
          </div>
        </div>
      </Parallax>

      <Parallax speed={-0.09} className="absolute bottom-[12%] left-0 sm:left-[4%]">
        <div className="whitespace-nowrap motion-safe:animate-float">
          <span className="flex items-center gap-2 rounded-full border border-white/15 bg-blue-950/70 px-3.5 py-2 text-[0.8125rem] font-semibold text-white backdrop-blur-md">
            <BadgeCheck size={15} className="text-flame-400" aria-hidden />
            15+ years licensed
          </span>
        </div>
      </Parallax>
    </div>
  );
}
