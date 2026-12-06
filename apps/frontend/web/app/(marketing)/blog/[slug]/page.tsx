import type { Metadata } from "next";
import { OG_IMAGES } from "@/lib/og";
import { notFound } from "next/navigation";
import Image from "next/image";
import { ArrowLeft, ArrowRight, CalendarDays, Clock } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { ArticleBody } from "@/components/resources/ArticleBody";
import { ReadingProgress } from "@/components/resources/ReadingProgress";
import { DarkBand, DarkBreadcrumbs, PortraitAvatar, PostCard } from "@/components/resources/ResourceParts";
import { getArticle, getPosts, relatedPosts } from "@/lib/content/posts";
import { PRACTICE } from "@/lib/data/site";
import { absoluteUrl, SITE_URL } from "@/lib/site-url";
import { JsonLd, breadcrumbLd } from "@/components/marketing/JsonLd";
import { BRAND } from "@owalter/contracts";

// Built ahead for what's published now; an article published later renders on its first visit.
export async function generateStaticParams() {
  return (await getPosts()).map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = (await getArticle(slug))?.post;
  if (!post) return { title: "Article not found" };
  return {
    alternates: { canonical: `/blog/${post.slug}` },
    title: post.title,
    description: post.excerpt,
    authors: [{ name: post.author }],
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.isoDate,
      authors: [post.author],
      images: post.image ? [{ url: post.image }] : OG_IMAGES,
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const article = await getArticle(slug);
  if (!article) notFound();
  const { post, body } = article;
  const related = await relatedPosts(slug);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Article",
          headline: post.title,
          description: post.excerpt,
          datePublished: post.isoDate,
          author: { "@type": "Person", name: post.author, jobTitle: PRACTICE.practitioner.title },
          publisher: { "@type": "MedicalBusiness", name: `${BRAND} — Orlando Walters, DPT`, url: SITE_URL },
          mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
          ...(post.image ? { image: absoluteUrl(post.image) } : {}),
        }}
      />
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: "Blog", path: "/blog" }, { name: post.title }], SITE_URL)} />
      <ReadingProgress targetId="article-body" />
      <article>
        <DarkBand>
          <div className="relative mx-auto max-w-[46rem] px-5 pt-10 pb-14 sm:px-8 lg:pt-14 lg:pb-20">
            <DarkBreadcrumbs items={[{ label: "Home", href: "/" }, { label: "Blog", href: "/blog" }, { label: post.category }]} />
            <Reveal instant>
              <span className="mt-8 inline-flex rounded-full border border-white/15 bg-white/[0.06] px-3.5 py-1 text-xs font-semibold tracking-[0.12em] text-white uppercase">
                {post.category}
              </span>
              <h1 className="mt-5 font-display text-[2.125rem] leading-[1.08] font-bold tracking-[-0.025em] text-balance text-white sm:text-[3rem]">
                {post.title}
              </h1>
              {post.subtitle && <p className="mt-5 text-lg leading-relaxed text-blue-100">{post.subtitle}</p>}
            </Reveal>

            <Reveal instant delay={100}>
              <div className="mt-9 flex flex-wrap items-center gap-x-6 gap-y-4 border-t border-white/10 pt-6">
                <div className="flex items-center gap-3.5">
                  <PortraitAvatar />
                  <div className="min-w-0 text-sm leading-tight">
                    <p className="font-bold text-white">{post.author}</p>
                    <p className="mt-0.5 text-blue-100">{PRACTICE.practitioner.title}</p>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-sm text-blue-100 sm:ml-auto">
                  <time dateTime={post.isoDate} className="flex items-center gap-1.5">
                    <CalendarDays size={15} aria-hidden className="text-flame-400" />
                    {post.date}
                  </time>
                  <span className="flex items-center gap-1.5">
                    <Clock size={15} aria-hidden className="text-flame-400" />
                    {post.readingMinutes} min read
                  </span>
                </div>
              </div>
            </Reveal>
          </div>
        </DarkBand>

        {/* Body: a reading column of about 70 characters */}
        <div id="article-body" className="mx-auto max-w-[46rem] px-5 py-14 sm:px-8 sm:py-20">
          {post.image && (
            <div className="relative mb-12 aspect-[16/9] w-full overflow-hidden rounded-[1.75rem] bg-cream-100 shadow-[0_30px_60px_-40px_rgba(8,19,42,0.45)]">
              <Image src={post.image} alt="" fill priority sizes="(min-width: 46rem) 42rem, 100vw" className="object-cover" />
            </div>
          )}
          <ArticleBody blocks={body} />

          <div className="mt-10">
            <Button href="/blog" variant="outline" size="md" pill>
              <ArrowLeft size={16} aria-hidden />
              All articles
            </Button>
          </div>
        </div>
      </article>

      {related.length > 0 && (
        <Section tone="cream">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <Reveal>
              <Headline light="Related" strong="reading" />
            </Reveal>
            <Reveal delay={80}>
              <Button href="/blog" variant="outline" size="md" pill>
                Every article
                <ArrowRight size={16} aria-hidden />
              </Button>
            </Reveal>
          </div>
          <ul className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r, i) => (
              <Reveal as="li" key={r.slug} delay={i * 70}>
                <PostCard post={r} />
              </Reveal>
            ))}
          </ul>
        </Section>
      )}

      <ClosingCta light="Pain that isn't" strong="settling on its own?" />
    </>
  );
}
