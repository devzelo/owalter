import Image from "next/image";
import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowUpRight, CalendarDays, ChevronRight, Clock, FileText, Mic, Search, type LucideIcon } from "lucide-react";
import { cn } from "@owalter/ui/lib/utils";
import type { Post } from "@/lib/data/blog";
import type { Episode } from "@/lib/data/media";
import { IMAGE_BRIEFS } from "@/lib/data/images";

/* Pieces shared by the blog and podcast pages, in the homepage's vocabulary
   (docs/design/MASTER.md): brand covers with rings instead of stock photos,
   pill filters, 28px-radius cards that lift, and arrows that slide in. */

/** Brand covers per blog category: navy, blue, cream and vermilion only. */
const CATEGORY_COVER: Record<string, string> = {
  "Concierge Care": "bg-blue-950 text-white",
  "Back & Sciatica": "bg-blue-500 text-white",
  Knee: "bg-cream-200 text-flame-700",
  Neck: "bg-blue-100 text-blue-800",
  "Core & Exercise": "bg-flame-550 text-white",
  Wellness: "bg-blue-800 text-white",
};
export const coverFor = (category: string) => CATEGORY_COVER[category] ?? "bg-blue-950 text-white";
export const EPISODE_COVER = "bg-blue-950 text-white";

/** Concentric rings, echoing the homepage hero. */
export function Rings({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 200 200" className={cn("pointer-events-none absolute opacity-20", className)}>
      {[90, 66, 42].map((r) => (
        <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
      ))}
    </svg>
  );
}

/** A coloured cover with an icon and a short label; the icon grows a little on hover. */
export function Cover({
  tone,
  icon: Icon,
  label,
  iconSize = 34,
  className,
}: {
  tone: string;
  icon: LucideIcon;
  label?: string;
  iconSize?: number;
  className?: string;
}) {
  return (
    <div className={cn("relative flex items-end justify-between gap-3 overflow-hidden px-6 pb-5", tone, className)}>
      <Rings className="-top-16 -right-14 h-56 w-56" />
      <Icon size={iconSize} aria-hidden className="relative shrink-0 transition-transform duration-300 group-hover:scale-110 motion-reduce:group-hover:scale-100" />
      {label && <span className="relative text-right text-xs font-semibold tracking-[0.12em] uppercase">{label}</span>}
    </div>
  );
}

/** The arrow that slides in beside a link on hover or keyboard focus. */
export function ArrowHint({ className }: { className?: string }) {
  return (
    <ArrowUpRight
      size={17}
      aria-hidden
      className={cn(
        "shrink-0 -translate-x-1 text-blue-600 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100 motion-reduce:translate-x-0",
        className,
      )}
    />
  );
}

export const CARD =
  "group overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0";
export const CARD_FOCUS = "focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:ring-offset-2 focus-visible:outline-none";

/** A blog article as a card: cover, title, excerpt, date and reading time. */
export function PostCard({ post, as: Heading = "h3" }: { post: Post; as?: "h2" | "h3" }) {
  return (
    <Link href={`/blog/${post.slug}`} className={cn(CARD, CARD_FOCUS, "flex h-full flex-col")}>
      {post.image ? (
        <div className="relative h-40 overflow-hidden bg-cream-100">
          <Image
            src={post.image}
            alt=""
            fill
            sizes="(min-width: 1024px) 24rem, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition-transform duration-500 group-hover:scale-[1.04] motion-reduce:group-hover:scale-100"
          />
          <span className="absolute top-3 left-3 rounded-full bg-white/95 px-3 py-1 text-[0.6875rem] font-semibold tracking-[0.08em] text-ink-800 uppercase">
            {post.category}
          </span>
        </div>
      ) : (
        <Cover tone={coverFor(post.category)} icon={FileText} label={post.category} className="h-32" />
      )}
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start gap-2">
          <Heading className="flex-1 font-display text-[1.0625rem] leading-snug font-bold text-balance text-ink-900 transition-colors group-hover:text-blue-600">
            {post.title}
          </Heading>
          <ArrowHint className="mt-0.5" />
        </div>
        <p className="mt-2.5 line-clamp-3 flex-1 text-[0.875rem] leading-relaxed text-ink-600">{post.excerpt}</p>
        <div className="mt-5 flex items-center justify-between gap-3 border-t border-ink-100 pt-4 text-xs text-ink-500">
          <span className="flex items-center gap-1.5">
            <CalendarDays size={13} aria-hidden />
            {post.date}
          </span>
          <span className="flex items-center gap-1.5">
            <Clock size={13} aria-hidden />
            {post.readingMinutes} min read
          </span>
        </div>
      </div>
    </Link>
  );
}

/** A podcast episode as a card, for "More episodes". */
export function EpisodeCard({ episode }: { episode: Episode }) {
  return (
    <Link href={`/podcasts/${episode.slug}`} className={cn(CARD, CARD_FOCUS, "flex h-full flex-col")}>
      <Cover tone={EPISODE_COVER} icon={Mic} label={`S${episode.season} · E${episode.episode}`} className="h-28" iconSize={30} />
      <div className="flex flex-1 flex-col p-6">
        <div className="flex items-start gap-2">
          <h3 className="line-clamp-3 flex-1 font-display text-[1rem] leading-snug font-bold text-ink-900 transition-colors group-hover:text-blue-600">
            {episode.title}
          </h3>
          <ArrowHint className="mt-0.5" />
        </div>
        <span className="mt-auto flex items-center gap-1.5 pt-4 text-xs text-ink-500">
          <CalendarDays size={13} aria-hidden />
          {episode.date}
        </span>
      </div>
    </Link>
  );
}

/** A pill filter; pressed when it's the current one. */
export function FilterChip({
  active,
  onClick,
  count,
  children,
}: {
  active: boolean;
  onClick: () => void;
  count?: number;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        "inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-[0.8125rem] font-semibold transition-colors duration-200 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none",
        active ? "border-flame-550 bg-flame-550 text-white" : "border-ink-200 bg-white text-ink-700 hover:border-ink-300 hover:bg-ink-50",
      )}
    >
      {children}
      {count !== undefined && <span className={cn("text-xs font-normal", active ? "text-white" : "text-ink-500")}>{count}</span>}
    </button>
  );
}

/** A rounded search field with a real (visually hidden) label. */
export function SearchField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
}) {
  return (
    <label className="flex h-12 w-full items-center gap-2.5 rounded-full border border-ink-200 bg-white px-4 transition-[border-color,box-shadow] focus-within:border-blue-400 focus-within:ring-3 focus-within:ring-blue-400/25 sm:w-72">
      <Search size={17} aria-hidden className="shrink-0 text-ink-500" />
      <span className="sr-only">{label}</span>
      <input
        type="search"
        value={value}
        placeholder={placeholder}
        onChange={(e) => onChange(e.target.value)}
        className="h-full w-full bg-transparent text-sm font-medium text-ink-900 outline-none placeholder:font-normal placeholder:text-ink-500 [&::-webkit-search-cancel-button]:appearance-none"
      />
    </label>
  );
}

/** Dr. Walters' face, cropped from the studio portrait, for bylines. */
export function PortraitAvatar({ className }: { className?: string }) {
  return (
    <span className={cn("relative block h-12 w-12 shrink-0 overflow-hidden rounded-full bg-ink-900 ring-2 ring-flame-550/70", className)}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
      <img src={IMAGE_BRIEFS.portrait.src} alt="" loading="lazy" className="absolute top-0 left-[-18%] h-[175%] w-auto max-w-none" />
    </span>
  );
}

/** Breadcrumbs on a brand-dark band, matching PageHero. */
export function DarkBreadcrumbs({ items }: { items: { label: string; href?: string }[] }) {
  return (
    <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-1.5 text-[0.8125rem] text-blue-100">
      {items.map((item, i) => (
        <span key={item.label} className="flex items-center gap-1.5">
          {i > 0 && <ChevronRight size={14} aria-hidden className="text-blue-300" />}
          {item.href ? (
            <Link href={item.href} className="underline-offset-4 hover:text-white hover:underline">
              {item.label}
            </Link>
          ) : (
            <span aria-current="page" className="text-white">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

/** The brand-dark band behind article and episode headers, with the same glows as PageHero. */
export function DarkBand({ children }: { children: ReactNode }) {
  return (
    <header className="relative overflow-hidden bg-blue-950 text-white">
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_90%_0%,rgb(43_91_169/0.5),transparent_60%),radial-gradient(40%_55%_at_0%_100%,rgb(232_81_31/0.16),transparent_70%)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(rgb(255_255_255/0.06)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:linear-gradient(to_bottom,#000,transparent_80%)]" />
      {children}
    </header>
  );
}
