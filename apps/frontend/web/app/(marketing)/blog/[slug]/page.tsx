import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Clock,
  ExternalLink,
  FileText,
  Phone,
  CalendarCheck,
} from "lucide-react";
import { Button } from "@owalter/ui/components/Button";
import { Badge } from "@owalter/ui/components/Badge";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Breadcrumbs } from "@owalter/ui/components/Bits";
import { PractitionerPhoto } from "@/components/brand/PractitionerPhoto";
import { POSTS, getPost, relatedPosts } from "@/lib/data/blog";
import { PRACTICE } from "@/lib/data/site";
import { cn } from "@owalter/ui/lib/utils";

const COVER: Record<string, string> = {
  "Concierge Care": "from-flame-500 to-flame-600",
  "Back & Sciatica": "from-blue-500 to-blue-700",
  Knee: "from-violet-500 to-violet-600",
  Neck: "from-mint-500 to-mint-600",
  "Core & Exercise": "from-magenta-500 to-magenta-600",
  Wellness: "from-amber-500 to-amber-600",
};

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

  return (
    <>
      {/* Header */}
      <article>
        <header
          className={cn(
            "relative overflow-hidden bg-gradient-to-br",
            COVER[post.category] ?? "from-flame-500 to-flame-600",
          )}
        >
          <div className="absolute inset-0 bg-grid-faint opacity-15" />
          <div className="relative mx-auto max-w-3xl px-5 py-16 sm:px-8 sm:py-20">
            <Breadcrumbs
              items={[
                { label: "Home", href: "/" },
                { label: "Blog", href: "/blog" },
                { label: post.category },
              ]}
            />
            <span className="mt-5 inline-flex rounded-full bg-white/20 px-3 py-1 text-[0.6875rem] font-bold text-white backdrop-blur">
              {post.category}
            </span>
            <h1 className="mt-4 font-display text-[2rem] leading-[1.1] font-extrabold text-balance text-white sm:text-[2.75rem]">
              {post.title}
            </h1>
            {post.subtitle && (
              <p className="mt-4 text-[1.0625rem] leading-relaxed text-white/85">
                {post.subtitle}
              </p>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-4 border-t border-white/20 pt-6">
              <PractitionerPhoto size="md" className="ring-2 ring-white/30" />
              <div className="min-w-0">
                <p className="text-sm font-bold text-white">{post.author}</p>
                <p className="text-xs text-white/75">
                  {PRACTICE.practitioner.title}
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-white/80 sm:ml-auto">
                <time dateTime={post.isoDate} className="flex items-center gap-1.5">
                  <CalendarDays size={13} />
                  {post.date}
                </time>
                <span className="flex items-center gap-1.5">
                  <Clock size={13} />
                  {post.readingMinutes} min read
                </span>
              </div>
            </div>
          </div>
        </header>

        {/* Body */}
        <div className="mx-auto max-w-3xl px-5 py-14 sm:px-8 sm:py-16">
          {post.body ? (
            <div className="space-y-5">
              {post.body.map((block, i) => {
                if (block.type === "h2")
                  return (
                    <h2
                      key={i}
                      className="mt-10 font-display text-[1.5rem] leading-tight font-extrabold text-balance first:mt-0"
                    >
                      {block.text}
                    </h2>
                  );
                if (block.type === "h3")
                  return (
                    <h3
                      key={i}
                      className="mt-8 font-display text-[1.15rem] leading-snug font-bold"
                    >
                      {block.text}
                    </h3>
                  );
                if (block.type === "quote")
                  return (
                    <blockquote
                      key={i}
                      className="my-8 rounded-2xl border-l-4 border-flame-500 bg-flame-50 p-6 text-[1.0625rem] leading-relaxed font-semibold text-flame-900"
                    >
                      {block.text}
                    </blockquote>
                  );
                return (
                  <p
                    key={i}
                    className="text-[1.0625rem] leading-[1.75] text-ink-600"
                  >
                    {block.text}
                  </p>
                );
              })}
            </div>
          ) : (
            /* No body captured — show the excerpt and send the reader to the
               original article rather than inventing content. */
            <div className="rounded-3xl border border-ink-100 bg-white p-8 shadow-[var(--shadow-soft)]">
              <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-flame-50 text-flame-600">
                <FileText size={21} />
              </span>
              <p className="mt-5 text-[1.0625rem] leading-[1.75] text-ink-600">
                {post.excerpt}
              </p>
              <p className="mt-5 text-sm leading-relaxed text-ink-500">
                The full text of this article is published on Dr. Walters&apos;
                original site. Read it there, then come back for the rest of the
                library.
              </p>
              {post.sourceUrl && (
                <Button href={post.sourceUrl} size="lg" className="mt-6">
                  Read the full article
                  <ExternalLink size={16} />
                </Button>
              )}
            </div>
          )}

          {post.body && post.sourceUrl && (
            <p className="mt-10 border-t border-ink-100 pt-6 text-xs text-ink-400">
              Originally published on{" "}
              <a
                href={post.sourceUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold text-flame-600 underline underline-offset-2"
              >
                orlandowalters.com
              </a>
              .
            </p>
          )}

          {/* In-article CTA */}
          <div className="mt-12 overflow-hidden rounded-3xl bg-gradient-to-br from-blue-600 via-blue-700 to-ink-900 p-8 text-center sm:p-10">
            <h2 className="font-display text-2xl leading-tight font-extrabold text-balance text-white">
              Pain that isn&apos;t settling on its own?
            </h2>
            <p className="mx-auto mt-3 max-w-md text-[0.9375rem] leading-relaxed text-blue-100">
              {PRACTICE.contactPromise}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-3">
              <Button href="/contact" size="lg">
                <CalendarCheck size={17} />
                Book an Appointment
              </Button>
              <Button
                href={PRACTICE.phoneHref}
                variant="outline"
                size="lg"
                className="border-white/25 bg-white/10 text-white hover:border-white/50 hover:bg-white/20 hover:text-white"
              >
                <Phone size={16} />
                {PRACTICE.phone}
              </Button>
            </div>
          </div>

          <div className="mt-10">
            <Button href="/blog" variant="ghost" size="md">
              <ArrowLeft size={16} />
              Back to all articles
            </Button>
          </div>
        </div>
      </article>

      {/* Related */}
      <section className="border-t border-ink-100 bg-cream-100 py-16 sm:py-20">
        <div className="mx-auto max-w-[84rem] px-5 sm:px-8">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <h2 className="font-display text-[1.75rem] font-extrabold">
              Related reading
            </h2>
            <Button href="/blog" variant="outline" size="md">
              All articles
              <ArrowRight size={16} />
            </Button>
          </div>

          <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.slug}
                href={`/blog/${r.slug}`}
                className="group flex flex-col rounded-3xl border border-ink-100 bg-white p-6 transition-all duration-300 hover:-translate-y-1.5 hover:shadow-[var(--shadow-lift)]"
              >
                <Badge tone="flame">{r.category}</Badge>
                <h3 className="mt-3.5 text-[1.0625rem] leading-snug font-bold text-balance group-hover:text-flame-600">
                  {r.title}
                </h3>
                <p className="mt-2.5 line-clamp-2 flex-1 text-[0.8125rem] leading-relaxed text-ink-500">
                  {r.excerpt}
                </p>
                <span className="mt-4 flex items-center gap-1.5 text-[0.6875rem] text-ink-400">
                  <CalendarDays size={12} />
                  {r.date}
                </span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
