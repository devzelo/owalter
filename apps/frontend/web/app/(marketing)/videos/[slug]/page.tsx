import type { Metadata } from "next";
import { JsonLd, breadcrumbLd } from "@/components/marketing/JsonLd";
import { SITE_URL } from "@/lib/site-url";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, ChevronRight, Play } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { Reveal } from "@/components/marketing/Reveal";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { HUB_CARD, hubTone } from "@/components/resources/HubCover";
import { VideoCover } from "@/components/resources/VideoCover";
import { YouTubeEmbed } from "@/components/resources/YouTubeEmbed";
import { VideoPresenter } from "@/components/resources/VideoPresenter";
import { getVideoCategories } from "@/lib/content/media";

export async function generateStaticParams() {
  return (await getVideoCategories()).map((c) => ({ slug: c.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const cat = (await getVideoCategories()).find((c) => c.slug === slug);
  if (!cat) return { title: "Series not found" };
  return {
    alternates: { canonical: `/videos/${cat.slug}` },
    title: `${cat.name} — Videos`,
    description: cat.blurb,
    openGraph: {
    images: OG_IMAGES, title: cat.name, description: cat.blurb, type: "video.other" },
  };
}

export default async function VideoCategoryPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const categories = await getVideoCategories();
  const index = categories.findIndex((c) => c.slug === slug);
  const cat = categories[index];
  if (!cat) notFound();

  const first = cat.videos[0];
  const others = categories.map((c, i) => ({ c, i })).filter(({ c }) => c.slug !== slug).slice(0, 3);

  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Videos", path: "/videos" }, { name: cat.name }], SITE_URL)} />
      {/* Same band as PageHero, with the extra "Videos" step in the breadcrumb. */}
      <section className="relative isolate overflow-hidden bg-blue-950 text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_90%_0%,rgb(43_91_169/0.5),transparent_60%),radial-gradient(40%_55%_at_0%_100%,rgb(232_81_31/0.16),transparent_70%)]" />
        <div className="relative mx-auto grid max-w-[84rem] items-center gap-12 px-5 pt-10 pb-16 sm:px-8 sm:pb-20 lg:grid-cols-[1fr_1fr] lg:gap-16 lg:pt-14 lg:pb-24">
          <div className="min-w-0">
            <Reveal instant>
              <nav aria-label="Breadcrumb" className="mb-8 flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-blue-100">
                <Link href="/" className="underline-offset-4 hover:text-white hover:underline">
                  Home
                </Link>
                <ChevronRight size={14} aria-hidden className="text-blue-300" />
                <Link href="/videos" className="underline-offset-4 hover:text-white hover:underline">
                  Videos
                </Link>
                <ChevronRight size={14} aria-hidden className="text-blue-300" />
                <span aria-current="page" className="text-white">
                  {cat.name}
                </span>
              </nav>
              <Eyebrow tone="light">Video series</Eyebrow>
            </Reveal>
            <Reveal instant delay={80}>
              <Headline as="h1" size="l" tone="white" strong={cat.name} className="mt-6" />
            </Reveal>
            <Reveal instant delay={140}>
              <p className="mt-6 max-w-2xl text-lg leading-relaxed text-blue-100">{cat.blurb}</p>
              <VideoPresenter tone="white" className="mt-6" />
              <p className="mt-4 text-sm font-semibold text-blue-100">
                {cat.videos.length} {cat.videos.length === 1 ? "video" : "videos"} · play them right here
              </p>
            </Reveal>
            <Reveal instant delay={200}>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button href="#videos" size="lg" pill>
                  <Play size={17} aria-hidden className="fill-current" />
                  Watch the series
                </Button>
                <Button href="/videos" variant="outline" size="lg" pill>
                  <ArrowLeft size={17} aria-hidden />
                  All series
                </Button>
              </div>
            </Reveal>
          </div>

          <Reveal instant delay={120}>
            {/* The first video, ready to play; the rest are below. */}
            {first ? (
              <YouTubeEmbed id={first.id} title={first.title} thumbnail={first.thumbnail} className="shadow-[0_40px_80px_-32px_rgba(0,0,0,0.6)] ring-1 ring-white/10" />
            ) : (
              <VideoCover tone={index % 3 === 1 ? "blue" : hubTone(index)} number={index + 1} size="lg" className="aspect-video rounded-[2rem]" />
            )}
          </Reveal>
        </div>
      </section>

      {cat.videos.length > 1 && (
        <Section id="videos" tone="cream" className="scroll-mt-24">
          <Reveal>
            <Headline light="Every video in" strong={cat.name} />
          </Reveal>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {cat.videos.map((v, i) => (
              <Reveal as="li" key={v.id} delay={(i % 3) * 60}>
                <YouTubeEmbed id={v.id} title={v.title} thumbnail={v.thumbnail} compact />
                <h3 className="mt-3 line-clamp-2 font-display text-[1rem] leading-snug font-bold text-ink-900">{v.title || "Untitled video"}</h3>
              </Reveal>
            ))}
          </ul>
        </Section>
      )}

      <Section>
        {/* Safety note: this is exercise content */}
        <Reveal>
          <div className="mx-auto flex max-w-4xl gap-4 rounded-[1.75rem] border border-amber-100 bg-amber-50 p-6 sm:gap-5 sm:p-8">
            <AlertTriangle size={22} aria-hidden className="mt-0.5 shrink-0 text-amber-700" />
            <div>
              <h2 className="font-display text-lg font-bold text-amber-900">Before you follow along</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-amber-900">
                These videos are general education, not a personal treatment plan. If a movement causes sharp pain, stop.
                For pain that is not settling, book an assessment so the cause can be established first.
              </p>
              <Link
                href="/physical-therapy"
                className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-amber-900 underline underline-offset-4"
              >
                What we treat
                <ArrowRight size={15} aria-hidden />
              </Link>
            </div>
          </div>
        </Reveal>

        {/* More series */}
        <div className="mt-20 flex flex-wrap items-end justify-between gap-6 sm:mt-24">
          <Reveal>
            <Headline light="More" strong="series" />
          </Reveal>
          <Reveal delay={80}>
            <Link href="/videos" className="inline-flex items-center gap-2 text-[0.9375rem] font-bold text-blue-600 underline-offset-4 hover:underline">
              All videos
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>

        <ul className="mt-12 grid gap-6 sm:grid-cols-3">
          {others.map(({ c, i }, n) => (
            <Reveal as="li" key={c.slug} delay={n * 70}>
              <Link href={`/videos/${c.slug}`} className={`${HUB_CARD} focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none`}>
                <VideoCover tone={hubTone(i)} number={i + 1} className="aspect-[16/8]" />
                <div className="flex flex-1 flex-col p-6">
                  <h3 className="font-display text-lg font-bold text-ink-900 group-hover/card:text-blue-600">{c.name}</h3>
                  <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-600">{c.blurb}</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Section>

      <ClosingCta tone="cream" />
    </>
  );
}
