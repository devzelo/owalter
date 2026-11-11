import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { AlertTriangle, ArrowRight, Dumbbell, FileText, PlayCircle } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { ExerciseSteps } from "@/components/resources/ExerciseSteps";
import { HUB_CARD, Rings } from "@/components/resources/HubCover";
import { VideoCover } from "@/components/resources/VideoCover";
import { PRACTICE } from "@/lib/data/site";
import { getPosts } from "@/lib/content/posts";
import { getVideoCategories } from "@/lib/content/media";
import { getResourceHub } from "@/lib/content/resource-hub";

export const metadata: Metadata = {
  alternates: { canonical: "/exercises" },
  title: "Exercises",
  description: `Follow-along exercises from ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — including five simple core exercises you can do at home with no equipment.`,
  openGraph: {
    images: OG_IMAGES,
    title: "Exercises · Owalter",
    description:
      "Follow-along exercises you can do at home, taught by Dr. Orlando Walters, DPT.",
    type: "website",
  },
};

/**
 * The five core exercises are lifted directly from Dr. Walters' article
 * "Strengthen a Weak Core at Home: 5 Simple Exercises" — real instructions,
 * not invented routines. Each links back to the full write-up.
 */
const CORE_ARTICLE_SLUG = "strengthen-a-weak-core-at-home-5-simple-exercises";

const CORE_EXERCISES = [
  {
    n: 1,
    name: "3 Step Core Contraction",
    sets: "The foundation",
    equipment: "None",
    summary:
      "Belly button down to the spine, glide it up onto the rib cage, then a slight pelvic tilt. Keep breathing — do not hold your breath.",
  },
  {
    n: 2,
    name: "Hip Bridge",
    sets: "3 × 10",
    equipment: "Mat or floor",
    summary:
      "Hold the core contraction, bend the knees and gently raise the hips. Feel it in the muscles of the back, and keep breathing throughout.",
  },
  {
    n: 3,
    name: "Hip Abduction",
    sets: "3 × 10",
    equipment: "Band, belt or towel",
    summary:
      "With resistance around the knees and the core held tight, open the knees. Activates the hips, abdomen and lower back together.",
  },
  {
    n: 4,
    name: "Hip Bridge and Squeeze",
    sets: "3 × 10, 5s hold",
    equipment: "Ball, cushion or rolled towel",
    summary:
      "Squeeze an object between the knees and hold for a five count. Progress by adding the hip bridge while you squeeze.",
  },
  {
    n: 5,
    name: "Baby Steps",
    sets: "3 × 10 alternating",
    equipment: "None",
    summary:
      "Small controlled foot movements with the core held. It looks like nothing from the outside — you will still fatigue and sweat.",
  },
];

export default async function ExercisesPage() {
  const [posts, categories, hub] = await Promise.all([getPosts(), getVideoCategories(), getResourceHub()]);
  const article = posts.find((p) => p.slug === CORE_ARTICLE_SLUG);
  // The follow-along series the practice picks (admin portal, Resource Hub), while they're shown.
  const series = hub.exerciseSeries
    .map((slug) => ({ c: categories.find((c) => c.slug === slug), i: categories.findIndex((c) => c.slug === slug) }))
    .filter((x) => x.c);

  return (
    <>
      <PageHero
        label="Exercises"
        title="A little knowledge,"
        highlight="a little effort"
        body="You can do these just about anywhere. Every routine here comes from Dr. Walters' own articles and video series — nothing generic."
        actions={
          <>
            <Button href={`/blog/${CORE_ARTICLE_SLUG}`} size="lg">
              <FileText size={18} aria-hidden />
              Read the full guide
            </Button>
            <Button href="/videos" variant="outline" size="lg">
              <PlayCircle size={18} aria-hidden />
              Watch the videos
            </Button>
          </>
        }
      />

      {/* Core routine */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <div className="lg:sticky lg:top-36">
              <Reveal>
                <Headline light="Strengthen a weak core" strong="at home" />
                <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
                  Five simple exercises, in order. Start with the contraction — it is the foundation everything else is
                  built on.
                </p>
              </Reveal>
              <Reveal delay={120}>
                <Link
                  href={`/blog/${CORE_ARTICLE_SLUG}`}
                  className="group/card relative isolate mt-10 flex max-w-md items-center gap-4 overflow-hidden rounded-[1.5rem] bg-blue-950 p-5 pr-6 text-white transition-transform duration-300 hover:-translate-y-0.5 focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none motion-reduce:hover:translate-y-0"
                >
                  <Rings className="-top-12 -right-10 h-40 w-40 text-white opacity-10" />
                  <span className="relative flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white">
                    <FileText size={20} aria-hidden />
                  </span>
                  <span className="relative min-w-0 flex-1">
                    <span className="block font-display text-[1.0625rem] font-bold">Full step-by-step guide</span>
                    <span className="mt-0.5 block text-sm leading-snug text-blue-100">
                      Dr. Walters walks through every cue, rep and common mistake in the complete article.
                    </span>
                  </span>
                  <ArrowRight
                    size={18}
                    aria-hidden
                    className="relative shrink-0 transition-transform duration-200 group-hover/card:translate-x-1 motion-reduce:group-hover/card:translate-x-0"
                  />
                </Link>
              </Reveal>
              {article && (
                <Reveal delay={160}>
                  <p className="mt-5 max-w-md text-sm text-ink-600">
                    Source:{" "}
                    <Link href={`/blog/${article.slug}`} className="font-semibold text-blue-600 underline underline-offset-2">
                      {article.title}
                    </Link>{" "}
                    · {article.date}
                  </p>
                </Reveal>
              )}
            </div>
          </div>

          <ExerciseSteps steps={CORE_EXERCISES} />
        </div>
      </Section>

      {/* Video series */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Follow along" strong="instead" />
        </Reveal>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2">
          {series.map(({ c, i }, n) => (
            <Reveal as="li" key={c!.slug} delay={n * 90}>
              <Link
                href={`/videos/${c!.slug}`}
                className={`${HUB_CARD} focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none sm:flex-row`}
              >
                <VideoCover tone={n === 0 ? "navy" : "blue"} number={i + 1} className="aspect-video sm:aspect-auto sm:w-[42%] sm:shrink-0" />
                <div className="flex flex-1 flex-col p-7">
                  <h3 className="font-display text-xl font-bold text-ink-900 group-hover/card:text-blue-600">{c!.name}</h3>
                  <p className="mt-2.5 flex-1 text-[0.9375rem] leading-relaxed text-ink-600">{c!.blurb}</p>
                  <span className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600">
                    Watch the series
                    <ArrowRight
                      size={15}
                      aria-hidden
                      className="transition-transform duration-200 group-hover/card:translate-x-1 motion-reduce:group-hover/card:translate-x-0"
                    />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>

        {/* Safety */}
        <Reveal delay={120}>
          <div className="mt-12 flex gap-4 rounded-[1.75rem] border border-amber-100 bg-amber-50 p-6 sm:gap-5 sm:p-8">
            <AlertTriangle size={22} aria-hidden className="mt-0.5 shrink-0 text-amber-700" />
            <div className="min-w-0">
              <h2 className="font-display text-lg font-bold text-amber-900">General education, not a treatment plan</h2>
              <p className="mt-2 text-[0.9375rem] leading-relaxed text-amber-900">
                These routines are published for everyone, so they cannot account for your particular injury. Stop if a
                movement causes sharp pain. For pain that is not settling, book an assessment so the cause can be
                established first.
              </p>
              <Button href="/programs" variant="outline" size="md" pill className="mt-5">
                <Dumbbell size={16} aria-hidden />
                Browse programs
              </Button>
            </div>
          </div>
        </Reveal>
      </Section>

      <ClosingCta />
    </>
  );
}
