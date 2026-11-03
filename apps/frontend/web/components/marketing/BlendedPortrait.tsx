import { BadgeCheck } from "lucide-react";
import { IMAGE_BRIEFS } from "@/lib/data/images";
import { PRACTICE } from "@/lib/data/site";
import { Parallax } from "./Parallax";

const portrait = IMAGE_BRIEFS.portrait;

/**
 * The studio portrait standing at the foot of a brand-dark band. Its dark
 * backdrop melts into the navy: `lighten` keeps whichever is brighter, and a
 * mask fades the edges. The name printed on the photo is cropped off; the
 * chips say it in live text instead.
 *
 * Give it a positioned parent with a height. It must not sit inside an element
 * that makes a stacking context (opacity, transform, filter), or the blend has
 * nothing to blend with and the photo's black backdrop shows.
 */
export function BlendedPortrait() {
  return (
    <div className="pointer-events-none absolute inset-0">
      <Parallax speed={0.04} className="absolute bottom-0 left-1/2 h-full -translate-x-[60%] mix-blend-lighten">
        <div className="aspect-[385/718] h-full overflow-hidden [mask-image:radial-gradient(85%_70%_at_58%_38%,#000_60%,transparent_100%)] motion-safe:animate-fade-in">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
          {/* Contrast pushes the grey studio backdrop below the navy, so the blend hides it completely. */}
          <img src={portrait.src} alt={portrait.alt} fetchPriority="high" className="h-full w-auto max-w-none [filter:contrast(1.15)_brightness(0.93)]" />
        </div>
      </Parallax>

      {/* Facts over the dark polo, where white text reads best. */}
      <Parallax speed={-0.05} className="absolute bottom-[24%] left-0 sm:left-[6%]">
        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-blue-950/60 py-2.5 pr-4 pl-2.5 whitespace-nowrap shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)] backdrop-blur-md motion-safe:animate-float">
          <span className="flex h-10 w-10 items-center justify-center rounded-full bg-flame-550 font-display text-[0.8125rem] font-bold text-white">
            {PRACTICE.practitioner.credential}
          </span>
          <span className="text-[0.8125rem] leading-tight">
            <span className="block font-bold text-white">{PRACTICE.practitioner.name}</span>
            <span className="text-blue-100">{PRACTICE.practitioner.title}</span>
          </span>
        </div>
      </Parallax>
      <Parallax speed={-0.09} className="absolute right-0 bottom-[10%] sm:right-[8%]">
        <div className="whitespace-nowrap [animation-delay:-3.5s] motion-safe:animate-float">
          <span className="flex items-center gap-2 rounded-full border border-white/15 bg-blue-950/60 px-3.5 py-2 text-[0.8125rem] font-semibold text-white backdrop-blur-md">
            <BadgeCheck size={15} className="text-flame-400" aria-hidden />
            15+ years licensed
          </span>
        </div>
      </Parallax>
    </div>
  );
}
