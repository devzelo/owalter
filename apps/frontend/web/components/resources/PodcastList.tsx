"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { Play, CalendarDays, Mic, Search, ExternalLink } from "lucide-react";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { SearchInput, EmptyState } from "@owalter/ui/components/Bits";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import { EPISODES, SEASONS } from "@/lib/data/media";
import { cn } from "@owalter/ui/lib/utils";

export function PodcastList() {
  const [season, setSeason] = useState<number | "all">("all");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EPISODES.filter((e) => {
      if (season !== "all" && e.season !== season) return false;
      if (q && !e.title.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [season, query]);

  return (
    <>
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => setSeason("all")}
            className={cn(
              "rounded-xl border px-3.5 py-2 pointer-coarse:min-h-11 text-[0.8125rem] font-semibold transition-all duration-200",
              season === "all"
                ? "border-violet-500 bg-violet-500 text-white"
                : "border-ink-200 bg-white text-ink-600 hover:-translate-y-0.5 hover:border-violet-300 hover:text-violet-600",
            )}
          >
            All episodes
            <span className="ml-1.5 text-[0.6875rem] font-medium">
              {EPISODES.length}
            </span>
          </button>
          {SEASONS.map((s) => (
            <button
              key={s}
              onClick={() => setSeason(s)}
              className={cn(
                "rounded-xl border px-3.5 py-2 pointer-coarse:min-h-11 text-[0.8125rem] font-semibold transition-all duration-200",
                season === s
                  ? "border-violet-500 bg-violet-500 text-white"
                  : "border-ink-200 bg-white text-ink-600 hover:-translate-y-0.5 hover:border-violet-300 hover:text-violet-600",
              )}
            >
              Season {s}
              <span className="ml-1.5 text-[0.6875rem] font-medium">
                {EPISODES.filter((e) => e.season === s).length}
              </span>
            </button>
          ))}
        </div>
        <SearchInput
          placeholder="Search episodes…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          wrapClassName="ml-auto w-full sm:w-72"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-ink-100 bg-white">
          <EmptyState
            icon={<Search size={26} />}
            title="No episodes match"
            body="Try another season or clear the search."
            action={
              <Button
                size="md"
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
        <div className="space-y-4">
          {filtered.map((e) => (
            <div
              key={e.slug}
              className="group flex flex-wrap items-center gap-5 rounded-3xl border border-ink-100 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[var(--shadow-lift)] sm:p-6"
            >
              {/* Artwork */}
              <Link
                href={`/podcasts/${e.slug}`}
                className="relative flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-violet-500 to-violet-700 sm:h-24 sm:w-24"
              >
                <PractitionerImage
                  rounded="rounded-none"
                  overlay={false}
                  className="absolute inset-0 h-full w-full"
                />
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-violet-600 to-violet-800 opacity-65 mix-blend-multiply" />
                <Mic size={26} className="relative text-white drop-shadow" />
                <span className="absolute inset-0 flex items-center justify-center bg-ink-900/0 transition-colors group-hover:bg-ink-900/35">
                  <span className="flex h-10 w-10 scale-90 items-center justify-center rounded-full bg-white text-violet-600 opacity-0 shadow-lg transition-all group-hover:scale-100 group-hover:opacity-100">
                    <Play size={16} className="ml-0.5 fill-current" />
                  </span>
                </span>
              </Link>

              <div className="min-w-[12rem] flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="violet">
                    S{e.season} · E{e.episode}
                  </Badge>
                  <span className="flex items-center gap-1.5 text-[0.6875rem] text-ink-400">
                    <CalendarDays size={12} />
                    {e.date}
                  </span>
                </div>
                <h2 className="mt-2 text-[1.0625rem] leading-snug font-bold text-balance">
                  <Link
                    href={`/podcasts/${e.slug}`}
                    className="transition-colors hover:text-violet-600"
                  >
                    {e.title}
                  </Link>
                </h2>
              </div>

              <div className="flex shrink-0 flex-wrap gap-2">
                <Button href={`/podcasts/${e.slug}`} variant="outline" size="sm">
                  View episode
                </Button>
                <Button href={e.listenUrl} variant="violet" size="sm">
                  <Play size={13} className="fill-current" />
                  Listen
                  <ExternalLink size={12} />
                </Button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
