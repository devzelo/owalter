import { ArrowUpRight, Star } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";
import { GOOGLE_BUSINESS } from "@/lib/data/site";

/** Google's "G", for the reviews link (Google allows it for linking to a Business Profile). */
export function GoogleG({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 48 48" aria-hidden className={className}>
      <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
      <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
      <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
      <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
    </svg>
  );
}

/**
 * Reviews on Google. Shows the rating and count only once they're copied
 * from the real profile (lib/data/site.ts); until then it invites people to
 * read the reviews there. No made-up numbers, ever.
 */
export function GoogleReviewsBadge({ tone = "light", className }: { tone?: "light" | "dark"; className?: string }) {
  const { url, rating, reviewCount } = GOOGLE_BUSINESS;
  const dark = tone === "dark";
  return (
    <a
      href={url}
      target="_blank"
      rel="noopener noreferrer"
      className={cn(
        "group inline-flex items-center gap-3 rounded-full py-2 pr-4 pl-2 transition-colors focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none",
        dark ? "bg-white/10 text-white hover:bg-white/15" : "border border-ink-100 bg-white text-ink-900 shadow-[var(--shadow-soft)] hover:border-ink-200",
        className,
      )}
    >
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-white">
        <GoogleG className="h-5 w-5" />
      </span>
      <span className="leading-tight">
        {rating !== null ? (
          <>
            <span className="flex items-center gap-1 text-sm font-bold">
              {rating.toFixed(1)}
              <span className="flex" aria-hidden>
                {Array.from({ length: 5 }, (_, i) => (
                  <Star key={i} size={13} className={i < Math.round(rating) ? "fill-amber-500 text-amber-500" : "text-ink-300"} />
                ))}
              </span>
              <span className="sr-only">out of 5</span>
            </span>
            <span className={cn("text-xs", dark ? "text-blue-100" : "text-ink-600")}>
              {reviewCount !== null ? `${reviewCount} reviews on Google` : "Reviews on Google"}
            </span>
          </>
        ) : (
          <>
            <span className="block text-sm font-bold">Reviews on Google</span>
            <span className={cn("block text-xs", dark ? "text-blue-100" : "text-ink-600")}>Read what patients say</span>
          </>
        )}
      </span>
      <ArrowUpRight size={16} aria-hidden className={cn("transition-transform group-hover:translate-x-0.5 group-hover:-translate-y-0.5", dark ? "text-blue-100" : "text-ink-500")} />
    </a>
  );
}
