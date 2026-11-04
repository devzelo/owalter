"use client";

import { useState } from "react";
import { ArrowRight, ClipboardList, Video } from "lucide-react";
import { StatusBadge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Progress, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { dayLabel, doseLabel, lastPain, programWeek, timesLabel, weekProgress } from "@/lib/programs";
import { useApi } from "@/lib/use-api";

/**
 * A patient's home programs, live (plan §6.5): what their therapist set,
 * how this week is going (only what they ticked) and the last pain score
 * they gave. Ticking happens on Today's exercises.
 */
export function LivePatientPrograms() {
  const list = useApi(api?.myPrograms ?? null);
  const [tab, setTab] = useState("active");
  const programs = list.data?.programs ?? [];
  const shown = programs.filter((p) => (tab === "active" ? p.status === "active" : p.status !== "active"));

  return (
    <>
      <PageHeading
        title="Programs"
        subtitle="Home programs from your therapist. Tick exercises off on Today's exercises."
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Programs" }]}
        action={
          <Button href="/patient/exercises" size="md">
            Today's exercises
            <ArrowRight size={16} aria-hidden />
          </Button>
        }
      />

      <Tabs
        variant="underline"
        className="mb-6"
        tabs={[
          { key: "active", label: "Active", count: programs.filter((p) => p.status === "active").length },
          { key: "ended", label: "Ended", count: programs.filter((p) => p.status !== "active").length },
        ]}
        value={tab}
        onChange={setTab}
      />

      {list.error ? (
        <Card>
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        </Card>
      ) : !list.data ? (
        <Card>
          <LoadingState label="Loading your programs…" />
        </Card>
      ) : shown.length === 0 ? (
        <Card>
          <EmptyState
            icon={<ClipboardList size={26} />}
            title={tab === "active" ? "No home program yet" : "Nothing ended yet"}
            body={tab === "active" ? "When your therapist gives you exercises to do at home, the program shows up here." : "Programs your therapist marks finished show up here."}
          />
        </Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-2">
          {shown.map((p) => {
            const week = programWeek(p);
            const progress = weekProgress(p);
            const pain = lastPain(p);
            return (
              <Card key={p.id}>
                <CardHeader
                  title={p.title}
                  subtitle={`From ${p.therapist.name} · starts ${dayLabel(p.startsOn)} · ${p.weeks} week${p.weeks === 1 ? "" : "s"}`}
                  icon={<ClipboardList size={17} />}
                  action={p.status === "active" ? undefined : <StatusBadge status={p.status} />}
                />
                <CardBody className="space-y-4">
                  {p.note && <p className="rounded-xl bg-cream-100 px-4 py-3 text-sm leading-relaxed text-ink-700">{p.note}</p>}
                  {p.status === "active" && (
                    <div>
                      <div className="mb-1.5 flex justify-between text-xs font-semibold text-ink-600">
                        <span>{week.notYet ? `Starts ${dayLabel(p.startsOn)}` : week.over ? "All weeks done" : `Week ${week.number} of ${p.weeks}`}</span>
                        {week.inside && (
                          <span>
                            {progress.done} of {progress.target} this week
                          </span>
                        )}
                      </div>
                      <Progress value={week.inside && progress.target ? (100 * progress.done) / progress.target : 0} />
                      {pain && (
                        <p className="mt-2 text-xs text-ink-500">
                          Last pain you noted: {pain.pain} out of 10, {dayLabel(pain.day)}
                        </p>
                      )}
                    </div>
                  )}
                  <ul className="divide-y divide-ink-100 rounded-2xl border border-ink-100">
                    {p.items.map((i) => (
                      <li key={i.exercise.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-ink-900">{i.exercise.name}</p>
                          <p className="text-xs text-ink-500">
                            {doseLabel(i)} · {timesLabel(i.timesPerWeek)} · {i.exercise.bodyArea}
                          </p>
                        </div>
                        {i.exercise.videoUrl && (
                          <a
                            href={i.exercise.videoUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Watch how to do ${i.exercise.name} (opens YouTube)`}
                            className="inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-accent-ink underline-offset-4 hover:underline"
                          >
                            <Video size={13} aria-hidden />
                            Video
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </CardBody>
              </Card>
            );
          })}
        </div>
      )}
    </>
  );
}
