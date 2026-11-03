import { BadgeCheck } from "lucide-react";
import { IMAGE_BRIEFS } from "@/lib/data/images";
import { PRACTICE } from "@/lib/data/site";
import { Parallax } from "./Parallax";

const portrait = IMAGE_BRIEFS.portrait;

/**
 * The studio portrait standing between the story and the booking card (wide
 * screens). Its dark backdrop melts into the brand navy: `lighten` keeps
 * whichever is brighter, and a soft mask fades the edges. The name printed on
 * the photo is cropped off; the chips say it in live text instead.
 */
export function HeroPortrait() {
  return (
    <div className="pointer-events-none absolute inset-y-0 -inset-x-16 hidden xl:block">
      <Parallax speed={0.05} className="absolute bottom-0 left-1/2 w-[21rem] -translate-x-[60%] mix-blend-lighten">
        <div className="aspect-[385/718] overflow-hidden [mask-image:radial-gradient(80%_62%_at_58%_36%,#000_58%,transparent_100%)] motion-safe:animate-fade-in">
          {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
          <img src={portrait.src} alt={portrait.alt} fetchPriority="high" className="h-full w-auto max-w-none" />
        </div>
      </Parallax>

      {/* Facts over the dark polo, where white text reads best. */}
      <Parallax speed={-0.06} className="absolute bottom-[19%] left-1/2 -translate-x-1/2">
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
      <Parallax speed={-0.1} className="absolute bottom-[8%] left-1/2 -translate-x-[78%]">
        <div className="flex gap-2 whitespace-nowrap [animation-delay:-3.5s] motion-safe:animate-float">
          <span className="flex items-center gap-2 rounded-full border border-white/15 bg-blue-950/60 px-3.5 py-2 text-[0.8125rem] font-semibold text-white backdrop-blur-md">
            <BadgeCheck size={15} className="text-flame-400" aria-hidden />
            15+ years licensed
          </span>
        </div>
      </Parallax>
    </div>
  );
}
