import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarCheck,
  Clock,
  FileText,
  Home as HomeIcon,
  MapPin,
  Mic,
  Phone,
  PlayCircle,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { FAQ } from "@/components/marketing/FAQ";
import { Marquee } from "@/components/marketing/Marquee";
import { MediaFrame } from "@/components/marketing/MediaFrame";
import { Reveal } from "@/components/marketing/Reveal";
import { ReviewSpotlight } from "@/components/marketing/ReviewSpotlight";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { PractitionerPhoto } from "@/components/brand/PractitionerPhoto";
import { SERVICE_IMAGE } from "@/lib/data/images";
import { APPROACH, CONDITIONS, PRACTICE, SERVICES, TESTIMONIALS } from "@/lib/data/site";
import { POSTS } from "@/lib/data/blog";
import { EPISODES, PODCAST, VIDEO_CATEGORIES } from "@/lib/data/media";

/* Layout follows docs/design/MASTER.md §4. Copy is the practice's own
   (orlandowalters.com); nothing here is invented: no statistics, ratings or
   reviewer photos the practice hasn't published. */

const FAQ_ITEMS = [
  {
    q: "What happens at a first appointment?",
    a: "It starts with a physical therapy evaluation: a thorough assessment to establish what is actually causing your pain. Only once that cause is clear is a treatment plan put together, using a specialized combination of physical therapy methods to manage and relieve it.",
  },
  {
    q: "Where do sessions take place?",
    a: `Dr. Walters practises in ${PRACTICE.serviceAreas.join(" and ")}, and offers home health visits. Care is delivered one-to-one at a time and place that works for you.`,
  },
  {
    q: "What conditions do you treat?",
    a: "Head and neck; shoulder, elbow, wrist and hand; back pain and sciatica; knee and hip; and foot and ankle. If you are not sure whether your problem fits, call the practice and ask.",
  },
  {
    q: "What is the treatment approach?",
    a: "A holistic approach that includes a thorough medical assessment, gentle manual therapy to restore mobility and release muscle tension, and targeted exercise to rebuild strength and flexibility, combined with education so you understand your own body.",
  },
  {
    q: "How do I get started?",
    a: `Call the practice on ${PRACTICE.phone}, email ${PRACTICE.email}, or send a message from the contact page. Office hours are Monday to Friday, 8:00 AM to 7:00 PM, with weekends by appointment.`,
  },
];

/** True facts only: each one is on the practice's own site. */
const FACTS = [
  { value: "15+ years", label: "Licensed health care provider" },
  { value: "One-to-one", label: "Every session, start to finish" },
  { value: "Home visits", label: "Care where you live" },
  { value: "Mon–Fri 8–7", label: "Weekends by appointment" },
];

const STEPS = [
  {
    n: "01",
    slot: "step-evaluation" as const,
    title: "Evaluation",
    body: "A thorough assessment to establish what is actually causing your pain, before any treatment starts.",
  },
  {
    n: "02",
    slot: "step-plan" as const,
    title: "Your treatment plan",
    body: "Gentle manual therapy to restore mobility, then targeted exercise to rebuild strength, towards measurable, personalized targets.",
  },
  {
    n: "03",
    slot: "step-maintenance" as const,
    title: "Keeping the progress",
    body: "A clear, easy-to-follow path for self-maintenance, so you know how to look after yourself once treatment ends.",
  },
];


export default function HomePage() {
  const latestPosts = POSTS.slice(0, 3);
  const latestEpisodes = EPISODES.slice(0, 3);

  return (
    <>
      {/* ============================== HERO ============================== */}
      <section className="bg-cream-50">
        <div className="mx-auto max-w-[84rem] px-5 pt-10 pb-16 sm:px-8 lg:pt-16 lg:pb-20">
          <div className="grid items-center gap-12 lg:grid-cols-[1.05fr_0.95fr] lg:gap-16">
            <div className="min-w-0">
              <Reveal>
                <Eyebrow>Physical therapy · {PRACTICE.serviceAreas.map((a) => a.replace(", FL", "")).join(" & ")}</Eyebrow>
              </Reveal>
              <Reveal delay={80}>
                <Headline as="h1" size="xl" light="Healing starts" strong="from" accent="within." className="mt-6" />
              </Reveal>
              <Reveal delay={140}>
                <p className="mt-7 max-w-xl text-lg leading-relaxed text-ink-600 sm:text-xl">
                  One-to-one physical therapy with {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}. We find
                  what is causing your pain, treat it with gentle hands-on care and targeted exercise, and leave you
                  with a plan you can keep up on your own.
                </p>
              </Reveal>
              <Reveal delay={200}>
                <div className="mt-9 flex flex-wrap gap-3">
                  <Button href="/contact" size="lg" pill>
                    <CalendarCheck size={18} aria-hidden />
                    Book an evaluation
                  </Button>
                  <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
                    <Phone size={17} aria-hidden />
                    {PRACTICE.phone}
                  </Button>
                </div>
              </Reveal>
              <Reveal delay={260}>
                <ul className="mt-9 flex flex-wrap gap-x-7 gap-y-3 text-sm text-ink-600">
                  <li className="flex items-center gap-2">
                    <MapPin size={16} className="text-flame-500" aria-hidden />
                    {PRACTICE.serviceAreas.join(" · ")}
                  </li>
                  <li className="flex items-center gap-2">
                    <HomeIcon size={16} className="text-flame-500" aria-hidden />
                    Home visits available
                  </li>
                  <li className="flex items-center gap-2">
                    <Clock size={16} className="text-flame-500" aria-hidden />
                    {PRACTICE.hours[0].days}, {PRACTICE.hours[0].time}
                  </li>
                </ul>
              </Reveal>
            </div>

            <Reveal delay={120} className="relative">
              <MediaFrame slot="hero" ratio="4/5" priority rounded="rounded-[2rem]" className="mx-auto max-w-[34rem] shadow-[0_40px_80px_-32px_rgba(8,19,42,0.45)]">
                <span className="absolute top-5 left-5 inline-flex items-center gap-2 rounded-full bg-white/95 py-2 pr-4 pl-2 text-[0.8125rem] font-semibold text-ink-800 shadow-sm">
                  <span className="flex h-7 w-7 items-center justify-center rounded-full bg-blue-500 text-white">
                    <BadgeCheck size={15} aria-hidden />
                  </span>
                  {PRACTICE.practitioner.title}
                </span>
                <div className="absolute right-5 bottom-5 left-5 flex items-center gap-3 rounded-2xl bg-blue-950/85 p-4 text-white backdrop-blur-sm">
                  <PractitionerPhoto size="md" />
                  <div className="min-w-0">
                    <p className="truncate font-display text-lg font-bold">{PRACTICE.practitioner.name}</p>
                    <p className="text-[0.8125rem] text-blue-100">{PRACTICE.practitioner.experience}</p>
                  </div>
                </div>
              </MediaFrame>
            </Reveal>
          </div>

          {/* Fact strip: true facts, never invented numbers */}
          <Reveal delay={160}>
            <dl className="mt-14 grid overflow-hidden rounded-[1.5rem] bg-blue-950 text-white sm:grid-cols-2 lg:grid-cols-4">
              {FACTS.map((f, i) => (
                <div
                  key={f.value}
                  className={`px-7 py-6 ${i > 0 ? "border-t border-white/10 sm:border-t-0" : ""} ${i % 2 === 1 ? "sm:border-l sm:border-white/10" : ""} ${i >= 2 ? "sm:border-t sm:border-white/10 lg:border-t-0" : ""} ${i > 0 ? "lg:border-l lg:border-white/10" : ""}`}
                >
                  <dt className="font-display text-2xl font-bold">{f.value}</dt>
                  <dd className="mt-1 text-sm text-blue-100">{f.label}</dd>
                </div>
              ))}
            </dl>
          </Reveal>
        </div>
      </section>

      {/* ============================ STATEMENT =========================== */}
      <Section>
        <div className="grid gap-10 lg:grid-cols-[0.3fr_1fr] lg:gap-16">
          <Reveal>
            <div className="flex items-center gap-4 lg:flex-col lg:items-start">
              <PractitionerPhoto size="lg" />
              <div>
                <p className="font-display text-lg font-bold text-ink-900">{PRACTICE.practitioner.shortName}</p>
                <p className="text-sm text-ink-600">{PRACTICE.practitioner.title}</p>
              </div>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <p className="font-display text-[1.75rem] leading-[1.3] font-light text-ink-900 text-balance sm:text-[2.375rem]">
              Physical therapy built around <span className="font-bold">one person at a time</span>. Every plan starts
              with a thorough evaluation, works towards targets you can measure, and ends with you knowing how to keep
              the progress.
            </p>
            <Link
              href="/about"
              className="mt-8 inline-flex items-center gap-2 text-[0.9375rem] font-bold text-blue-600 underline-offset-4 hover:underline"
            >
              More about Dr. Walters
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>
      </Section>

      {/* ============================= SERVICES =========================== */}
      <Section id="services" tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Eyebrow>Services</Eyebrow>
            <Headline light="How I can" strong="help" className="mt-5" />
          </Reveal>
          <Reveal delay={80}>
            <p className="max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              Six services, all delivered one-to-one and built around what your assessment actually shows.
            </p>
          </Reveal>
        </div>

        <ul className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.id} delay={(i % 3) * 70}>
              <Link
                href="/physical-therapy"
                className="group flex h-full flex-col rounded-[1.75rem] border border-ink-100 bg-white p-3 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] focus-visible:ring-3 focus-visible:ring-blue-400 focus-visible:outline-none"
              >
                <MediaFrame slot={SERVICE_IMAGE[s.id] ?? "service-treatment"} rounded="rounded-[1.25rem]" />
                <div className="flex flex-1 items-start gap-4 px-3 pt-5 pb-3">
                  <div className="min-w-0 flex-1">
                    <h3 className="font-display text-xl font-bold text-ink-900">{s.name}</h3>
                    <p className="mt-2 line-clamp-3 text-[0.9375rem] leading-relaxed text-ink-600">{s.summary}</p>
                  </div>
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full border border-ink-200 text-ink-700 transition-colors group-hover:border-flame-550 group-hover:bg-flame-550 group-hover:text-white">
                    <ArrowUpRight size={18} aria-hidden />
                  </span>
                </div>
              </Link>
            </Reveal>
          ))}
        </ul>

        {/* Condition-first way in: most people know where it hurts, not which service they need. */}
        <Reveal className="mt-12">
          <nav aria-label="Where does it hurt?" className="flex flex-wrap items-center gap-3 rounded-[1.5rem] border border-ink-100 bg-white p-5 sm:p-6">
            <p className="mr-2 font-display text-lg font-bold text-ink-900">Where does it hurt?</p>
            {CONDITIONS.map((c) => (
              <Link
                key={c.id}
                href="/physical-therapy"
                title={c.blurb}
                className="rounded-full border border-ink-200 px-4 py-2.5 text-sm font-semibold text-ink-700 transition-colors hover:border-blue-500 hover:bg-blue-50 hover:text-blue-700"
              >
                {c.name}
              </Link>
            ))}
            <a href={PRACTICE.phoneHref} className="ml-auto inline-flex items-center gap-2 text-sm font-bold text-blue-600 underline-offset-4 hover:underline">
              <Phone size={15} aria-hidden />
              Not sure? Call and describe it
            </a>
          </nav>
        </Reveal>
      </Section>

      {/* ============================= MARQUEE ============================ */}
      <Marquee label="Conditions treated" items={CONDITIONS.map((c) => c.name)} />

      {/* =========================== ABOUT COLLAGE ======================== */}
      <Section>
        <div className="grid items-center gap-14 lg:grid-cols-2 lg:gap-20">
          <Reveal className="relative pr-10 pb-16 sm:pr-16">
            <MediaFrame slot="about-main" ratio="4/5" rounded="rounded-[2rem]" />
            {/* Positioned by its own box: the frame itself is `relative`. */}
            <div className="absolute right-0 bottom-0 w-[44%] rounded-[1.75rem] border-[6px] border-white bg-white shadow-[var(--shadow-lift)]">
              <MediaFrame slot="about-portrait" ratio="1/1" rounded="rounded-[1.25rem]" />
            </div>
            <div className="absolute top-8 -left-3 rounded-[1.25rem] bg-blue-950 px-6 py-5 text-white shadow-[var(--shadow-lift)] sm:-left-6">
              <p className="font-display text-4xl font-bold">15+</p>
              <p className="mt-1 text-sm text-blue-100">years licensed</p>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <Headline light="Meet" strong={PRACTICE.practitioner.name} />
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-600">
              {PRACTICE.practitioner.experience}. Every patient works with him directly, from the first assessment to
              the last session, with a plan written for them alone.
            </p>
            <blockquote className="mt-8 border-l-2 border-flame-500 pl-5 font-display text-xl leading-snug font-light text-ink-900 sm:text-2xl">
              {PRACTICE.mission}
            </blockquote>
            <ul className="mt-8 space-y-3">
              {APPROACH.slice(0, 3).map((a) => (
                <li key={a.title} className="flex items-start gap-3 text-[0.9375rem] text-ink-700">
                  <BadgeCheck size={20} className="mt-0.5 shrink-0 text-blue-500" aria-hidden />
                  {a.title}
                </li>
              ))}
            </ul>
            <Button href="/about" variant="outline" size="lg" pill className="mt-9">
              His story and approach
              <ArrowRight size={17} aria-hidden />
            </Button>
          </Reveal>
        </div>
      </Section>

      {/* ============================ FIRST VISIT ========================= */}
      <Section tone="cream">
        <Reveal className="max-w-2xl">
          <Headline light="Your first visit," strong="step by step" />
          <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
            No guesswork and no printed handout: you always know what is happening and why.
          </p>
        </Reveal>
        <ol className="mt-14 grid gap-10 md:grid-cols-3 md:gap-8">
          {STEPS.map((step, i) => (
            <Reveal as="li" key={step.n} delay={i * 90} className={i === 1 ? "md:mt-16" : i === 2 ? "md:mt-32" : ""}>
              <MediaFrame slot={step.slot} rounded="rounded-[1.5rem]" />
              <div className="mt-6 flex items-baseline gap-4">
                <span className="font-display text-sm font-bold text-flame-700 tabular-nums">{step.n}</span>
                <h3 className="font-display text-2xl font-bold text-ink-900">{step.title}</h3>
              </div>
              <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-600">{step.body}</p>
            </Reveal>
          ))}
        </ol>
        <Reveal className="mt-14">
          <Button href="/contact" size="lg" pill>
            <CalendarCheck size={18} aria-hidden />
            Book an evaluation
          </Button>
        </Reveal>
      </Section>

      {/* ============================= APPROACH =========================== */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-20">
          <Reveal>
            <Headline light="Why" strong="one-to-one" accent="care" />
            <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              The whole session is yours, and so is the plan. These four principles shape every visit.
            </p>
          </Reveal>
          <ol className="divide-y divide-ink-100 border-y border-ink-100">
            {APPROACH.map((a, i) => (
              <Reveal as="li" key={a.title} delay={i * 60} className="grid gap-2 py-7 sm:grid-cols-[4rem_1fr] sm:gap-6">
                <span className="font-display text-sm font-bold text-flame-700 tabular-nums">0{i + 1}</span>
                <div>
                  <h3 className="font-display text-xl font-bold text-ink-900 sm:text-2xl">{a.title}</h3>
                  <p className="mt-2 text-[0.9375rem] leading-relaxed text-ink-600">{a.body}</p>
                </div>
              </Reveal>
            ))}
          </ol>
        </div>
      </Section>

      {/* ============================= REVIEWS ============================ */}
      <Section tone="dark">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal>
            <Headline light="In their" strong="own words" tone="white" />
          </Reveal>
          <Reveal delay={80}>
            <Link
              href="/reviews"
              className="inline-flex items-center gap-2 text-[0.9375rem] font-bold text-white underline-offset-4 hover:underline"
            >
              All reviews
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>
        <div className="mt-12">
          <ReviewSpotlight reviews={TESTIMONIALS} />
        </div>
      </Section>

      {/* ============================ HOME VISITS ========================= */}
      <Section>
        <Reveal>
          <div className="grid overflow-hidden rounded-[2rem] bg-cream-100 lg:grid-cols-2">
            <MediaFrame slot="home-visits" rounded="rounded-none" className="h-full min-h-72" />
            <div className="p-8 sm:p-12 lg:p-14">
              <Headline light="Care that" strong="comes to you" />
              <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
                Can&apos;t easily travel? Dr. Walters offers home health visits, bringing the same one-to-one care to
                where you live.
              </p>
              <dl className="mt-8 grid gap-5 sm:grid-cols-2">
                <div>
                  <dt className="flex items-center gap-2 text-sm font-bold text-ink-900">
                    <MapPin size={16} className="text-flame-500" aria-hidden />
                    Practice areas
                  </dt>
                  <dd className="mt-1.5 text-[0.9375rem] text-ink-600">{PRACTICE.serviceAreas.join(" · ")}</dd>
                </div>
                <div>
                  <dt className="flex items-center gap-2 text-sm font-bold text-ink-900">
                    <Clock size={16} className="text-flame-500" aria-hidden />
                    Hours
                  </dt>
                  {PRACTICE.hours.map((h) => (
                    <dd key={h.days} className="mt-1.5 text-[0.9375rem] text-ink-600">
                      {h.days}: {h.time}
                    </dd>
                  ))}
                </div>
              </dl>
              <Button href="/contact" variant="blue" size="lg" pill className="mt-9">
                Ask about a home visit
                <ArrowRight size={17} aria-hidden />
              </Button>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* ============================ RESOURCES =========================== */}
      <Section tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-xl">
            <Headline light="Learn between" strong="appointments" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              Articles, podcast episodes and video series, free, and written or recorded by Dr. Walters.
            </p>
          </Reveal>
          <Reveal delay={80}>
            <Link href="/resources" className="inline-flex items-center gap-2 text-[0.9375rem] font-bold text-blue-600 underline-offset-4 hover:underline">
              Browse everything
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>

        <div className="mt-12 grid gap-6 lg:grid-cols-3">
          {[
            {
              icon: FileText,
              title: "Blog",
              meta: `${POSTS.length} articles on pain, movement and recovery`,
              href: "/blog",
              cta: "Read the blog",
              items: latestPosts.map((p) => ({ key: p.slug, href: `/blog/${p.slug}`, title: p.title, sub: p.date })),
            },
            {
              icon: Mic,
              title: PODCAST.name,
              meta: `${EPISODES.length} episodes across two seasons`,
              href: "/podcasts",
              cta: "All episodes",
              items: latestEpisodes.map((e) => ({ key: e.slug, href: `/podcasts/${e.slug}`, title: e.title, sub: `S${e.season} E${e.episode} · ${e.date}` })),
            },
            {
              icon: PlayCircle,
              title: "Videos",
              meta: `${VIDEO_CATEGORIES.length} series, from guided stretches to interviews`,
              href: "/videos",
              cta: "Watch now",
              items: VIDEO_CATEGORIES.slice(0, 3).map((c) => ({ key: c.slug, href: `/videos/${c.slug}`, title: c.name, sub: "Video series" })),
            },
          ].map((card, i) => (
            <Reveal key={card.title} delay={i * 80}>
              <div className="flex h-full flex-col rounded-[1.75rem] border border-ink-100 bg-white p-7">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <card.icon size={21} aria-hidden />
                </span>
                <h3 className="mt-5 font-display text-xl font-bold text-ink-900">{card.title}</h3>
                <p className="mt-1.5 text-sm text-ink-600">{card.meta}</p>
                <ul className="mt-6 flex-1 divide-y divide-ink-100 border-t border-ink-100">
                  {card.items.map((item) => (
                    <li key={item.key}>
                      <Link href={item.href} className="group block py-3.5">
                        <span className="block text-[0.9375rem] leading-snug font-semibold text-ink-800 group-hover:text-blue-600">
                          {item.title}
                        </span>
                        <span className="mt-1 block text-[0.8125rem] text-ink-500">{item.sub}</span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Link href={card.href} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600 underline-offset-4 hover:underline">
                  {card.cta}
                  <ArrowRight size={15} aria-hidden />
                </Link>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ================================ FAQ ============================= */}
      <Section id="faq">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <Reveal>
            <Headline light="Before" strong="you book" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              Answers to what people ask most. Anything else, ask Dr. Walters directly.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[1.25rem] bg-cream-100 p-5">
              <p className="text-[0.9375rem] font-semibold text-ink-900">Have a different question?</p>
              <Button href={PRACTICE.phoneHref} variant="blue" size="md" pill>
                <Phone size={16} aria-hidden />
                Call {PRACTICE.phone}
              </Button>
            </div>
          </Reveal>
          <Reveal delay={100}>
            <FAQ items={FAQ_ITEMS} />
          </Reveal>
        </div>
      </Section>

      {/* ========================== CLOSING CTA ========================== */}
      <section className="bg-cream-100 py-16 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal>
            <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-[var(--shadow-soft)] lg:grid-cols-[1.1fr_0.9fr]">
              <MediaFrame slot="cta" rounded="rounded-none" className="h-full min-h-72" />
              <div className="flex flex-col justify-center p-8 sm:p-12 lg:p-14">
                <Headline light="Let's beat pain and get you back to" strong="your best" />
                <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">{PRACTICE.contactPromise}</p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <Button href="/contact" size="lg" pill>
                    <CalendarCheck size={18} aria-hidden />
                    Book an evaluation
                  </Button>
                  <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
                    <Phone size={17} aria-hidden />
                    Call
                  </Button>
                </div>
                <p className="mt-6 text-sm text-ink-600">
                  {PRACTICE.hours[0].days}, {PRACTICE.hours[0].time} ·{" "}
                  <Link href="/signup" className="font-semibold text-blue-600 underline underline-offset-2">
                    Create a patient account
                  </Link>
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </section>
    </>
  );
}
