"use client";

import { useMemo, useState } from "react";
import {
  Dumbbell,
  Plus,
  Play,
  Edit3,
  Copy,
  Trash2,
  Search,
  Filter,
  LayoutGrid,
  List,
  Users,
  Layers,
  Upload,
  MoreVertical,
  Video,
} from "lucide-react";
import { Card, CardHeader, CardBody } from "@owalter/ui/components/Card";
import { Badge } from "@owalter/ui/components/Badge";
import { Button } from "@owalter/ui/components/Button";
import { Modal } from "@owalter/ui/components/Modal";
import {
  PageHeading,
  SearchInput,
  EmptyState,
  Dropdown,
  MenuItem,
  MenuDivider,
  Pagination,
} from "@owalter/ui/components/Bits";
import { Table, Tr, Td } from "@owalter/ui/components/Table";
import { StatCard } from "@/components/portal/StatCard";
import { TextInput, SelectInput, TextArea } from "@owalter/ui/components/Field";
import { useToast } from "@owalter/ui/components/Toast";
import { EXERCISES, type Exercise } from "@/lib/data/clinical";
import { cn } from "@owalter/ui/lib/utils";
import { LiveExerciseLibrary } from "@/components/portal/LiveExerciseLibrary";
import { api } from "@/lib/api";

const CATEGORIES = ["All", "Strength", "Activation", "Control", "Mobility", "Plyometric", "Endurance"];
const DIFF_TONE = { Easy: "mint", Moderate: "amber", Hard: "rose" } as const;
const PER_PAGE = 8;

/** Roughly how many patients currently have each exercise assigned. */
const USAGE: Record<string, number> = {
  "e-1": 18, "e-2": 11, "e-3": 24, "e-4": 6, "e-5": 15, "e-6": 21,
  "e-7": 29, "e-8": 7, "e-9": 17, "e-10": 33, "e-11": 26, "e-12": 5,
};

export default function TherapistExercisesPage() {
  return api ? <LiveExerciseLibrary /> : <DemoExercises />;
}

/** The client-approved prototype, on sample data. */
function DemoExercises() {
  const { toast } = useToast();
  const [category, setCategory] = useState("All");
  const [query, setQuery] = useState("");
  const [layout, setLayout] = useState<"grid" | "table">("grid");
  const [page, setPage] = useState(1);
  const [creating, setCreating] = useState(false);
  const [editing, setEditing] = useState<Exercise | null>(null);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return EXERCISES.filter((e) => {
      if (category !== "All" && e.category !== category) return false;
      if (q && !(e.name.toLowerCase().includes(q) || e.bodyPart.toLowerCase().includes(q)))
        return false;
      return true;
    });
  }, [category, query]);

  const pages = Math.max(1, Math.ceil(filtered.length / PER_PAGE));
  const current = Math.min(page, pages);
  const shown = filtered.slice((current - 1) * PER_PAGE, current * PER_PAGE);

  const mostUsed = [...EXERCISES].sort((a, b) => USAGE[b.id] - USAGE[a.id]).slice(0, 5);

  return (
    <>
      <PageHeading
        title="Exercise Management"
        subtitle="Your library of demonstrations, sets and progression notes"
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Exercises" }]}
        action={
          <>
            <Button
              variant="glass"
              size="md"
              onClick={() => toast({ title: "Upload dialog", body: "Video upload is UI-only in this demo.", tone: "info" })}
            >
              <Upload size={16} />
              Upload demo
            </Button>
            <Button variant="magenta" size="md" onClick={() => setCreating(true)}>
              <Plus size={16} />
              New exercise
            </Button>
          </>
        }
      />

      <div className="mb-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Exercises" value={String(EXERCISES.length * 8)} delta="12 added this month" trend="up" icon={Dumbbell} tone="magenta" />
        <StatCard label="With video demos" value="94%" delta="6 still to record" trend="up" icon={Video} tone="blue" />
        <StatCard label="In active use" value="212" delta="Across 148 patients" trend="up" icon={Users} tone="mint" />
        <StatCard label="Programs using them" value="6" delta="All templates covered" trend="flat" icon={Layers} tone="violet" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1fr_19rem]">
        <div className="min-w-0">
          <Card>
            <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
              <div className="flex items-center gap-2">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-magenta-50 text-magenta-600">
                  <Dumbbell size={17} />
                </span>
                <h2 className="text-[0.9375rem] font-bold">Exercise library</h2>
              </div>
              <div className="ml-auto flex items-center gap-2.5">
                <SearchInput
                  placeholder="Search exercises…"
                  value={query}
                  onChange={(e) => {
                    setQuery(e.target.value);
                    setPage(1);
                  }}
                  wrapClassName="w-full sm:w-56"
                />
                <div className="flex rounded-xl border border-ink-200 bg-white p-1">
                  {(
                    [
                      { k: "grid", icon: LayoutGrid },
                      { k: "table", icon: List },
                    ] as const
                  ).map((v) => (
                    <button
                      key={v.k}
                      onClick={() => setLayout(v.k)}
                      aria-label={`${v.k} view`}
                      aria-pressed={layout === v.k}
                      className={cn(
                        "flex h-9 w-9 pointer-coarse:h-11 pointer-coarse:w-11 items-center justify-center rounded-lg transition-colors",
                        layout === v.k ? "bg-ink-900 text-white" : "text-ink-400 hover:text-ink-700",
                      )}
                    >
                      <v.icon size={15} />
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 border-b border-ink-100 px-4 py-3">
              <span className="flex items-center gap-1.5 text-[0.6875rem] font-bold tracking-wider text-ink-400 uppercase">
                <Filter size={12} />
                Category
              </span>
              {CATEGORIES.map((c) => (
                <button
                  key={c}
                  onClick={() => {
                    setCategory(c);
                    setPage(1);
                  }}
                  className={cn(
                    "rounded-lg border px-3 py-1.5 text-[0.75rem] font-semibold transition-colors",
                    category === c
                      ? "border-magenta-500 bg-magenta-500 text-white"
                      : "border-ink-200 bg-white text-ink-600 hover:border-magenta-300",
                  )}
                >
                  {c}
                </button>
              ))}
            </div>

            {shown.length === 0 ? (
              <EmptyState
                icon={<Search size={26} />}
                title="No exercises match"
                body="Try a different category or clear the search."
                action={
                  <Button
                    variant="magenta"
                    size="md"
                    onClick={() => {
                      setCategory("All");
                      setQuery("");
                    }}
                  >
                    Show all
                  </Button>
                }
              />
            ) : layout === "grid" ? (
              <>
                <div className="grid gap-4 p-4 sm:grid-cols-2">
                  {shown.map((e) => (
                    <div
                      key={e.id}
                      className="group flex overflow-hidden rounded-2xl border border-ink-100 transition-all duration-300 hover:-translate-y-1 hover:border-magenta-200 hover:shadow-[var(--shadow-lift)]"
                    >
                      <button
                        onClick={() => setEditing(e)}
                        aria-label={`Edit ${e.name}`}
                        className="relative flex w-28 shrink-0 items-center justify-center bg-gradient-to-br from-ink-100 to-ink-200"
                      >
                        <Dumbbell size={28} strokeWidth={1.3} className="text-ink-300" />
                        <span className="absolute inset-0 flex items-center justify-center bg-ink-900/0 transition-colors group-hover:bg-ink-900/35">
                          <span className="flex h-9 w-9 scale-90 items-center justify-center rounded-full bg-white text-magenta-600 opacity-0 shadow transition-all group-hover:scale-100 group-hover:opacity-100">
                            <Play size={15} className="ml-0.5 fill-current" />
                          </span>
                        </span>
                      </button>

                      <div className="min-w-0 flex-1 p-4">
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="truncate text-[0.875rem] font-bold">{e.name}</h3>
                          <Dropdown
                            trigger={
                              <button
                                aria-label="Exercise actions"
                                aria-haspopup="menu"
                                className="-my-1.5 -mr-1.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-400 pointer-coarse:h-11 pointer-coarse:w-11 hover:bg-ink-100 hover:text-ink-800"
                              >
                                <MoreVertical size={15} />
                              </button>
                            }
                          >
                            {(close) => (
                              <>
                                <MenuItem icon={<Edit3 size={15} />} onClick={() => { setEditing(e); close(); }}>
                                  Edit exercise
                                </MenuItem>
                                <MenuItem
                                  icon={<Copy size={15} />}
                                  onClick={() => { close(); toast({ title: "Exercise duplicated", body: `${e.name} (copy)`, tone: "success" }); }}
                                >
                                  Duplicate
                                </MenuItem>
                                <MenuDivider />
                                <MenuItem
                                  icon={<Trash2 size={15} />}
                                  tone="danger"
                                  onClick={() => { close(); toast({ title: "Exercise removed", body: e.name, tone: "info" }); }}
                                >
                                  Delete
                                </MenuItem>
                              </>
                            )}
                          </Dropdown>
                        </div>
                        <p className="mt-0.5 truncate text-xs text-ink-500">
                          {e.category} · {e.bodyPart}
                        </p>
                        <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                          <Badge tone={DIFF_TONE[e.difficulty]}>{e.difficulty}</Badge>
                          <Badge tone="neutral">{e.sets}</Badge>
                        </div>
                        <p className="mt-2.5 flex items-center gap-1.5 text-[0.6875rem] text-ink-400">
                          <Users size={11} />
                          {USAGE[e.id]} patients using this
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
                <Pagination page={current} pages={pages} onChange={setPage} total={filtered.length} perPage={PER_PAGE} />
              </>
            ) : (
              <>
                <Table head={["Exercise", "Category", "Target", "Sets", "Level", "In use", ""]}>
                  {shown.map((e) => (
                    <Tr key={e.id}>
                      <Td>
                        <div className="flex items-center gap-3">
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-ink-100 text-ink-500">
                            <Dumbbell size={15} />
                          </span>
                          <span className="font-semibold text-ink-900">{e.name}</span>
                        </div>
                      </Td>
                      <Td>{e.category}</Td>
                      <Td>{e.bodyPart}</Td>
                      <Td className="font-semibold text-ink-800">{e.sets}</Td>
                      <Td>
                        <Badge tone={DIFF_TONE[e.difficulty]}>{e.difficulty}</Badge>
                      </Td>
                      <Td>
                        <Badge tone="neutral">{USAGE[e.id]}</Badge>
                      </Td>
                      <Td className="text-right">
                        <Button variant="ghost" size="sm" onClick={() => setEditing(e)}>
                          <Edit3 size={13} />
                          Edit
                        </Button>
                      </Td>
                    </Tr>
                  ))}
                </Table>
                <Pagination page={current} pages={pages} onChange={setPage} total={filtered.length} perPage={PER_PAGE} />
              </>
            )}
          </Card>
        </div>

        {/* Rail */}
        <div className="min-w-0 space-y-5">
          <Card>
            <CardHeader title="Most assigned" subtitle="Across your caseload" icon={<Users size={17} />} />
            <CardBody className="space-y-3">
              {mostUsed.map((e, i) => (
                <div key={e.id} className="flex items-center gap-3">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-magenta-50 text-[0.6875rem] font-bold text-magenta-600">
                    {i + 1}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-[0.8125rem] font-semibold">{e.name}</p>
                    <p className="truncate text-[0.6875rem] text-ink-400">{e.bodyPart}</p>
                  </div>
                  <span className="shrink-0 text-[0.8125rem] font-bold text-ink-800">
                    {USAGE[e.id]}
                  </span>
                </div>
              ))}
            </CardBody>
          </Card>

          <Card>
            <CardHeader title="Needs a demo video" icon={<Video size={17} />} />
            <CardBody className="space-y-2.5">
              {EXERCISES.slice(8, 12).map((e) => (
                <div
                  key={e.id}
                  className="flex items-center gap-2.5 rounded-xl border border-amber-100 bg-amber-50/50 p-3"
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-600">
                    <Video size={14} />
                  </span>
                  <span className="min-w-0 flex-1 truncate text-[0.8125rem] font-semibold">
                    {e.name}
                  </span>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => toast({ title: "Recording flow", body: "UI-only in this demo.", tone: "info" })}
                  >
                    Record
                  </Button>
                </div>
              ))}
            </CardBody>
          </Card>
        </div>
      </div>

      {/* --------------------------- Create / edit --------------------------- */}
      <Modal
        open={creating || !!editing}
        onClose={() => {
          setCreating(false);
          setEditing(null);
        }}
        size="lg"
        title={editing ? `Edit ${editing.name}` : "New exercise"}
        subtitle={
          editing
            ? `${editing.category} · used by ${USAGE[editing.id]} patients`
            : "Add a movement to your library"
        }
        footer={
          <>
            <Button
              variant="ghost"
              size="md"
              onClick={() => {
                setCreating(false);
                setEditing(null);
              }}
            >
              Cancel
            </Button>
            <Button
              variant="magenta"
              size="md"
              onClick={() => {
                const name = editing?.name;
                setCreating(false);
                setEditing(null);
                toast({
                  title: editing ? "Exercise updated" : "Exercise added",
                  body: name ?? "Available in your library now.",
                  tone: "success",
                });
              }}
            >
              {editing ? "Save changes" : "Add to library"}
            </Button>
          </>
        }
      >
        <div className="min-w-0 space-y-4">
          <div className="flex aspect-video items-center justify-center rounded-2xl border-2 border-dashed border-ink-200 bg-ink-50">
            <div className="text-center">
              <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-white text-magenta-600 shadow-sm">
                <Upload size={20} />
              </span>
              <p className="mt-3 text-[0.8125rem] font-bold">
                {editing ? "Replace demonstration video" : "Upload a demonstration"}
              </p>
              <p className="mt-1 text-xs text-ink-400">MP4 or MOV · up to 200 MB</p>
            </div>
          </div>

          <TextInput label="Exercise name" defaultValue={editing?.name} placeholder="e.g. Single-leg press" />

          <div className="grid gap-4 sm:grid-cols-3">
            <SelectInput label="Category" defaultValue={editing?.category}>
              {CATEGORIES.filter((c) => c !== "All").map((c) => (
                <option key={c}>{c}</option>
              ))}
            </SelectInput>
            <SelectInput label="Body part" defaultValue={editing?.bodyPart}>
              {["Knee", "Hamstring", "Hip", "Shoulder", "Core", "Calf", "Spine", "Adductors"].map(
                (b) => (
                  <option key={b}>{b}</option>
                ),
              )}
            </SelectInput>
            <SelectInput label="Difficulty" defaultValue={editing?.difficulty}>
              <option>Easy</option>
              <option>Moderate</option>
              <option>Hard</option>
            </SelectInput>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <TextInput label="Sets & reps" defaultValue={editing?.sets} placeholder="4 × 8" />
            <TextInput label="Duration" defaultValue={editing?.duration} placeholder="6 min" />
            <TextInput label="Equipment" defaultValue={editing?.equipment} placeholder="Leg press" />
          </div>

          <TextArea
            label="Instructions"
            rows={4}
            defaultValue={editing?.instructions}
            placeholder="What the patient should feel, what good form looks like, and when to stop."
          />

          <TextArea
            label="Progression criteria"
            rows={2}
            placeholder="When the patient is ready to increase load or move on."
          />
        </div>
      </Modal>
    </>
  );
}
