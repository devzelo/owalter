"use client";

import { useState } from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";
import { Avatar } from "@owalter/ui/components/Avatar";
import { cn } from "@owalter/ui/lib/utils";
import type { Testimonial } from "@/lib/data/site";

/**
 * One review at a time (docs/design/MASTER.md §4.8): the original words
 * first, the translation under them, and no photos, stars or counts that
 * weren't published with it.
 */
export function ReviewSpotlight({ reviews }: { reviews: Testimonial[] }) {
  const [index, setIndex] = useState(0);
  const review = reviews[index]!;
  const step = (by: number) => setIndex((i) => (i + by + reviews.length) % reviews.length);

  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-16">
      <figure key={index} aria-live="polite" className="min-w-0 motion-safe:animate-fade-in">
        <svg aria-hidden viewBox="0 0 48 36" className="h-9 w-12 text-flame-400">
          <path
            fill="currentColor"
            d="M0 36V22.4C0 9.6 6.4 2.1 19.2 0l2 4.4C14.3 6.3 10.9 10 10.6 15.6H19V36H0Zm27 0V22.4C27 9.6 33.4 2.1 46.2 0l1.8 4.4c-6.9 1.9-10.3 5.6-10.6 11.2H46V36H27Z"
          />
        </svg>
        <blockquote lang={review.language} className="mt-6 max-w-4xl font-display text-[1.625rem] leading-[1.3] font-light text-white sm:text-[2.25rem]">
          {review.quote}
        </blockquote>
        {review.translation && (
          <p className="mt-5 max-w-3xl border-l-2 border-flame-400/60 pl-4 text-[1.0625rem] leading-relaxed text-blue-100">
            <span className="sr-only">English translation: </span>
            {review.translation}
          </p>
        )}
        <figcaption className="mt-8 flex items-center gap-3">
          <Avatar name={review.name} size="sm" />
          <span className="text-[0.9375rem] font-bold text-white">{review.name}</span>
          <span className="text-sm text-blue-200">· Published review</span>
        </figcaption>
      </figure>

      <div className="flex flex-col gap-6 lg:justify-between">
        {/* Every review at a glance, so it's clear there's more than one. */}
        <ul className="hidden gap-2 lg:grid">
          {reviews.map((r, i) => (
            <li key={`${r.name}-${i}`}>
              <button
                type="button"
                aria-pressed={i === index}
                onClick={() => setIndex(i)}
                className={cn(
                  "group flex w-full items-start gap-3 rounded-2xl border p-4 text-left transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-blue-300 focus-visible:outline-none",
                  i === index ? "border-white/25 bg-white/10" : "border-white/10 hover:border-white/20 hover:bg-white/[0.05]",
                )}
              >
                <Avatar name={r.name} size="sm" />
                <span className="min-w-0">
                  <span className="flex items-center gap-2 text-sm font-bold text-white">
                    {r.name}
                    {i === index && <span aria-hidden className="h-1.5 w-1.5 rounded-full bg-flame-400" />}
                  </span>
                  <span className="mt-1 line-clamp-2 text-[0.8125rem] leading-snug text-blue-100">{r.translation ?? r.quote}</span>
                </span>
              </button>
            </li>
          ))}
        </ul>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => step(-1)}
            aria-label="Previous review"
            className="flex h-12 w-12 items-center justify-center rounded-full border border-white/25 text-white transition-colors hover:bg-white/10 focus-visible:ring-3 focus-visible:ring-blue-300 focus-visible:outline-none"
          >
            <ArrowLeft size={18} aria-hidden />
          </button>
          <span className="min-w-12 text-center text-sm font-semibold text-blue-100 tabular-nums">
            {index + 1} / {reviews.length}
          </span>
          <button
            type="button"
            onClick={() => step(1)}
            aria-label="Next review"
            className="flex h-12 w-12 items-center justify-center rounded-full bg-white text-blue-950 transition-colors hover:bg-cream-100 focus-visible:ring-3 focus-visible:ring-blue-300 focus-visible:outline-none"
          >
            <ArrowRight size={18} aria-hidden />
          </button>
        </div>
      </div>
    </div>
  );
}
