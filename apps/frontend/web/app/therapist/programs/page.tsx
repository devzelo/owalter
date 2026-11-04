"use client";

import { useMemo, useState } from "react";
import {
  ClipboardList,
  Plus,
  Users,
  Layers,
  Copy,
  Edit3,
  Send,
  MoreVertical,
  TrendingUp,
  Search,
  CheckCircle2,
  Archive,
} from "lucide-react";
import { Card } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Avatar, AvatarStack } from "@owalter/ui/components/Avatar";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  Tabs,
  SearchInput,
  Progress,
  EmptyState,
  Dropdown,
  MenuItem,
  MenuDivider,
} from "@owalter/ui/components/Bits";
import { StatCard } from "@/components/portal/StatCard";
import { TextInput, SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { PROGRAMS, EXERCISES, type Program } from "@/lib/data/clinical";
import { PATIENTS } from "@/lib/data/people";
import { cn } from "@owalter/ui/lib/utils";
import { LiveTherapistPrograms } from "@/components/portal/LiveTherapistPrograms";
import { api } from "@/lib/api";

const ACCENT: Record<string, string> = {
  flame: "bg-flame-550",
  blue: "bg-blue-600",
  magenta: "bg-magenta-600",
  mint: "bg-mint-600",
  violet: "bg-violet-600",
  amber: "bg-amber-600",
};

/** How many patients are currently on each template. */
const ASSIGNED: Record<string, string[]> = {
  "pr-knee": ["Jordan Meyer", "Eli Fischer", "Grace Mabaso"],
  "pr-spine": ["Amelia Santos", "Omar Haddad"],
  "pr-calm": ["Jordan Meyer"],
  "pr-shoulder": ["Tunde Bakare", "Omar Haddad", "Nadia Khoury", "Sofia Lindqvist"],
  "pr-sleep": ["Amelia Santos"],
  "pr-mobility": ["Nadia Khoury", "Grace Mabaso"],
};

export default function TherapistProgramsPage() {
  return api ? <LiveTherapistPrograms /> : <DemoPrograms />;
}

/** The client-approved prototype, on sample data. */
function DemoPrograms() {
  const { toast } = useToast();
  const [tab, setTab] = useState("all");
  const [query, setQuery] = useState("");
  const [building, setBuilding] = useState(false);
  const [assigning, setAssigning] = useState<Program | null>(null);
  const [archived, setArchived] = useState<string[]>([]);

  const live = PROGRAMS.filter((p) => !archived.includes(p.id));

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return live.filter((p) => {
      if (tab === "rehab" && p.category !== "Rehabilitation") return false;
      if (tab === "wellness" && p.category === "Rehabilitation") return false;
      if (q && !(p.title.toLowerCase().includes(q) || p.description.toLowerCase().includes(q)))
        return false;
      return true;
    });
  }, [tab, query, live]);

  const totalAssigned = Object.values(ASSIGNED).flat().length;

  return (
    <>
      <PageHeading
        title="Program Management"
        subtitle="Build a template once, assign it to as many patients as you need"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Programs" }]}
        action={
          <>
            <Button href="/therapist/exercises" variant="glass" size="md">
              <Layers size={16} />
              Exercise Library
            </Button>
            <Button variant="magenta" size="md" onClick={() => setBuilding(true)}>
              <Plus size={16} />
              New program
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Templates" value={String(live.length)} delta="2 built this month" trend="up" icon={ClipboardList} tone="magenta" />
        <StatCard label="Active assignments" value={String(totalAssigned)} delta="Across 8 patients" trend="up" icon={Users} tone="blue" />
        <StatCard label="Avg. adherence" value="85%" delta="+3 vs. last month" trend="up" icon={TrendingUp} tone="mint" />
        <StatCard label="Exercises in library" value={String(EXERCISES.length * 8)} delta="12 added recently" trend="up" icon={Layers} tone="violet" />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "all", label: "All templates", count: live.length },
              { key: "rehab", label: "Rehabilitation", count: live.filter((p) => p.category === "Rehabilitation").length },
              { key: "wellness", label: "Wellness", count: live.filter((p) => p.category !== "Rehabilitation").length },
            ]}
            value={tab}
            onChange={setTab}
          />
          <SearchInput
            placeholder="Search templates…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            wrapClassName="ml-auto w-full sm:w-64"
          />
        </div>

        {filtered.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title="No templates match"
            body="Try a different tab or clear the search."
            action={
              <Button variant="magenta" size="md" onClick={() => setBuilding(true)}>
                <Plus size={15} />
                Build a new one
              </Button>
            }
          />
        ) : (
          <div className="grid gap-4 p-4 lg:grid-cols-2">
            {filtered.map((p) => {
              const patients = ASSIGNED[p.id] ?? [];
              return (
                <div
                  key={p.id}
                  className="group flex flex-col overflow-hidden rounded-2xl border border-ink-100 transition-all duration-300 hover:-translate-y-1 hover:border-magenta-200 hover:shadow-[var(--shadow-lift)]"
                >
                  <div className={cn("relative h-20 p-4", ACCENT[p.accent])}>
                    <div className="pointer-events-none absolute inset-0 bg-grid-faint opacity-15" />
                    <div className="relative flex items-start justify-between">
                      <Badge className="bg-white/20 text-white ring-white/25">
                        {p.category}
                      </Badge>
                      <Dropdown
                        trigger={
                          <button
                            aria-label="Template actions"
                            aria-haspopup="menu"
                            className="-my-1.5 -mr-1.5 flex h-9 w-9 items-center justify-center rounded-lg text-white/80 pointer-coarse:h-11 pointer-coarse:w-11 transition-colors hover:bg-white/20 hover:text-white"
                          >
                            <MoreVertical size={16} />
                          </button>
                        }
                      >
                        {(close) => (
                          <>
                            <MenuItem icon={<Send size={15} />} onClick={() => { setAssigning(p); close(); }}>
                              Assign to patients
                            </MenuItem>
                            <MenuItem icon={<Edit3 size={15} />} onClick={() => { close(); setBuilding(true); }}>
                              Edit template
                            </MenuItem>
                            <MenuItem
                              icon={<Copy size={15} />}
                              onClick={() => { close(); toast({ title: "Template duplicated", body: `${p.title} (copy)`, tone: "success" }); }}
                            >
                              Duplicate
                            </MenuItem>
                            <MenuDivider />
                            <MenuItem
                              icon={<Archive size={15} />}
                              tone="danger"
                              onClick={() => {
                                setArchived((a) => [...a, p.id]);
                                close();
                                toast({ title: "Template archived", body: p.title, tone: "info" });
                              }}
                            >
                              Archive
                            </MenuItem>
                          </>
                        )}
                      </Dropdown>
                    </div>
                  </div>

                  <div className="flex flex-1 flex-col p-5">
                    <h2 className="font-display text-[1.0625rem] leading-snug font-bold">
                      {p.title}
                    </h2>
                    <p className="mt-2 line-clamp-2 text-[0.8125rem] leading-relaxed text-ink-500">
                      {p.description}
                    </p>

                    <div className="mt-4 grid grid-cols-4 gap-2">
                      {[
                        { v: `${p.weeks}w`, l: "Length" },
                        { v: `${p.sessionsPerWeek}×`, l: "Weekly" },
                        { v: `${p.exercises}`, l: "Moves" },
                        { v: p.level.slice(0, 3), l: "Level" },
                      ].map((s) => (
                        <div key={s.l} className="rounded-lg bg-ink-50 py-2 text-center">
                          <p className="font-display text-[0.8125rem] font-bold">{s.v}</p>
                          <p className="text-[0.6875rem] font-semibold text-ink-400">{s.l}</p>
                        </div>
                      ))}
                    </div>

                    <div className="mt-4 flex items-center justify-between gap-3">
                      <div className="flex items-center gap-2.5">
                        {patients.length > 0 ? (
                          <>
                            <AvatarStack names={patients} max={3} size="xs" />
                            <span className="text-xs text-ink-500">
                              {patients.length} assigned
                            </span>
                          </>
                        ) : (
                          <span className="text-xs text-ink-400">Not yet assigned</span>
                        )}
                      </div>
                      <span className="text-[0.6875rem] text-ink-400">
                        {p.enrolled.toLocaleString()} platform-wide
                      </span>
                    </div>

                    <div className="mt-4">
                      <div className="mb-1.5 flex justify-between text-xs">
                        <span className="text-ink-500">Cohort adherence</span>
                        <span className="font-bold text-ink-800">
                          {Math.max(62, p.progress || 74)}%
                        </span>
                      </div>
                      <Progress value={Math.max(62, p.progress || 74)} tone="magenta" size="sm" />
                    </div>

                    <div className="mt-auto flex gap-2 border-t border-ink-100 pt-4">
                      <Button
                        variant="outline"
                        size="sm"
                        className="flex-1"
                        onClick={() => setBuilding(true)}
                      >
                        <Edit3 size={13} />
                        Edit
                      </Button>
                      <Button
                        variant="magenta"
                        size="sm"
                        className="flex-1"
                        onClick={() => setAssigning(p)}
                      >
                        <Send size={13} />
                        Assign
                      </Button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </Card>

      {/* ------------------------------ Builder ------------------------------ */}
      <Modal
        open={building}
        onClose={() => setBuilding(false)}
        size="lg"
        title="Program builder"
        subtitle="Set the shape once — you can tailor loads per patient after assigning"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setBuilding(false)}>
              Cancel
            </Button>
            <Button
              variant="magenta"
              size="md"
              onClick={() => {
                setBuilding(false);
                toast({
                  title: "Template saved",
                  body: "Ready to assign to patients.",
                  tone: "success",
                });
              }}
            >
              Save template
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <TextInput label="Program name" placeholder="e.g. Return to Sprint — Phase 1" />
          <TextArea
            label="Description"
            rows={3}
            placeholder="What this program is for, and what it deliberately does not cover."
          />
          <div className="grid gap-4 sm:grid-cols-3">
            <SelectInput label="Category">
              <option>Rehabilitation</option>
              <option>Wellness Plan</option>
              <option>Mental Wellness</option>
            </SelectInput>
            <SelectInput label="Level">
              <option>Beginner</option>
              <option>Intermediate</option>
              <option>Advanced</option>
            </SelectInput>
            <TextInput label="Length (weeks)" type="number" defaultValue="8" className="no-spin" />
          </div>

          <div>
            <p className="mb-2.5 text-[0.8125rem] font-semibold text-ink-700">
              Exercises in this program
            </p>
            <div className="scroll-slim max-h-64 space-y-2 overflow-y-auto rounded-2xl border border-ink-100 p-3">
              {EXERCISES.map((e, i) => (
                <label
                  key={e.id}
                  className="flex cursor-pointer items-center gap-3 rounded-xl p-2.5 transition-colors hover:bg-ink-50 has-[:checked]:bg-magenta-50"
                >
                  <input
                    type="checkbox"
                    defaultChecked={i < 5}
                    className="h-4 w-4 shrink-0 accent-magenta-500"
                  />
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                    <Layers size={14} />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-semibold">{e.name}</p>
                    <p className="truncate text-[0.6875rem] text-ink-400">
                      {e.sets} · {e.bodyPart}
                    </p>
                  </div>
                  <Badge
                    tone={
                      e.difficulty === "Easy" ? "mint" : e.difficulty === "Moderate" ? "amber" : "rose"
                    }
                  >
                    {e.difficulty}
                  </Badge>
                </label>
              ))}
            </div>
          </div>

          <TextArea
            label="Progression criteria"
            rows={3}
            placeholder="What has to be true before a patient moves to the next phase."
            defaultValue="Move to Phase 2 when limb symmetry index exceeds 80% and single-leg hop is pain-free for 3 consecutive sessions."
          />
        </div>
      </Modal>

      {/* ------------------------------- Assign ------------------------------- */}
      <Modal
        open={!!assigning}
        onClose={() => setAssigning(null)}
        title={`Assign ${assigning?.title}`}
        subtitle="Pick the patients who should receive this program"
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setAssigning(null)}>
              Cancel
            </Button>
            <Button
              variant="magenta"
              size="md"
              onClick={() => {
                const title = assigning?.title;
                setAssigning(null);
                toast({
                  title: "Program assigned",
                  body: `${title} is now live for the selected patients.`,
                  tone: "success",
                });
              }}
            >
              <Send size={15} />
              Assign program
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <div className="scroll-slim max-h-72 space-y-2 overflow-y-auto">
            {PATIENTS.filter((p) => p.status !== "completed").map((p, i) => (
              <label
                key={p.id}
                className="flex cursor-pointer items-center gap-3 rounded-xl border border-ink-100 p-3 transition-colors hover:border-magenta-200 has-[:checked]:border-magenta-400 has-[:checked]:bg-magenta-50"
              >
                <input
                  type="checkbox"
                  defaultChecked={i < 2}
                  className="h-4 w-4 shrink-0 accent-magenta-500"
                />
                <Avatar name={p.name} size="sm" />
                <div className="min-w-0 flex-1">
                  <p className="truncate text-[0.8125rem] font-bold">{p.name}</p>
                  <p className="truncate text-[0.6875rem] text-ink-500">{p.condition}</p>
                </div>
                <Badge tone={p.adherence >= 85 ? "mint" : "amber"}>{p.adherence}%</Badge>
              </label>
            ))}
          </div>

          <SelectInput label="Start date">
            <option>Immediately</option>
            <option>At their next session</option>
            <option>Monday 9 February</option>
          </SelectInput>

          <div className="flex gap-3 rounded-2xl bg-magenta-50 p-4">
            <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-magenta-600" />
            <p className="text-[0.8125rem] leading-relaxed text-magenta-800">
              Each patient gets a notification and the program appears in their app
              straight away. You can adjust individual loads afterwards from their record.
            </p>
          </div>
        </div>
      </Modal>
    </>
  );
}
