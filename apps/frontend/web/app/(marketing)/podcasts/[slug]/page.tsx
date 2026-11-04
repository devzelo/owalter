import type { Metadata } from "next";
import { JsonLd, breadcrumbLd } from "@/components/marketing/JsonLd";
import { SITE_URL } from "@/lib/site-url";
import { OG_IMAGES } from "@/lib/og";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, ExternalLink, Headphones, Mic, Play } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { cn } from "@owalter/ui/lib/utils";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { DarkBand, DarkBreadcrumbs, EpisodeCard, PortraitAvatar, Rings } from "@/components/resources/ResourceParts";
import { EPISODES, PODCAST, getEpisode, relatedEpisodes } from "@/lib/data/media";

export function generateStaticParams() {
  return EPISODES.map((e) => ({ slug: e.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const ep = getEpisode(slug);
  if (!ep) return { title: "Episode not found" };
  return {
    alternates: { canonical: `/podcasts/${ep.slug}` },
    title: `${ep.title} — ${PODCAST.name}`,
    description: `Season ${ep.season}, Episode ${ep.episode} of ${PODCAST.name}, hosted by ${PODCAST.host}. Published ${ep.date}.`,
    openGraph: {
    images: OG_IMAGES,
      title: ep.title,
      description: `${PODCAST.name} · S${ep.season} E${ep.episode}`,
      type: "article",
      publishedTime: ep.isoDate,
    },
  };
}

/** Bar heights for the decorative waveform: fixed, so every render matches. */
const WAVE = Array.from({ length: 64 }, (_, i) => 20 + Math.abs(Math.sin(i * 0.7) * 70) + (i % 5) * 4);

export default async function EpisodePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const ep = getEpisode(slug);
  if (!ep) notFound();

  const related = relatedEpisodes(slug);

  return (
    <>
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Podcast", path: "/podcasts" }, { name: ep.title }], SITE_URL)} />
      <DarkBand>
        <div className="relative mx-auto max-w-5xl px-5 pt-10 pb-14 sm:px-8 lg:pt-14 lg:pb-20">
          <DarkBreadcrumbs
            items={[{ label: "Home", href: "/" }, { label: "Podcasts", href: "/podcasts" }, { label: `S${ep.season} E${ep.episode}` }]}
          />

          <div className="mt-9 flex flex-wrap items-start gap-8">
            <Reveal instant>
              {/* Artwork: the same navy cover and rings as the episode list */}
              <div className="relative flex h-36 w-36 shrink-0 items-center justify-center overflow-hidden rounded-[1.75rem] border border-white/10 bg-white/[0.06] text-white sm:h-44 sm:w-44">
                <Rings className="-top-12 -right-12 h-48 w-48" />
                <Mic size={52} strokeWidth={1.5} aria-hidden className="relative" />
              </div>
            </Reveal>

            <Reveal instant delay={80} className="min-w-[15rem] flex-1">
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
                <span className="rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-xs font-semibold tracking-[0.12em] text-white uppercase">
                  Season {ep.season} · Episode {ep.episode}
                </span>
                <span className="flex items-center gap-1.5 text-sm text-blue-100">
                  <CalendarDays size={15} aria-hidden className="text-flame-400" />
                  {ep.date}
                </span>
              </div>

              <h1 className="mt-5 font-display text-[2rem] leading-[1.1] font-bold tracking-[-0.025em] text-balance text-white sm:text-[2.75rem]">
                {ep.title}
              </h1>

              <div className="mt-7 flex items-center gap-3.5">
                <PortraitAvatar />
                <div className="text-sm leading-tight">
                  <p className="font-bold text-white">{PODCAST.host}</p>
                  <p className="mt-0.5 text-blue-100">Host · {PODCAST.name}</p>
                </div>
              </div>

              <div className="mt-8 flex flex-wrap gap-3">
                <Button href={ep.listenUrl} size="lg" pill>
                  <Play size={17} aria-hidden className="fill-current" />
                  Listen to this episode<span className="sr-only"> on rss.com (opens in a new tab)</span>
                  <ExternalLink size={14} aria-hidden />
                </Button>
                <Button href={PODCAST.homeUrl} variant="outline" size="lg" pill>
                  <Headphones size={16} aria-hidden />
                  All episodes on rss.com<span className="sr-only"> (opens in a new tab)</span>
                </Button>
              </div>
            </Reveal>
          </div>
        </div>
      </DarkBand>

      {/* Player and notes */}
      <section className="bg-white py-14 sm:py-20">
        <div className="mx-auto grid max-w-5xl gap-6 px-5 sm:px-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0 space-y-6">
            {/* The audio is hosted on rss.com, so this links out rather than
                embedding a player we can't control. */}
            <Reveal>
              <div className="overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
                <div className="flex flex-wrap items-center gap-4 border-b border-ink-100 bg-cream-100 p-5">
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white">
                    <Play size={19} aria-hidden className="ml-0.5 fill-current" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-display text-[0.9375rem] font-bold text-ink-900">{ep.title}</p>
                    <p className="text-[0.8125rem] text-ink-600">
                      {PODCAST.name} · S{ep.season} E{ep.episode}
                    </p>
                  </div>
                  <Button href={ep.listenUrl} variant="dark" size="md" pill>
                    Open player<span className="sr-only"> on rss.com (opens in a new tab)</span>
                    <ExternalLink size={13} aria-hidden />
                  </Button>
                </div>
                <div className="p-5 sm:p-6">
                  <div aria-hidden className="flex h-16 items-end gap-[3px] overflow-hidden">
                    {WAVE.map((h, i) => (
                      <span key={i} className={cn("flex-1 rounded-full", i < 18 ? "bg-flame-300" : "bg-blue-100")} style={{ height: `${h}%` }} />
                    ))}
                  </div>
                  <p className="mt-4 text-[0.8125rem] leading-relaxed text-ink-600">
                    Playback is hosted on rss.com. Opening the player keeps your listening history with the podcast host.
                  </p>
                </div>
              </div>
            </Reveal>

            <Reveal delay={60}>
              <div className="rounded-[1.75rem] border border-ink-100 bg-white p-7">
                <h2 className="font-display text-xl font-bold text-ink-900">About this episode</h2>
                <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-600">
                  Episode notes are published with the audio on rss.com. Open the player above for the full description,
                  and subscribe there to get new episodes as they land.
                </p>
                <ul className="mt-5 flex flex-wrap gap-2 text-xs font-semibold text-ink-700">
                  <li className="rounded-full bg-cream-100 px-3 py-1">Season {ep.season}</li>
                  <li className="rounded-full bg-cream-100 px-3 py-1">Episode {ep.episode}</li>
                  <li className="rounded-full bg-cream-100 px-3 py-1">{ep.date}</li>
                </ul>
              </div>
            </Reveal>

            <Button href="/podcasts" variant="outline" size="md" pill>
              <ArrowLeft size={16} aria-hidden />
              Every episode
            </Button>
          </div>

          <Reveal delay={120} className="min-w-0">
            <aside aria-label={`About ${PODCAST.name}`} className="relative overflow-hidden rounded-[1.75rem] bg-blue-950 p-7 text-white">
              <Rings className="-top-16 -right-16 h-56 w-56" />
              <Mic size={26} aria-hidden className="relative text-flame-400" />
              <h2 className="relative mt-4 font-display text-lg font-bold text-white">{PODCAST.name}</h2>
              <p className="relative mt-2 text-[0.875rem] leading-relaxed text-blue-100">{PODCAST.description}</p>
              <Button href={PODCAST.homeUrl} variant="outline" size="md" pill fullWidth className="relative mt-6">
                <Headphones size={15} aria-hidden />
                Subscribe<span className="sr-only"> on rss.com (opens in a new tab)</span>
              </Button>
            </aside>
          </Reveal>
        </div>
      </section>

      {related.length > 0 && (
        <Section tone="cream">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal>
              <Headline light="More" strong="episodes" />
            </Reveal>
            <Reveal delay={80}>
              <Button href="/podcasts" variant="outline" size="md" pill>
                Every episode
                <ArrowRight size={16} aria-hidden />
              </Button>
            </Reveal>
          </div>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r, i) => (
              <Reveal as="li" key={r.slug} delay={i * 70}>
                <EpisodeCard episode={r} />
              </Reveal>
            ))}
          </ul>
        </Section>
      )}

      <ClosingCta light="Working through" strong="an injury?" />
    </>
  );
}
