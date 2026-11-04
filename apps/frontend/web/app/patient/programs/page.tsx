"use client";

import { useMemo, useState } from "react";
import {
  ClipboardList,
  Heart,
  Play,
  Clock,
  Layers,
  TrendingUp,
  CheckCircle2,
  Award,
  Dumbbell,
  Search,
  Sparkles,
  ArrowRight,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  Progress,
  EmptyState,
} from "@owalter/ui/components/Bits";
import { StatCard } from "@/components/portal/StatCard";
import { AreaChart, ProgressRing } from "@owalter/ui/charts";
import { CATEGORICAL } from "@owalter/ui/charts/palette";
import { useToast } from "@owalter/ui/components/Toast";
import { PROGRAMS, RECOVERY_SERIES, EXERCISES, type Program } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { LivePatientPrograms } from "@/components/portal/LivePatientPrograms";
import { api } from "@/lib/api";

const ACCENT: Record<string, { grad: string; chip: string; ring: string }> = {
  flame: { grad: "bg-flame-550", chip: "bg-flame-50 text-flame-700", ring: "#e8511f" },
  blue: { grad: "bg-blue-600", chip: "bg-blue-50 text-blue-600", ring: "#2b5ba9" },
  magenta: { grad: "bg-magenta-600", chip: "bg-magenta-50 text-magenta-600", ring: "#ce1e86" },
  mint: { grad: "bg-mint-600", chip: "bg-mint-50 text-mint-600", ring: "#16a86a" },
  violet: { grad: "bg-violet-600", chip: "bg-violet-50 text-violet-600", ring: "#7355d6" },
  amber: { grad: "bg-amber-600", chip: "bg-amber-50 text-amber-600", ring: "#e0930a" },
};

const CATEGORIES = ["All", "Rehabilitation", "Wellness Plan", "Mental Wellness"];

export default function ProgramsPage() {
  return api ? <LivePatientPrograms /> : <DemoPrograms />;
}

/** The client-approved prototype, on sample data. */
function DemoPrograms() {
  const { toast } = useToast();
  const [tab, setTab] = useState("all");
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [favorites, setFavorites] = useState(
    PROGRAMS.filter((p) => p.favorite).map((p) => p.id),
  );
  const [detail, setDetail] = useState<Program | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return PROGRAMS.filter((p) => {
      if (tab === "active" && p.progress === 0) return false;
      if (tab === "active" && p.progress === 100) return false;
      if (tab === "completed" && p.progress !== 100) return false;
      if (tab === "favorites" && !favorites.includes(p.id)) return false;
      if (category !== "All" && p.category !== category) return false;
      if (q && !(p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)))
        return false;
      return true;
    });
  }, [tab, category, query, favorites]);

  const active = PROGRAMS.filter((p) => p.progress > 0 && p.progress < 100);
  const completed = PROGRAMS.filter((p) => p.progress === 100);
  const totalExercises = PROGRAMS.reduce((a, p) => a + p.exercises, 0);

  const toggleFav = (id: string, title: string) => {
    setFavorites((f) => {
      const has = f.includes(id);
      toast({
        title: has ? "Removed from favorites" : "Added to favorites",
        body: title,
        tone: has ? "info" : "success",
      });
      return has ? f.filter((x) => x !== id) : [...f, id];
    });
  };

  return (
    <>
      <PageHeading
        title="Programs"
        subtitle="Your wellness plans, exercise library and progress"
        crumbs={[{ label: "Patient", href: "/patient" }, { label: "Programs" }]}
        action={
          <Button href="/patient/exercises" size="md">
            <Dumbbell size={16} />
            Exercise Library
          </Button>
        }
      />

      {/* Summary */}
      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Active programs"
          value={String(active.length)}
          delta="2 assigned by your team"
          trend="flat"
          icon={ClipboardList}
          tone="flame"
        />
        <StatCard
          label="Completed"
          value={String(completed.length)}
          delta="Sleep Reset finished"
          trend="up"
          icon={Award}
          tone="mint"
        />
        <StatCard
          label="Exercises available"
          value={String(totalExercises)}
          delta="Across all programs"
          trend="flat"
          icon={Dumbbell}
          tone="blue"
        />
        <StatCard
          label="Weekly adherence"
          value="92%"
          delta="+4 this week"
          trend="up"
          icon={TrendingUp}
          tone="violet"
        />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_20rem]">
        <div className="min-w-0 space-y-5">
          {/* Filters */}
          <div className="flex flex-wrap items-center gap-3">
            <Tabs
              tabs={[
                { key: "all", label: "All", count: PROGRAMS.length },
                { key: "active", label: "In progress", count: active.length },
                { key: "completed", label: "Completed", count: completed.length },
                { key: "favorites", label: "Favorites", count: favorites.length },
              ]}
              value={tab}
              onChange={setTab}
            />
            <SearchInput
              placeholder="Search programs…"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              wrapClassName="ml-auto w-full sm:w-64"
            />
          </div>

          <div className="flex flex-wrap gap-2">
            {CATEGORIES.map((c) => (
              <button
                key={c}
                onClick={() => setCategory(c)}
                className={cn(
                  "rounded-lg border px-3.5 py-2 text-[0.75rem] font-semibold transition-colors",
                  category === c
                    ? "border-accent bg-accent text-white"
                    : "border-ink-200 bg-white text-ink-600 hover:border-accent-line",
                )}
              >
                {c}
              </button>
            ))}
          </div>

          {/* Cards */}
          {filtered.length === 0 ? (
            <Card>
              <EmptyState
                icon={<ClipboardList size={26} />}
                title="No programs here yet"
                body="Try a different tab or clear the search."
                action={
                  <Button
                    size="md"
                    onClick={() => {
                      setTab("all");
                      setCategory("All");
                      setQuery("");
                    }}
                  >
                    Show all programs
                  </Button>
                }
              />
            </Card>
          ) : (
            <div className="grid gap-4 lg:grid-cols-2">
              {filtered.map((p) => {
                const a = ACCENT[p.accent];
                return (
                  <Card key={p.id} hover className="flex flex-col overflow-hidden">
                    <div className={cn("relative h-24 p-5", a.grad)}>
                      <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-15" />
                      <div className="relative flex items-start justify-between">
                        <Badge className="bg-white/20 text-white ring-white/25">
                          {p.category}
                        </Badge>
                        <button
                          onClick={() => toggleFav(p.id, p.title)}
                          aria-label={
                            favorites.includes(p.id)
                              ? "Remove from favorites"
                              : "Add to favorites"
                          }
                          aria-pressed={favorites.includes(p.id)}
                          className="-mt-2 -mr-2 flex h-10 w-10 items-center justify-center rounded-lg transition-transform hover:scale-110 pointer-coarse:h-11 pointer-coarse:w-11"
                        >
                          <Heart
                            size={18}
                            className={cn(
                              favorites.includes(p.id)
                                ? "fill-white text-white"
                                : "text-white/60",
                            )}
                          />
                        </button>
                      </div>
                      {p.progress === 100 && (
                        <span className="absolute right-5 bottom-3 flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[0.6875rem] font-bold text-mint-600">
                          <CheckCircle2 size={11} />
                          Complete
                        </span>
                      )}
                    </div>

                    <div className="flex flex-1 flex-col p-5">
                      <h2 className="font-display text-[1.0625rem] leading-snug font-bold">
                        {p.title}
                      </h2>
                      <p className="mt-2 line-clamp-2 text-[0.8125rem] leading-relaxed text-ink-500">
                        {p.description}
                      </p>

                      <div className="mt-4 flex flex-wrap gap-x-4 gap-y-2 text-xs text-ink-500">
                        <span className="flex items-center gap-1.5">
                          <Clock size={12} />
                          {p.weeks} weeks
                        </span>
                        <span className="flex items-center gap-1.5">
                          <Layers size={12} />
                          {p.exercises} exercises
                        </span>
                        <span className="flex items-center gap-1.5">
                          <TrendingUp size={12} />
                          {p.sessionsPerWeek}× / week
                        </span>
                      </div>

                      <div className="mt-4 flex items-center gap-2.5">
                        <Avatar name={p.assignedBy} size="xs" />
                        <span className="truncate text-xs text-ink-500">
                          Assigned by{" "}
                          <span className="font-semibold text-ink-700">{p.assignedBy}</span>
                        </span>
                      </div>

                      <div className="mt-4">
                        <div className="mb-1.5 flex items-center justify-between text-xs">
                          <span className="font-semibold text-ink-500">Progress</span>
                          <span className="font-bold text-ink-800">{p.progress}%</span>
                        </div>
                        <Progress
                          value={p.progress}
                          tone={p.accent === "amber" ? "flame" : (p.accent as "flame")}
                        />
                      </div>

                      <div className="mt-5 flex gap-2 border-t border-ink-100 pt-4">
                        <Button
                          variant="outline"
                          size="sm"
                          className="flex-1"
                          onClick={() => setDetail(p)}
                        >
                          Details
                        </Button>
                        <Button
                          href="/patient/exercises"
                          size="sm"
                          className="flex-1"
                          variant={p.progress === 100 ? "soft" : "primary"}
                        >
                          <Play size={13} />
                          {p.progress === 0
                            ? "Start"
                            : p.progress === 100
                              ? "Review"
                              : "Continue"}
                        </Button>
                      </div>
                    </div>
                  </Card>
                );
              })}
            </div>
          )}
        </div>

        {/* Rail */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="This week" icon={<TrendingUp size={16} />} />
            <CardBody className="flex flex-col items-center">
              <ProgressRing value={92} size={124} thickness={11} label="adherence" />
              <p className="mt-4 text-center text-[0.8125rem] leading-relaxed text-ink-500">
                You&apos;ve completed{" "}
                <span className="font-bold text-ink-800">23 of 25</span> assigned
                exercises this week.
              </p>
              <div className="mt-5 grid w-full grid-cols-2 gap-2.5">
                {[
                  { v: "6", l: "Day streak" },
                  { v: "184", l: "Total sessions" },
                ].map((s) => (
                  <div key={s.l} className="rounded-xl bg-ink-50 py-3 text-center">
                    <p className="font-display text-xl font-bold">{s.v}</p>
                    <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                  </div>
                ))}
              </div>
            </CardBody>
          </Card>

          <Card>
            <CardHeader
              title="Recovery trend"
              subtitle="Relative to your uninjured side"
              icon={<TrendingUp size={16} />}
            />
            <CardBody>
              <AreaChart
                labels={RECOVERY_SERIES.labels}
                series={[
                  { name: "Strength", values: RECOVERY_SERIES.strength, color: CATEGORICAL[0] },
                  { name: "Mobility", values: RECOVERY_SERIES.mobility, color: CATEGORICAL[1] },
                ]}
                height={190}
                valueFormat={(v) => `${v}%`}
              />
            </CardBody>
          </Card>

          <Card className="overflow-hidden">
            <div className="bg-violet-600 p-5 text-white">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white/20">
                <Sparkles size={18} />
              </span>
              <h3 className="mt-3.5 font-display text-base font-bold text-white">
                Recommended next
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-violet-100">
                Based on your week-9 assessment, Return to Sprint is the natural follow-on
                once your hop battery clears 90%.
              </p>
              <Button
                variant="outline"
                size="sm"
                className="mt-4 border-white/30 bg-white/10 text-white hover:border-white/60 hover:bg-white/20 hover:text-white"
                onClick={() =>
                  toast({
                    title: "Added to your list",
                    body: "Your therapist will review it at your next session.",
                    tone: "success",
                  })
                }
              >
                Add to my list
                <ArrowRight size={14} />
              </Button>
            </div>
          </Card>
        </div>
      </div>

      {/* Detail modal */}
      <Modal
        open={!!detail}
        onClose={() => setDetail(null)}
        size="lg"
        title={detail?.title}
        subtitle={`${detail?.category} · ${detail?.level} · assigned by ${detail?.assignedBy}`}
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setDetail(null)}>
              Close
            </Button>
            <Button href="/patient/exercises" size="md">
              <Play size={15} />
              Open exercises
            </Button>
          </>
        }
      >
        {detail && (
          <div className="min-w-0 space-y-6">
            <p className="text-sm leading-relaxed text-ink-600">{detail.description}</p>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {[
                { v: `${detail.weeks}`, l: "Weeks" },
                { v: `${detail.sessionsPerWeek}×`, l: "Per week" },
                { v: `${detail.exercises}`, l: "Exercises" },
                { v: `${detail.progress}%`, l: "Complete" },
              ].map((s) => (
                <div key={s.l} className="rounded-2xl bg-ink-50 p-4 text-center">
                  <p className="font-display text-2xl font-bold">{s.v}</p>
                  <p className="mt-0.5 text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                </div>
              ))}
            </div>

            <div>
              <h4 className="text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                Included exercises
              </h4>
              <div className="mt-3 space-y-2">
                {EXERCISES.slice(0, 6).map((e) => (
                  <div
                    key={e.id}
                    className="flex items-center gap-3 rounded-xl border border-ink-100 p-3"
                  >
                    <span
                      className={cn(
                        "flex h-8 w-8 shrink-0 items-center justify-center rounded-lg",
                        e.completed ? "bg-mint-500 text-white" : "bg-ink-100 text-ink-400",
                      )}
                    >
                      <CheckCircle2 size={15} />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-[0.8125rem] font-semibold">{e.name}</p>
                      <p className="text-[0.6875rem] text-ink-500">
                        {e.sets} · {e.duration}
                      </p>
                    </div>
                    <Badge
                      tone={
                        e.difficulty === "Easy"
                          ? "mint"
                          : e.difficulty === "Moderate"
                            ? "amber"
                            : "rose"
                      }
                    >
                      {e.difficulty}
                    </Badge>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl bg-blue-50 p-4">
              <p className="text-[0.8125rem] font-bold text-blue-900">
                {detail.enrolled.toLocaleString()} patients have used this program
              </p>
              <p className="mt-1 text-xs leading-relaxed text-blue-700">
                Median completion is {detail.weeks - 1} weeks. Your therapist can adjust
                the load at any point.
              </p>
            </div>
          </div>
        )}
      </Modal>
    </>
  );
}
