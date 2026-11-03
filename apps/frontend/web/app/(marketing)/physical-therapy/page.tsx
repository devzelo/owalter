import type { Metadata } from "next";
import {
  ArrowRight,
  CalendarCheck,
  Phone,
  ClipboardList,
  Hand,
  Activity,
  AlignHorizontalJustifyCenter,
  Home as HomeIcon,
  HeartPulse,
  CheckCircle2,
  Thermometer,
  StretchHorizontal,
  Info,
} from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Reveal, SectionLabel } from "@/components/marketing/Reveal";
import { PractitionerImage } from "@/components/brand/PractitionerPhoto";
import {
  PRACTICE,
  SERVICES,
  CONDITIONS,
  BACK_PAIN_DETAIL,
} from "@/lib/data/site";

export const metadata: Metadata = {
  title: "Physical Therapy",
  description: `Physical therapy evaluation, treatment, movement analysis, biomechanical realignment, home health and chronic pain care with ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential} in Pembroke Pines and Fort Lauderdale, FL.`,
  openGraph: {
    title: "Physical Therapy · Owalter",
    description:
      "Six services delivered one-to-one, built around a thorough assessment of what is actually causing your pain.",
    type: "website",
  },
};

const SERVICE_ICON: Record<string, typeof Hand> = {
  clipboard: ClipboardList,
  hand: Hand,
  activity: Activity,
  align: AlignHorizontalJustifyCenter,
  home: HomeIcon,
  heart: HeartPulse,
};

const ACCENT_SOLID: Record<string, string> = {
  flame: "bg-flame-500",
  blue: "bg-blue-500",
  magenta: "bg-magenta-500",
  mint: "bg-mint-500",
  violet: "bg-violet-500",
  amber: "bg-amber-500",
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
            <Button href="/#book" size="lg">
              <CalendarCheck size={18} />
              Book an evaluation
            </Button>
            <Button href={PRACTICE.phoneHref} variant="outline" size="lg">
              <Phone size={17} />
              {PRACTICE.phone}
            </Button>
          </>
        }
      />

      {/* Services */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>Services</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Six ways I can help
            </h2>
          </Reveal>

          <div className="mt-14 space-y-5">
            {SERVICES.map((s, i) => {
              const Icon = SERVICE_ICON[s.icon] ?? Hand;
              return (
                <Reveal key={s.id} delay={(i % 3) * 60}>
                  <div className="group flex flex-wrap items-start gap-6 rounded-3xl border border-ink-100 bg-white p-7 transition-all duration-300 hover:-translate-y-1 hover:border-flame-200 hover:shadow-[var(--shadow-lift)] sm:p-8">
                    <span
                      className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl text-white ${ACCENT_SOLID[s.accent]}`}
                    >
                      <Icon size={24} />
                    </span>
                    <div className="min-w-[14rem] flex-1">
                      <div className="flex flex-wrap items-center gap-3">
                        <h3 className="font-display text-xl font-bold">{s.name}</h3>
                        <Badge tone="neutral">
                          0{i + 1}
                        </Badge>
                      </div>
                      <p className="mt-2.5 text-[0.9375rem] leading-relaxed text-ink-500">
                        {s.summary}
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
                </Reveal>
              );
            })}
          </div>
        </div>
      </section>

      {/* What do I treat */}
      <section className="bg-cream-100 py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>What do I treat?</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              Five areas of the body
            </h2>
          </Reveal>

          <div className="mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {CONDITIONS.map((c, i) => (
              <Reveal key={c.id} delay={(i % 3) * 70}>
                <div className="flex h-full items-start gap-4 rounded-3xl border border-ink-100 bg-white p-6">
                  <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
                    <HeartPulse size={19} />
                  </span>
                  <div className="min-w-0">
                    <h3 className="text-[0.9375rem] font-bold">{c.name}</h3>
                    <p className="mt-1 text-[0.8125rem] leading-relaxed text-ink-500">
                      {c.blurb}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </section>

      {/* Back pain — the one condition written up in full on the original site */}
      <section className="py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <Reveal className="mx-auto max-w-2xl text-center">
            <SectionLabel>In detail</SectionLabel>
            <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.5rem]">
              {BACK_PAIN_DETAIL.title}
            </h2>
            <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
              {BACK_PAIN_DETAIL.process}
            </p>
          </Reveal>

          <div className="mt-14 grid gap-6 lg:grid-cols-[1fr_1.2fr]">
            {/* Conditions treated */}
            <Reveal className="min-w-0">
              <div className="h-full rounded-3xl border border-ink-100 bg-white p-7 sm:p-8">
                <h3 className="font-display text-lg font-bold">
                  Conditions this covers
                </h3>
                <ul className="mt-5 space-y-3">
                  {BACK_PAIN_DETAIL.treats.map((t) => (
                    <li key={t} className="flex items-start gap-3">
                      <CheckCircle2
                        size={18}
                        className="mt-0.5 shrink-0 text-flame-500"
                      />
                      <span className="text-[0.9375rem] text-ink-600">{t}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </Reveal>

            {/* Approaches */}
            <Reveal delay={100} className="min-w-0">
              <div className="grid h-full gap-5 sm:grid-cols-2">
                {BACK_PAIN_DETAIL.approaches.map((a, i) => (
                  <div
                    key={a.name}
                    className="rounded-3xl border border-ink-100 bg-white p-7"
                  >
                    <span
                      className={`flex h-12 w-12 items-center justify-center rounded-2xl text-white ${
                        i === 0 ? "bg-blue-500" : "bg-flame-500"
                      }`}
                    >
                      {i === 0 ? (
                        <Thermometer size={21} />
                      ) : (
                        <StretchHorizontal size={21} />
                      )}
                    </span>
                    <h3 className="mt-5 text-[1.0625rem] font-bold">{a.name}</h3>
                    <p className="mt-2.5 text-sm leading-relaxed text-ink-500">
                      {a.body}
                    </p>
                  </div>
                ))}
              </div>
            </Reveal>
          </div>

          <Reveal delay={160}>
            <div className="mt-8 flex gap-4 rounded-3xl border border-blue-100 bg-blue-50 p-6">
              <Info size={20} className="mt-0.5 shrink-0 text-blue-600" />
              <p className="text-sm leading-relaxed text-blue-900">
                Back pain is written up here in full because it is the most
                common reason people get in touch. The other four areas are
                treated with the same approach — assessment first, then a plan
                built for you. Call the practice to talk through your situation.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      {/* Who you'll be working with */}
      <section className="bg-cream-100 py-20 sm:py-24">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-[0.8fr_1.2fr] lg:gap-16">
            <Reveal className="min-w-0">
              <PractitionerImage
                overlay={false}
                priority
                className="mx-auto aspect-[4/5] w-full max-w-sm shadow-[var(--shadow-lift)]"
              />
            </Reveal>

            <Reveal delay={100} className="min-w-0">
              <SectionLabel>Who you&apos;ll see</SectionLabel>
              <h2 className="mt-5 font-display text-[2rem] leading-[1.12] font-extrabold text-balance sm:text-[2.4rem]">
                {PRACTICE.greeting}
              </h2>
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-ink-500">
                {PRACTICE.practitioner.title} and{" "}
                {PRACTICE.practitioner.experience.toLowerCase()}. Every session
                is one-to-one — the same person assesses you, treats you and
                builds your plan.
              </p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Button href="/about" variant="outline" size="lg">
                  More about Dr. Walters
                  <ArrowRight size={17} />
                </Button>
                <Button href="/reviews" variant="ghost" size="lg">
                  Patient reviews
                </Button>
              </div>
            </Reveal>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="bg-ink-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <h2 className="font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.5rem]">
              {PRACTICE.subTagline}
            </h2>
            <p className="mx-auto mt-5 max-w-xl text-[1.0625rem] leading-relaxed text-ink-300">
              {PRACTICE.mission}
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
