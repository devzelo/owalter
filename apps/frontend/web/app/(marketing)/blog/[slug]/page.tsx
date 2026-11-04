import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, CalendarDays, Clock, ExternalLink, FileText } from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { ClosingCta } from "@/components/marketing/ClosingCta";
import { Reveal } from "@/components/marketing/Reveal";
import { Headline, Section } from "@/components/marketing/Section";
import { ReadingProgress } from "@/components/resources/ReadingProgress";
import { DarkBand, DarkBreadcrumbs, PortraitAvatar, PostCard } from "@/components/resources/ResourceParts";
import { POSTS, getPost, relatedPosts } from "@/lib/data/blog";
import { PRACTICE } from "@/lib/data/site";

export function generateStaticParams() {
  return POSTS.map((p) => ({ slug: p.slug }));
}

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) return { title: "Article not found" };
  return {
    title: post.title,
    description: post.excerpt,
    authors: [{ name: post.author }],
    openGraph: {
      title: post.title,
      description: post.excerpt,
      type: "article",
      publishedTime: post.isoDate,
      authors: [post.author],
    },
  };
}

export default async function ArticlePage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const post = getPost(slug);
  if (!post) notFound();

  const related = relatedPosts(slug);
  // The opening paragraph reads a size larger, as a lead.
  const lead = post.body?.findIndex((b) => b.type !== "h2" && b.type !== "h3" && b.type !== "quote") ?? -1;

  return (
    <>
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
          {post.body ? (
            <div className="space-y-6">
              {post.body.map((block, i) => {
                if (block.type === "h2")
                  return (
                    <h2
                      key={i}
                      className="pt-6 font-display text-[1.625rem] leading-tight font-bold tracking-[-0.02em] text-balance text-ink-900 first:pt-0 sm:text-[1.875rem]"
                    >
                      {block.text}
                    </h2>
                  );
                if (block.type === "h3")
                  return (
                    <h3 key={i} className="pt-3 font-display text-[1.25rem] leading-snug font-bold text-ink-900">
                      {block.text}
                    </h3>
                  );
                if (block.type === "quote")
                  return (
                    <blockquote
                      key={i}
                      className="my-10 border-l-2 border-flame-500 pl-6 font-display text-[1.375rem] leading-snug font-light text-ink-900 sm:text-[1.5rem]"
                    >
                      {block.text}
                    </blockquote>
                  );
                return (
                  <p
                    key={i}
                    className={i === lead ? "text-[1.1875rem] leading-[1.75] text-ink-800" : "text-[1.0625rem] leading-[1.8] text-ink-700"}
                  >
                    {block.text}
                  </p>
                );
              })}
            </div>
          ) : (
            /* No body captured: show the excerpt and send the reader to the
               original article rather than inventing content. */
            <div className="rounded-[1.75rem] border border-ink-100 bg-white p-8 shadow-[var(--shadow-soft)] sm:p-10">
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-flame-50 text-flame-600">
                <FileText size={21} aria-hidden />
              </span>
              <p className="mt-5 text-[1.1875rem] leading-[1.75] text-ink-800">{post.excerpt}</p>
              <p className="mt-5 text-[0.9375rem] leading-relaxed text-ink-600">
                The full text of this article is published on Dr. Walters&apos; original site. Read it there, then come
                back for the rest of the library.
              </p>
              {post.sourceUrl && (
                <Button href={post.sourceUrl} size="lg" pill className="mt-7">
                  Read the full article<span className="sr-only"> (opens in a new tab)</span>
                  <ExternalLink size={16} aria-hidden />
                </Button>
              )}
            </div>
          )}

          {post.body && post.sourceUrl && (
            <p className="mt-12 border-t border-ink-100 pt-6 text-sm text-ink-600">
              Originally published on{" "}
              <a
                href={post.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-blue-600 underline underline-offset-2"
              >
                orlandowalters.com<span className="sr-only"> (opens in a new tab)</span>
              </a>
              .
            </p>
          )}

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
