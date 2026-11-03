import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  HeartPulse,
  ClipboardList,
  FileText,
  Mic,
  Phone,
  CheckCircle2,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { PRACTICE, CONDITIONS, SERVICES } from "@/lib/data/site";
import { POSTS } from "@/lib/data/blog";
import { EPISODES } from "@/lib/data/media";

export const metadata: Metadata = {
  title: "Programs",
  description: `Care programs organised around the five areas ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} treats — head and neck, upper limb, back and sciatica, knee and hip, and foot and ankle.`,
  openGraph: {
    title: "Programs · Owalter",
    description:
      "Care programs organised by condition, each starting with a thorough assessment.",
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
    n: "01",
    title: "Evaluation",
    body: "A thorough assessment to establish what is actually causing the pain — before anything is treated.",
  },
  {
    n: "02",
    title: "A plan built for you",
    body: "A specialized combination of physical therapy methods, with measurable, personalized targets.",
  },
  {
    n: "03",
    title: "Manual therapy and exercise",
    body: "Gentle manual therapy to restore mobility and release tension, then targeted exercise to rebuild strength and flexibility.",
  },
  {
    n: "04",
    title: "Self-maintenance",
    body: "A clear and easy-to-follow path so you can hold on to the progress once treatment ends.",
  },
];

export default function ProgramsPage() {
  return (
    <>
      <PageHero
        label="Programs"
        title="Care built around"
        highlight="what's actually wrong"
        body="There is no one-size program here. Each plan starts from your assessment and is organised around the area being treated."
        actions={
          <>
            <Button href="/contact" size="lg">
              <CalendarCheck size={18} />
              Book an Appointment
            </Button>
            <Button href="/physical-therapy" variant="outline" size="lg">
              How treatment works
              <ArrowRight size={17} />
            </Button>
          </>
        }
      />

      {/* How a program runs */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>How it runs</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Four stages, every time
            </h2>
          </Reveal>

          <div className="relative mt-14 grid gap-6 lg:grid-cols-4">
            <div className="absolute top-8 right-[12%] left-[12%] hidden h-px bg-gradient-to-r from-flame-200 via-blue-200 to-flame-200 lg:block" />
            {STEPS.map((s, i) => (
              <Reveal key={s.n} delay={i * 90} className="relative">
                <div className="h-full rounded-3xl border border-ink-100 bg-white p-7 text-center transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                  <span className="relative mx-auto flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-flame-500 to-flame-600 font-display text-lg font-extrabold text-white shadow-[var(--shadow-glow-flame)]">
                    {s.n}
                  </span>
                  <h3 className="mt-5 text-base font-bold">{s.title}</h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-500">
                    {s.body}
                  </p>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* By area */}
      <section className="bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>By area</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Five areas treated
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              Each with the articles and episodes Dr. Walters has published about
              it, so you can read up before you come in.
            </p>
          </Reveal>

          <div className="mt-14 space-y-5">
            {CONDITIONS.map((c, i) => {
              const content = AREA_CONTENT[c.id] ?? { posts: [], episodes: [] };
              const posts = content.posts
                .map((s) => POSTS.find((p) => p.slug === s))
                .filter(Boolean);
              const episodes = content.episodes
                .map((s) => EPISODES.find((e) => e.slug === s))
                .filter(Boolean);

              return (
                <Reveal key={c.id} delay={(i % 3) * 60}>
                  <div className="rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:border-flame-200 hover:shadow-[var(--shadow-lift)] sm:p-8">
                    <div className="flex flex-wrap items-start gap-5">
                      <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
                        <HeartPulse size={21} />
                      </span>
                      <div className="min-w-[14rem] flex-1">
                        <h3 className="font-display text-xl font-bold">{c.name}</h3>
                        <p className="mt-1.5 text-[0.9375rem] text-ink-500">
                          {c.blurb}
                        </p>
                      </div>
                      <Button
                        href="/contact"
                        variant="outline"
                        size="md"
                        className="shrink-0"
                      >
                        Enquire
                        <ArrowRight size={15} />
                      </Button>
                    </div>

                    {(posts.length > 0 || episodes.length > 0) && (
                      <div className="mt-6 grid grid-cols-1 gap-2.5 border-t border-ink-100 pt-6 sm:grid-cols-2">
                        {posts.map((p) => (
                          <Link
                            key={p!.slug}
                            href={`/blog/${p!.slug}`}
                            className="group flex items-center gap-3 rounded-xl border border-ink-100 p-3 transition-colors hover:border-flame-200 hover:bg-flame-50/40"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-flame-50 text-flame-600">
                              <FileText size={14} />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold text-ink-700 group-hover:text-flame-600">
                              {p!.title}
                            </span>
                          </Link>
                        ))}
                        {episodes.map((e) => (
                          <Link
                            key={e!.slug}
                            href={`/podcasts/${e!.slug}`}
                            className="group flex items-center gap-3 rounded-xl border border-ink-100 p-3 transition-colors hover:border-violet-200 hover:bg-violet-50/40"
                          >
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-violet-50 text-violet-600">
                              <Mic size={14} />
                            </span>
                            <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold text-ink-700 group-hover:text-violet-600">
                              {e!.title}
                            </span>
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* Services recap */}
      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Included</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.4rem]">
              What a program can draw on
            </h2>
          </Reveal>

          <div className="mx-auto mt-12 grid max-w-4xl gap-3 sm:grid-cols-2">
            {SERVICES.map((s, i) => (
              <Reveal key={s.id} delay={(i % 2) * 60}>
                <div className="flex items-start gap-3 rounded-2xl border border-ink-100 bg-white p-5">
                  <CheckCircle2
                    size={19}
                    className="mt-0.5 shrink-0 text-flame-500"
                  />
                  <div className="min-w-0">
                    <p className="text-[0.9375rem] font-bold">{s.name}</p>
                    <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-500">
                      {s.summary}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>

          <Reveal delay={200} className="mt-12 text-center">
            <div className="mx-auto max-w-2xl rounded-3xl bg-ink-900 p-8 text-white sm:p-10">
              <ClipboardList size={28} className="mx-auto text-flame-400" />
              <h2 className="mt-5 font-display text-2xl font-extrabold text-balance text-white">
                Your program starts with an assessment
              </h2>
              <p className="mx-auto mt-3 max-w-md text-[0.9375rem] leading-relaxed text-ink-300">
                {PRACTICE.contactPromise}
              </p>
              <div className="mt-7 flex flex-wrap justify-center gap-3">
                <Button href="/contact" size="lg">
                  <CalendarCheck size={18} />
                  Book an Appointment
                </Button>
                <Button
                  href={PRACTICE.phoneHref}
                  variant="outline"
                  size="lg"
                  className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                >
                  <Phone size={17} />
                  {PRACTICE.phone}
                </Button>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
