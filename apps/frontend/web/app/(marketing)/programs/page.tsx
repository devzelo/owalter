import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { ArrowRight, CalendarCheck, CheckCircle2, ClipboardCheck, FileText, Hand, ListChecks, Mic, Route } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { MediaFrame } from "@/components/marketing/MediaFrame";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { StepTimeline } from "@/components/marketing/StepTimeline";
import { HubLink } from "@/components/resources/HubLink";
import { CONDITION_IMAGE } from "@/lib/data/images";
import { PRACTICE, CONDITIONS, SERVICES } from "@/lib/data/site";
import { getPosts } from "@/lib/content/posts";
import { getEpisodes } from "@/lib/content/media";

export const metadata: Metadata = {
  alternates: { canonical: "/programs" },
  title: "Programs",
  description: `Care programs organized around the five areas ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} treats — head and neck, upper limb, back and sciatica, knee and hip, and foot and ankle.`,
  openGraph: {
    images: OG_IMAGES,
    title: "Programs · Owalter",
    description:
      "Care programs organized by condition, each starting with a thorough assessment.",
    type: "website",
  },
};

/** Maps each treated area to the real published material about it. */
const AREA_CONTENT: Record<string, { posts: string[]; episodes: string[] }> = {
  "head-neck": {
    posts: ["why-is-physical-therapy-good-for-neck-pain"],
    episodes: ["s2e5-desk-job-bad-back"],
  },
  "shoulder-arm": { posts: [], episodes: ["s1e8-movement-mastery"] },
  "back-sciatica": {
    posts: [
      "causes-of-lower-back-pain-and-sciatica-part-1",
      "how-to-handle-lower-back-pain-sciatica",
      "what-happens-when-you-have-a-weak-core",
    ],
    episodes: ["s2e5-desk-job-bad-back"],
  },
  "knee-hip": {
    posts: [
      "know-your-pain-4-common-causes-of-knee-pain-part-1",
      "know-your-pain-4-common-causes-of-knee-pain-part-2",
    ],
    episodes: ["s2e2-knee-pain-isnt-age"],
  },
  "foot-ankle": { posts: [], episodes: ["s2e4-balance-over-60"] },
};

const STEPS = [
  {
    icon: ClipboardCheck,
    title: "Evaluation",
    body: "A thorough assessment to establish what is actually causing the pain — before anything is treated.",
  },
  {
    icon: ListChecks,
    title: "A plan built for you",
    body: "A specialized combination of physical therapy methods, with measurable, personalized targets.",
  },
  {
    icon: Hand,
    title: "Manual therapy and exercise",
    body: "Gentle manual therapy to restore mobility and release tension, then targeted exercise to rebuild strength and flexibility.",
  },
  {
    icon: Route,
    title: "Self-maintenance",
    body: "A clear and easy-to-follow path so you can hold on to the progress once treatment ends.",
  },
];

export default async function ProgramsPage() {
  const [POSTS, EPISODES] = await Promise.all([getPosts(), getEpisodes()]);
  return (
    <>
      <PageHero
        label="Programs"
        title="Care built around"
        highlight="what's actually wrong"
        body="There is no one-size program here. Each plan starts from your assessment and is organized around the area being treated."
        actions={
          <>
            <Button href="/#book" size="lg">
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href="/physical-therapy" variant="outline" size="lg">
              How treatment works
              <ArrowRight size={17} aria-hidden />
            </Button>
          </>
        }
      />

      {/* How a program runs */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <Reveal className="lg:sticky lg:top-36">
              <Headline light="Four stages," strong="every time" />
              <Button href="/#book" size="lg" pill className="mt-8">
                <CalendarCheck size={18} aria-hidden />
                Book an evaluation
              </Button>
            </Reveal>
          </div>
          <StepTimeline steps={STEPS.map((s) => ({ icon: <s.icon size={26} aria-hidden />, title: s.title, body: s.body }))} />
        </div>
      </Section>

      {/* By area */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Five areas" strong="treated" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            Each with the articles and episodes Dr. Walters has published about it, so you can read up before you come in.
          </p>
        </Reveal>

        <ul className="mt-12 space-y-5">
          {CONDITIONS.map((c, i) => {
            const content = AREA_CONTENT[c.id] ?? { posts: [], episodes: [] };
            const posts = content.posts.map((s) => POSTS.find((p) => p.slug === s)).filter((p) => p !== undefined);
            const episodes = content.episodes.map((s) => EPISODES.find((e) => e.slug === s)).filter((e) => e !== undefined);

            return (
              <Reveal as="li" key={c.id} delay={(i % 3) * 60}>
                <div className="group/card grid overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-shadow duration-300 hover:shadow-[var(--shadow-lift)] sm:grid-cols-[14rem_1fr] lg:grid-cols-[18rem_1fr]">
                  <MediaFrame
                    slot={CONDITION_IMAGE[c.id] ?? "condition-foot-ankle"}
                    ratio=""
                    sizes="(min-width: 640px) 14rem, 100vw"
                    zoomOnHover
                    rounded="rounded-none"
                    className="h-48 sm:h-full sm:min-h-56"
                  />
                  <div className="flex min-w-0 flex-col p-6 sm:p-8">
                    <div className="flex flex-wrap items-start justify-between gap-4">
                      <div className="min-w-[12rem] flex-1">
                        <h3 className="font-display text-2xl font-bold text-ink-900">{c.name}</h3>
                        <p className="mt-1.5 text-[0.9375rem] leading-relaxed text-ink-600">{c.blurb}</p>
                      </div>
                      <Button href="/contact" variant="outline" size="md" pill className="shrink-0">
                        Enquire
                        <ArrowRight size={15} aria-hidden />
                      </Button>
                    </div>

                    {(posts.length > 0 || episodes.length > 0) && (
                      <ul className="mt-5 grid gap-x-6 border-t border-ink-100 pt-2 sm:grid-cols-2">
                        {posts.map((p) => (
                          <li key={p.slug} className="min-w-0">
                            <HubLink href={`/blog/${p.slug}`} title={p.title} meta="Article" icon={<FileText size={15} aria-hidden />} />
                          </li>
                        ))}
                        {episodes.map((e) => (
                          <li key={e.slug} className="min-w-0">
                            <HubLink
                              href={`/podcasts/${e.slug}`}
                              title={e.title}
                              meta={`Podcast · S${e.season} E${e.episode}`}
                              icon={<Mic size={15} aria-hidden />}
                            />
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </ul>
      </Section>

      {/* Services recap */}
      <Section>
        <Reveal className="max-w-2xl">
          <Headline light="What a program" strong="can draw on" />
        </Reveal>

        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.id} delay={(i % 3) * 60}>
              <div className="group flex h-full items-start gap-4 rounded-[1.5rem] border border-ink-100 bg-white p-6 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-soft)] motion-reduce:hover:translate-y-0">
                <CheckCircle2 size={21} aria-hidden className="mt-0.5 shrink-0 text-blue-500 transition-colors group-hover:text-flame-500" />
                <div className="min-w-0">
                  <p className="font-display text-[1.0625rem] font-bold text-ink-900">{s.name}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-ink-600">{s.summary}</p>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </Section>

      <ClosingCta light="Your program starts with" strong="an assessment" tone="cream" />
    </>
  );
}
