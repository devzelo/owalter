"use client";

import { useCallback, useEffect, useState } from "react";
import { Dumbbell, Pencil, Plus, Video } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { EXERCISE_CATEGORIES, EXERCISE_DIFFICULTIES, exerciseInputSchema, type Exercise, type ExerciseInput } from "@owalter/contracts";
import { Badge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { Modal } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { api } from "@/lib/api";

type Form = {
  name: string;
  category: string;
  bodyArea: string;
  difficulty: string;
  equipment: string;
  instructions: string;
  sets: string;
  reps: string;
  holdSeconds: string;
  videoUrl: string;
};
type Errors = Partial<Record<keyof Form, string>>;

const EMPTY: Form = { name: "", category: "", bodyArea: "", difficulty: "", equipment: "", instructions: "", sets: "3", reps: "", holdSeconds: "", videoUrl: "" };
const fromExercise = (e: Exercise): Form => ({
  name: e.name,
  category: e.category,
  bodyArea: e.bodyArea,
  difficulty: e.difficulty,
  equipment: e.equipment,
  instructions: e.instructions,
  sets: String(e.sets),
  reps: e.reps ? String(e.reps) : "",
  holdSeconds: e.holdSeconds ? String(e.holdSeconds) : "",
  videoUrl: e.videoUrl ?? "",
});
const number = (v: string) => (v.trim() ? Number(v) : null);
const dose = (e: { sets: number; reps: number | null; holdSeconds: number | null }) =>
  e.reps ? `${e.sets} × ${e.reps}` : `${e.sets} × ${e.holdSeconds} s hold`;

/**
 * The practice's exercise library (plan §6.5): therapists build home
 * programs from it. Nothing here is about a patient. An exercise no longer
 * offered is retired, not deleted, so the programs that use it still read.
 */
export default function ExercisesPage() {
  const { toast } = useToast();
  const [view, setView] = useState("active");
  const [exercises, setExercises] = useState<Exercise[]>([]);
  const [loading, setLoading] = useState(Boolean(api));
  const [error, setError] = useState<string | null>(null);
  const [editing, setEditing] = useState<{ id: string | null; form: Form } | null>(null);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  const failed = (err: unknown) => {
    if (err instanceof ApiError && err.status === 401) {
      window.location.assign("/login?expired=1");
      return null;
    }
    return err instanceof ApiError ? err.message : "Something went wrong. Please try again.";
  };

  const load = useCallback(async () => {
    if (!api) return;
    try {
      setExercises((await api.adminExercises()).exercises);
      setError(null);
    } catch (err) {
      setError(failed(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const save = async () => {
    if (!api || !editing) return;
    const f = editing.form;
    const input = {
      name: f.name,
      category: f.category,
      bodyArea: f.bodyArea,
      difficulty: f.difficulty,
      equipment: f.equipment,
      instructions: f.instructions,
      sets: Number(f.sets),
      reps: number(f.reps),
      holdSeconds: number(f.holdSeconds),
      videoUrl: f.videoUrl.trim() || null,
    };
    const parsed = exerciseInputSchema.safeParse(input);
    if (!parsed.success) {
      const next: Errors = {};
      for (const issue of parsed.error.issues) next[String(issue.path[0]) as keyof Form] ??= issue.message;
      setErrors(next);
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      if (editing.id) await api.adminUpdateExercise(editing.id, parsed.data as ExerciseInput);
      else await api.adminCreateExercise(parsed.data as ExerciseInput);
      toast({ title: editing.id ? "Exercise updated" : "Exercise added", body: input.name, tone: "success" });
      setEditing(null);
      await load();
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't save", body: message, tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const setActive = async (e: Exercise, active: boolean) => {
    if (!api) return;
    try {
      await api.adminUpdateExercise(e.id, { active });
      toast({ title: active ? "Back in the library" : "Retired", body: active ? e.name : `${e.name} stays in the programs that use it.`, tone: "success" });
      await load();
    } catch (err) {
      const message = failed(err);
      if (message) toast({ title: "That didn't work", body: message, tone: "warning" });
    }
  };

  const shown = exercises.filter((e) => (view === "active" ? e.active : !e.active));
  const field = (key: keyof Form) => ({
    value: editing?.form[key] ?? "",
    error: errors[key],
    onChange: (ev: { target: { value: string } }) => setEditing((cur) => (cur ? { ...cur, form: { ...cur.form, [key]: ev.target.value } } : cur)),
  });

  return (
    <>
      <PageHeading
        title="Exercise library"
        subtitle="What therapists build home programs from. Nothing here is about a patient; retired exercises stay in the programs that use them."
        action={
          <Button variant="magenta" size="md" onClick={() => { setErrors({}); setEditing({ id: null, form: EMPTY }); }}>
            <Plus size={16} aria-hidden />
            Add exercise
          </Button>
        }
      />

      <Card>
        <div className="border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "active", label: "In use", count: exercises.filter((e) => e.active).length },
              { key: "retired", label: "Retired", count: exercises.filter((e) => !e.active).length },
            ]}
            value={view}
            onChange={setView}
          />
        </div>
        {error ? (
          <p role="alert" className="p-6 text-sm text-rose-700">{error}</p>
        ) : loading ? (
          <p className="p-6 text-sm text-ink-500">Loading the library…</p>
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<Dumbbell size={24} />}
            title={view === "active" ? "The library is empty" : "Nothing retired"}
            body={view === "active" ? "Add the exercises your therapists give patients to do at home." : "Exercises you retire show up here."}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {shown.map((e) => (
              <li key={e.id} className="flex flex-wrap items-start gap-4 p-4 sm:p-5">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="font-display text-base font-bold">{e.name}</h2>
                    <Badge tone="magenta">{e.category}</Badge>
                    <Badge tone="neutral">{e.difficulty}</Badge>
                  </div>
                  <p className="mt-1 text-xs text-ink-500">
                    {e.bodyArea} · {dose(e)}
                    {e.equipment && ` · ${e.equipment}`}
                  </p>
                  <p className="mt-2 line-clamp-2 text-sm text-ink-700">{e.instructions}</p>
                  {e.videoUrl && (
                    <a href={e.videoUrl} target="_blank" rel="noopener noreferrer" className="mt-2 inline-flex min-h-9 items-center gap-1.5 text-xs font-semibold text-accent-ink underline-offset-4 hover:underline">
                      <Video size={13} aria-hidden />
                      Demonstration video
                    </a>
                  )}
                </div>
                <div className="flex shrink-0 gap-2">
                  <Button variant="ghost" size="sm" onClick={() => { setErrors({}); setEditing({ id: e.id, form: fromExercise(e) }); }}>
                    <Pencil size={13} aria-hidden />
                    Edit
                  </Button>
                  <Button variant="outline" size="sm" onClick={() => void setActive(e, !e.active)}>
                    {e.active ? "Retire" : "Bring back"}
                  </Button>
                </div>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <Modal
        open={Boolean(editing)}
        onClose={() => setEditing(null)}
        size="lg"
        title={editing?.id ? "Edit exercise" : "Add an exercise"}
        subtitle="The usual dose: each therapist sets their patient's own in the program."
        footer={
          <>
            <Button variant="ghost" size="md" onClick={() => setEditing(null)}>
              Cancel
            </Button>
            <Button variant="magenta" size="md" disabled={busy} onClick={() => void save()}>
              {busy ? "Saving…" : "Save exercise"}
            </Button>
          </>
        }
      >
        {editing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <TextInput name="name" label="Name" maxLength={80} wrapClassName="sm:col-span-2" {...field("name")} />
            <SelectInput name="category" label="Category" {...field("category")}>
              <option value="" disabled>
                Pick one
              </option>
              {EXERCISE_CATEGORIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </SelectInput>
            <SelectInput name="difficulty" label="Level" {...field("difficulty")}>
              <option value="" disabled>
                Pick one
              </option>
              {EXERCISE_DIFFICULTIES.map((d) => (
                <option key={d} value={d}>
                  {d}
                </option>
              ))}
            </SelectInput>
            <TextInput name="bodyArea" label="Body area" placeholder="Knee & hip" maxLength={40} {...field("bodyArea")} />
            <TextInput name="equipment" label="Equipment (optional)" placeholder="Chair" maxLength={60} {...field("equipment")} />
            <div className="sm:col-span-2">
              <TextArea name="instructions" label="How to do it" rows={4} maxLength={2000} {...field("instructions")} />
            </div>
            <TextInput name="sets" label="Sets" type="number" inputMode="numeric" min={1} max={10} {...field("sets")} />
            <TextInput name="reps" label="Reps" type="number" inputMode="numeric" min={1} max={50} hint="Or a hold time" {...field("reps")} />
            <TextInput name="holdSeconds" label="Hold (seconds)" type="number" inputMode="numeric" min={1} max={300} {...field("holdSeconds")} />
            <TextInput name="videoUrl" label="YouTube demonstration (optional)" type="url" placeholder="https://youtu.be/…" {...field("videoUrl")} />
          </div>
        )}
      </Modal>
    </>
  );
}
