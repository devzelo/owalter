import type { Metadata } from "next";
import Link from "next/link";
import {
  PlayCircle,
  ExternalLink,
  ArrowRight,
  Youtube,
  Play,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Reveal } from "@/components/marketing/Reveal";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import { VIDEO_CATEGORIES, YOUTUBE_CHANNEL } from "@/lib/data/media";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

export const metadata: Metadata = {
  title: "Videos",
  description: `Video series from ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — guided stretches, clinic clips, Pilates, and interviews on movement and recovery.`,
  openGraph: {
    title: "Videos · Owalter",
    description:
      "Guided stretches, clinic clips, Pilates and interviews on movement and recovery.",
    type: "website",
  },
};

const GRADIENT: Record<string, string> = {
  flame: "from-flame-500 to-flame-600",
  blue: "from-blue-500 to-blue-700",
  magenta: "from-magenta-500 to-magenta-600",
  mint: "from-mint-500 to-mint-600",
  violet: "from-violet-500 to-violet-600",
  amber: "from-amber-500 to-amber-600",
};

export default function VideosPage() {
  return (
    <>
      <PageHero
        label="Videos"
        title="Watch it done,"
        highlight="then do it yourself"
        body={`${VIDEO_CATEGORIES.length} series from Dr. Walters — guided stretches, clinic clips, Pilates and conversations about staying well.`}
        actions={
          <>
            <Button href={YOUTUBE_CHANNEL} size="lg">
              <Youtube size={18} />
              Visit the YouTube channel
              <ExternalLink size={14} />
            </Button>
            <Button href="/resources" variant="outline" size="lg">
              All resources
              <ArrowRight size={17} />
            </Button>
          </>
        }
      />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {VIDEO_CATEGORIES.map((c, i) => (
              <Reveal key={c.slug} delay={(i % 3) * 70}>
                <Link
                  href={`/videos/${c.slug}`}
                  className="group flex h-full flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
                >
                  <div className="relative aspect-video overflow-hidden">
                    {/* Presenter poster — Dr. Walters fronts every series */}
                    <PractitionerImage
                      rounded="rounded-none"
                      overlay={false}
                      className="absolute inset-0 h-full w-full transition-transform duration-500 group-hover:scale-105"
                    />
                    <span
                      className={cn(
                        "pointer-events-none absolute inset-0 bg-gradient-to-tr opacity-70 mix-blend-multiply",
                        GRADIENT[c.accent],
                      )}
                    />
                    <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/80 via-ink-900/10 to-transparent" />

                    <span className="absolute inset-0 flex items-center justify-center">
                      <span className="flex h-14 w-14 items-center justify-center rounded-full bg-white/95 text-ink-900 shadow-xl transition-transform duration-300 group-hover:scale-110">
                        <Play size={20} className="ml-1 fill-current" />
                      </span>
                    </span>

                    <span className="absolute top-4 left-4 rounded-full bg-white/25 px-2.5 py-1 text-[0.6875rem] font-bold text-white backdrop-blur">
                      Series
                    </span>
                    <span className="absolute right-4 bottom-3 left-4 truncate text-[0.6875rem] font-semibold text-white/90">
                      Presented by {PRACTICE.practitioner.name}
                    </span>
                  </div>

                  <div className="flex flex-1 flex-col p-6">
                    <h2 className="text-[1.0625rem] font-bold group-hover:text-flame-600">
                      {c.name}
                    </h2>
                    <p className="mt-2.5 flex-1 text-[0.8125rem] leading-relaxed text-ink-500">
                      {c.blurb}
                    </p>
                    <span className="mt-5 inline-flex items-center gap-1.5 border-t border-ink-100 pt-4 text-[0.8125rem] font-bold text-flame-600">
                      Watch the series
                      <ArrowRight
                        size={14}
                        className="transition-transform group-hover:translate-x-1"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>
            ))}
          </div>

          {/* Channel callout */}
          <Reveal delay={140}>
            <div className="mt-10 flex flex-wrap items-center justify-between gap-6 rounded-3xl border border-ink-100 bg-ink-900 p-8 text-white sm:p-10">
              <div className="flex min-w-0 items-start gap-4">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-white/8 text-flame-400">
                  <Youtube size={22} />
                </span>
                <div className="min-w-0">
                  <h2 className="font-display text-xl font-bold text-white">
                    Every video lives on YouTube
                  </h2>
                  <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-300">
                    Dr. Walters publishes the full library on his channel — new
                    stretches, clips and interviews are posted there first.
                  </p>
                </div>
              </div>
              <Button href={YOUTUBE_CHANNEL} size="lg">
                Open the channel
                <ExternalLink size={16} />
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
