import type { Metadata } from "next";
import { FileText, Mail, Phone } from "lucide-react";
import { PageHero } from "@/components/marketing/PageHero";
import { ArticleBody } from "@/components/resources/ArticleBody";
import { isPublished, type LegalDoc } from "@/lib/data/legal";
import { telHref } from "@owalter/contracts";
import { getPractice } from "@/lib/content/practice";

/** Until the practice's text is in, the page stays out of search results. */
export function legalMetadata(doc: LegalDoc): Metadata {
  return {
    alternates: { canonical: doc.path },
    title: doc.title,
    description: doc.description,
    ...(isPublished(doc) ? {} : { robots: { index: false, follow: true } }),
  };
}

const effective = (date: string) =>
  new Date(`${date}T00:00`).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric" });

/** One legal document in a reading column, or an honest note that it's on its way. */
export async function LegalPage({ doc }: { doc: LegalDoc }) {
  const practice = await getPractice();
  return (
    <>
      <PageHero label={doc.title} title={doc.title} body={doc.description} />
      <div className="mx-auto max-w-[46rem] px-5 py-14 sm:px-8 sm:py-20">
        {isPublished(doc) ? (
          <>
            {doc.updated && <p className="mb-8 text-sm font-semibold text-ink-600">Effective {effective(doc.updated)}</p>}
            <ArticleBody blocks={doc.blocks} />
          </>
        ) : (
          <div className="rounded-[1.75rem] border border-ink-100 bg-white p-7 shadow-[var(--shadow-soft)] sm:p-9">
            <span className="flex h-12 w-12 items-center justify-center rounded-full bg-blue-50 text-blue-700">
              <FileText size={22} aria-hidden />
            </span>
            <h2 className="mt-5 font-display text-2xl font-bold text-ink-900">This document is being finalized</h2>
            <p className="mt-3 text-[0.9375rem] leading-relaxed text-ink-600">
              The practice is preparing its {doc.title.toLowerCase()}, and it will be published on this page. Until
              then, you can ask the practice for a copy or ask any question about it.
            </p>
            <ul className="mt-6 space-y-3 text-[0.9375rem]">
              <li>
                <a href={`mailto:${practice.email}`} className="inline-flex items-center gap-2.5 font-semibold text-blue-700 hover:underline">
                  <Mail size={17} aria-hidden />
                  {practice.email}
                </a>
              </li>
              <li>
                <a href={telHref(practice.phone)} className="inline-flex items-center gap-2.5 font-semibold text-blue-700 hover:underline">
                  <Phone size={17} aria-hidden />
                  {practice.phone}
                </a>
              </li>
            </ul>
          </div>
        )}
      </div>
    </>
  );
}
