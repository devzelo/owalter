"use client";

import { useMemo, useState } from "react";
import { ArrowRight, Dumbbell, Search, Video } from "lucide-react";
import { EXERCISE_CATEGORIES } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, SearchInput, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { doseLabel } from "@/lib/programs";
import { useApi } from "@/lib/use-api";

/**
 * The practice's exercise library, for therapists (plan §6.5): what home
 * programs are built from. Admins keep it; here it's to look things up.
 */
export function LiveExerciseLibrary() {
  const list = useApi(api?.exercises ?? null);
  const [category, setCategory] = useState("all");
  const [search, setSearch] = useState("");
  const exercises = list.data?.exercises ?? [];
  const shown = useMemo(() => {
    const q = search.trim().toLowerCase();
    return exercises.filter(
      (e) => (category === "all" || e.category === category) && (!q || `${e.name} ${e.bodyArea} ${e.equipment}`.toLowerCase().includes(q)),
    );
  }, [exercises, category, search]);

  return (
    <>
      <PageHeading
        lead="Exercise"
        title="library"
        subtitle="The practice's exercises, kept by its admins. Build a home program from them in Programs."
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Exercises" }]}
        action={
          <Button href="/therapist/programs" variant="magenta" size="md">
            Programs
            <ArrowRight size={16} aria-hidden />
          </Button>
        }
      />

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "all", label: "All", count: exercises.length },
              ...EXERCISE_CATEGORIES.filter((c) => exercises.some((e) => e.category === c)).map((c) => ({
                key: c,
                label: c,
                count: exercises.filter((e) => e.category === c).length,
              })),
            ]}
            value={category}
            onChange={setCategory}
          />
          <SearchInput
            placeholder="Search by name, body area or equipment…"
            aria-label="Search exercises"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapClassName="w-full sm:ml-auto sm:w-72"
          />
        </div>
        {list.error ? (
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        ) : !list.data ? (
          <LoadingState label="Loading the library…" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={exercises.length ? <Search size={24} /> : <Dumbbell size={24} />}
            title={exercises.length ? "No exercises match" : "The library is empty"}
            body={exercises.length ? "Try another category or clear the search." : "The practice's admins add exercises here."}
          />
        ) : (
          <ul className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((e) => (
              <li key={e.id} className="flex flex-col rounded-[1.25rem] border border-ink-100 p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <Badge tone="magenta">{e.category}</Badge>
                  <Badge tone="neutral">{e.difficulty}</Badge>
                </div>
                <h2 className="mt-3 font-display text-base font-bold">{e.name}</h2>
                <p className="mt-0.5 text-xs text-ink-500">
                  {e.bodyArea} · usually {doseLabel(e)}
                  {e.equipment && ` · ${e.equipment}`}
                </p>
                <p className="mt-3 line-clamp-4 text-sm leading-relaxed text-ink-700">{e.instructions}</p>
                {e.videoUrl && (
                  <a href={e.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-auto inline-flex min-h-11 items-center gap-1.5 pt-3 text-xs font-semibold text-accent-ink underline-offset-4 hover:underline">
                    <Video size={13} aria-hidden />
                    Demonstration (opens YouTube)
                  </a>
                )}
              </li>
            ))}
          </ul>
        )}
      </Card>
    </>
  );
}
