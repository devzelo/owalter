"use client";

import { useState } from "react";
import { Play } from "lucide-react";

/**
 * The rss.com player for one episode (plan §5.6), loaded only when asked:
 * until then nothing is requested from rss.com and the page stays fast.
 */
export function EpisodePlayer({ rssId, title, meta }: { rssId: string; title: string; meta: string }) {
  const [playing, setPlaying] = useState(false);

  return (
    <div className="overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white shadow-[var(--shadow-soft)]">
      {playing ? (
        <iframe
          src={`https://player.rss.com/theowpodcast/${rssId}?theme=light&v=2`}
          title={`Player: ${title}`}
          allow="autoplay"
          className="block h-[12rem] w-full border-0"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group flex w-full items-center gap-4 bg-cream-100 p-5 text-left focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none focus-visible:ring-inset sm:p-6"
        >
          <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white transition-transform duration-200 group-hover:scale-105 motion-reduce:group-hover:scale-100">
            <Play size={22} aria-hidden className="ml-0.5 fill-current" />
          </span>
          <span className="min-w-0 flex-1">
            <span className="block truncate font-display text-[1rem] font-bold text-ink-900">{title}</span>
            <span className="mt-0.5 block text-[0.8125rem] text-ink-600">{meta}</span>
          </span>
          <span className="hidden text-sm font-semibold text-flame-700 sm:block">Play episode</span>
          <span className="sr-only">Play this episode (loads the rss.com player)</span>
        </button>
      )}
    </div>
  );
}
