import Link from "next/link";
import {
  ArrowRight,
  CalendarCheck,
  Phone,
  Quote,
  ClipboardList,
  Hand,
  Activity,
  AlignHorizontalJustifyCenter,
  Home as HomeIcon,
  HeartPulse,
  CheckCircle2,
  FileText,
  Mic,
  PlayCircle,
  Dumbbell,
  Target,
  GraduationCap,
  MapPin,
  Clock,
  Stethoscope,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { FAQ } from "@/components/marketing/FAQ";
import { LogoMark } from "@owalter/ui/brand/Logo";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import {
  PRACTICE,
  SERVICES,
  CONDITIONS,
  TESTIMONIALS,
  APPROACH,
} from "@/lib/data/site";
import { POSTS } from "@/lib/data/blog";
import { EPISODES, VIDEO_CATEGORIES, PODCAST } from "@/lib/data/media";

const SERVICE_ICON: Record<string, typeof Hand> = {
  clipboard: ClipboardList,
  hand: Hand,
  activity: Activity,
  align: AlignHorizontalJustifyCenter,
  home: HomeIcon,
  heart: HeartPulse,
};

const ACCENT: Record<string, string> = {
  flame: "bg-flame-50 text-flame-600 group-hover:bg-flame-500",
  blue: "bg-blue-50 text-blue-600 group-hover:bg-blue-500",
  magenta: "bg-magenta-50 text-magenta-600 group-hover:bg-magenta-500",
  mint: "bg-mint-50 text-mint-600 group-hover:bg-mint-500",
  violet: "bg-violet-50 text-violet-600 group-hover:bg-violet-500",
  amber: "bg-amber-50 text-amber-600 group-hover:bg-amber-500",
};

const FAQ_ITEMS = [
  {
    q: "What happens at a first appointment?",
    a: "It starts with a physical therapy evaluation — a thorough assessment to establish what is actually causing your pain. Only once that cause is clear is a treatment plan put together, using a specialized combination of physical therapy methods to manage and relieve it.",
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
    a: "A holistic approach that includes a thorough medical assessment, gentle manual therapy to restore mobility and release muscle tension, and targeted exercise to rebuild strength and flexibility — combined with education so you understand your own body.",
  },
  {
    q: "How do I get started?",
    a: `Call the practice on ${PRACTICE.phone}, email ${PRACTICE.email}, or send a message from the contact page. Office hours are Monday to Friday, 8:00 AM to 7:00 PM, with weekends by appointment.`,
  },
];

export default function HomePage() {
  const latestPosts = POSTS.slice(0, 3);
  const latestEpisodes = EPISODES.slice(0, 3);

  return (
    <>
      {/* ============================== HERO ============================== */}
      <section className="relative overflow-hidden bg-mesh-warm">
        <div className="pointer-events-none absolute -top-32 -right-24 h-[26rem] w-[26rem] animate-[var(--animate-blob)] rounded-full bg-flame-200/30 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-40 -left-32 h-[24rem] w-[24rem] animate-[var(--animate-blob)] rounded-full bg-blue-200/30 blur-3xl [animation-delay:-6s]" />

        <div className="relative mx-auto grid max-w-[84rem] gap-14 px-5 pt-16 pb-20 sm:px-8 lg:grid-cols-[1.05fr_0.95fr] lg:items-center lg:pt-24 lg:pb-28">
          <div className="min-w-0">
            <Reveal>
              <span className="inline-flex items-center gap-2 rounded-full border border-flame-200 bg-white/80 py-1.5 pr-4 pl-1.5 text-xs font-semibold text-ink-700 shadow-sm">
                <span className="rounded-full bg-flame-550 px-2.5 py-1 text-[0.6875rem] font-bold tracking-wider text-white uppercase">
                  DPT
                </span>
                {PRACTICE.practitioner.experience}
              </span>
            </Reveal>

            <Reveal delay={80}>
              <h1 className="mt-6 font-display text-[2.6rem] leading-[1.06] font-extrabold tracking-[-0.03em] text-balance sm:text-[3.4rem] lg:text-[3.85rem]">
                Healing starts{" "}
                <span className="text-gradient-brand">from within</span>
              </h1>
            </Reveal>

            <Reveal delay={140}>
              <p className="mt-6 max-w-xl text-[1.0625rem] leading-relaxed text-ink-500">
                {PRACTICE.subTagline} One-to-one physical therapy with{" "}
                {PRACTICE.practitioner.name}, {PRACTICE.practitioner.credential} —
                built around measurable, personalized targets and a clear path you
                can follow on your own.
              </p>
            </Reveal>

            <Reveal delay={200}>
              <div className="mt-9 flex flex-wrap gap-3">
                <Button href="/contact" size="lg">
                  <CalendarCheck size={18} />
                  Book an Appointment
                </Button>
                <Button href="/physical-therapy" variant="blue" size="lg">
                  <Stethoscope size={18} />
                  Physical Therapy
                </Button>
                <Button href="/about" variant="outline" size="lg">
                  More about us
                </Button>
              </div>
            </Reveal>

            <Reveal delay={260}>
              <div className="mt-10 flex flex-wrap items-center gap-x-8 gap-y-4 text-[0.8125rem]">
                <a
                  href={PRACTICE.phoneHref}
                  className="flex items-center gap-2 font-bold text-ink-800 transition-colors hover:text-flame-600"
                >
                  <Phone size={16} className="text-flame-500" />
                  {PRACTICE.phone}
                </a>
                <span className="flex items-center gap-2 text-ink-500">
                  <MapPin size={15} className="text-flame-500" />
                  {PRACTICE.serviceAreas.join(" · ")}
                </span>
              </div>
            </Reveal>
          </div>

          {/* Practitioner card */}
          <Reveal delay={160} className="relative">
            <div className="relative mx-auto max-w-md">
              <div className="absolute -inset-4 rounded-[2.5rem] bg-gradient-to-br from-flame-100/60 via-transparent to-blue-100/60 blur-2xl" />

              <div className="relative overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white shadow-[0_32px_80px_-24px_rgba(20,23,27,0.28)]">
                {/* Feature portrait — the card leads with Dr. Walters */}
                <div className="relative">
                  <PractitionerImage
                    priority
                    overlay={false}
                    rounded="rounded-none"
                    className="aspect-[4/3] w-full"
                  />
                  <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/90 via-ink-900/15 to-transparent" />
                  <LogoMark
                    className="absolute top-4 left-5 h-6 w-auto"
                    tone="white"
                    idSuffix="-hero"
                  />
                  <div className="absolute right-5 bottom-4 left-5">
                    <p className="font-display text-lg leading-tight font-extrabold text-white">
                      {PRACTICE.practitioner.name}
                    </p>
                    <p className="mt-0.5 text-xs text-white/80">
                      {PRACTICE.practitioner.title}
                    </p>
                  </div>
                </div>

                <div className="px-6 pt-5 pb-6">
                  <h2 className="font-display text-xl font-extrabold">
                    {PRACTICE.greeting}
                  </h2>

                  <div className="mt-5 space-y-3">
                    {[
                      { icon: GraduationCap, text: PRACTICE.practitioner.experience },
                      { icon: Target, text: "Measurable, personalized targets" },
                      {
                        icon: Clock,
                        text: "A clear, easy-to-follow path for self-maintenance",
                      },
                    ].map((r) => (
                      <div key={r.text} className="flex items-start gap-3">
                        <span className="mt-0.5 flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-flame-50 text-flame-600">
                          <r.icon size={14} />
                        </span>
                        <span className="text-[0.8125rem] leading-relaxed text-ink-600">
                          {r.text}
                        </span>
                      </div>
                    ))}
                  </div>

                  <div className="mt-6 rounded-2xl bg-ink-900 p-5">
                    <Quote size={20} className="text-flame-400" />
                    <p className="mt-2 text-[0.9375rem] leading-relaxed font-semibold text-white">
                      {PRACTICE.mission}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </Reveal>
        </div>
      </section>

      {/* ============================ SERVICES ============================ */}
      <section id="services" className="py-24 sm:py-28">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Services</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.6rem]">
              How I can help
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              Six services, all delivered one-to-one and built around what your
              assessment actually shows.
            </p>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {SERVICES.map((s, i) => {
              const Icon = SERVICE_ICON[s.icon] ?? Hand;
              return (
                <Reveal key={s.id} delay={(i % 3) * 60}>
                  <article className="group h-full rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 ease-[var(--ease-out-soft)] hover:-translate-y-1.5 hover:border-transparent hover:shadow-[var(--shadow-lift)]">
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl transition-colors duration-300 group-hover:text-white ${ACCENT[s.accent]}`}
                    >
                      <Icon size={21} />
                    </span>
                    <h3 className="mt-5 text-[1.0625rem] font-bold">{s.name}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-500">
                      {s.summary}
                    </p>
                  </article>
                </Reveal>
              );
            })}
          </div>

          <Reveal delay={200} className="mt-12 text-center">
            <Button href="/physical-therapy" size="lg">
              Explore physical therapy
              <ArrowRight size={18} />
            </Button>
          </Reveal>
        </div>
      </section>

      {/* =========================== WHAT I TREAT ========================= */}
      <section className="relative overflow-hidden bg-cream-100 py-24 sm:py-28">
        <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-40" />
        <div className="relative mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>What do I treat?</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.6rem]">
              Five areas, one approach
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CONDITIONS.map((c, i) => (
              <Reveal key={c.id} delay={(i % 3) * 70}>
                <Link
                  href="/physical-therapy"
                  className="group flex h-full items-start gap-4 rounded-3xl border border-ink-100 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]"
                >
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame-50 text-flame-600 transition-colors group-hover:bg-flame-500 group-hover:text-white">
                    <HeartPulse size={19} />
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[0.9375rem] font-bold text-ink-900">
                      {c.name}
                    </span>
                    <span className="mt-1 block text-[0.8125rem] leading-relaxed text-ink-500">
                      {c.blurb}
                    </span>
                  </span>
                </Link>
              </Reveal>
            ))}

            <Reveal delay={210}>
              <div className="flex h-full flex-col justify-center rounded-3xl bg-ink-900 p-6 text-white">
                <p className="text-[0.9375rem] font-bold text-white">
                  Not sure where you fit?
                </p>
                <p className="mt-1.5 text-[0.8125rem] leading-relaxed text-ink-400">
                  Call the practice and describe what is going on.
                </p>
                <a
                  href={PRACTICE.phoneHref}
                  className="mt-4 inline-flex items-center gap-2 text-sm font-bold text-flame-300 transition-colors hover:text-flame-200"
                >
                  <Phone size={15} />
                  {PRACTICE.phone}
                </a>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* ============================= APPROACH =========================== */}
      <section className="py-24 sm:py-28">
        <div className="mx-auto grid max-w-[84rem] items-center gap-14 px-5 sm:px-8 lg:grid-cols-2 lg:gap-16">
          <Reveal className="min-w-0">
            <SectionLabel>The approach</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Personalized targets, not a printed handout
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              Every plan is built for one person. You leave knowing what you are
              working towards, why each exercise matters, and how to keep the
              progress once treatment ends.
            </p>
            <div className="mt-9 flex flex-wrap gap-3">
              <Button href="/about" size="lg">
                More about Dr. Walters
                <ArrowRight size={18} />
              </Button>
              <Button href="/reviews" variant="outline" size="lg">
                Read patient reviews
              </Button>
            </div>
          </Reveal>

          <Reveal delay={120} className="min-w-0">
            <div className="grid gap-4 sm:grid-cols-2">
              {APPROACH.map((a) => (
                <div
                  key={a.title}
                  className="rounded-3xl border border-ink-100 bg-white p-6 transition-all duration-300 hover:-translate-y-1 hover:shadow-[var(--shadow-lift)]"
                >
                  <CheckCircle2 size={20} className="text-flame-500" />
                  <h3 className="mt-3.5 text-[0.9375rem] leading-snug font-bold">
                    {a.title}
                  </h3>
                  <p className="mt-2 text-[0.8125rem] leading-relaxed text-ink-500">
                    {a.body}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* =========================== TESTIMONIALS ========================= */}
      <section className="bg-ink-900 py-24 text-white sm:py-28">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <span className="inline-flex items-center gap-2 rounded-full border border-white/15 bg-white/5 px-3.5 py-1.5 text-[0.6875rem] font-bold tracking-[0.12em] text-flame-300 uppercase">
              <span className="h-1.5 w-1.5 rounded-full bg-flame-400" />
              Reviews
            </span>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.6rem]">
              In their own words
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-5 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={i * 80}>
                <figure className="flex h-full flex-col rounded-3xl border border-white/10 bg-white/5 p-7">
                  <Quote size={24} className="text-flame-400" />
                  <blockquote
                    lang={t.language}
                    className="mt-4 text-[0.9375rem] leading-relaxed text-blue-50"
                  >
                    {t.quote}
                  </blockquote>
                  {t.translation && (
                    <p className="mt-3 border-l-2 border-white/15 pl-3 text-[0.8125rem] leading-relaxed text-ink-300 italic">
                      {t.translation}
                    </p>
                  )}
                  <figcaption className="mt-auto flex items-center gap-3 border-t border-white/10 pt-5">
                    <Avatar name={t.name} size="sm" />
                    <span className="text-sm font-bold text-white">{t.name}</span>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>

          <Reveal delay={220} className="mt-12 text-center">
            <Button href="/reviews" variant="primary" size="lg">
              All reviews
              <ArrowRight size={18} />
            </Button>
          </Reveal>
        </div>
      </section>

      {/* ============================ RESOURCES =========================== */}
      <section className="py-24 sm:py-28">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="flex flex-wrap items-end justify-between gap-6">
            <div className="max-w-xl">
              <SectionLabel>Resources</SectionLabel>
              <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.6rem]">
                Learn between appointments
              </h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
                Articles, podcast episodes and video series — free, and written
                or recorded by Dr. Walters.
              </p>
            </div>
            <Button href="/resources" variant="outline" size="md">
              Browse everything
              <ArrowRight size={16} />
            </Button>
          </Reveal>

          <div className="mt-12 grid gap-5 lg:grid-cols-3">
            {/* Blog */}
            <Reveal>
              <div className="flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
                  <FileText size={21} />
                </span>
                <h3 className="mt-5 text-[1.0625rem] font-bold">Blog</h3>
                <p className="mt-2 text-sm text-ink-500">
                  {POSTS.length} articles on pain, movement and recovery.
                </p>
                <ul className="mt-5 flex-1 space-y-3">
                  {latestPosts.map((p) => (
                    <li key={p.slug}>
                      <Link
                        href={`/blog/${p.slug}`}
                        className="group block border-l-2 border-ink-100 pl-3 transition-colors hover:border-flame-400"
                      >
                        <span className="block text-[0.8125rem] leading-snug font-semibold text-ink-800 group-hover:text-flame-600">
                          {p.title}
                        </span>
                        <span className="mt-0.5 block text-[0.6875rem] text-ink-400">
                          {p.date}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button href="/blog" variant="soft" size="sm" className="mt-6">
                  Read the blog
                  <ArrowRight size={14} />
                </Button>
              </div>
            </Reveal>

            {/* Podcast */}
            <Reveal delay={90}>
              <div className="flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-violet-50 text-violet-600">
                  <Mic size={21} />
                </span>
                <h3 className="mt-5 text-[1.0625rem] font-bold">{PODCAST.name}</h3>
                <p className="mt-2 text-sm text-ink-500">
                  {EPISODES.length} episodes across two seasons.
                </p>
                <ul className="mt-5 flex-1 space-y-3">
                  {latestEpisodes.map((e) => (
                    <li key={e.slug}>
                      <Link
                        href={`/podcasts/${e.slug}`}
                        className="group block border-l-2 border-ink-100 pl-3 transition-colors hover:border-violet-400"
                      >
                        <span className="block text-[0.8125rem] leading-snug font-semibold text-ink-800 group-hover:text-violet-600">
                          {e.title}
                        </span>
                        <span className="mt-0.5 block text-[0.6875rem] text-ink-400">
                          S{e.season} E{e.episode} · {e.date}
                        </span>
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button href="/podcasts" variant="outline" size="sm" className="mt-6">
                  All episodes
                  <ArrowRight size={14} />
                </Button>
              </div>
            </Reveal>

            {/* Videos */}
            <Reveal delay={180}>
              <div className="flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                  <PlayCircle size={21} />
                </span>
                <h3 className="mt-5 text-[1.0625rem] font-bold">Videos</h3>
                <p className="mt-2 text-sm text-ink-500">
                  {VIDEO_CATEGORIES.length} series, from guided stretches to
                  lifestyle interviews.
                </p>
                <ul className="mt-5 flex-1 space-y-2">
                  {VIDEO_CATEGORIES.slice(0, 4).map((c) => (
                    <li key={c.slug}>
                      <Link
                        href={`/videos/${c.slug}`}
                        className="group flex items-center gap-2 text-[0.8125rem] font-semibold text-ink-700 transition-colors hover:text-blue-600"
                      >
                        <span className="h-1.5 w-1.5 rounded-full bg-blue-400" />
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
                <Button href="/videos" variant="outline" size="sm" className="mt-6">
                  Watch now
                  <ArrowRight size={14} />
                </Button>
              </div>
            </Reveal>
          </div>

          <Reveal delay={240} className="mt-6 grid gap-4 sm:grid-cols-2">
            <Link
              href="/exercises"
              className="group flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-mint-50 text-mint-600 transition-colors group-hover:bg-mint-500 group-hover:text-white">
                <Dumbbell size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem] font-bold">Exercises</span>
                <span className="block text-[0.8125rem] text-ink-500">
                  Follow-along routines you can do at home
                </span>
              </span>
              <ArrowRight size={17} className="shrink-0 text-ink-300" />
            </Link>
            <Link
              href="/programs"
              className="group flex items-center gap-4 rounded-2xl border border-ink-100 bg-white p-5 transition-all duration-300 hover:-translate-y-1 hover:border-flame-200 hover:shadow-[var(--shadow-lift)]"
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600 transition-colors group-hover:bg-amber-500 group-hover:text-white">
                <ClipboardList size={19} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-[0.9375rem] font-bold">Programs</span>
                <span className="block text-[0.8125rem] text-ink-500">
                  Structured plans grouped by condition
                </span>
              </span>
              <ArrowRight size={17} className="shrink-0 text-ink-300" />
            </Link>
          </Reveal>
        </div>
      </section>

      {/* ================================ FAQ ============================= */}
      <section id="faq" className="bg-cream-100 py-24 sm:py-28">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="grid gap-12 lg:grid-cols-[0.85fr_1.15fr] lg:gap-16">
            <Reveal className="min-w-0">
              <SectionLabel>FAQ</SectionLabel>
              <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.6rem]">
                Before you book
              </h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
                Still have a question? Call the practice — you will speak to
                someone who can actually answer it.
              </p>
              <Button href="/contact" variant="outline" size="md" className="mt-7">
                <Phone size={16} />
                Contact the practice
              </Button>
            </Reveal>

            <Reveal delay={100} className="min-w-0">
              <FAQ items={FAQ_ITEMS} />
            </Reveal>
          </div>
        </div>
      </section>

      {/* =============================== CTA ============================== */}
      <section className="py-24 sm:py-28">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal>
            <div className="relative overflow-hidden rounded-[2rem] bg-gradient-to-br from-blue-600 via-blue-700 to-ink-900 px-6 py-16 text-center sm:px-16 sm:py-20">
              <div className="pointer-events-none absolute -top-24 -right-16 h-80 w-80 animate-[var(--animate-blob)] rounded-full bg-flame-500/25 blur-3xl" />
              <div className="pointer-events-none absolute -bottom-24 -left-16 h-72 w-72 animate-[var(--animate-blob)] rounded-full bg-magenta-500/20 blur-3xl [animation-delay:-8s]" />

              <div className="relative">
                <LogoMark className="mx-auto h-16 w-auto" tone="white" idSuffix="-cta" />
                <h2 className="mt-7 font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.75rem]">
                  Let&apos;s beat pain and get you back to your best
                </h2>
                <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-blue-100">
                  {PRACTICE.contactPromise}
                </p>
                <div className="mt-9 flex flex-wrap justify-center gap-3">
                  <Button href="/contact" size="lg">
                    <CalendarCheck size={18} />
                    Book an Appointment
                  </Button>
                  <Button
                    href={PRACTICE.phoneHref}
                    size="lg"
                    variant="outline"
                    className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
                  >
                    <Phone size={17} />
                    {PRACTICE.phone}
                  </Button>
                </div>
                <p className="mt-6 text-xs text-blue-200">
                  {PRACTICE.hours[0].days} · {PRACTICE.hours[0].time} ·{" "}
                  <Link href="/signup" className="underline underline-offset-2">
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
