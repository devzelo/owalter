"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { Mic, Plus } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import type { AdminEpisodesResponse } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { api } from "@/lib/api";

type Row = AdminEpisodesResponse["episodes"][number];

const day = (iso: string) =>
  new Date(`${iso}T12:00:00Z`).toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });

/**
 * The podcast (plan §7.1): every episode, newest first. The audio stays on
 * rss.com; once an episode is out there, add it here so the website lists it
 * with its notes and player.
 */
export default function PodcastPage() {
  const [rows, setRows] = useState<Row[]>([]);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!api) return;
    api
      .adminEpisodes()
      .then(({ episodes }) => setRows(episodes))
      .catch((err) => {
        if (err instanceof ApiError && err.status === 401) window.location.assign("/login?expired=1");
        else setError(err instanceof ApiError ? err.message : "Something went wrong. Please try again.");
      })
      .finally(() => setLoading(false));
  }, []);

  const shown = rows.filter((r) => r.published).length;

  return (
    <>
      <PageHeading
        title="Podcast"
        subtitle="Episodes of The OW Podcast on the website, newest first. Publish an episode on rss.com, then add it here with its link and show notes."
        action={
          <Button href="/podcast/edit" variant="magenta" size="md">
            <Plus size={16} aria-hidden />
            Add episode
          </Button>
        }
      />

      <Card>
        {!loading && !error && rows.length > 0 && (
          <p className="border-b border-ink-100 px-4 py-3 text-xs text-ink-500 sm:px-5">
            {shown} of {rows.length} on the website.
          </p>
        )}
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading episodes…</p>
        ) : rows.length === 0 ? (
          <EmptyState icon={<Mic size={24} />} title="No episodes yet" body="Add the first with Add episode." />
        ) : (
          <ul className="divide-y divide-ink-100">
            {rows.map((e) => (
              <li key={e.id}>
                <Link href={`/podcast/edit?id=${e.id}`} className="flex flex-wrap items-center gap-x-4 gap-y-1.5 p-4 transition-colors hover:bg-ink-50 sm:p-5">
                  <span className="flex h-11 min-w-[4.5rem] shrink-0 items-center justify-center rounded-full bg-accent-soft px-3 font-display text-xs font-bold text-accent-ink tabular-nums">
                    S{e.season} · E{e.episode}
                  </span>
                  <div className="min-w-[12rem] flex-1">
                    <p className="font-display text-base font-bold text-ink-900">{e.title}</p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {day(e.isoDate)}
                      {e.durationSeconds ? ` · ${Math.max(1, Math.round(e.durationSeconds / 60))} min` : ""} · /podcasts/{e.slug}
                    </p>
                  </div>
                  <Badge tone={e.published ? "mint" : "neutral"} dot>
                    {e.published ? "On the website" : "Hidden"}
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
