import type { Metadata } from "next";
import Link from "next/link";
import {
  Dumbbell,
  ArrowRight,
  CalendarCheck,
  AlertTriangle,
  PlayCircle,
  FileText,
  Repeat,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { PRACTICE } from "@/lib/data/site";
import { getPost } from "@/lib/data/blog";
import { VIDEO_CATEGORIES } from "@/lib/data/media";

export const metadata: Metadata = {
  title: "Exercises",
  description: `Follow-along exercises from ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — including five simple core exercises you can do at home with no equipment.`,
  openGraph: {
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

export default function ExercisesPage() {
  const article = getPost(CORE_ARTICLE_SLUG);
  const stretches = VIDEO_CATEGORIES.find((c) => c.slug === "stretches");
  const pilates = VIDEO_CATEGORIES.find((c) => c.slug === "pilates-with-dorothy");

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
              <FileText size={18} />
              Read the full guide
            </Button>
            <Button href="/videos" variant="blue" size="lg">
              <PlayCircle size={18} />
              Watch the videos
            </Button>
          </>
        }
      />

      {/* Core routine */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Core routine</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Strengthen a weak core at home
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              Five simple exercises, in order. Start with the contraction — it is
              the foundation everything else is built on.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {CORE_EXERCISES.map((e, i) => (
              <Reveal key={e.name} delay={(i % 3) * 70}>
                <div className="flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]">
                  <div className="flex items-center justify-between">
                    <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-flame-550 font-display text-lg font-extrabold text-white">
                      {e.n}
                    </span>
                    <Badge tone="neutral">{e.equipment}</Badge>
                  </div>
                  <h3 className="mt-5 text-[1.0625rem] font-bold">{e.name}</h3>
                  <p className="mt-2.5 flex-1 text-sm leading-relaxed text-ink-500">
                    {e.summary}
                  </p>
                  <p className="mt-5 flex items-center gap-1.5 border-t border-ink-100 pt-4 text-[0.8125rem] font-bold text-ink-700">
                    <Repeat size={14} className="text-flame-500" />
                    {e.sets}
                  </p>
                </div>
              </Reveal>
            ))}

            <Reveal delay={210}>
              <Link
                href={`/blog/${CORE_ARTICLE_SLUG}`}
                className="group flex h-full flex-col justify-center rounded-3xl bg-gradient-to-br from-blue-600 to-ink-900 p-7 text-white"
              >
                <span className="flex h-11 w-11 items-center justify-center rounded-2xl bg-white/15">
                  <FileText size={19} />
                </span>
                <h3 className="mt-5 font-display text-lg font-bold text-white">
                  Full step-by-step guide
                </h3>
                <p className="mt-2 text-[0.8125rem] leading-relaxed text-blue-100">
                  Dr. Walters walks through every cue, rep and common mistake in
                  the complete article.
                </p>
                <span className="mt-5 inline-flex items-center gap-1.5 text-[0.8125rem] font-bold text-flame-300">
                  Read it
                  <ArrowRight
                    size={14}
                    className="transition-transform group-hover:translate-x-1"
                  />
                </span>
              </Link>
            </Reveal>
          </div>

          {article && (
            <Reveal delay={240}>
              <p className="mt-8 text-center text-sm text-ink-400">
                Source:{" "}
                <Link
                  href={`/blog/${article.slug}`}
                  className="font-semibold text-flame-600 underline underline-offset-2"
                >
                  {article.title}
                </Link>{" "}
                · {article.date}
              </p>
            </Reveal>
          )}
        </div>
      </section>

      {/* Video series */}
      <section className="bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>On video</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.4rem]">
              Follow along instead
            </h2>
          </Reveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-2">
            {[stretches, pilates].filter(Boolean).map((c, i) => (
              <Reveal key={c!.slug} delay={i * 90}>
                <Link
                  href={`/videos/${c!.slug}`}
                  className="group flex h-full items-start gap-5 rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
                >
                  <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-blue-50 text-blue-600 transition-colors group-hover:bg-blue-500 group-hover:text-white">
                    <PlayCircle size={21} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[1.0625rem] font-bold group-hover:text-blue-600">
                      {c!.name}
                    </span>
                    <span className="mt-2 block text-sm leading-relaxed text-ink-500">
                      {c!.blurb}
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Safety + CTA */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-3xl px-5 sm:px-8">
          <Reveal>
            <div className="flex gap-4 rounded-3xl border border-amber-100 bg-amber-50 p-6 sm:p-7">
              <AlertTriangle size={20} className="mt-0.5 shrink-0 text-amber-600" />
              <div>
                <h2 className="text-[0.9375rem] font-bold text-amber-900">
                  General education, not a treatment plan
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-amber-800">
                  These routines are published for everyone, so they cannot
                  account for your particular injury. Stop if a movement causes
                  sharp pain. For pain that is not settling, book an assessment
                  so the cause can be established first.
                </p>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100}>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Button href="/contact" size="lg">
                <CalendarCheck size={18} />
                Book an Appointment
              </Button>
              <Button href="/programs" variant="outline" size="lg">
                <Dumbbell size={17} />
                Browse programs
              </Button>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
