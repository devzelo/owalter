"use client";

import Image from "next/image";
import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Clock, FileText, Search } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { EmptyState } from "@owalter/ui/components/Bits";
import { cn } from "@owalter/ui/lib/utils";
import { ARTICLE_CATEGORIES } from "@owalter/contracts";
import type { Post } from "@/lib/data/blog";
import { CARD, CARD_FOCUS, coverFor, FilterChip, PostCard, Rings, SearchField } from "./ResourceParts";

/** Cards shown at first, and added by each "Show more": the whole archive at once was 1,500 elements to lay out on a phone. */
const PAGE = 12;

const CATEGORIES = ["All", ...ARTICLE_CATEGORIES];

/** The articles come from the server (lib/content/posts.ts), so none ship in the browser bundle as files. */
export function BlogList({ posts }: { posts: Post[] }) {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [shown, setShown] = useState(PAGE);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return posts.filter((p) => {
      if (category !== "All" && p.category !== category) return false;
      if (
        q &&
        !(
          p.title.toLowerCase().includes(q) ||
          p.excerpt.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q)
        )
      )
        return false;
      return true;
    });
  }, [posts, category, query]);

  const [featured, ...rest] = filtered;
  const visible = rest.slice(0, shown);
  const showing = filtered.length === 0 ? 0 : 1 + visible.length;
  const pick = (c: string) => {
    setCategory(c);
    setShown(PAGE);
  };
  const search = (q: string) => {
    setQuery(q);
    setShown(PAGE);
  };
  const reset = () => {
    pick("All");
    setQuery("");
  };

  return (
    <>
      {/* Filters */}
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <div role="group" aria-label="Filter by topic" className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <FilterChip
              key={c}
              active={category === c}
              onClick={() => pick(c)}
              count={c === "All" ? undefined : posts.filter((p) => p.category === c).length}
            >
              {c}
            </FilterChip>
          ))}
        </div>
        <div className="w-full sm:ml-auto sm:w-auto">
          <SearchField label="Search articles" placeholder="Search articles…" value={query} onChange={search} />
        </div>
      </div>

      <p role="status" className="sr-only">
        {filtered.length === 0 ? "No articles match." : `${showing} of ${filtered.length} articles shown.`}
      </p>

      {filtered.length === 0 ? (
        <div className="rounded-[1.75rem] border border-ink-100 bg-white">
          <EmptyState
            icon={<Search size={26} />}
            title="No articles match"
            body="Try a different topic or clear the search."
            action={
              <Button size="md" pill onClick={reset}>
                Show all articles
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Latest article, large */}
          <Link href={`/blog/${featured.slug}`} className={cn(CARD, CARD_FOCUS, "mb-6 grid lg:grid-cols-[0.9fr_1.1fr]")}>
            <div className={cn("relative flex min-h-[14rem] flex-col justify-between overflow-hidden p-7 sm:p-9", coverFor(featured.category))}>
              {featured.image ? (
                <>
                  <Image src={featured.image} alt="" fill sizes="(min-width: 1024px) 40vw, 100vw" className="object-cover" />
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950/70 via-blue-950/10 to-transparent" />
                </>
              ) : (
                <Rings className="-right-20 -bottom-24 h-[26rem] w-[26rem]" />
              )}
              <span className={cn("relative w-fit rounded-full px-3 py-1 text-xs font-semibold tracking-[0.12em] uppercase", featured.image ? "bg-white/95 text-ink-800" : "border border-current/25")}>
                Latest · {featured.category}
              </span>
              {!featured.image && <FileText
                size={64}
                strokeWidth={1.25}
                aria-hidden
                className="relative mt-10 transition-transform duration-300 group-hover:scale-110 motion-reduce:group-hover:scale-100"
              />}
            </div>
            <div className="flex min-w-0 flex-col justify-center p-7 sm:p-10">
              <h2 className="font-display text-[1.625rem] leading-[1.15] font-bold tracking-[-0.02em] text-balance text-ink-900 transition-colors group-hover:text-blue-600 sm:text-[2rem]">
                {featured.title}
              </h2>
              {featured.subtitle && <p className="mt-3 text-[0.9375rem] font-semibold text-ink-700">{featured.subtitle}</p>}
              <p className="mt-3 text-[1rem] leading-relaxed text-ink-600">{featured.excerpt}</p>
              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-[0.8125rem] text-ink-500">
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={14} aria-hidden />
                  {featured.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={14} aria-hidden />
                  {featured.readingMinutes} min read
                </span>
                <span>{featured.author}</span>
              </div>
              <span className="mt-7 inline-flex items-center gap-2 text-sm font-bold text-blue-600">
                Read the article
                <ArrowRight size={16} aria-hidden className="transition-transform duration-200 group-hover:translate-x-1 motion-reduce:group-hover:translate-x-0" />
              </span>
            </div>
          </Link>

          {/* Everything else */}
          {visible.length > 0 && (
            <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {visible.map((p) => (
                <li key={p.slug}>
                  <PostCard post={p} as="h2" />
                </li>
              ))}
            </ul>
          )}

          {rest.length > shown && (
            <div className="mt-10 flex justify-center">
              <Button variant="outline" size="md" pill onClick={() => setShown((n) => n + PAGE)}>
                Show more articles
              </Button>
            </div>
          )}

          <p className="mt-10 text-center text-sm text-ink-600">
            Showing <span className="font-bold text-ink-900">{showing}</span> of {filtered.length} articles
          </p>
        </>
      )}
    </>
  );
}
