import type { Metadata } from "next";
import Link from "next/link";
import {
  FileText,
  Mic,
  PlayCircle,
  Dumbbell,
  ClipboardList,
  ArrowRight,
  CalendarDays,
  CalendarCheck,
  Phone,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { POSTS } from "@/lib/data/blog";
import { EPISODES, VIDEO_CATEGORIES, PODCAST } from "@/lib/data/media";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

export const metadata: Metadata = {
  title: "Resources",
  description: `Everything Dr. Orlando Walters publishes in one place — ${POSTS.length} articles, ${EPISODES.length} podcast episodes, ${VIDEO_CATEGORIES.length} video series, plus exercises and programs.`,
  openGraph: {
    title: "Resources · Owalter",
    description:
      "Articles, podcast episodes, video series, exercises and programs from Dr. Orlando Walters, DPT.",
    type: "website",
  },
};

const HUBS = [
  {
    href: "/blog",
    name: "Blog",
    icon: FileText,
    accent: "flame",
    count: `${POSTS.length} articles`,
    blurb:
      "Written explainers on what causes pain, what to do about it, and how to keep the progress you make.",
  },
  {
    href: "/podcasts",
    name: "Podcasts",
    icon: Mic,
    accent: "violet",
    count: `${EPISODES.length} episodes`,
    blurb: `${PODCAST.name} — conversations with athletes, clinicians and everyday people about movement and recovery.`,
  },
  {
    href: "/videos",
    name: "Videos",
    icon: PlayCircle,
    accent: "blue",
    count: `${VIDEO_CATEGORIES.length} series`,
    blurb:
      "Guided stretches, clinic clips, Pilates and lifestyle interviews you can follow along with.",
  },
  {
    href: "/exercises",
    name: "Exercises",
    icon: Dumbbell,
    accent: "mint",
    count: "Follow-along routines",
    blurb:
      "Step-by-step routines from the blog and video library, grouped by what they target.",
  },
  {
    href: "/programs",
    name: "Programs",
    icon: ClipboardList,
    accent: "amber",
    count: "By condition",
    blurb:
      "Structured plans organised around the five areas treated in the practice.",
  },
] as const;

const ACCENT: Record<string, string> = {
  flame: "bg-flame-50 text-flame-600 group-hover:bg-flame-500",
  violet: "bg-violet-50 text-violet-600 group-hover:bg-violet-500",
  blue: "bg-blue-50 text-blue-600 group-hover:bg-blue-500",
  mint: "bg-mint-50 text-mint-600 group-hover:bg-mint-500",
  amber: "bg-amber-50 text-amber-600 group-hover:bg-amber-500",
};

export default function ResourcesPage() {
  const latestPosts = POSTS.slice(0, 4);
  const latestEpisodes = EPISODES.slice(0, 4);

  return (
    <>
      <PageHero
        label="Resources"
        title="Everything in"
        highlight="one place"
        body={`${POSTS.length} articles, ${EPISODES.length} podcast episodes and ${VIDEO_CATEGORIES.length} video series — all free, all from ${PRACTICE.practitioner.name}.`}
        actions={
          <>
            <Button href="/blog" size="lg">
              <FileText size={18} />
              Read the blog
            </Button>
            <Button href="/podcasts" variant="violet" size="lg">
              <Mic size={18} />
              Listen to the podcast
            </Button>
          </>
        }
      />

      {/* Hubs */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {HUBS.map((h, i) => (
              <Reveal key={h.href} delay={(i % 3) * 70}>
                <Link
                  href={h.href}
                  className="group flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1.5 hover:border-transparent hover:shadow-[var(--shadow-lift)]"
                >
                  <span
                    className={cn(
                      "flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-300 group-hover:text-white",
                      ACCENT[h.accent],
                    )}
                  >
                    <h.icon size={21} />
                  </span>
                  <div className="mt-5 flex items-center gap-2.5">
                    <h2 className="text-[1.0625rem] font-bold">{h.name}</h2>
                    <Badge tone="neutral">{h.count}</Badge>
                  </div>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-500">
                    {h.blurb}
                  </p>
                  <span className="mt-5 inline-flex items-center gap-1.5 border-t border-ink-100 pt-4 text-[0.8125rem] font-bold text-flame-600">
                    Browse {h.name.toLowerCase()}
                    <ArrowRight
                      size={14}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </Link>
              </Reveal>
            ))}

            {/* Practice callout fills the sixth cell */}
            <Reveal delay={210}>
              <div className="flex h-full flex-col justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-ink-900 p-7 text-white">
                <h2 className="font-display text-lg font-bold text-white">
                  Rather talk to someone?
                </h2>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-blue-100">
                  Reading only gets you so far. An assessment establishes what is
                  actually causing your pain.
                </p>
                <div className="mt-5 flex flex-col gap-2.5">
                  <Button href="/contact" size="sm" fullWidth>
                    <CalendarCheck size={14} />
                    Book an Appointment
                  </Button>
                  <Button
                    href={PRACTICE.phoneHref}
                    variant="outline"
                    size="sm"
                    fullWidth
                    className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                  >
                    <Phone size={14} />
                    {PRACTICE.phone}
                  </Button>
                </div>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* Latest across types */}
      <section className="bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Latest</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.4rem]">
              Newest first
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-8 lg:grid-cols-2">
            {/* Articles */}
            <Reveal className="min-w-0">
              <div className="flex items-center justify-between gap-4">
                <h3 className="flex items-center gap-2.5 font-display text-lg font-bold">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-flame-50 text-flame-600">
                    <FileText size={17} />
                  </span>
                  Articles
                </h3>
                <Button href="/blog" variant="ghost" size="sm">
                  All
                  <ArrowRight size={14} />
                </Button>
              </div>
              <div className="mt-4 space-y-3">
                {latestPosts.map((p) => (
                  <Link
                    key={p.slug}
                    href={`/blog/${p.slug}`}
                    className="group flex items-start gap-4 rounded-2xl border border-ink-100 bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500 transition-colors group-hover:bg-flame-500 group-hover:text-white">
                      <FileText size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.9375rem] leading-snug font-bold group-hover:text-flame-600">
                        {p.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] text-ink-400">
                        <span className="flex items-center gap-1">
                          <CalendarDays size={11} />
                          {p.date}
                        </span>
                        <span>{p.category}</span>
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </Reveal>

            {/* Episodes */}
            <Reveal delay={100} className="min-w-0">
              <div className="flex items-center justify-between gap-4">
                <h3 className="flex items-center gap-2.5 font-display text-lg font-bold">
                  <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-violet-50 text-violet-600">
                    <Mic size={17} />
                  </span>
                  Episodes
                </h3>
                <Button href="/podcasts" variant="ghost" size="sm">
                  All
                  <ArrowRight size={14} />
                </Button>
              </div>
              <div className="mt-4 space-y-3">
                {latestEpisodes.map((e) => (
                  <Link
                    key={e.slug}
                    href={`/podcasts/${e.slug}`}
                    className="group flex items-start gap-4 rounded-2xl border border-ink-100 bg-white p-4 transition-all duration-300 hover:-translate-y-1 hover:border-violet-200 hover:shadow-[var(--shadow-lift)]"
                  >
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-ink-100 text-ink-500 transition-colors group-hover:bg-violet-500 group-hover:text-white">
                      <Mic size={16} />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block text-[0.9375rem] leading-snug font-bold group-hover:text-violet-600">
                        {e.title}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[0.6875rem] text-ink-400">
                        <span>
                          S{e.season} E{e.episode}
                        </span>
                        <span className="flex items-center gap-1">
                          <CalendarDays size={11} />
                          {e.date}
                        </span>
                      </span>
                    </span>
                  </Link>
                ))}
              </div>
            </Reveal>
          </div>
        </div>
      </section>
    </>
  );
}
