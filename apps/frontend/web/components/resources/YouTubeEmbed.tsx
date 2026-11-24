"use client";

import { useState } from "react";
import Image from "next/image";
import { Play } from "lucide-react";

/**
 * A YouTube video that loads only when asked (plan §5.6): until then it's a
 * branded poster, so the page makes no request to Google and stays fast.
 * Uses youtube-nocookie.com, which sets no cookies before playback.
 */
export function YouTubeEmbed({
  id,
  title,
  thumbnail,
  compact = false,
  className = "",
}: {
  id: string;
  title: string;
  /** A locally saved thumbnail (public/images/videos); without one, a branded poster. */
  thumbnail?: string | null;
  /** Smaller play button and title, for grids. */
  compact?: boolean;
  className?: string;
}) {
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
          {thumbnail && (
            <>
              <Image
                src={thumbnail}
                alt=""
                fill
                sizes={compact ? "(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" : "(min-width: 1024px) 50vw, 100vw"}
                className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:group-hover:scale-100"
              />
              <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-950/20 to-transparent" />
            </>
          )}
          <span
            className={`relative flex items-center justify-center rounded-full bg-flame-550 transition-transform duration-300 group-hover:scale-105 motion-reduce:group-hover:scale-100 ${compact ? "h-12 w-12" : "h-16 w-16 shadow-[var(--shadow-glow-flame)]"}`}
          >
            <Play size={compact ? 20 : 26} className="ml-1 fill-white" aria-hidden />
          </span>
          {/* A real thumbnail carries its own title: printing ours over it doubles it up (QA V3). */}
          {!compact && !thumbnail && <span className="relative max-w-md font-display text-lg leading-snug font-bold">{label}</span>}
          {!compact && <span className="relative text-xs text-blue-100">Plays from YouTube</span>}
          <span className="sr-only">Play video: {label}</span>
        </button>
      )}
    </div>
  );
}
