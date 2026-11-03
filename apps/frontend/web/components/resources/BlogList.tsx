"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ArrowRight, CalendarDays, Clock, Search, FileText } from "lucide-react";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { SearchInput, EmptyState } from "@owalter/ui/components/Bits";
import { POSTS, BLOG_CATEGORIES } from "@/lib/data/blog";
import { cn } from "@owalter/ui/lib/utils";

/** Deterministic cover treatment per category — no stock photography. */
const COVER: Record<string, string> = {
  "Concierge Care": "from-flame-500 to-flame-600",
  "Back & Sciatica": "from-blue-500 to-blue-700",
  Knee: "from-violet-500 to-violet-600",
  Neck: "from-mint-500 to-mint-600",
  "Core & Exercise": "from-magenta-500 to-magenta-600",
  Wellness: "from-amber-500 to-amber-600",
};

export function BlogList() {
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return POSTS.filter((p) => {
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
  }, [category, query]);

  const [featured, ...rest] = filtered;

  return (
    <>
      {/* Filters */}
      <div className="mb-10 flex flex-wrap items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {BLOG_CATEGORIES.map((c) => (
            <button
              key={c}
              onClick={() => setCategory(c)}
              className={cn(
                "rounded-xl border px-3.5 py-2 pointer-coarse:min-h-11 text-[0.8125rem] font-semibold transition-all duration-200",
                category === c
                  ? "border-flame-550 bg-flame-550 text-white shadow-[var(--shadow-glow-flame)]"
                  : "border-ink-200 bg-white text-ink-600 hover:-translate-y-0.5 hover:border-flame-300 hover:text-flame-600",
              )}
            >
              {c}
              {c !== "All" && (
                <span className="ml-1.5 text-[0.6875rem] font-medium">
                  {POSTS.filter((p) => p.category === c).length}
                </span>
              )}
            </button>
          ))}
        </div>
        <SearchInput
          placeholder="Search articles…"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          wrapClassName="ml-auto w-full sm:w-72"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-3xl border border-ink-100 bg-white">
          <EmptyState
            icon={<Search size={26} />}
            title="No articles match"
            body="Try a different category or clear the search."
            action={
              <Button
                size="md"
                onClick={() => {
                  setCategory("All");
                  setQuery("");
                }}
              >
                Show all articles
              </Button>
            }
          />
        </div>
      ) : (
        <>
          {/* Featured */}
          <Link
            href={`/blog/${featured.slug}`}
            className="group mb-8 grid overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-[var(--shadow-soft)] transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] lg:grid-cols-2"
          >
            <div
              className={cn(
                "relative flex min-h-[13rem] items-center justify-center bg-gradient-to-br p-8",
                COVER[featured.category] ?? "from-flame-500 to-flame-600",
              )}
            >
              <div className="absolute inset-0 bg-grid-faint opacity-15" />
              <FileText
                size={72}
                strokeWidth={1}
                className="relative text-white/45"
              />
              <span className="absolute top-5 left-5 rounded-full bg-white/20 px-3 py-1 text-[0.6875rem] font-bold text-white backdrop-blur">
                Latest
              </span>
            </div>
            <div className="flex min-w-0 flex-col justify-center p-7 sm:p-9">
              <Badge tone="flame">{featured.category}</Badge>
              <h2 className="mt-4 font-display text-[1.5rem] leading-tight font-extrabold text-balance group-hover:text-flame-600 sm:text-[1.85rem]">
                {featured.title}
              </h2>
              {featured.subtitle && (
                <p className="mt-2 text-sm font-semibold text-ink-500">
                  {featured.subtitle}
                </p>
              )}
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-500">
                {featured.excerpt}
              </p>
              <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-ink-400">
                <span className="flex items-center gap-1.5">
                  <CalendarDays size={13} />
                  {featured.date}
                </span>
                <span className="flex items-center gap-1.5">
                  <Clock size={13} />
                  {featured.readingMinutes} min read
                </span>
                <span>{featured.author}</span>
              </div>
              <span className="mt-6 inline-flex items-center gap-2 text-sm font-bold text-flame-600">
                Read more
                <ArrowRight
                  size={16}
                  className="transition-transform group-hover:translate-x-1"
                />
              </span>
            </div>
          </Link>

          {/* Grid */}
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {rest.map((p) => (
              <Link
                key={p.slug}
                href={`/blog/${p.slug}`}
                className="group flex flex-col overflow-hidden rounded-3xl border border-ink-100 bg-white transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
              >
                <div
                  className={cn(
                    "relative flex h-36 items-center justify-center bg-gradient-to-br",
                    COVER[p.category] ?? "from-flame-500 to-flame-600",
                  )}
                >
                  <div className="absolute inset-0 bg-grid-faint opacity-15" />
                  <FileText size={40} strokeWidth={1.2} className="relative text-white/45" />
                  <span className="absolute top-4 left-4 rounded-full bg-white/20 px-2.5 py-1 text-[0.6875rem] font-bold text-white backdrop-blur">
                    {p.category}
                  </span>
                </div>

                <div className="flex flex-1 flex-col p-6">
                  <h3 className="text-[1.0625rem] leading-snug font-bold text-balance group-hover:text-flame-600">
                    {p.title}
                  </h3>
                  <p className="mt-2.5 line-clamp-3 flex-1 text-[0.8125rem] leading-relaxed text-ink-500">
                    {p.excerpt}
                  </p>
                  <div className="mt-5 flex items-center justify-between border-t border-ink-100 pt-4 text-[0.6875rem] text-ink-400">
                    <span className="flex items-center gap-1.5">
                      <CalendarDays size={12} />
                      {p.date}
                    </span>
                    <span className="flex items-center gap-1.5">
                      <Clock size={12} />
                      {p.readingMinutes} min
                    </span>
                  </div>
                </div>
              </Link>
            ))}
          </div>

          <p className="mt-8 text-center text-sm text-ink-400">
            Showing{" "}
            <span className="font-bold text-ink-700">{filtered.length}</span> of{" "}
            {POSTS.length} articles
          </p>
        </>
      )}
    </>
  );
}
