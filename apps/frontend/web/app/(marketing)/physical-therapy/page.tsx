import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { ArrowRight, ArrowUpRight, CalendarCheck, CheckCircle2, Phone, StretchHorizontal, Thermometer } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { MediaFrame } from "@/components/marketing/MediaFrame";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { CONDITION_IMAGE, SERVICE_IMAGE } from "@/lib/data/images";
import { serviceHrefFor } from "@/lib/data/services";
import { BACK_PAIN_DETAIL, CONDITIONS, PRACTICE, SERVICES } from "@/lib/data/site";

export const metadata: Metadata = {
  alternates: { canonical: "/physical-therapy" },
  title: "Physical Therapy",
  description: `Physical therapy evaluation, treatment, movement analysis, biomechanical realignment, home health and chronic pain care with ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}, in ${PRACTICE.serviceAreas.join(" and ")}.`,
  openGraph: {
    images: OG_IMAGES,
    title: "Physical Therapy · Owalter",
    description: "Six services delivered one-to-one, built around a thorough assessment of what is actually causing your pain.",
    type: "website",
  },
};

export default function PhysicalTherapyPage() {
  return (
    <>
      <PageHero
        image="session-treatment"
        imageRatio="4/3"
        label="Physical Therapy"
        title="Find the cause first,"
        highlight="then treat it"
        body="Every plan starts with a thorough assessment. Once the cause of the pain is clear, a specialized combination of physical therapy methods is used to manage and relieve it."
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              {PRACTICE.phone}
            </Button>
          </>
        }
      />

      {/* ================================ SERVICES ================================ */}
      <Section>
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Headline light="Six ways" strong="I can help" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              All delivered one-to-one, and all built around what your assessment actually shows.
            </p>
          </Reveal>
        </div>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.id} delay={(i % 3) * 70}>
              <div className="group flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0">
                <MediaFrame slot={SERVICE_IMAGE[s.id] ?? "session-treatment"} ratio="16/10" sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" zoomOnHover rounded="rounded-none">
                  <span aria-hidden className="absolute top-4 left-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/95 font-display text-sm font-bold text-ink-900 tabular-nums">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                </MediaFrame>
                <div className="flex flex-1 flex-col p-7">
                  <h3 className="font-display text-xl font-bold text-ink-900">{s.name}</h3>
                  <p className="mt-2.5 flex-1 text-[0.9375rem] leading-relaxed text-ink-600">{s.summary}</p>
                  <Link
                    href="/contact"
                    className="mt-6 inline-flex items-center gap-2 self-start text-sm font-bold text-blue-600 underline-offset-4 hover:underline"
                  >
                    Ask about this
                    <ArrowRight size={15} aria-hidden className="transition-transform duration-200 group-hover:translate-x-0.5" />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </ul>
      </Section>

      {/* ============================= WHAT DO I TREAT ============================= */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Five areas" strong="of the body" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            Whichever it is, the approach is the same: assessment first, then a plan built for you.
          </p>
        </Reveal>

        {/* Phones: swipe sideways. Desktop: five across. */}
        <ul className="-mx-5 mt-12 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {CONDITIONS.map((c, i) => {
            const href = serviceHrefFor(c.id);
            const card = (
              <MediaFrame slot={CONDITION_IMAGE[c.id] ?? "condition-foot-ankle"} ratio="3/4" sizes="(min-width: 1024px) 18vw, (min-width: 640px) 31vw, 72vw" zoomOnHover rounded="rounded-[1.5rem]" className="ring-blue-400 ring-offset-2 group-focus-visible:ring-3">
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-950/10 to-transparent" />
                <div className="absolute inset-x-0 bottom-0 p-5">
                  <h3 className="font-display text-xl leading-tight font-bold text-white">{c.name}</h3>
                  <p className="mt-1.5 line-clamp-3 text-[0.8125rem] leading-snug text-blue-100">{c.blurb}</p>
                </div>
                {href && (
                  <span className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink-900 transition-transform group-hover:rotate-45">
                    <ArrowUpRight size={17} aria-hidden />
                  </span>
                )}
              </MediaFrame>
            );
            return (
              <Reveal as="li" key={c.id} delay={i * 60} className="w-[72%] shrink-0 snap-start sm:w-auto">
                {/* Each area with its own page links there; Foot & Ankle has none yet. */}
                {href ? (
                  <Link href={href} className="group block focus-visible:outline-none">
                    {card}
                  </Link>
                ) : (
                  card
                )}
              </Reveal>
            );
          })}
        </ul>
      </Section>

      {/* ================================ BACK PAIN ================================ */}
      <Section id="back-pain" tone="dark" className="scroll-mt-24">
        <div className="grid gap-12 lg:grid-cols-[0.9fr_1.1fr] lg:gap-20">
          <Reveal>
            <Eyebrow tone="light">In detail</Eyebrow>
            <Headline light="Back pain" strong="physical therapy" tone="white" className="mt-5" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-blue-100">{BACK_PAIN_DETAIL.process}</p>
            <h3 className="mt-9 font-display text-lg font-bold text-white">Conditions this covers</h3>
            <ul className="mt-4 grid gap-3 sm:grid-cols-2">
              {BACK_PAIN_DETAIL.treats.map((t) => (
                <li key={t} className="flex items-start gap-3 text-[0.9375rem] text-blue-50">
                  <CheckCircle2 size={18} className="mt-0.5 shrink-0 text-flame-400" aria-hidden />
                  {t}
                </li>
              ))}
            </ul>
          </Reveal>

          <div className="grid content-start gap-5 sm:grid-cols-2">
            {BACK_PAIN_DETAIL.approaches.map((a, i) => (
              <Reveal key={a.name} delay={100 + i * 80}>
                <div className="h-full rounded-[1.75rem] border border-white/12 bg-white/[0.06] p-7 transition-colors duration-300 hover:bg-white/[0.09]">
                  <span className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${i === 0 ? "bg-blue-500" : "bg-flame-550"}`}>
                    {i === 0 ? <Thermometer size={21} aria-hidden /> : <StretchHorizontal size={21} aria-hidden />}
                  </span>
                  <h3 className="mt-5 font-display text-lg font-bold text-white">{a.name}</h3>
                  <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-blue-100">{a.body}</p>
                </div>
              </Reveal>
            ))}
            <Reveal delay={260} className="sm:col-span-2">
              <p className="rounded-[1.25rem] border border-white/12 p-5 text-sm leading-relaxed text-blue-100">
                Back pain is written up here in full because it is the most common reason people get in touch. The other
                four areas are treated with the same approach: assessment first, then a plan built for you. Call the
                practice to talk through your situation.
              </p>
            </Reveal>
          </div>
        </div>
      </Section>

      {/* ============================= WHO YOU'LL SEE ============================= */}
      <Section>
        <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal className="min-w-0">
            {/* Uncropped: the portrait carries his name and title. */}
            <MediaFrame slot="portrait" ratio="640/718" sizes="(min-width: 384px) 24rem, 100vw" rounded="rounded-[2rem]" className="mx-auto max-w-sm shadow-[0_40px_80px_-40px_rgba(8,19,42,0.5)] lg:mx-0" />
          </Reveal>
          <Reveal delay={100} className="min-w-0">
            <Headline light="Hello! I'm" strong={PRACTICE.practitioner.name} />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              {PRACTICE.practitioner.title} and {PRACTICE.practitioner.experience.toLowerCase()}. Every session is
              one-to-one: the same therapist assesses you, treats you and builds your plan.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Button href="/about" variant="dark" size="lg" pill>
                More about Dr. Walters
                <ArrowRight size={17} aria-hidden />
              </Button>
              <Button href="/reviews" variant="outline" size="lg" pill>
                Patient reviews
              </Button>
            </div>
          </Reveal>
        </div>
      </Section>

      <ClosingCta tone="cream" />
    </>
  );
}
