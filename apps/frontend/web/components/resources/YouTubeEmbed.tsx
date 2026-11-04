"use client";

import { useState } from "react";
import { Play } from "lucide-react";

/**
 * A YouTube video that loads only when asked (plan §5.6): until then it's a
 * branded poster, so the page makes no request to Google and stays fast.
 * Uses youtube-nocookie.com, which sets no cookies before playback.
 */
export function YouTubeEmbed({ id, title, className = "" }: { id: string; title: string; className?: string }) {
  const [playing, setPlaying] = useState(false);
  const label = title || "Video";

  return (
    <div className={`relative aspect-video overflow-hidden rounded-[1.5rem] bg-blue-950 ${className}`}>
      {playing ? (
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?autoplay=1&rel=0&modestbranding=1`}
          title={label}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          className="absolute inset-0 h-full w-full"
        />
      ) : (
        <button
          type="button"
          onClick={() => setPlaying(true)}
          className="group absolute inset-0 flex flex-col items-center justify-center gap-4 bg-[radial-gradient(70%_80%_at_80%_10%,rgb(43_91_169/0.55),transparent_70%),radial-gradient(50%_60%_at_0%_100%,rgb(232_81_31/0.25),transparent_70%)] p-6 text-center text-white focus-visible:ring-3 focus-visible:ring-blue-300 focus-visible:outline-none focus-visible:ring-inset"
        >
          <span className="flex h-16 w-16 items-center justify-center rounded-full bg-flame-550 shadow-[var(--shadow-glow-flame)] transition-transform duration-300 group-hover:scale-105 motion-reduce:group-hover:scale-100">
            <Play size={26} className="ml-1 fill-white" aria-hidden />
          </span>
          <span className="max-w-md font-display text-lg leading-snug font-bold">{label}</span>
          <span className="text-xs text-blue-100">Plays from YouTube</span>
          <span className="sr-only">Play video: {label}</span>
        </button>
      )}
    </div>
  );
}
