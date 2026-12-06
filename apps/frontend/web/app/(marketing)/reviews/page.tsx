import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { CalendarCheck, Info, Phone } from "lucide-react";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Button } from "@owalter/ui/components/Button";
import { cn } from "@owalter/ui/lib/utils";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { GoogleReviewsBadge } from "@/components/marketing/GoogleReviews";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { getTestimonials } from "@/lib/content/site-lists";
import { PRACTICE } from "@/lib/data/site";
import { getPageText } from "@/lib/content/pages";
import { BRAND, telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export async function generateMetadata(): Promise<Metadata> {
  const text = await getPageText("reviews");
  return {
    alternates: { canonical: "/reviews" },
    title: text["seo.title"],
    description: text["seo.description"],
    openGraph: {
      images: OG_IMAGES,
      title: `${text["seo.title"]} · ${BRAND}`,
      description: `Patient reviews for ${PRACTICE.practitioner.name}, ${PRACTICE.practitioner.credential}.`,
      type: "website",
    },
  };
}

function QuoteMark({ className }: { className?: string }) {
  return (
    <svg aria-hidden viewBox="0 0 48 36" className={className}>
      <path
        fill="currentColor"
        d="M0 36V22.4C0 9.6 6.4 2.1 19.2 0l2 4.4C14.3 6.3 10.9 10 10.6 15.6H19V36H0Zm27 0V22.4C27 9.6 33.4 2.1 46.2 0l1.8 4.4c-6.9 1.9-10.3 5.6-10.6 11.2H46V36H27Z"
      />
    </svg>
  );
}

export default async function ReviewsPage() {
  const practice = await getPractice();
  const text = await getPageText("reviews");
  const reviews = await getTestimonials();
  return (
    <>
      <PageHero
        label={text["hero.label"]}
        title={text["hero.title"]}
        highlight={text["hero.highlight"]}
        body={text["hero.body"]}
        actions={
          <>
            <Button href="/#book" size="lg" pill>
              <CalendarCheck size={18} aria-hidden />
              Book an evaluation
            </Button>
            <Button href={telHref(practice.phone)} variant="outline" size="lg" pill>
              <Phone size={17} aria-hidden />
              {practice.phone}
            </Button>
          </>
        }
      />

      <Section tone="cream">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <Reveal className="max-w-2xl">
            <Headline light="In their" strong="own words" />
            <p className="mt-5 text-[1.0625rem] leading-relaxed text-ink-600">
              The original words first, an English rendering under any that weren&apos;t written in English.
            </p>
          </Reveal>
          <Reveal delay={80}>
            <GoogleReviewsBadge />
          </Reveal>
        </div>

        {/* The first review leads, full width on the brand dark; the rest follow in white. */}
        {reviews.length === 0 && (
          <p className="mt-12 max-w-2xl text-[1.0625rem] leading-relaxed text-ink-600">
            No reviews are published here at the moment. Call the practice with any question about its care.
          </p>
        )}
        <ul className="mt-12 grid gap-5 md:grid-cols-2 empty:hidden">
          {reviews.map((t, i) => {
            const lead = i === 0;
            return (
              <Reveal as="li" key={`${t.name}-${i}`} delay={i * 80} className={lead ? "md:col-span-2" : ""}>
                <figure
                  className={cn(
                    "flex h-full flex-col rounded-[1.75rem] p-8 transition-[box-shadow,transform] duration-300 hover:-translate-y-1 motion-reduce:hover:translate-y-0 sm:p-10",
                    lead ? "bg-blue-950 text-white hover:shadow-[0_30px_60px_-30px_rgba(8,19,42,0.7)]" : "border border-ink-100 bg-white hover:shadow-[var(--shadow-lift)]",
                  )}
                >
                  <QuoteMark className={cn("h-8 w-11", lead ? "text-flame-400" : "text-flame-500")} />
                  <blockquote
                    lang={t.language}
                    className={cn(
                      "mt-6 font-display font-light",
                      lead ? "text-[1.625rem] leading-[1.3] text-white sm:text-[2.125rem]" : "text-[1.25rem] leading-[1.4] text-ink-900",
                    )}
                  >
                    {t.quote}
                  </blockquote>
                  {t.translation && (
                    <p
                      className={cn(
                        "mt-5 border-l-2 pl-4 leading-relaxed",
                        lead ? "border-flame-400/60 text-[1.0625rem] text-blue-100" : "border-flame-300 text-[0.9375rem] text-ink-600",
                      )}
                    >
                      <span className="sr-only">English translation: </span>
                      {t.translation}
                    </p>
                  )}
                  <figcaption className={cn("mt-auto flex items-center gap-3 pt-8", !lead && "border-t border-ink-100")}>
                    <Avatar name={t.name} size="md" />
                    <span>
                      <span className={cn("block text-sm font-bold", lead ? "text-white" : "text-ink-900")}>{t.name}</span>
                      <span className={cn("block text-xs", lead ? "text-blue-100" : "text-ink-600")}>Published review</span>
                    </span>
                  </figcaption>
                </figure>
              </Reveal>
            );
          })}
        </ul>

        {/* Honest about what is and isn't published. */}
        <Reveal delay={200}>
          <div className="mt-10 flex max-w-3xl gap-4 rounded-[1.5rem] border border-blue-100 bg-white p-6">
            <Info size={20} className="mt-0.5 shrink-0 text-blue-600" aria-hidden />
            <p className="text-sm leading-relaxed text-ink-700">
              These are the reviews the practice publishes. Star ratings and totals are not collected, so none are shown:
              the words are the whole review. A review not written in English has an English rendering beneath it,
              marked as a translation.
            </p>
          </div>
        </Reveal>
      </Section>

      <ClosingCta />
    </>
  );
}
