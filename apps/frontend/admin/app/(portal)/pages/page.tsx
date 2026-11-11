"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { ChevronRight } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { SITE_PAGES, SITE_PAGE_IDS, type PageText } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { PageHeading } from "@owalter/ui/components/Bits";
import { Card } from "@owalter/ui/components/Card";
import { api } from "@/lib/api";

/**
 * The website's pages (plan §7.1): each one's heading, introduction and the
 * text search engines show, editable here. A page shows its original wording
 * until someone changes it.
 */
export default function PagesPage() {
  const [edits, setEdits] = useState<PageText | null>(api ? null : {});
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!api) return;
    api
      .adminPageText()
      .then(({ pages }) => setEdits(pages))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      });
  }, []);

  return (
    <>
      <PageHeading
        title="Pages"
        subtitle="Each page's heading, introduction and the text search engines show. Changes reach the website within moments; the rest of each page is as built."
      />
      <Card>
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {SITE_PAGE_IDS.map((id) => {
              const changed = Object.keys(edits?.[id] ?? {}).length;
              return (
                <li key={id}>
                  <Link href={`/pages/edit?id=${id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1 p-4 transition-colors hover:bg-ink-50 sm:p-5">
                    <div className="min-w-[10rem] flex-1">
                      <h2 className="font-display text-base font-bold text-ink-900">{SITE_PAGES[id].name}</h2>
                      <p className="mt-0.5 text-xs text-ink-500">orlandowalters.com{SITE_PAGES[id].path}</p>
                    </div>
                    {edits && (changed > 0 ? <Badge tone="magenta">{changed} changed</Badge> : <Badge>As built</Badge>)}
                    <ChevronRight size={16} className="text-ink-400" aria-hidden />
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </Card>
    </>
  );
}
