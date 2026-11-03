import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarCheck,
  Phone,
  MapPin,
  Clock,
  Quote,
  CheckCircle2,
  Target,
  HeartPulse,
  Stethoscope,
  Mic,
  FileText,
  PlayCircle,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import { PRACTICE, APPROACH, CONDITIONS, SERVICES } from "@/lib/data/site";
import { POSTS } from "@/lib/data/blog";
import { EPISODES, VIDEO_CATEGORIES } from "@/lib/data/media";

export const metadata: Metadata = {
  title: "About",
  description: `Meet ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} — a licensed practicing health care provider for more than 15 years, treating patients in Pembroke Pines and Fort Lauderdale, FL.`,
  openGraph: {
    title: "About · Owalter",
    description: PRACTICE.mission,
    type: "profile",
  },
};

export default function AboutPage() {
  return (
    <>
      <PageHero
        image="portrait"
        imageRatio="640/718"
        imageParallax={0}
        label="About"
        title={`${PRACTICE.practitioner.name},`}
        highlight="Doctor of Physical Therapy"
        body={`${PRACTICE.practitioner.experience}, working one-to-one with patients across ${PRACTICE.serviceAreas.join(" and ")}.`}
        actions={
          <>
            <Button href="/#book" size="lg">
              <CalendarCheck size={18} />
              Book an evaluation
            </Button>
            <Button href="/physical-therapy" variant="outline" size="lg">
              What I treat
              <ArrowRight size={17} />
            </Button>
          </>
        }
      />

      {/* Intro */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto grid max-w-[84rem] items-start gap-14 px-5 sm:px-8 lg:grid-cols-[0.9fr_1.1fr] lg:gap-16">
          <Reveal className="min-w-0">
            <div className="overflow-hidden rounded-[1.75rem] border border-ink-100 bg-white shadow-[var(--shadow-lift)]">
              {/* Feature portrait */}
              <div className="relative">
                <PractitionerImage
                  priority
                  overlay={false}
                  rounded="rounded-none"
                  className="aspect-[4/5] w-full"
                />
                <span className="pointer-events-none absolute inset-0 bg-gradient-to-t from-ink-900/90 via-ink-900/10 to-transparent" />
                <div className="absolute right-6 bottom-5 left-6">
                  <h2 className="font-display text-xl leading-tight font-extrabold text-white">
                    {PRACTICE.practitioner.name},{" "}
                    {PRACTICE.practitioner.credential}
                  </h2>
                  <p className="mt-1 text-sm text-white/80">
                    {PRACTICE.practitioner.title}
                  </p>
                </div>
              </div>

              <div className="px-7 pt-6 pb-7">
                <div className="mt-4 flex flex-wrap gap-2">
                  <Badge tone="flame">15+ years licensed</Badge>
                  <Badge tone="blue">One-to-one care</Badge>
                </div>

                <div className="mt-6 space-y-3 border-t border-ink-100 pt-5 text-sm">
                  <a
                    href={PRACTICE.phoneHref}
                    className="flex items-center gap-2.5 font-semibold text-ink-700 transition-colors hover:text-flame-600"
                  >
                    <Phone size={15} className="shrink-0 text-flame-500" />
                    {PRACTICE.phone}
                  </a>
                  <p className="flex items-center gap-2.5 text-ink-600">
                    <MapPin size={15} className="shrink-0 text-flame-500" />
                    {PRACTICE.location}
                  </p>
                  <p className="flex items-start gap-2.5 text-ink-600">
                    <Clock size={15} className="mt-0.5 shrink-0 text-flame-500" />
                    <span>
                      {PRACTICE.hours.map((h) => (
                        <span key={h.days} className="block">
                          {h.days} · {h.time}
                        </span>
                      ))}
                    </span>
                  </p>
                </div>
              </div>
            </div>
          </Reveal>

          <Reveal delay={100} className="min-w-0">
            <SectionLabel>The practice</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.4rem]">
              Personalized care, measurable progress
            </h2>
            <div className="mt-5 space-y-4 text-[1.0625rem] leading-relaxed text-ink-600">
              <p>
                Owalter is the practice of {PRACTICE.practitioner.name},{" "}
                {PRACTICE.practitioner.credential} — a{" "}
                {PRACTICE.practitioner.title.toLowerCase()} and{" "}
                {PRACTICE.practitioner.experience.toLowerCase()}.
              </p>
              <p>
                Care is built around personalized strength, mobility and wellness
                goals, with measurable targets rather than vague advice — and a
                clear, easy-to-follow path for self-maintenance so you can hold on
                to the progress once treatment ends.
              </p>
              <p>
                Sessions are one-to-one, in {PRACTICE.serviceAreas.join(" and ")},
                with home health visits available.
              </p>
            </div>

            <div className="mt-8 rounded-3xl bg-ink-900 p-7 text-white">
              <Quote size={24} className="text-flame-400" />
              <p className="mt-3 font-display text-xl leading-snug font-bold text-balance text-white">
                {PRACTICE.mission}
              </p>
            </div>

            <div className="mt-8 grid grid-cols-2 gap-4 sm:grid-cols-4">
              {[
                { v: "15+", l: "Years licensed" },
                { v: String(SERVICES.length), l: "Services" },
                { v: String(CONDITIONS.length), l: "Areas treated" },
                { v: "1:1", l: "Every session" },
              ].map((s) => (
                <div
                  key={s.l}
                  className="rounded-2xl border border-ink-100 bg-white p-4 text-center"
                >
                  <p className="font-display text-2xl font-extrabold">{s.v}</p>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-ink-400">
                    {s.l}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </section>

      {/* Approach */}
      <section className="bg-cream-100 py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>The approach</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              What working together looks like
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-5 sm:grid-cols-2">
            {APPROACH.map((a, i) => (
              <Reveal key={a.title} delay={(i % 2) * 80}>
                <div className="flex h-full gap-5 rounded-3xl border border-ink-100 bg-white p-7">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
                    {i === 0 ? (
                      <Target size={19} />
                    ) : i === 1 ? (
                      <Stethoscope size={19} />
                    ) : i === 2 ? (
                      <CheckCircle2 size={19} />
                    ) : (
                      <HeartPulse size={19} />
                    )}
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[1.0625rem] font-bold">{a.title}</h3>
                    <p className="mt-2 text-sm leading-relaxed text-ink-500">
                      {a.body}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Publishing */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Beyond the clinic</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Teaching, in public
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              Educating patients is the point, not a side effect. Dr. Walters
              publishes freely so the knowledge is available whether or not you
              ever book a session.
            </p>
          </Reveal>

          <div className="mt-12 grid gap-5 sm:grid-cols-3">
            {[
              {
                icon: FileText,
                href: "/blog",
                n: POSTS.length,
                label: "articles",
                accent: "bg-flame-50 text-flame-600",
              },
              {
                icon: Mic,
                href: "/podcasts",
                n: EPISODES.length,
                label: "podcast episodes",
                accent: "bg-violet-50 text-violet-600",
              },
              {
                icon: PlayCircle,
                href: "/videos",
                n: VIDEO_CATEGORIES.length,
                label: "video series",
                accent: "bg-blue-50 text-blue-600",
              },
            ].map((r, i) => (
              <Reveal key={r.href} delay={i * 80}>
                <a
                  href={r.href}
                  className="group flex h-full flex-col items-center rounded-3xl border border-ink-100 bg-white p-8 text-center transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
                >
                  <span
                    className={`flex h-12 w-12 items-center justify-center rounded-2xl ${r.accent}`}
                  >
                    <r.icon size={21} />
                  </span>
                  <p className="mt-5 font-display text-4xl font-extrabold">{r.n}</p>
                  <p className="mt-1 text-sm font-semibold text-ink-500">
                    {r.label}
                  </p>
                  <span className="mt-4 inline-flex items-center gap-1.5 text-[0.8125rem] font-bold text-flame-600">
                    Browse
                    <ArrowRight
                      size={14}
                      className="transition-transform group-hover:translate-x-1"
                    />
                  </span>
                </a>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-ink-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <h2 className="font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.5rem]">
              Ready when you are
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-300">
              {PRACTICE.contactPromise}
            </p>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
              <Button href="/#book" size="lg">
                <CalendarCheck size={18} />
                Book an evaluation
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
          </Reveal>
        </div>
      </section>
    </>
  );
}
