import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronRight } from "lucide-react";
import { IMAGE_BRIEFS, type ImageBrief, type ImageSlot } from "@/lib/data/images";
import { SITE_URL } from "@/lib/site-url";
import { BlendedPortrait } from "./BlendedPortrait";
import { JsonLd, breadcrumbLd } from "./JsonLd";
import { MediaFrame } from "./MediaFrame";
import { Parallax } from "./Parallax";
import { Reveal } from "./Reveal";
import { Eyebrow, Headline } from "./Section";

/**
 * The top of every inner public page (docs/design/MASTER.md §4.1): brand-dark,
 * the same headline voice as the homepage (`title` quiet, `highlight` bold),
 * and, where the page has one, a real photo that drifts with the scroll.
 */
export function PageHero({
  label,
  title,
  highlight,
  body,
  actions,
  image,
  imageRatio = "4/5",
  imageParallax = 0.08,
  portrait = false,
}: {
  label: string;
  title: string;
  highlight?: string;
  body: string;
  actions?: ReactNode;
  /** A photo slot for the right-hand side; without one the hero is text-led. */
  image?: ImageSlot;
  imageRatio?: string;
  /** 0 for a photo that must show whole, like the portrait with his name printed on it. */
  imageParallax?: number;
  /** The studio portrait blended into the band instead of a framed photo (About). */
  portrait?: boolean;
}) {
  return (
    <section className="relative isolate overflow-hidden bg-blue-950 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_90%_0%,rgb(43_91_169/0.5),transparent_60%),radial-gradient(40%_55%_at_0%_100%,rgb(232_81_31/0.16),transparent_70%)]" />
      {!image && !portrait && (
        // Text-led heroes: the same rings as the homepage hero, not a cropped logo watermark.
        <Parallax speed={0.06} className="pointer-events-none absolute top-1/2 -right-40 hidden -translate-y-1/2 md:block lg:-right-24">
          <svg aria-hidden viewBox="0 0 800 800" className="h-[40rem] w-[40rem]">
            {[390, 320, 250, 180, 110].map((r, i) => (
              <circle key={r} cx="400" cy="400" r={r} fill="none" stroke="white" strokeOpacity={0.04 + i * 0.015} strokeWidth="1.5" />
            ))}
            <circle cx="400" cy="400" r="40" fill="rgb(232 81 31 / 0.35)" />
          </svg>
        </Parallax>
      )}

      <div className={`relative mx-auto grid max-w-[84rem] items-center gap-12 px-5 pt-10 pb-16 sm:px-8 sm:pb-20 lg:pt-14 lg:pb-24 ${image || portrait ? "lg:grid-cols-[1.1fr_0.9fr] lg:gap-16" : ""}`}>
        <div className="min-w-0">
          <Reveal instant>
            <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: label }], SITE_URL)} />
            <nav aria-label="Breadcrumb" className="mb-8 flex items-center gap-1.5 text-[0.8125rem] text-blue-100">
              <Link href="/" className="underline-offset-4 hover:text-white hover:underline">
                Home
              </Link>
              <ChevronRight size={14} aria-hidden className="text-blue-300" />
              <span aria-current="page" className="text-white">
                {label}
              </span>
            </nav>
            <Eyebrow tone="light">{label}</Eyebrow>
          </Reveal>
          <Reveal instant delay={80}>
            <Headline as="h1" size="l" tone="white" light={title} strong={highlight ?? ""} className="mt-6 max-w-4xl" />
          </Reveal>
          <Reveal instant delay={140}>
            <p className="mt-6 max-w-2xl text-lg leading-relaxed text-blue-100">{body}</p>
          </Reveal>
          {actions && (
            <Reveal instant delay={200}>
              {/* Pills, whichever buttons a page passes in (MASTER §6). */}
              <div className="mt-9 flex flex-wrap gap-3 *:rounded-full!">{actions}</div>
            </Reveal>
          )}
        </div>

        {portrait && (
          // Stretches into the band's bottom padding so he stands on its edge. No Reveal: its fade would break the blend.
          <div className="relative -mb-16 min-h-[24rem] self-stretch sm:-mb-20 sm:min-h-[30rem] lg:-mb-24 lg:min-h-[34rem]">
            <BlendedPortrait />
          </div>
        )}
        {image && !portrait && (
          <Reveal instant delay={120} className="relative mx-auto w-full max-w-[30rem] lg:mx-0 lg:justify-self-end">
            <MediaFrame slot={image} ratio={imageRatio} parallax={imageParallax} priority rounded="rounded-[2rem]" className="shadow-[0_40px_80px_-32px_rgba(0,0,0,0.6)]" />
            {/* His credential, only beside a real photo of the practice: never on a stock image. */}
            {(IMAGE_BRIEFS[image] as ImageBrief).realOnly && (
              <Parallax speed={-0.06} className="absolute -bottom-5 -left-5 sm:-left-8">
              <div className="flex items-center gap-3 rounded-2xl bg-white px-4 py-3 text-ink-900 shadow-[var(--shadow-lift)]">
                <span className="flex h-9 w-9 items-center justify-center rounded-full bg-flame-550 font-display text-sm font-bold text-white">DPT</span>
                <span className="text-[0.8125rem] leading-tight font-semibold">
                  Doctor of
                  <br />
                  Physical Therapy
                </span>
              </div>
              </Parallax>
            )}
          </Reveal>
        )}
      </div>
    </section>
  );
}
