import Link from "next/link";
import {
  ArrowRight,
  ArrowUpRight,
  BadgeCheck,
  CalendarCheck,
  ClipboardCheck,
  Clock,
  FileText,
  Hand,
  Home as HomeIcon,
  MapPin,
  Mic,
  Phone,
  PlayCircle,
  Route,
  Wallet,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { FAQ } from "@/components/marketing/FAQ";
import { GoogleReviewsBadge } from "@/components/marketing/GoogleReviews";
import { HeroBooking } from "@/components/marketing/HeroBooking";
import { HeroDepth } from "@/components/marketing/HeroDepth";
import { Marquee } from "@/components/marketing/Marquee";
import { MediaFrame } from "@/components/marketing/MediaFrame";
import { Parallax } from "@/components/marketing/Parallax";
import { Reveal } from "@/components/marketing/Reveal";
import { ReviewSpotlight } from "@/components/marketing/ReviewSpotlight";
import { ScrollHighlight } from "@/components/marketing/ScrollHighlight";
import { StepTimeline } from "@/components/marketing/StepTimeline";
import { Eyebrow, Headline, Section } from "@/components/marketing/Section";
import { CONDITION_IMAGE, IMAGE_BRIEFS, SERVICE_IMAGE } from "@/lib/data/images";
import { APPROACH, CONDITIONS, PAYMENT, PRACTICE, SERVICES, TESTIMONIALS } from "@/lib/data/site";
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
    q: "How does payment work?",
    a: PAYMENT.detail,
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
    a: `Use the booking form at the top of this page, call ${PRACTICE.phone}, or email ${PRACTICE.email}. Office hours are Monday to Friday, 8:00 AM to 7:00 PM, with weekends by appointment.`,
  },
];

/** True facts only: each one is on the practice's own site. */
const FACTS = [
  { icon: BadgeCheck, value: "15+ years", label: "Licensed health care provider" },
  { icon: Hand, value: "One-to-one", label: "Every session, start to finish" },
  { icon: HomeIcon, value: "Home visits", label: "Care where you live" },
  { icon: Clock, value: "Mon–Fri 8–7", label: "Weekends by appointment" },
];

const STEPS = [
  {
    icon: ClipboardCheck,
    title: "Evaluation",
    body: "A thorough assessment to establish what is actually causing your pain, before any treatment starts.",
  },
  {
    icon: Hand,
    title: "Treatment that fits",
    body: "Gentle manual therapy to restore mobility and release tension, then targeted exercise to rebuild strength, towards measurable, personalized targets.",
  },
  {
    icon: Route,
    title: "A path you can keep",
    body: "A clear, easy-to-follow plan for self-maintenance, so you know how to look after the progress once treatment ends.",
  },
];

/* Bento sizes for the six services, in order: a 4×3 grid with no gaps (2×2, 1×2, 1, 1, then two 2×1). */
const BENTO = ["lg:col-span-2 lg:row-span-2", "lg:row-span-2", "", "", "lg:col-span-2", "lg:col-span-2"];

export default function HomePage() {
  const latestPosts = POSTS.slice(0, 3);
  const latestEpisodes = EPISODES.slice(0, 3);

  return (
    <>
      {/* ============================== HERO ============================== */}
      <section className="relative isolate overflow-hidden bg-blue-950 text-white">
        <HeroDepth />

        <div className="relative mx-auto grid max-w-[84rem] items-center gap-10 px-5 pt-10 pb-14 sm:px-8 sm:pb-20 lg:grid-cols-[minmax(0,1fr)_29rem] lg:gap-16 lg:pt-16 lg:pb-24 xl:gap-24">
          <div className="relative z-10 min-w-0 lg:pt-6">
            <Reveal>
              <Eyebrow tone="light">Physical therapy · Pembroke Pines & Fort Lauderdale</Eyebrow>
            </Reveal>
            <Reveal delay={80}>
              <Headline as="h1" size="xl" tone="white" light="Healing starts" strong="from" accent="within." className="mt-6" />
            </Reveal>
            <Reveal delay={140}>
              <p className="mt-7 max-w-xl text-lg leading-relaxed text-blue-100">
                One-to-one physical therapy with {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}. We
                find what is causing your pain, treat it with gentle hands-on care and targeted exercise, and leave you
                with a plan you can keep up on your own.
              </p>
            </Reveal>

            <Reveal delay={180} className="mt-8">
              <div className="inline-flex items-center gap-3.5 rounded-full border border-white/12 bg-white/[0.06] py-2 pr-5 pl-2">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-full bg-ink-900 ring-2 ring-flame-550/70">
                  {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
                  <img src={IMAGE_BRIEFS.portrait.src} alt="" className="absolute top-0 left-[-18%] h-[175%] w-auto max-w-none" />
                </span>
                <span className="text-sm leading-tight">
                  <span className="block font-bold text-white">{PRACTICE.practitioner.name}</span>
                  <span className="text-blue-100">{PRACTICE.practitioner.title}</span>
                </span>
              </div>
            </Reveal>

            <Reveal delay={220}>
              <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
                <GoogleReviewsBadge tone="dark" />
                <a href={PRACTICE.phoneHref} className="inline-flex min-h-11 items-center gap-2 text-[0.9375rem] font-bold text-white underline-offset-4 hover:underline">
                  <Phone size={17} className="text-flame-400" aria-hidden />
                  {PRACTICE.phone}
                </a>
              </div>
            </Reveal>
            <Reveal delay={260}>
              <ul className="mt-8 flex flex-wrap gap-x-7 gap-y-3 border-t border-white/10 pt-6 text-sm text-blue-100">
                <li className="flex items-center gap-2.5">
                  <MapPin size={16} className="shrink-0 text-flame-400" aria-hidden />
                  {PRACTICE.serviceAreas.join(" · ")}
                </li>
                <li className="flex items-center gap-2.5">
                  <Clock size={16} className="shrink-0 text-flame-400" aria-hidden />
                  Mon–Fri 8–7, weekends by appointment
                </li>
              </ul>
            </Reveal>
          </div>

          <div id="book" className="relative z-20 min-w-0 scroll-mt-28">
            <Reveal delay={160}>
              <HeroBooking />
            </Reveal>
          </div>
        </div>
      </section>

      {/* =========================== TRUST STRIP ========================== */}
      <section aria-label="At a glance" className="border-b border-ink-100 bg-white">
        <ul className="mx-auto grid max-w-[84rem] grid-cols-2 gap-px bg-ink-100 lg:grid-cols-4">
          {FACTS.map((f, i) => (
            <Reveal as="li" key={f.value} delay={i * 70} className="flex flex-col items-start gap-3 bg-white px-5 py-5 sm:flex-row sm:items-center sm:gap-4 sm:px-8 sm:py-6">
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-blue-50 text-blue-600">
                <f.icon size={19} aria-hidden />
              </span>
              <div>
                <p className="font-display text-base font-bold text-ink-900 sm:text-lg">{f.value}</p>
                <p className="text-[0.8125rem] leading-snug text-ink-600 sm:text-sm">{f.label}</p>
              </div>
            </Reveal>
          ))}
        </ul>
      </section>

      {/* ========================= WHERE DOES IT HURT ===================== */}
      <Section tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Headline light="Where does it" strong="hurt?" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              Start with what you feel. Every plan begins with finding the real cause, wherever the pain shows up.
            </p>
          </Reveal>
          <Reveal delay={80}>
            <Link href="/physical-therapy" className="inline-flex items-center gap-2 text-[0.9375rem] font-bold text-blue-600 underline-offset-4 hover:underline">
              What I treat
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>

        {/* Phones: swipe sideways. Desktop: five across. */}
        <ul className="-mx-5 mt-10 flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 pb-2 sm:mx-0 sm:grid sm:grid-cols-3 sm:overflow-visible sm:px-0 lg:grid-cols-5">
          {CONDITIONS.map((c, i) => (
            <Reveal as="li" key={c.id} delay={i * 60} className="w-[72%] shrink-0 snap-start sm:w-auto">
              <Link href="/physical-therapy" className="group block focus-visible:outline-none">
                <MediaFrame slot={CONDITION_IMAGE[c.id] ?? "condition-foot-ankle"} ratio="3/4" zoomOnHover rounded="rounded-[1.5rem]" className="ring-blue-400 ring-offset-2 group-focus-visible:ring-3">
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950/85 via-blue-950/10 to-transparent" />
                  <div className="absolute inset-x-0 bottom-0 p-5">
                    <h3 className="font-display text-xl leading-tight font-bold text-white">{c.name}</h3>
                    <p className="mt-1.5 line-clamp-2 text-[0.8125rem] leading-snug text-blue-100">{c.blurb}</p>
                  </div>
                  <span className="absolute top-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-white/90 text-ink-900 transition-transform group-hover:rotate-45">
                    <ArrowUpRight size={17} aria-hidden />
                  </span>
                </MediaFrame>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Section>

      {/* ================================ ABOUT =========================== */}
      <Section>
        <div className="grid items-center gap-16 lg:grid-cols-[0.95fr_1.05fr] lg:gap-20">
          <Reveal className="relative pb-14 lg:pr-10 lg:pb-0">
            {/* Uncropped: the portrait carries his name and title on the right. */}
            <MediaFrame slot="portrait" ratio="640/718" rounded="rounded-[2rem]" className="max-w-[30rem]" />
            <Parallax speed={0.1} className="absolute right-0 bottom-0 w-[46%] max-w-[15rem] lg:-right-2 lg:-bottom-10">
              <div className="rounded-[1.5rem] border-[6px] border-white bg-white shadow-[var(--shadow-lift)]">
                <MediaFrame slot="session-treatment" ratio="1/1" rounded="rounded-[1.1rem]" />
              </div>
            </Parallax>
            <Parallax speed={-0.06} className="absolute top-10 -left-3 sm:-left-6">
              <div className="rounded-[1.25rem] bg-blue-950 px-6 py-5 text-white shadow-[var(--shadow-lift)]">
                <p className="font-display text-4xl font-bold">15+</p>
                <p className="mt-1 text-sm text-blue-100">years licensed</p>
              </div>
            </Parallax>
          </Reveal>
          <Reveal delay={100}>
            <Eyebrow>Your physical therapist</Eyebrow>
            <Headline light="Meet" strong={PRACTICE.practitioner.name} className="mt-5" />
            <p className="mt-6 text-[1.0625rem] leading-relaxed text-ink-600">
              {PRACTICE.practitioner.experience}. Every patient works with him directly, from the first assessment to
              the last session, with a plan written for them alone.
            </p>
            {/* The mission itself is the band below, so it isn't quoted twice. */}
            <ul className="mt-8 grid gap-3 sm:grid-cols-2">
              {APPROACH.map((a) => (
                <li
                  key={a.title}
                  className="group rounded-[1.25rem] border border-ink-100 bg-white p-5 transition-[border-color,box-shadow,transform] duration-300 hover:-translate-y-0.5 hover:border-blue-200 hover:shadow-[var(--shadow-soft)] motion-reduce:hover:translate-y-0"
                >
                  <span className="flex items-center gap-2.5">
                    <BadgeCheck size={20} className="shrink-0 text-blue-500 transition-colors group-hover:text-flame-500" aria-hidden />
                    <span className="font-display text-[0.9375rem] leading-snug font-bold text-ink-900">{a.title}</span>
                  </span>
                  <span className="mt-2 block text-[0.8125rem] leading-relaxed text-ink-600">{a.body}</span>
                </li>
              ))}
            </ul>
            <div className="mt-10 flex flex-wrap gap-3">
              <Button href="/about" variant="dark" size="lg" pill>
                His story and approach
                <ArrowRight size={17} aria-hidden />
              </Button>
              <Button href="/reviews" variant="outline" size="lg" pill>
                Patient reviews
              </Button>
            </div>
          </Reveal>
        </div>
      </Section>

      {/* ============================ SERVICES ============================ */}
      <Section id="services" tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Headline light="How I can" strong="help" />
          </Reveal>
          <Reveal delay={80}>
            <p className="max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
              Six services, all delivered one-to-one and built around what your assessment actually shows.
            </p>
          </Reveal>
        </div>

        <ul className="mt-12 grid auto-rows-[17rem] gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {SERVICES.map((s, i) => (
            <Reveal as="li" key={s.id} delay={(i % 4) * 60} className={BENTO[i]}>
              <Link href="/physical-therapy" className="group block h-full focus-visible:outline-none">
                <MediaFrame slot={SERVICE_IMAGE[s.id] ?? "session-treatment"} ratio="" zoomOnHover rounded="rounded-[1.75rem]" className="h-full ring-blue-400 ring-offset-2 group-focus-visible:ring-3">
                  <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950/90 via-blue-950/25 to-blue-950/5" />
                  <div className="absolute inset-x-0 bottom-0 flex items-end gap-4 p-6">
                    <div className="min-w-0 flex-1">
                      <h3 className={`font-display font-bold text-white ${i === 0 ? "text-3xl" : "text-xl"}`}>{s.name}</h3>
                      <p className={`mt-2 text-[0.9375rem] leading-relaxed text-blue-100 ${i === 0 ? "max-w-md" : "line-clamp-2"}`}>{s.summary}</p>
                    </div>
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-white text-ink-900 transition-colors group-hover:bg-flame-550 group-hover:text-white">
                      <ArrowUpRight size={18} aria-hidden />
                    </span>
                  </div>
                </MediaFrame>
              </Link>
            </Reveal>
          ))}
        </ul>
      </Section>

      {/* ========================== MISSION BAND ========================= */}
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
              text={PRACTICE.mission.replace("pain-free life, with full mobility.", "").trim()}
              accent="pain-free life, with full mobility."
              className="font-display text-[2rem] leading-[1.2] font-light text-balance sm:text-[3.25rem]"
            />
            <p className="mt-8 text-sm font-semibold tracking-[0.14em] text-blue-100 uppercase">
              {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential}
            </p>
          </Reveal>
        </div>
      </section>
      <Marquee label="Conditions treated" items={CONDITIONS.map((c) => c.name)} />

      {/* ============================ FIRST VISIT ========================= */}
      <Section>
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <div>
            <div className="lg:sticky lg:top-36">
              <Reveal>
                <Headline light="Your first visit," strong="step by step" />
                <p className="mt-5 max-w-md text-[1.0625rem] leading-relaxed text-ink-600">
                  No guesswork and no printed handout: you always know what is happening and why.
                </p>
                <Button href="/#book" size="lg" pill className="mt-8">
                  <CalendarCheck size={18} aria-hidden />
                  Book an evaluation
                </Button>
              </Reveal>
              <Reveal delay={120}>
                <div className="mt-10 flex max-w-md items-center gap-4 rounded-[1.5rem] bg-blue-950 p-4 pr-5 text-white">
                  <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-full bg-ink-900">
                    {/* eslint-disable-next-line @next/next/no-img-element -- static export: plain <img> */}
                    <img src={IMAGE_BRIEFS.portrait.src} alt="" loading="lazy" className="absolute top-0 left-[-18%] h-[175%] w-auto max-w-none" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="font-display text-[1.0625rem] font-bold">Rather talk it through first?</p>
                    <p className="mt-0.5 text-sm text-blue-100">Call the practice, Mon–Fri 8–7.</p>
                  </div>
                  <a
                    href={PRACTICE.phoneHref}
                    aria-label={`Call ${PRACTICE.phone}`}
                    className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-flame-550 text-white transition-transform duration-200 hover:scale-105 focus-visible:ring-3 focus-visible:ring-white focus-visible:outline-none motion-reduce:hover:scale-100"
                  >
                    <Phone size={19} aria-hidden />
                  </a>
                </div>
              </Reveal>
            </div>
          </div>
          <StepTimeline steps={STEPS.map((s) => ({ icon: <s.icon size={26} aria-hidden />, title: s.title, body: s.body }))} />
        </div>
      </Section>

      {/* ============================= REVIEWS ============================ */}
      <Section tone="dark">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal>
            <Headline light="In their" strong="own words" tone="white" />
          </Reveal>
          <Reveal delay={80} className="flex flex-wrap items-center gap-4">
            <GoogleReviewsBadge tone="dark" />
            <Link href="/reviews" className="inline-flex items-center gap-2 text-[0.9375rem] font-bold text-white underline-offset-4 hover:underline">
              All reviews
              <ArrowRight size={17} aria-hidden />
            </Link>
          </Reveal>
        </div>
        <div className="mt-12">
          <ReviewSpotlight reviews={TESTIMONIALS} />
        </div>
      </Section>

      {/* ======================= HOME VISITS & PAYMENT ===================== */}
      <Section tone="cream">
        <Reveal>
          <div className="grid overflow-hidden rounded-[2rem] bg-white shadow-[var(--shadow-soft)] lg:grid-cols-2">
            <MediaFrame slot="home-visits" ratio="" parallax={0.08} rounded="rounded-none" className="min-h-80 lg:min-h-full" />
            <div className="p-8 sm:p-12 lg:p-14">
              <Headline light="Care that" strong="comes to you" />
              <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
                Can&apos;t easily travel? Dr. Walters offers home health visits around Pembroke Pines and Fort
                Lauderdale, bringing the same one-to-one care to where you live. Call to check your address.
              </p>
              <ul className="mt-9 space-y-6">
                {[
                  { icon: MapPin, title: "Practice areas", body: PRACTICE.serviceAreas.join(" · ") },
                  { icon: Clock, title: "Hours", body: PRACTICE.hours.map((h) => `${h.days}: ${h.time}`).join(" · ") },
                  { icon: Wallet, title: PAYMENT.summary, body: PAYMENT.detail },
                ].map((row) => (
                  <li key={row.title} className="flex gap-4">
                    <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-flame-50 text-flame-600">
                      <row.icon size={18} aria-hidden />
                    </span>
                    <div>
                      <p className="font-semibold text-ink-900">{row.title}</p>
                      <p className="mt-1 text-[0.9375rem] leading-relaxed text-ink-600">{row.body}</p>
                    </div>
                  </li>
                ))}
              </ul>
              <div className="mt-10 flex flex-wrap gap-3">
                <Button href="/contact" variant="blue" size="lg" pill>
                  Ask about a home visit
                  <ArrowRight size={17} aria-hidden />
                </Button>
                <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
                  <Phone size={17} aria-hidden />
                  Call
                </Button>
              </div>
            </div>
          </div>
        </Reveal>
      </Section>

      {/* ============================ RESOURCES =========================== */}
      <Section>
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
              cover: "bg-cream-100 text-flame-600",
              verb: "Read",
              items: latestPosts.map((p) => ({ key: p.slug, href: `/blog/${p.slug}`, title: p.title, sub: p.date })),
            },
            {
              icon: Mic,
              title: PODCAST.name,
              meta: `${EPISODES.length} episodes across two seasons`,
              href: "/podcasts",
              cta: "All episodes",
              cover: "bg-blue-950 text-white",
              verb: "Listen",
              items: latestEpisodes.map((e) => ({ key: e.slug, href: `/podcasts/${e.slug}`, title: e.title, sub: `S${e.season} E${e.episode} · ${e.date}` })),
            },
            {
              icon: PlayCircle,
              title: "Videos",
              meta: `${VIDEO_CATEGORIES.length} series, from guided stretches to interviews`,
              href: "/videos",
              cta: "Watch now",
              cover: "bg-blue-500 text-white",
              verb: "Watch",
              items: VIDEO_CATEGORIES.slice(0, 3).map((c) => ({ key: c.slug, href: `/videos/${c.slug}`, title: c.name, sub: "Video series" })),
            },
          ].map((card, i) => (
            <Reveal key={card.title} delay={i * 80}>
              <div className="group/card flex h-full flex-col overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white transition-[box-shadow,transform] duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)] motion-reduce:hover:translate-y-0">
                <div className={`relative flex h-32 items-end justify-between overflow-hidden px-7 pb-5 ${card.cover}`}>
                  {/* Rings echo the hero; the icon grows a little on hover. */}
                  <svg aria-hidden viewBox="0 0 200 200" className="absolute -top-16 -right-14 h-56 w-56 opacity-20">
                    {[90, 66, 42].map((r) => (
                      <circle key={r} cx="100" cy="100" r={r} fill="none" stroke="currentColor" strokeWidth="1.5" />
                    ))}
                  </svg>
                  <card.icon size={34} aria-hidden className="relative transition-transform duration-300 group-hover/card:scale-110 motion-reduce:group-hover/card:scale-100" />
                  <span aria-hidden className="relative text-xs font-semibold tracking-[0.12em] uppercase">{card.verb}</span>
                </div>
                <div className="flex flex-1 flex-col p-7 pt-6">
                  <h3 className="font-display text-xl font-bold text-ink-900">{card.title}</h3>
                  <p className="mt-1.5 text-sm text-ink-600">{card.meta}</p>
                  <ul className="mt-5 flex-1 divide-y divide-ink-100 border-t border-ink-100">
                    {card.items.map((item) => (
                      <li key={item.key}>
                        <Link href={item.href} className="group flex items-start gap-3 py-3.5 focus-visible:outline-none">
                          <span className="min-w-0 flex-1">
                            <span className="block text-[0.9375rem] leading-snug font-semibold text-ink-800 underline-offset-2 group-hover:text-blue-600 group-focus-visible:underline">
                              {item.title}
                            </span>
                            <span className="mt-1 block text-[0.8125rem] text-ink-500">{item.sub}</span>
                          </span>
                          <ArrowUpRight
                            size={16}
                            aria-hidden
                            className="mt-0.5 shrink-0 -translate-x-1 text-blue-600 opacity-0 transition-[opacity,transform] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100"
                          />
                        </Link>
                      </li>
                    ))}
                  </ul>
                  <Link href={card.href} className="mt-5 inline-flex items-center gap-2 text-sm font-bold text-blue-600 underline-offset-4 hover:underline">
                    {card.cta}
                    <ArrowRight size={15} aria-hidden />
                  </Link>
                </div>
              </div>
            </Reveal>
          ))}
        </div>
      </Section>

      {/* ================================ FAQ ============================= */}
      <Section id="faq" tone="cream">
        <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-20">
          <Reveal className="lg:sticky lg:top-36 lg:self-start">
            <Headline light="Before" strong="you book" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              Answers to what people ask most. Anything else, ask Dr. Walters directly.
            </p>
            <div className="mt-8 flex flex-wrap items-center justify-between gap-4 rounded-[1.25rem] bg-white p-5">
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
      <section className="bg-white py-16 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal>
            <div className="relative isolate overflow-hidden rounded-[2rem] bg-blue-950 text-white">
              {/* Phones: the photo on top. Wide screens: it fills the right and fades into the navy. */}
              <div className="relative h-56 sm:h-72 lg:absolute lg:inset-y-0 lg:right-0 lg:h-auto lg:w-[62%]">
                <MediaFrame slot="cta" ratio="" parallax={0.1} rounded="rounded-none" className="h-full" />
                <span aria-hidden className="absolute inset-0 bg-gradient-to-t from-blue-950 via-blue-950/20 to-transparent lg:bg-gradient-to-r lg:from-blue-950 lg:via-blue-950/40 lg:via-35% lg:to-transparent" />
              </div>
              <div aria-hidden className="pointer-events-none absolute -bottom-24 -left-24 h-72 w-72 rounded-full bg-flame-500/20 blur-3xl" />
              <div className="relative max-w-xl p-8 sm:p-12 lg:px-16 lg:py-20">
                <Headline light="Let's beat pain and get you back to" strong="your best" tone="white" />
                <p className="mt-5 text-[1.0625rem] leading-relaxed text-blue-100">
                  Relieving your pain is my priority. Book an evaluation, or call and talk it through first.
                </p>
                <div className="mt-9 flex flex-wrap gap-3">
                  <Button href="/#book" size="lg" pill>
                    <CalendarCheck size={18} aria-hidden />
                    Book an evaluation
                  </Button>
                  <Button href={PRACTICE.phoneHref} variant="outline" size="lg" pill>
                    <Phone size={17} aria-hidden />
                    {PRACTICE.phone}
                  </Button>
                </div>
                <p className="mt-6 text-sm text-blue-100">
                  {PRACTICE.hours[0].days}, {PRACTICE.hours[0].time} ·{" "}
                  <Link href="/signup" className="font-semibold text-white underline underline-offset-2">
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
