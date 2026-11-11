"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CalendarDays, ExternalLink, Mic, Play, Search } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { EmptyState } from "@owalter/ui/components/Bits";
import { cn } from "@owalter/ui/lib/utils";
import { seasonsOf, type Episode } from "@/lib/data/media";
import { CARD, EPISODE_COVER, FilterChip, Rings, SearchField } from "./ResourceParts";

/** Every shown episode, newest first, to filter by season or search. */
export function PodcastList({ episodes }: { episodes: Episode[] }) {
  const [season, setSeason] = useState<number | "all">("all");
  const [query, setQuery] = useState("");
  const seasons = useMemo(() => seasonsOf(episodes), [episodes]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return episodes.filter((e) => {
      if (season !== "all" && e.season !== season) return false;
      if (q && !e.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [episodes, season, query]);

  return (
    <>
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filter by season" className="flex flex-wrap gap-2">
          <FilterChip active={season === "all"} onClick={() => setSeason("all")} count={episodes.length}>
            All episodes
          </FilterChip>
          {seasons.map((s) => (
            <FilterChip key={s} active={season === s} onClick={() => setSeason(s)} count={episodes.filter((e) => e.season === s).length}>
              Season {s}
            </FilterChip>
          ))}
        </div>
        <div className="w-full sm:ml-auto sm:w-auto">
          <SearchField label="Search episodes" placeholder="Search episodes…" value={query} onChange={setQuery} />
        </div>
      </div>

      <p role="status" className="sr-only">
        {filtered.length === 0 ? "No episodes match." : `${filtered.length} episodes shown.`}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-[1.75rem] border border-ink-100 bg-white">
          <EmptyState
            icon={<Search size={26} />}
            title="No episodes match"
            body="Try another season or clear the search."
            action={
              <Button
                size="md"
                pill
                onClick={() => {
                  setSeason("all");
                  setQuery("");
                }}
              >
                Show all episodes
              </Button>
            }
          />
        </div>
      ) : (
        <ul className="space-y-4">
          {filtered.map((e) => (
            <li key={e.slug} className={cn(CARD, "flex flex-wrap items-center gap-5 p-4 sm:flex-nowrap sm:p-5")}>
              {/* Artwork: a brand cover, with a play button on hover */}
              <Link
                href={`/podcasts/${e.slug}`}
                tabIndex={-1}
                aria-hidden
                className={cn("relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl sm:h-24 sm:w-24", EPISODE_COVER)}
              >
                <Rings className="-top-8 -right-8 h-28 w-28" />
                <Mic size={26} aria-hidden className="relative transition-opacity duration-200 group-hover:opacity-0" />
                <span className="absolute inset-0 flex items-center justify-center">
                  <span className="flex h-11 w-11 scale-90 items-center justify-center rounded-full bg-flame-550 text-white opacity-0 shadow-lg transition-[opacity,scale] duration-200 group-hover:scale-100 group-hover:opacity-100">
                    <Play size={17} aria-hidden className="ml-0.5 fill-current" />
                  </span>
                </span>
              </Link>

              <div className="min-w-[12rem] flex-1">
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs">
                  <span className="font-bold tracking-[0.12em] text-flame-700 uppercase">
                    S{e.season} · E{e.episode}
                  </span>
                  <span className="flex items-center gap-1.5 text-ink-500">
                    <CalendarDays size={13} aria-hidden />
                    {e.date}
                  </span>
                </div>
                <h2 className="mt-1.5 font-display text-[1.0625rem] leading-snug font-bold text-balance text-ink-900">
                  <Link href={`/podcasts/${e.slug}`} className="underline-offset-4 transition-colors hover:text-blue-600 focus-visible:underline">
                    {e.title}
                  </Link>
                </h2>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <Button href={`/podcasts/${e.slug}`} variant="outline" size="md" pill>
                  View episode<span className="sr-only">: {e.title}</span>
                </Button>
                <Button href={e.listenUrl} size="md" pill>
                  <Play size={14} aria-hidden className="fill-current" />
                  Listen<span className="sr-only"> to {e.title} on rss.com (opens in a new tab)</span>
                  <ExternalLink size={13} aria-hidden />
                </Button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}
