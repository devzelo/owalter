import type { Metadata } from "next";
import { Quote, CalendarCheck, Phone, Info } from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Reveal } from "@/components/marketing/Reveal";
import { PRACTICE, TESTIMONIALS } from "@/lib/data/site";

export const metadata: Metadata = {
  title: "Reviews",
  description: `What patients say about working with ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
  openGraph: {
    title: "Reviews · Owalter",
    description: `Patient reviews for ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
    type: "website",
  },
};

export default function ReviewsPage() {
  return (
    <>
      <PageHero
        label="Reviews"
        title="What patients"
        highlight="actually say"
        body="Reviews published by patients of the practice, shown exactly as they were written."
        actions={
          <>
            <Button href="/contact" size="lg">
              <CalendarCheck size={18} />
              Book an Appointment
            </Button>
            <Button href={PRACTICE.phoneHref} variant="outline" size="lg">
              <Phone size={17} />
              {PRACTICE.phone}
            </Button>
          </>
        }
      />

      <section className="py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="grid gap-5 lg:grid-cols-3">
            {TESTIMONIALS.map((t, i) => (
              <Reveal key={t.name} delay={i * 80}>
                <figure className="flex h-full flex-col rounded-3xl border border-ink-100 bg-white p-8 shadow-[var(--shadow-soft)] transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]">
                  <Quote size={28} className="text-flame-300" />
                  <blockquote
                    lang={t.language}
                    className="mt-4 text-[1.0625rem] leading-relaxed text-ink-700"
                  >
                    {t.quote}
                  </blockquote>
                  {t.translation && (
                    <p className="mt-4 border-l-2 border-ink-200 pl-4 text-[0.875rem] leading-relaxed text-ink-500 italic">
                      {t.translation}
                    </p>
                  )}
                  <figcaption className="mt-auto flex items-center gap-3 border-t border-ink-100 pt-6">
                    <Avatar name={t.name} size="md" />
                    <div>
                      <p className="text-sm font-bold">{t.name}</p>
                      <p className="text-xs text-ink-400">Patient</p>
                    </div>
                  </figcaption>
                </figure>
              </Reveal>
            ))}
          </div>

          {/* Honest note about what is and is not published */}
          <Reveal delay={200}>
            <div className="mx-auto mt-10 flex max-w-3xl gap-4 rounded-3xl border border-blue-100 bg-blue-50 p-6">
              <Info size={20} className="mt-0.5 shrink-0 text-blue-600" />
              <p className="text-sm leading-relaxed text-blue-900">
                These are the reviews the practice publishes. Star ratings and
                totals are not collected, so none are shown — the words are the
                whole review. English renderings sit beneath each original and
                are marked as translations.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

      <section className="bg-ink-900 py-20 text-white sm:py-24">
        <div className="mx-auto max-w-3xl px-5 text-center sm:px-8">
          <Reveal>
            <h2 className="font-display text-[2rem] leading-[1.12] font-extrabold text-balance text-white sm:text-[2.5rem]">
              {PRACTICE.subTagline}
            </h2>
            <div className="mt-9 flex flex-wrap justify-center gap-3">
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
          </Reveal>
        </div>
      </section>
    </>
  );
}
