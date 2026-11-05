"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { FileText, Plus } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { AdminArticlesResponse } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { api } from "@/lib/api";

type Row = AdminArticlesResponse["articles"][number];

const day = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-US", { month: "short", day: "numeric", year: "numeric", hour: "numeric", minute: "2-digit" });
const STATUS = { draft: { label: "Draft", tone: "neutral" }, scheduled: { label: "Scheduled", tone: "amber" }, published: { label: "Published", tone: "mint" } } as const;

/**
 * The blog (plan §7.1): every article, with what's on the site and what
 * isn't. Publishing changes the public site within moments, no developer
 * or redeploy needed (§7.3).
 */
export default function BlogPage() {
  const [view, setView] = useState<Row["status"]>("published");
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!api) return;
    try {
      setRows((await api.adminArticles()).articles);
      setError(null);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) {
        window.location.assign("/login?expired=1");
        return;
      }
      setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const count = (s: Row["status"]) => rows.filter((r) => r.status === s).length;
  const shown = rows.filter((r) => r.status === view);

  return (
    <>
      <PageHeading
        title="Blog"
        subtitle="Write, schedule and publish articles. Changes reach the website within moments, with no developer needed."
        action={
          <Button href="/blog/edit" variant="magenta" size="md">
            <Plus size={16} aria-hidden />
            New article
          </Button>
        }
      />

      <Card>
        <div className="border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "published", label: "Published", count: count("published") },
              { key: "scheduled", label: "Scheduled", count: count("scheduled") },
              { key: "draft", label: "Drafts", count: count("draft") },
            ]}
            value={view}
            onChange={(k) => setView(k as Row["status"])}
          />
        </div>
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading articles…</p>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<FileText size={24} />}
            title={view === "draft" ? "No drafts" : view === "scheduled" ? "Nothing scheduled" : "Nothing published yet"}
            body={view === "scheduled" ? "Articles you set to publish on a later date wait here." : "Start one with New article."}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {shown.map((a) => (
              <li key={a.id}>
                <Link href={`/blog/edit?id=${a.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 p-4 transition-colors hover:bg-ink-50 sm:p-5">
                  <div className="min-w-[14rem] flex-1">
                    <p className="font-display text-base font-bold text-ink-900">{a.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {a.category} · {a.readingMinutes} min read · /blog/{a.slug}
                    </p>
                  </div>
                  <span className="text-xs text-ink-600">
                    {a.status === "draft" ? `Edited ${day(a.updatedAt)}` : a.status === "scheduled" ? `Goes live ${when(a.publishAt!)}` : `Live since ${day(a.publishAt!)}`}
                  </span>
                  <Badge tone={STATUS[a.status].tone} dot>
                    {STATUS[a.status].label}
                  </Badge>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
