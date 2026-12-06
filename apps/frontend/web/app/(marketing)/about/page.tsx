import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarCheck, Clock, FileText, MapPin, Mic, Phone, PlayCircle } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { MediaFrame } from "@/components/marketing/MediaFrame";
import { PageHero } from "@/components/marketing/PageHero";
import { Parallax } from "@/components/marketing/Parallax";
import { Reveal } from "@/components/marketing/Reveal";
import { ScrollHighlight } from "@/components/marketing/ScrollHighlight";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { TeamSection } from "@/components/marketing/TeamSection";
import { PRACTICE, APPROACH, CONDITIONS, SERVICES } from "@/lib/data/site";
import { getPosts } from "@/lib/content/posts";
import { getEpisodes, getVideoCategories } from "@/lib/content/media";
import { getPageText } from "@/lib/content/pages";
import { BRAND, badgeParts, serviceAreaSentence, telHref, type PracticeDetails } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("about");
  return {
    alternates: { canonical: "/about" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description: PRACTICE.mission,
      type: "profile",
    },
  };
}

/** True facts only, from the practice's details and its own lists. */
const factsOf = (practice: PracticeDetails) => [
  { value: badgeParts(practice.experience.badge).figure, label: badgeParts(practice.experience.badge).words },
  { value: String(SERVICES.length), label: "Services" },
  { value: String(CONDITIONS.length), label: "Areas treated" },
  { value: "1:1", label: "Every session" },
];

const MISSION_ACCENT = "pain-free life, with full mobility.";

export default async function AboutPage() {
  const practice = await getPractice();
  const text = await getPageText("about");
  const [posts, episodes, videoSeries] = await Promise.all([getPosts(), getEpisodes(), getVideoCategories()]);
  const PUBLISHING = [
    { icon: FileText, href: "/blog", n: posts.length, label: "articles", verb: "Read", cover: "bg-cream-100 text-flame-600" },
    { icon: Mic, href: "/podcasts", n: episodes.length, label: "podcast episodes", verb: "Listen", cover: "bg-blue-950 text-white" },
    { icon: PlayCircle, href: "/videos", n: videoSeries.length, label: "video series", verb: "Watch", cover: "bg-blue-500 text-white" },
  ];
  return (
    <>
      <PageHero
        portrait
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href="/physical-therapy" variant="outline" size="lg" pill>
              What I treat
              <ArrowRight size={17} aria-hidden />
            </Button>
          </>
        }
      />

      {/* ============================== THE PRACTICE ============================== */}
      <Section>
        <div className="grid items-center gap-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
          {/* Two real sessions: the small one sits on the big one's lower corner, away from every face. */}
          <Reveal className="relative pr-12 pb-14 sm:pr-20 sm:pb-16">
            {/* No parallax here: its overhang would crop the top of his head. */}
            <MediaFrame slot="session-assessment" ratio="4/5" sizes="(min-width: 480px) 28rem, 100vw" rounded="rounded-[2rem]" className="max-w-[28rem] shadow-[0_40px_80px_-40px_rgba(8,19,42,0.45)]" />
            <Parallax speed={0.08} className="absolute right-0 bottom-0 w-[48%] max-w-[15rem]">
              <div className="rounded-[1.5rem] border-[6px] border-white bg-white shadow-[var(--shadow-lift)]">
                <MediaFrame slot="session-treatment" ratio="1/1" sizes="15rem" rounded="rounded-[1.1rem]" />
              </div>
            </Parallax>
          </Reveal>

          <Reveal delay={100} className="min-w-0">
            <Eyebrow>The practice</Eyebrow>
            <Headline light="Personalized care," strong="measurable progress" className="mt-5" />
            <div className="mt-6 space-y-4 text-[1.0625rem] leading-relaxed text-ink-600">
              <p>
                {BRAND} is the concierge, in-home physical therapy practice of {PRACTICE.practitioner.name},{" "}
                {PRACTICE.practitioner.credential}. In his words: &ldquo;{practice.experience.story}&rdquo;
              </p>
              <p>
                Care is built around personalized strength, mobility and wellness goals, with measurable targets rather
                than vague advice, and a clear, easy-to-follow path for self-maintenance so you can hold on to the
                progress once treatment ends.
              </p>
              <p>
                {serviceAreaSentence(practice.area)} {practice.area.outside} Video visits and home programs keep you
                moving between visits.
              </p>
            </div>

            <ul className="mt-9 grid grid-cols-2 gap-px overflow-hidden rounded-[1.5rem] border border-ink-100 bg-ink-100 sm:grid-cols-4">
              {factsOf(practice).map((f) => (
                <li key={f.label} className="bg-white px-4 py-5 text-center">
                  <p className="font-display text-3xl font-bold text-ink-900">{f.value}</p>
                  <p className="mt-1 text-[0.8125rem] font-semibold text-ink-600">{f.label}</p>
                </li>
              ))}
            </ul>

            {/* How to reach the practice, under the facts rather than over a photo. */}
            <div className="mt-5 flex flex-wrap gap-x-8 gap-y-4 rounded-[1.5rem] bg-blue-950 p-6 text-white">
              <a href={telHref(practice.phone)} className="flex items-center gap-3 font-display text-lg font-bold underline-offset-4 hover:underline">
                <Phone size={17} className="shrink-0 text-flame-400" aria-hidden />
                {practice.phone}
              </a>
              <p className="flex items-center gap-3 text-sm text-blue-100">
                <MapPin size={15} className="shrink-0 text-flame-400" aria-hidden />
                {practice.area.short}
              </p>
              <p className="flex w-full items-start gap-3 text-sm text-blue-100">
                <Clock size={15} className="mt-0.5 shrink-0 text-flame-400" aria-hidden />
                <span>{practice.hours.map((h) => `${h.days} · ${h.time}`).join("  ·  ")}</span>
              </p>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* ================================ MISSION ================================ */}
      <section className="relative overflow-hidden bg-blue-950 py-24 text-white sm:py-32">
        <Parallax speed={0.18} className="pointer-events-none absolute -top-24 -right-20 h-[28rem] w-[28rem] rounded-full bg-blue-500/25 blur-3xl">
          <span />
        </Parallax>
        <Parallax speed={-0.12} className="pointer-events-none absolute -bottom-32 -left-16 h-[22rem] w-[22rem] rounded-full bg-flame-500/20 blur-3xl">
          <span />
        </Parallax>
        <div className="relative mx-auto max-w-[70rem] px-5 text-center sm:px-8">
          <Reveal>
            <ScrollHighlight
              text={PRACTICE.mission.replace(MISSION_ACCENT, "").trim()}
              accent={MISSION_ACCENT}
              className="font-display text-[2rem] leading-[1.2] font-light text-balance sm:text-[3.25rem]"
            />
            <p className="mt-8 text-sm font-semibold tracking-[0.14em] text-blue-100 uppercase">
              {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}
            </p>
          </Reveal>
        </div>
      </section>

      {/* ================================ APPROACH ================================ */}
      <Section tone="cream">
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal className="lg:sticky lg:top-36 lg:self-start">
            <Headline light="What working" strong="together looks like" />
            <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              Four things every plan is built on, whatever brought you in.
            </p>
            <Button href="/physical-therapy" variant="dark" size="lg" pill className="mt-8">
              Services and conditions
              <ArrowRight size={17} aria-hidden />
            </Button>
          </Reveal>
          {/* Numbered rows (MASTER §4.7): big number, title, one line, hairline dividers. */}
          <ol className="divide-y divide-ink-200 border-y border-ink-200">
            {APPROACH.map((a, i) => (
              <Reveal as="li" key={a.title} delay={i * 70}>
                <div className="group grid grid-cols-[auto_1fr] gap-x-6 py-7 sm:gap-x-10 sm:py-9">
                  <span
                    aria-hidden
                    className="font-display text-4xl leading-none font-light text-flame-600 tabular-nums transition-transform duration-300 group-hover:-translate-y-0.5 sm:text-5xl motion-reduce:group-hover:translate-y-0"
                  >
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div className="min-w-0">
                    <h3 className="font-display text-xl font-bold text-ink-900 sm:text-2xl">{a.title}</h3>
                    <p className="mt-2.5 max-w-xl text-[0.9375rem] leading-relaxed text-ink-600">{a.body}</p>
                  </div>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>

      <TeamSection />

      {/* =============================== PUBLISHING =============================== */}
      <Section>
        <Reveal className="max-w-2xl">
          <Headline light="Teaching," strong="in public" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            Educating patients is the point, not a side effect. Dr. Walters publishes freely so the knowledge is
            available whether or not you ever book a session.
          </p>
        </Reveal>

        <ul className="mt-12 grid gap-6 sm:grid-cols-3">
          {PUBLISHING.map((r, i) => (
            <Reveal as="li" key={r.href} delay={i * 80}>
              <Link
                href={r.href}
                className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none motion-reduce:hover:translate-y-0"
              >
                <div className={`relative flex h-32 items-end justify-between overflow-hidden px-7 pb-5 ${r.cover}`}>
                  <svg aria-hidden viewBox="0 0 200 200" className="absolute -top-16 -right-14 h-56 w-56 opacity-20">
                    {[90, 66, 42].map((rad) => (
                      <circle key={rad} cx="100" cy="100" r={rad} fill="none" stroke="currentColor" strokeWidth="1.5" />
                    ))}
                  </svg>
                  <r.icon size={34} aria-hidden className="relative transition-transform duration-300 group-hover:scale-110 motion-reduce:group-hover:scale-100" />
                  <span aria-hidden className="relative text-xs font-semibold tracking-[0.12em] uppercase">
                    {r.verb}
                  </span>
                </div>
                <div className="flex flex-1 items-end justify-between gap-4 p-7">
                  <div>
                    <p className="font-display text-4xl font-bold text-ink-900">{r.n}</p>
                    <p className="mt-1 text-sm font-semibold text-ink-600">{r.label}</p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-ink-50 text-ink-900 transition-[background-color,color,transform] duration-300 group-hover:rotate-45 group-hover:bg-blue-500 group-hover:text-white motion-reduce:group-hover:rotate-0">
                    <ArrowUpRight size={18} aria-hidden />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Section>

      <ClosingCta light="Ready" strong="when you are" tone="cream" />
    </>
  );
}
