"use client";

import { useState } from "react";
import { Check, Dumbbell, Video } from "lucide-react";
import type { Program } from "@owalter/contracts";
import { EmptyState, PageHeading, Progress } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card, CardBody, CardHeader } from "@owalter/ui/components/Card";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { api } from "@/lib/api";
import { dayLabel, doseLabel, localDay, programWeek, timesLabel, weekProgress } from "@/lib/programs";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

type Tick = { done: boolean; pain: number | null };

/**
 * Today's exercises, live (plan §6.5): every exercise in the patient's
 * active home programs, to tick off for today, with a pain score if they
 * like. Counts are only what they ticked: nothing is estimated.
 */
export function LivePatientExercises() {
  const { toast } = useToast();
  const list = useApi(api?.myPrograms ?? null);
  const today = localDay();
  // Ticks made on this screen, ahead of the next load: key `${programId}:${exerciseId}`.
  const [ticks, setTicks] = useState<Record<string, Tick>>({});
  const [busy, setBusy] = useState<string | null>(null);

  const programs = (list.data?.programs ?? []).filter((p) => p.status === "active");
  const current = programs.filter((p) => programWeek(p, today).inside);
  const upcoming = programs.filter((p) => programWeek(p, today).notYet);

  const tickOf = (p: Program, exerciseId: string): Tick => {
    const local = ticks[`${p.id}:${exerciseId}`];
    if (local) return local;
    const logged = p.logs.find((l) => l.exerciseId === exerciseId && l.day === today);
    return { done: Boolean(logged), pain: logged?.pain ?? null };
  };
  /** The program with this screen's ticks in place of what was loaded for today, so every count agrees. */
  const withTicks = (p: Program): Program => {
    const mine = Object.entries(ticks).filter(([k]) => k.startsWith(`${p.id}:`));
    const changed = new Set(mine.map(([k]) => k.slice(p.id.length + 1)));
    return {
      ...p,
      logs: [
        ...p.logs.filter((l) => !(l.day === today && changed.has(l.exerciseId))),
        ...mine.filter(([, t]) => t.done).map(([k, t]) => ({ exerciseId: k.slice(p.id.length + 1), day: today, pain: t.pain })),
      ],
    };
  };
  const total = current.reduce((n, p) => n + p.items.length, 0);
  const doneToday = current.reduce((n, p) => n + p.items.filter((i) => tickOf(p, i.exercise.id).done).length, 0);

  const save = async (p: Program, exerciseId: string, next: Tick) => {
    if (!api) return;
    const key = `${p.id}:${exerciseId}`;
    const before = tickOf(p, exerciseId);
    setTicks((t) => ({ ...t, [key]: next }));
    setBusy(key);
    try {
      await api.logProgress(p.id, { exerciseId, day: today, done: next.done, ...(next.done ? { pain: next.pain } : {}) });
    } catch (err) {
      setTicks((t) => ({ ...t, [key]: before }));
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(null);
    }
  };

  return (
    <>
      <PageHeading
        lead="Today's"
        title="exercises"
        subtitle={list.data ? (total ? `${dayLabel(today)} · ${doneToday} of ${total} done` : dayLabel(today)) : "From your home programs"}
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Exercises" }]}
        action={
          <Button href="/patient/programs" variant="glass" size="md">
            <Dumbbell size={16} aria-hidden />
            My programs
          </Button>
        }
      />

      {list.error ? (
        <Card>
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        </Card>
      ) : !list.data ? (
        <Card>
          <LoadingState label="Loading today's exercises…" />
        </Card>
      ) : current.length === 0 ? (
        <Card>
          <EmptyState
            icon={<Dumbbell size={26} />}
            title={upcoming.length ? "Your program hasn't started yet" : "No home exercises yet"}
            body={
              upcoming.length
                ? `It starts ${dayLabel(upcoming[0]!.startsOn)}. Its exercises show up here from then.`
                : "When your therapist gives you a home program, its exercises show up here each day."
            }
          />
        </Card>
      ) : (
        <div className="space-y-6">
          {current.map((p) => {
            const week = programWeek(p, today);
            const progress = weekProgress(withTicks(p), today);
            return (
              <Card key={p.id}>
                <CardHeader title={p.title} subtitle={`From ${p.therapist.name} · week ${week.number} of ${p.weeks}`} icon={<Dumbbell size={17} />} />
                <CardBody className="space-y-3">
                  {p.note && <p className="rounded-xl bg-cream-100 px-4 py-3 text-sm leading-relaxed text-ink-700">{p.note}</p>}
                  <ul className="space-y-3">
                    {p.items.map((item) => {
                      const key = `${p.id}:${item.exercise.id}`;
                      const tick = tickOf(p, item.exercise.id);
                      const thisWeek = progress.per.get(item.exercise.id) ?? 0;
                      return (
                        <li key={item.exercise.id} className={cn("rounded-2xl border p-4 transition-colors", tick.done ? "border-mint-200 bg-mint-50/50" : "border-ink-100")}>
                          <div className="flex items-start gap-3.5">
                            <button
                              type="button"
                              aria-pressed={tick.done}
                              aria-label={`${item.exercise.name}: ${tick.done ? "done today" : "not done yet"}`}
                              disabled={busy === key}
                              onClick={() => void save(p, item.exercise.id, { done: !tick.done, pain: tick.pain })}
                              className={cn(
                                "flex h-11 w-11 shrink-0 items-center justify-center rounded-full border-2 transition-colors",
                                tick.done ? "border-mint-500 bg-mint-500 text-white" : "border-ink-300 text-transparent hover:border-accent",
                              )}
                            >
                              <Check size={18} aria-hidden />
                            </button>
                            <div className="min-w-0 flex-1">
                              <p className={cn("font-display text-base font-bold", tick.done && "text-ink-600")}>{item.exercise.name}</p>
                              <p className="mt-0.5 text-xs text-ink-500">
                                {doseLabel(item)} · {timesLabel(item.timesPerWeek)} · {Math.min(thisWeek, item.timesPerWeek)} of {item.timesPerWeek} this week
                              </p>
                              <details className="mt-2 text-sm">
                                <summary className="cursor-pointer font-semibold text-accent-ink">How to do it</summary>
                                <p className="mt-1.5 leading-relaxed text-ink-700">{item.exercise.instructions}</p>
                                {item.exercise.equipment && <p className="mt-1 text-xs text-ink-500">You'll need: {item.exercise.equipment}</p>}
                              </details>
                              {item.exercise.videoUrl && (
                                <a href={item.exercise.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-11 items-center gap-1.5 text-xs font-semibold text-accent-ink underline-offset-4 hover:underline">
                                  <Video size={13} aria-hidden />
                                  Watch how (opens YouTube)
                                </a>
                              )}
                              {tick.done && (
                                <label className="mt-3 flex flex-wrap items-center gap-2 text-xs font-semibold text-ink-700">
                                  Pain during it (optional)
                                  <select
                                    value={tick.pain ?? ""}
                                    onChange={(e) => void save(p, item.exercise.id, { done: true, pain: e.target.value === "" ? null : Number(e.target.value) })}
                                    className="min-h-11 rounded-xl border border-ink-200 bg-white px-3 text-sm font-normal text-ink-900"
                                  >
                                    <option value="">Not saying</option>
                                    {Array.from({ length: 11 }, (_, n) => (
                                      <option key={n} value={n}>
                                        {n} {n === 0 ? "(none)" : n === 10 ? "(worst)" : ""}
                                      </option>
                                    ))}
                                  </select>
                                </label>
                              )}
                            </div>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                  <div className="pt-2">
                    <div className="mb-1.5 flex justify-between text-xs font-semibold text-ink-600">
                      <span>This week</span>
                      <span>
                        {progress.done} of {progress.target}
                      </span>
                    </div>
                    <Progress value={progress.target ? (100 * Math.min(progress.done, progress.target)) / progress.target : 0} />
                  </div>
                </CardBody>
              </Card>
            );
          })}
          <p className="text-center text-xs text-ink-500">If an exercise hurts more than your therapist said to expect, stop and message them.</p>
        </div>
      )}
    </>
  );
}
