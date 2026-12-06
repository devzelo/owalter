import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { ArrowRight, ExternalLink, Youtube } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { HUB_CARD, Rings, hubTone } from "@/components/resources/HubCover";
import { VideoCover } from "@/components/resources/VideoCover";
import { VideoPresenter } from "@/components/resources/VideoPresenter";
import { getVideoCategories } from "@/lib/content/media";
import { YOUTUBE_CHANNEL } from "@/lib/data/media";
import { getPageText } from "@/lib/content/pages";
import { BRAND } from "@owalter/contracts";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("videos");
  return {
    alternates: { canonical: "/videos" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description:
        "Guided stretches, short clips, Pilates and interviews on movement and recovery.",
      type: "website",
    },
  };
}

export default async function VideosPage() {
  const categories = await getVideoCategories();
  const text = await getPageText("videos", { videoSeries: categories.length });
  return (
    <>
      <PageHero
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href={YOUTUBE_CHANNEL} size="lg">
              <Youtube size={18} aria-hidden />
              Visit the YouTube channel
              <ExternalLink size={14} aria-hidden />
            </Button>
            <Button href="/resources" variant="outline" size="lg">
              All resources
              <ArrowRight size={17} aria-hidden />
            </Button>
          </>
        }
      />

      <Section>
        <Reveal className="max-w-2xl">
          <Headline light="Pick a" strong="series" />
        </Reveal>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {categories.map((c, i) => (
            <Reveal as="li" key={c.slug} delay={(i % 3) * 70}>
              <Link href={`/videos/${c.slug}`} className={`${HUB_CARD} focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none`}>
                <VideoCover tone={hubTone(i)} number={i + 1} className="aspect-video" />
                <div className="flex flex-1 flex-col p-7 pt-6">
                  <h2 className="font-display text-xl font-bold text-ink-900 group-hover/card:text-blue-600">{c.name}</h2>
                  <p className="mt-2.5 flex-1 text-[0.9375rem] leading-relaxed text-ink-600">{c.blurb}</p>
                  <p className="mt-4 text-sm font-semibold text-ink-700">{c.videos.length} {c.videos.length === 1 ? "video" : "videos"}</p>
                  <div className="mt-6 flex items-center justify-between gap-4 border-t border-ink-100 pt-5">
                    <VideoPresenter />
                    <ArrowRight
                      size={18}
                      aria-hidden
                      className="shrink-0 text-blue-600 transition-transform duration-200 group-hover/card:translate-x-1 motion-reduce:group-hover/card:translate-x-0"
                    />
                  </div>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>

        {/* Channel callout */}
        <Reveal delay={140}>
          <div className="relative isolate mt-10 flex flex-wrap items-center justify-between gap-6 overflow-hidden rounded-[1.75rem] bg-cream-100 p-7 sm:p-10">
            <Rings className="-top-20 -right-12 h-80 w-80 text-flame-500 opacity-15" />
            <div className="relative flex min-w-0 items-start gap-5">
              <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white">
                <Youtube size={22} aria-hidden />
              </span>
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-bold text-ink-900">New videos land on YouTube first</h2>
                <p className="mt-2 max-w-xl text-[0.9375rem] leading-relaxed text-ink-600">
                  Every series above plays right here. Subscribe to the channel to catch new stretches, clips and interviews
                  as they're posted.
                </p>
              </div>
            </div>
            <Button href={YOUTUBE_CHANNEL} size="lg" pill className="relative">
              Open the channel
              <ExternalLink size={16} aria-hidden />
            </Button>
          </div>
        </Reveal>
      </Section>

      <ClosingCta tone="cream" />
    </>
  );
}
