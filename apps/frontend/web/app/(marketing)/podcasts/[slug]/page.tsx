import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Mic,
  Play,
  ExternalLink,
  Headphones,
  CalendarCheck,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Breadcrumbs } from "@owalter/ui/components/Bits";
import { PractitionerPhoto } from "@/components/brand/PractitionerPhoto";
import { EPISODES, PODCAST, getEpisode, relatedEpisodes } from "@/lib/data/media";
import { PRACTICE } from "@/lib/data/site";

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
    title: `${ep.title} — ${PODCAST.name}`,
    description: `Season ${ep.season}, Episode ${ep.episode} of ${PODCAST.name}, hosted by ${PODCAST.host}. Published ${ep.date}.`,
    openGraph: {
      title: ep.title,
      description: `${PODCAST.name} · S${ep.season} E${ep.episode}`,
      type: "article",
      publishedTime: ep.isoDate,
    },
  };
}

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
      <section className="relative overflow-hidden bg-gradient-to-br from-violet-600 via-violet-700 to-ink-900">
        <div className="absolute inset-0 bg-grid-faint opacity-[0.08]" />
        <div className="pointer-events-none absolute -top-24 -right-16 h-80 w-80 animate-[var(--animate-blob)] rounded-full bg-flame-500/20 blur-3xl" />

        <div className="relative mx-auto max-w-4xl px-5 py-16 sm:px-8 sm:py-20">
          <Breadcrumbs
            items={[
              { label: "Home", href: "/" },
              { label: "Podcasts", href: "/podcasts" },
              { label: `S${ep.season} E${ep.episode}` },
            ]}
          />

          <div className="mt-8 flex flex-wrap items-start gap-7">
            {/* Artwork */}
            <div className="relative flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden rounded-3xl bg-white/12 ring-1 ring-white/20 sm:h-40 sm:w-40">
              <div className="absolute inset-0 bg-grid-faint opacity-20" />
              <Mic size={48} className="relative text-white/80" />
            </div>

            <div className="min-w-[15rem] flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-full bg-white/20 px-3 py-1 text-[0.6875rem] font-bold text-white backdrop-blur">
                  Season {ep.season} · Episode {ep.episode}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-white/80">
                  <CalendarDays size={13} />
                  {ep.date}
                </span>
              </div>

              <h1 className="mt-4 font-display text-[1.85rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.4rem]">
                {ep.title}
              </h1>

              <div className="mt-6 flex items-center gap-3">
                <PractitionerPhoto size="md" className="ring-2 ring-white/30" />
                <div>
                  <p className="text-sm font-bold text-white">{PODCAST.host}</p>
                  <p className="text-xs text-white/75">Host · {PODCAST.name}</p>
                </div>
              </div>

              <div className="mt-7 flex flex-wrap gap-3">
                <Button href={ep.listenUrl} size="lg">
                  <Play size={17} className="fill-current" />
                  Listen to this episode
                  <ExternalLink size={14} />
                </Button>
                <Button
                  href={PODCAST.homeUrl}
                  variant="outline"
                  size="lg"
                  className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                >
                  <Headphones size={16} />
                  All episodes
                </Button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Player + notes */}
      <section className="py-14 sm:py-16">
        <div className="mx-auto grid max-w-5xl gap-8 px-5 sm:px-8 lg:grid-cols-[1.6fr_1fr]">
          <div className="min-w-0">
            {/* Player surface. The episode audio is hosted on rss.com, so this
                links out rather than embedding a player we cannot control. */}
            <div className="overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
              <div className="flex flex-wrap items-center gap-4 border-b border-ink-100 bg-ink-50/60 p-5">
                <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-violet-500 text-white">
                  <Play size={20} className="ml-0.5 fill-current" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.9375rem] font-bold">{ep.title}</p>
                  <p className="text-xs text-ink-500">
                    {PODCAST.name} · S{ep.season} E{ep.episode}
                  </p>
                </div>
                <Button href={ep.listenUrl} variant="violet" size="sm">
                  Open player
                  <ExternalLink size={12} />
                </Button>
              </div>

              <div className="p-5">
                {/* Static waveform stand-in — playback happens on rss.com */}
                <div
                  aria-hidden
                  className="flex h-16 items-end gap-[3px] overflow-hidden"
                >
                  {Array.from({ length: 64 }).map((_, i) => (
                    <span
                      key={i}
                      className="flex-1 rounded-full bg-violet-200"
                      style={{
                        height: `${20 + Math.abs(Math.sin(i * 0.7) * 70) + (i % 5) * 4}%`,
                      }}
                    />
                  ))}
                </div>
                <p className="mt-4 text-xs text-ink-400">
                  Playback is hosted on rss.com. Opening the player keeps your
                  listening history with the podcast host.
                </p>
              </div>
            </div>

            <div className="mt-8 rounded-3xl border border-ink-100 bg-white p-7">
              <h2 className="font-display text-lg font-bold">About this episode</h2>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-500">
                Episode notes are published with the audio on rss.com. Open the
                player above for the full description, and subscribe there to get
                new episodes as they land.
              </p>
              <div className="mt-5 flex flex-wrap gap-2">
                <Badge tone="violet">Season {ep.season}</Badge>
                <Badge tone="neutral">Episode {ep.episode}</Badge>
                <Badge tone="neutral">{ep.date}</Badge>
              </div>
            </div>

            <div className="mt-8">
              <Button href="/podcasts" variant="ghost" size="md">
                <ArrowLeft size={16} />
                Back to all episodes
              </Button>
            </div>
          </div>

          {/* Rail */}
          <div className="min-w-0 space-y-6">
            <div className="rounded-3xl border border-ink-100 bg-white p-6">
              <h3 className="font-display text-base font-bold">{PODCAST.name}</h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-500">
                {PODCAST.description}
              </p>
              <Button
                href={PODCAST.homeUrl}
                variant="outline"
                size="sm"
                fullWidth
                className="mt-4"
              >
                <Headphones size={14} />
                Subscribe
              </Button>
            </div>

            <div className="overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 to-ink-900 p-6 text-white">
              <h3 className="font-display text-base font-bold text-white">
                Working through an injury?
              </h3>
              <p className="mt-2 text-[0.8125rem] leading-relaxed text-blue-100">
                {PRACTICE.subTagline}
              </p>
              <Button href="/contact" size="sm" fullWidth className="mt-4">
                <CalendarCheck size={14} />
                Book an Appointment
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Related */}
      <section className="border-t border-ink-100 bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-5xl px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[1.75rem] font-extrabold">
              More episodes
            </h2>
            <Button href="/podcasts" variant="outline" size="md">
              All episodes
              <ArrowRight size={16} />
            </Button>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/podcasts/${r.slug}`}
                className="group flex flex-col rounded-3xl border border-ink-100 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-violet-50 text-violet-600 transition-colors group-hover:bg-violet-500 group-hover:text-white">
                  <Mic size={18} />
                </span>
                <Badge tone="violet" className="mt-4 w-fit">
                  S{r.season} · E{r.episode}
                </Badge>
                <h3 className="mt-2.5 line-clamp-3 flex-1 text-[0.9375rem] leading-snug font-bold group-hover:text-violet-600">
                  {r.title}
                </h3>
                <span className="mt-4 flex items-center gap-1.5 text-[0.6875rem] text-ink-400">
                  <CalendarDays size={12} />
                  {r.date}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
