import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { ArrowRight, ClipboardList, Dumbbell, FileText, Mic, PlayCircle } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { HUB_CARD, HubCover, type HubTone } from "@/components/resources/HubCover";
import { HubLink } from "@/components/resources/HubLink";
import { getPosts } from "@/lib/content/posts";
import { getEpisodes, getVideoCategories } from "@/lib/content/media";
import { PODCAST } from "@/lib/data/media";
import { getPageText } from "@/lib/content/pages";
import { BRAND } from "@owalter/contracts";

/** What the hub counts: everything the practice shows right now. */
const counts = async () => {
  const [posts, episodes, videoSeries] = await Promise.all([getPosts(), getEpisodes(), getVideoCategories()]);
  return { posts, episodes, videoSeries };
};

export async function generateMetadata(): Promise<Metadata> {
  const { posts: POSTS, episodes, videoSeries } = await counts();
  const text = await getPageText("resources", { articles: POSTS.length, episodes: episodes.length, videoSeries: videoSeries.length });
  return {
    alternates: { canonical: "/resources" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description: "Articles, podcast episodes, video series, exercises and programs from Dr. Orlando Walters, DPT.",
      type: "website",
    },
  };
}

/** The five parts of the Resource Hub (Agreement §3.4), biggest first, with live counts. */
const hubs = (articles: number, episodes: number, videoSeries: number): {
  href: string;
  name: string;
  icon: typeof FileText;
  tone: HubTone;
  verb: string;
  count: string;
  blurb: string;
  /** Bento placement on wide screens: two large, then three. */
  span: string;
}[] => [
  {
    href: "/blog",
    name: "Blog",
    icon: FileText,
    tone: "cream",
    verb: "Read",
    count: `${articles} articles`,
    blurb: "Written explainers on what causes pain, what to do about it, and how to keep the progress you make.",
    span: "lg:col-span-3",
  },
  {
    href: "/podcasts",
    name: "Podcasts",
    icon: Mic,
    tone: "navy",
    verb: "Listen",
    count: `${episodes} episodes`,
    blurb: `${PODCAST.name} — conversations with athletes, clinicians and everyday people about movement and recovery.`,
    span: "lg:col-span-3",
  },
  {
    href: "/videos",
    name: "Videos",
    icon: PlayCircle,
    tone: "blue",
    verb: "Watch",
    count: `${videoSeries} series`,
    blurb: "Guided stretches, short clips, Pilates and lifestyle interviews you can follow along with.",
    span: "lg:col-span-2",
  },
  {
    href: "/exercises",
    name: "Exercises",
    icon: Dumbbell,
    tone: "cream",
    verb: "Move",
    count: "Follow-along routines",
    blurb: "Step-by-step routines from the blog and video library, grouped by what they target.",
    span: "lg:col-span-2",
  },
  {
    href: "/programs",
    name: "Programs",
    icon: ClipboardList,
    tone: "navy",
    verb: "Plan",
    count: "By condition",
    blurb: "Structured plans organized around the five areas treated in the practice.",
    span: "lg:col-span-2",
  },
];

export default async function ResourcesPage() {
  const { posts: POSTS, episodes, videoSeries } = await counts();
  const HUBS = hubs(POSTS.length, episodes.length, videoSeries.length);
  const latestPosts = POSTS.slice(0, 4);
  const latestEpisodes = episodes.slice(0, 4);

  const text = await getPageText("resources", { articles: POSTS.length, episodes: episodes.length, videoSeries: videoSeries.length });
  return (
    <>
      <PageHero
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href="/blog" size="lg">
              <FileText size={18} aria-hidden />
              Read the blog
            </Button>
            <Button href="/podcasts" variant="outline" size="lg">
              <Mic size={18} aria-hidden />
              Listen to the podcast
            </Button>
          </>
        }
      />

      {/* The hub: one way in to each kind of resource */}
      <Section>
        <ul className="grid gap-6 sm:grid-cols-2 lg:grid-cols-6">
          {HUBS.map((h, i) => {
            const large = h.span === "lg:col-span-3";
            return (
              <Reveal as="li" key={h.href} delay={(i % 3) * 70} className={`${h.span} ${i === 4 ? "sm:col-span-2 lg:col-span-2" : ""}`}>
                <Link href={h.href} className={`${HUB_CARD} focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none`}>
                  <HubCover tone={h.tone} icon={h.icon} label={h.verb} className={large ? "h-40 sm:h-48" : "h-32"} />
                  <div className="flex flex-1 flex-col p-7 pt-6">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
                      <h2 className={`font-display font-bold text-ink-900 group-hover/card:text-blue-600 ${large ? "text-2xl" : "text-xl"}`}>{h.name}</h2>
                      <span className="rounded-full bg-cream-100 px-3 py-1 text-xs font-semibold text-ink-700">{h.count}</span>
                    </div>
                    <p className={`mt-2.5 flex-1 leading-relaxed text-ink-600 ${large ? "max-w-xl text-[1.0625rem]" : "text-[0.9375rem]"}`}>{h.blurb}</p>
                    <span className="mt-6 inline-flex items-center gap-2 border-t border-ink-100 pt-5 text-sm font-bold text-blue-600">
                      Browse {h.name.toLowerCase()}
                      <ArrowRight
                        size={15}
                        aria-hidden
                        className="transition-transform duration-200 group-hover/card:translate-x-1 motion-reduce:group-hover/card:translate-x-0"
                      />
                    </span>
                  </div>
                </Link>
              </Reveal>
            );
          })}
        </ul>
      </Section>

      {/* Latest across types */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Newest" strong="first" />
        </Reveal>

        <div className="mt-12 grid gap-6 lg:grid-cols-2">
          {[
            {
              title: "Articles",
              icon: FileText,
              href: "/blog",
              items: latestPosts.map((p) => ({ key: p.slug, href: `/blog/${p.slug}`, title: p.title, meta: `${p.date} · ${p.category}` })),
            },
            {
              title: "Episodes",
              icon: Mic,
              href: "/podcasts",
              items: latestEpisodes.map((e) => ({
                key: e.slug,
                href: `/podcasts/${e.slug}`,
                title: e.title,
                meta: `S${e.season} E${e.episode} · ${e.date}`,
              })),
            },
          ].map((list, i) => (
            <Reveal key={list.title} delay={i * 100} className="min-w-0">
              <div className="h-full rounded-[1.75rem] border border-ink-100 bg-white p-7">
                <div className="flex items-center justify-between gap-4">
                  <h3 className="flex items-center gap-3 font-display text-xl font-bold text-ink-900">
                    <span className="flex h-10 w-10 items-center justify-center rounded-full bg-cream-100 text-flame-600">
                      <list.icon size={18} aria-hidden />
                    </span>
                    {list.title}
                  </h3>
                  <Link href={list.href} className="inline-flex items-center gap-1.5 text-sm font-bold text-blue-600 underline-offset-4 hover:underline">
                    All {list.title.toLowerCase()}
                    <ArrowRight size={15} aria-hidden />
                  </Link>
                </div>
                <ul className="mt-5 divide-y divide-ink-100 border-t border-ink-100">
                  {list.items.map((item) => (
                    <li key={item.key}>
                      <HubLink href={item.href} title={item.title} meta={item.meta} />
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      <ClosingCta
        light="Rather talk to"
        strong="someone?"
        body="Reading only gets you so far. An assessment establishes what is actually causing your pain."
      />
    </>
  );
}
