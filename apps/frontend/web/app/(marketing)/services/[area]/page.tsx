import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowRight, CalendarCheck, Phone } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { PageHero } from "@/components/marketing/PageHero";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { ArticleBody } from "@/components/resources/ArticleBody";
import { PostCard } from "@/components/resources/ResourceParts";
import { getPosts } from "@/lib/content/posts";
import { getServicePage } from "@/lib/data/blog-body";
import { SERVICE_AREAS, serviceArea } from "@/lib/data/services";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

export function generateStaticParams() {
  return SERVICE_AREAS.map((s) => ({ area: s.area }));
}

/** "Back Pain Physical Therapy in Pembroke Pines, FL l ORLANDO WALTERS" → the part before the site name. */
const seoTitle = (t: string) => t.split(/\s+[l|]\s+/)[0]!.trim();

export async function generateMetadata({ params }: { params: Promise<{ area: string }> }): Promise<Metadata> {
  const { area } = await params;
  const page = getServicePage(area);
  if (!page || !serviceArea(area)) return { title: "Page not found" };
  return {
    title: seoTitle(page.seoTitle) || page.title,
    description: page.excerpt,
    alternates: { canonical: `/services/${area}` },
    openGraph: {
    images: OG_IMAGES, title: seoTitle(page.seoTitle) || page.title, description: page.excerpt, type: "website" },
  };
}

export default async function ServicePage({ params }: { params: Promise<{ area: string }> }) {
  const practice = await getPractice();
  const { area } = await params;
  const meta = serviceArea(area);
  const page = getServicePage(area);
  if (!meta || !page) notFound();

  // The old page opens with its hero line: that becomes the hero's lead here.
  const [first, ...rest] = page.body;
  const lead = first?.type === "p" ? first.text.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1") : page.excerpt;
  // The hero carries this area's photo; the old page's copies of it would repeat it.
  const body = (first?.type === "p" ? rest : page.body).filter((b) => b.type !== "img");
  const [heading, place] = page.title.split(/\s+(?=in\s+Pembroke)/);

  const posts = await getPosts();
  const related = [
    ...posts.filter((p) => meta.keywords.test(p.title)),
    ...posts.filter((p) => p.category === meta.category && !meta.keywords.test(p.title)),
  ].slice(0, 3);

  return (
    <>
      <PageHero
        image={meta.image}
        imageRatio="4/5"
        label={meta.name}
        title={place ? `${heading}` : page.title}
        highlight={place}
        body={lead}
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

      <Section>
        <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-16">
          <div className="max-w-[46rem] min-w-0">
            <ArticleBody blocks={body} />
          </div>
          {/* Stays in view beside the text: the way in, whichever paragraph you're on. */}
          <aside className="lg:sticky lg:top-32 lg:self-start">
            <div className="rounded-[1.75rem] bg-blue-950 p-7 text-white">
              <p className="font-display text-xl leading-snug font-bold text-white">Start with an evaluation</p>
              <p className="mt-2.5 text-sm leading-relaxed text-blue-100">
                Every plan begins by finding what is actually causing your {meta.name.toLowerCase()}.
              </p>
              <Button href="/#book" size="md" pill fullWidth className="mt-6">
                <CalendarCheck size={16} aria-hidden />
                Book an evaluation
              </Button>
              <a href={telHref(practice.phone)} className="mt-4 flex min-h-11 items-center justify-center gap-2 text-sm font-semibold text-white underline-offset-4 hover:underline">
                <Phone size={15} className="text-flame-400" aria-hidden />
                {practice.phone}
              </a>
            </div>
            <nav aria-label="Other conditions" className="mt-6 rounded-[1.75rem] border border-ink-100 p-6">
              <p className="text-xs font-semibold tracking-[0.08em] text-ink-600 uppercase">Other conditions</p>
              <ul className="mt-3 space-y-1">
                {SERVICE_AREAS.filter((s) => s.area !== area).map((s) => (
                  <li key={s.area}>
                    <Link href={`/services/${s.area}`} className="flex min-h-11 items-center justify-between rounded-xl px-3 text-[0.9375rem] font-semibold text-ink-800 transition-colors hover:bg-ink-50 hover:text-blue-600">
                      {s.name}
                      <ArrowRight size={15} aria-hidden />
                    </Link>
                  </li>
                ))}
              </ul>
            </nav>
          </aside>
        </div>
      </Section>

      {related.length > 0 && (
        <Section tone="cream">
          <Reveal>
            <Headline light="Related" strong="reading" />
          </Reveal>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((p, i) => (
              <Reveal as="li" key={p.slug} delay={i * 70}>
                <PostCard post={p} />
              </Reveal>
            ))}
          </ul>
        </Section>
      )}

      <ClosingCta />
    </>
  );
}
