import { BadgeCheck } from "lucide-react";
import { IMAGE_BRIEFS } from "@/lib/data/images";
import { badgeParts } from "@owalter/contracts";
import { PRACTICE } from "@/lib/data/site";
import { getPractice } from "@/lib/content/practice";
import { Parallax } from "./Parallax";

const portrait = IMAGE_BRIEFS.portrait;

/**
 * The studio portrait standing at the foot of a brand-dark band. Its dark
 * backdrop melts into the navy: `lighten` keeps whichever is brighter, and a
 * mask fades the edges. The whole photo shows (no crop through his arm); the
 * name printed on it is erased by a soft black patch (black under `lighten`
 * shows the navy), and the chips give it in live text, low and clear of his
 * face.
 *
 * Give it a positioned parent with a height. It must not sit inside an element
 * that makes a stacking context (opacity, transform, filter), or the blend has
 * nothing to blend with and the photo's black backdrop shows.
 */
export async function BlendedPortrait() {
  const badge = badgeParts((await getPractice()).experience.badge);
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
          {/* Erases the name printed on the photo (x 61–98%, y 49–57%): under the lighten blend, black shows the navy behind. */}
          <div aria-hidden className="absolute top-[42%] left-[55%] h-[22%] w-[50%] bg-[radial-gradient(closest-side,#000_80%,transparent)]" />
        </div>
      </Parallax>

      {/* Live text in place of the printed name, low on the polo and clear of his face. */}
      <Parallax speed={-0.05} className="absolute bottom-[24%] left-0 sm:left-[2%]">
        <div className="flex items-center gap-3 rounded-2xl border border-white/15 bg-blue-950/70 py-2.5 pr-4 pl-2.5 whitespace-nowrap shadow-[0_20px_40px_-20px_rgba(0,0,0,0.7)] backdrop-blur-md motion-safe:animate-float">
          <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-flame-550 font-display text-[0.8125rem] font-bold text-white">
            {PRACTICE.practitioner.credential}
          </span>
          <span className="text-[0.8125rem] leading-tight">
            <span className="block font-bold text-white">{PRACTICE.practitioner.name}</span>
            <span className="text-blue-100">{PRACTICE.practitioner.title}</span>
          </span>
        </div>
      </Parallax>
      <Parallax speed={-0.09} className="absolute right-0 bottom-[9%] sm:right-[4%]">
        <div className="whitespace-nowrap [animation-delay:-3.5s] motion-safe:animate-float">
          <span className="flex items-center gap-2 rounded-full border border-white/15 bg-blue-950/70 px-3.5 py-2 text-[0.8125rem] font-semibold text-white backdrop-blur-md">
            <BadgeCheck size={15} className="text-flame-400" aria-hidden />
            {badge.first}
          </span>
        </div>
      </Parallax>
    </div>
  );
}
