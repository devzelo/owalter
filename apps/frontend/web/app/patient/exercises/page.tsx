"use client";

import { useMemo, useState } from "react";
import {
  Dumbbell,
  Play,
  Heart,
  CheckCircle2,
  Clock,
  Repeat,
  Flame,
  Filter,
  LayoutGrid,
  List,
  Info,
  RotateCcw,
  Trophy,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  Progress,
  EmptyState,
} from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { BarChart } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import { useToast } from "@owalter/ui/components/Toast";
import { EXERCISES, type Exercise } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { LivePatientExercises } from "@/components/portal/LivePatientExercises";
import { api } from "@/lib/api";

const BODY_PARTS = ["All", "Knee", "Hamstring", "Hip", "Shoulder", "Core", "Calf", "Spine", "Adductors"];
const DIFF_TONE = { Easy: "mint", Moderate: "amber", Hard: "rose" } as const;

const WEEKLY = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  completed: [5, 4, 5, 3, 4, 2, 0],
  assigned: [5, 5, 5, 4, 4, 2, 0],
};

export default function ExercisesPage() {
  return api ? <LivePatientExercises /> : <DemoExercises />;
}

/** The client-approved prototype, on sample data. */
function DemoExercises() {
  const { toast } = useToast();
  const [tab, setTab] = useState("today");
  const [part, setPart] = useState("All");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [done, setDone] = useState(EXERCISES.filter((e) => e.completed).map((e) => e.id));
  const [favs, setFavs] = useState(EXERCISES.filter((e) => e.favorite).map((e) => e.id));
  const [detail, setDetail] = useState<Exercise | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (tab === "completed" && !done.includes(e.id)) return false;
      if (tab === "pending" && done.includes(e.id)) return false;
      if (tab === "favorites" && !favs.includes(e.id)) return false;
      if (part !== "All" && e.bodyPart !== part) return false;
      if (q && !(e.name.toLowerCase().includes(q) || e.category.toLowerCase().includes(q)))
        return false;
      return true;
    });
  }, [tab, part, query, done, favs]);

  const toggleDone = (e: Exercise) => {
    setDone((d) => {
      const has = d.includes(e.id);
      toast({
        title: has ? "Marked as not done" : "Nice work",
        body: has ? e.name : `${e.name} logged — your therapist can see it.`,
        tone: has ? "info" : "success",
      });
      return has ? d.filter((x) => x !== e.id) : [...d, e.id];
    });
  };

  const toggleFav = (id: string) =>
    setFavs((f) => (f.includes(id) ? f.filter((x) => x !== id) : [...f, id]));

  const pct = Math.round((done.length / EXERCISES.length) * 100);

  return (
    <>
      <PageHeading
        title="Exercises"
        subtitle="Your assigned library — tick each one off as you go"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Exercises" }]}
        action={
          <>
            <Button
              variant="glass"
              size="md"
              onClick={() => {
                setDone([]);
                toast({ title: "Day reset", body: "All exercises marked as pending.", tone: "info" });
              }}
            >
              <RotateCcw size={16} />
              Reset day
            </Button>
            <Button href="/patient/programs" size="md">
              <Dumbbell size={16} />
              My Programs
            </Button>
          </>
        }
      />

      {/* Summary */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Completed today"
          value={`${done.length} / ${EXERCISES.length}`}
          delta={`${pct}% of today's plan`}
          trend={pct >= 70 ? "up" : "flat"}
          icon={CheckCircle2}
          tone="mint"
        />
        <StatCard
          label="Active minutes"
          value="42"
          delta="+8 vs. yesterday"
          trend="up"
          icon={Clock}
          tone="flame"
        />
        <StatCard
          label="Current streak"
          value="6 days"
          delta="Personal best is 11"
          trend="flat"
          icon={Flame}
          tone="amber"
        />
        <StatCard
          label="Total sessions"
          value="184"
          delta="Since November"
          trend="up"
          icon={Trophy}
          tone="violet"
        />
      </div>

      {/* Today's progress bar */}
      <Card className="mb-6">
        <CardBody className="flex flex-wrap items-center gap-6">
          <div className="min-w-0 flex-1">
            <div className="flex items-baseline justify-between">
              <h2 className="text-sm font-bold">Today&apos;s progress</h2>
              <span className="font-display text-lg font-bold text-accent-ink">
                {pct}%
              </span>
            </div>
            <Progress value={pct} className="mt-2.5" />
            <p className="mt-2 text-xs text-ink-500">
              {EXERCISES.length - done.length} exercise
              {EXERCISES.length - done.length === 1 ? "" : "s"} still to go — about{" "}
              {(EXERCISES.length - done.length) * 4} minutes.
            </p>
          </div>
          <Button
            size="md"
            onClick={() => {
              setDone(EXERCISES.map((e) => e.id));
              toast({
                title: "Day complete",
                body: "All exercises logged. Your streak is now 7 days.",
                tone: "success",
              });
            }}
          >
            <CheckCircle2 size={16} />
            Mark all complete
          </Button>
        </CardBody>
      </Card>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-5">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              tabs={[
                { key: "today", label: "All", count: EXERCISES.length },
                { key: "pending", label: "Pending", count: EXERCISES.length - done.length },
                { key: "completed", label: "Done", count: done.length },
                { key: "favorites", label: "Favorites", count: favs.length },
              ]}
              value={tab}
              onChange={setTab}
            />
            <div className="ml-auto flex items-center gap-2.5">
              <SearchInput
                placeholder="Search exercises…"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                wrapClassName="w-full sm:w-56"
              />
              <div className="flex rounded-xl border border-ink-200 bg-white p-1">
                {(
                  [
                    { k: "grid", icon: LayoutGrid },
                    { k: "list", icon: List },
                  ] as const
                ).map((v) => (
                  <button
                    key={v.k}
                    onClick={() => setLayout(v.k)}
                    aria-label={`${v.k} view`}
                    aria-pressed={layout === v.k}
                    className={cn(
                      "flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg transition-colors",
                      layout === v.k
                        ? "bg-ink-900 text-white"
                        : "text-ink-400 hover:text-ink-700",
                    )}
                  >
                    <v.icon size={15} />
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
              <Filter size={12} />
              Body part
            </span>
            {BODY_PARTS.map((b) => (
              <button
                key={b}
                onClick={() => setPart(b)}
                className={cn(
                  "rounded-lg border px-3 py-1.5 pointer-coarse:min-h-11 text-[0.75rem] font-semibold transition-colors",
                  part === b
                    ? "border-accent bg-accent text-white"
                    : "border-ink-200 bg-white text-ink-600 hover:border-accent-line",
                )}
              >
                {b}
              </button>
            ))}
          </div>

          {/* Results */}
          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={<Dumbbell size={26} />}
                title="No exercises match"
                body="Try another body part or clear the search."
                action={
                  <Button
                    size="md"
                    onClick={() => {
                      setTab("today");
                      setPart("All");
                      setQuery("");
                    }}
                  >
                    Show everything
                  </Button>
                }
              />
            </Card>
          ) : layout === "grid" ? (
            <div className="grid gap-4 sm:grid-cols-2">
              {filtered.map((e) => {
                const isDone = done.includes(e.id);
                return (
                  <Card key={e.id} hover className="flex flex-col overflow-hidden">
                    {/* Demo thumbnail. The favorite toggle is a sibling of the
                        preview button, not a child — a button inside a button
                        is invalid HTML and broke hydration here. */}
                    <div className="relative">
                      <button
                        onClick={() => setDetail(e)}
                        aria-label={`Preview ${e.name}`}
                        className="group relative flex h-32 w-full items-center justify-center bg-gradient-to-br from-ink-100 to-ink-200"
                      >
                        <Dumbbell size={44} strokeWidth={1.2} className="text-ink-300" />
                        <span className="absolute inset-0 flex items-center justify-center bg-ink-900/0 transition-colors group-hover:bg-ink-900/40 group-focus-visible:bg-ink-900/40">
                          <span className="flex h-12 w-12 scale-90 items-center justify-center rounded-full bg-white text-accent-ink opacity-0 shadow-lg transition-all group-hover:scale-100 group-hover:opacity-100 group-focus-visible:scale-100 group-focus-visible:opacity-100">
                            <Play size={19} className="ml-0.5 fill-current" />
                          </span>
                        </span>
                        <span className="absolute top-3 left-3">
                          <Badge tone={DIFF_TONE[e.difficulty]}>{e.difficulty}</Badge>
                        </span>
                      </button>
                      <button
                        onClick={() => toggleFav(e.id)}
                        aria-label={`Favorite ${e.name}`}
                        aria-pressed={favs.includes(e.id)}
                        className="absolute top-2 right-2 flex h-9 w-9 items-center justify-center rounded-lg bg-white/85 transition-transform hover:scale-110 pointer-coarse:h-11 pointer-coarse:w-11"
                      >
                        <Heart
                          size={15}
                          className={cn(
                            favs.includes(e.id)
                              ? "fill-accent text-accent"
                              : "text-ink-400",
                          )}
                        />
                      </button>
                    </div>

                    <div className="flex flex-1 flex-col p-4">
                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={cn(
                            "text-[0.9375rem] leading-snug font-bold",
                            isDone && "text-ink-400 line-through",
                          )}
                        >
                          {e.name}
                        </h3>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">
                        {e.category} · {e.bodyPart}
                      </p>

                      <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-ink-500">
                        <span className="flex items-center gap-1.5">
                          <Repeat size={12} />
                          {e.sets}
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Clock size={12} />
                          {e.duration}
                        </span>
                      </div>

                      <div className="mt-auto flex gap-2 pt-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => setDetail(e)}
                        >
                          <Info size={13} />
                          How to
                        </Button>
                        <Button
                          size="sm"
                          variant={isDone ? "soft" : "primary"}
                          className="flex-1"
                          onClick={() => toggleDone(e)}
                        >
                          <CheckCircle2 size={13} />
                          {isDone ? "Done" : "Mark done"}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          ) : (
            <Card>
              <Table head={["Exercise", "Target", "Sets", "Duration", "Level", ""]}>
                {filtered.map((e) => {
                  const isDone = done.includes(e.id);
                  return (
                    <Tr key={e.id}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <button
                            onClick={() => toggleDone(e)}
                            aria-label={isDone ? "Mark as pending" : "Mark as done"}
                            className={cn(
                              "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg transition-colors",
                              isDone
                                ? "bg-mint-500 text-white"
                                : "border-2 border-ink-200 text-transparent hover:border-accent",
                            )}
                          >
                            <CheckCircle2 size={15} />
                          </button>
                          <div className="min-w-0">
                            <p
                              className={cn(
                                "truncate font-semibold text-ink-900",
                                isDone && "text-ink-400 line-through",
                              )}
                            >
                              {e.name}
                            </p>
                            <p className="truncate text-xs text-ink-400">{e.category}</p>
                          </div>
                        </div>
                      </Td>
                      <Td>{e.bodyPart}</Td>
                      <Td className="font-semibold text-ink-800">{e.sets}</Td>
                      <Td>{e.duration}</Td>
                      <Td>
                        <Badge tone={DIFF_TONE[e.difficulty]}>{e.difficulty}</Badge>
                      </Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setDetail(e)}>
                          View
                        </Button>
                      </Td>
                    </Tr>
                  );
                })}
              </Table>
            </Card>
          )}
        </div>

        {/* Rail */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader
              title="This week"
              subtitle="Exercises completed vs. assigned"
              icon={<Dumbbell size={16} />}
            />
            <CardBody>
              <BarChart
                labels={WEEKLY.labels}
                series={[
                  { name: "Completed", values: WEEKLY.completed, color: CATEGORICAL[0] },
                  { name: "Assigned", values: WEEKLY.assigned, color: CATEGORICAL[3] },
                ]}
                height={200}
              />
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Form tips" icon={<Info size={16} />} />
            <CardBody className="space-y-3.5">
              {[
                "Stop the set if you feel sharp pain — stiffness is fine, sharp is not.",
                "Film yourself once a week and send it through; drift is easier to see than feel.",
                "Quality beats reps. Eight clean repetitions beat twelve sloppy ones.",
              ].map((t) => (
                <div key={t} className="flex gap-2.5">
                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-accent" />
                  <p className="text-[0.8125rem] leading-relaxed text-ink-600">{t}</p>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* Exercise detail */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        title={detail?.name}
        subtitle={`${detail?.category} · ${detail?.bodyPart} · ${detail?.difficulty}`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDetail(null)}>
              Close
            </Button>
            <Button
              size="md"
              onClick={() => {
                if (detail) toggleDone(detail);
                setDetail(null);
              }}
            >
              <CheckCircle2 size={15} />
              {detail && done.includes(detail.id) ? "Mark as pending" : "Mark complete"}
            </Button>
          </>
        }
      >
        {detail && (
          <div className="min-w-0 space-y-5">
            <div className="flex aspect-video items-center justify-center rounded-2xl bg-gradient-to-br from-ink-100 to-ink-200">
              <span className="flex h-16 w-16 items-center justify-center rounded-full bg-white text-accent-ink shadow-lg">
                <Play size={24} className="ml-1 fill-current" />
              </span>
            </div>

            <div className="grid grid-cols-3 gap-3">
              {[
                { v: detail.sets, l: "Sets & reps" },
                { v: detail.duration, l: "Duration" },
                { v: detail.equipment, l: "Equipment" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl bg-ink-50 p-3.5 text-center">
                  <p className="font-display text-sm font-bold">{s.v}</p>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                How to do it
              </h4>
              <p className="mt-2 text-sm leading-relaxed text-ink-600">
                {detail.instructions}
              </p>
            </div>

            <div className="rounded-2xl border border-amber-100 bg-amber-50 p-4">
              <p className="text-[0.8125rem] font-bold text-amber-900">When to stop</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Stop and message your therapist if you get sharp pain, swelling that
                lasts more than 24 hours, or the joint gives way.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
