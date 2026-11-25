"use client";

import { useState } from "react";
import { CheckCircle2, ClipboardList, Layers, Pencil, Plus, Trash2, Users } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import { programInputSchema, type Exercise, type Program } from "@owalter/contracts";
import { StatusBadge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, Progress, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { SelectInput, TextArea, TextInput } from "@owalter/ui/components/Field";
import { Modal, confirmDiscard } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { cn } from "@owalter/ui/lib/utils";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { StatCard } from "@/components/portal/StatCard";
import { api } from "@/lib/api";
import { addDays, dayLabel, doseLabel, lastPain, localDay, programWeek, timesLabel, weekProgress } from "@/lib/programs";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

type Item = { exerciseId: string; sets: string; reps: string; holdSeconds: string; timesPerWeek: string };
type Draft = { patientId: string; title: string; startsOn: string; weeks: string; note: string; items: Item[] };

const num = (v: string) => (v.trim() ? Number(v) : null);
const blank = (): Draft => ({ patientId: "", title: "", startsOn: localDay(), weeks: "4", note: "", items: [] });
const fromProgram = (p: Program): Draft => ({
  patientId: p.patient.id,
  title: p.title,
  startsOn: p.startsOn,
  weeks: String(p.weeks),
  note: p.note,
  items: p.items.map((i) => ({
    exerciseId: i.exercise.id,
    sets: String(i.sets),
    reps: i.reps ? String(i.reps) : "",
    holdSeconds: i.holdSeconds ? String(i.holdSeconds) : "",
    timesPerWeek: String(i.timesPerWeek),
  })),
});

/**
 * A therapist's home programs, live (plan §6.5): built from the practice's
 * library for one of their patients, each exercise with that patient's dose.
 * Progress is only what the patient ticked, with the pain scores they gave.
 */
export function LiveTherapistPrograms() {
  const { toast } = useToast();
  const list = useApi(api?.therapistPrograms ?? null);
  const library = useApi(api?.exercises ?? null);
  const caseload = useApi(api?.therapistPatients ?? null);
  const [tab, setTab] = useState("active");
  const [editing, setEditing] = useState<{ id: string | null; draft: Draft } | null>(null);
  const [open, setOpen] = useState<Program | null>(null);
  const programs = list.data?.programs ?? [];
  const active = programs.filter((p) => p.status === "active");
  const shown = tab === "active" ? active : programs.filter((p) => p.status !== "active");
  const ready = Boolean(list.data);
  const show = (n: number) => (ready ? String(n) : "—");

  const setStatus = async (p: Program, status: "completed" | "stopped" | "active") => {
    if (!api) return;
    try {
      const { program } = await api.updateProgram(p.id, { status });
      toast({ title: status === "active" ? "Program reopened" : status === "completed" ? "Marked finished" : "Program stopped", body: program.title, tone: "success" });
      setOpen(program);
      await list.refresh();
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't work", body: apiErrorMessage(err), tone: "warning" });
    }
  };

  return (
    <>
      <PageHeading
        title="Programs"
        subtitle="Home programs for your patients, from the practice's exercise library. Progress is only what they tick."
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Programs" }]}
        action={
          <Button variant="magenta" size="md" onClick={() => setEditing({ id: null, draft: blank() })}>
            <Plus size={16} aria-hidden />
            New program
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Active programs" value={show(active.length)} delta="Being followed now" icon={ClipboardList} tone="magenta" />
        <StatCard label="Patients on one" value={show(new Set(active.map((p) => p.patient.id)).size)} delta="With an active program" icon={Users} tone="blue" />
        <StatCard
          label="Ticks this week"
          value={show(active.reduce((n, p) => n + weekProgress(p).done, 0))}
          delta={ready ? `Of ${active.reduce((n, p) => n + weekProgress(p).target, 0)} asked for` : "Of what was asked for"}
          icon={CheckCircle2}
          tone="mint"
        />
        <StatCard label="In the library" value={library.data ? String(library.data.exercises.length) : "—"} delta="Exercises to build from" icon={Layers} tone="amber" />
      </div>

      <Card>
        <div className="border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "active", label: "Active", count: active.length },
              { key: "ended", label: "Ended", count: programs.length - active.length },
            ]}
            value={tab}
            onChange={setTab}
          />
        </div>
        {list.error ? (
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        ) : !ready ? (
          <LoadingState label="Loading your programs…" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<ClipboardList size={26} />}
            title={tab === "active" ? "No active programs" : "Nothing ended yet"}
            body={tab === "active" ? "Build a home program for one of your patients from the exercise library." : "Programs you finish or stop show up here."}
          />
        ) : (
          <ul className="divide-y divide-ink-100">
            {shown.map((p) => {
              const week = programWeek(p);
              const progress = weekProgress(p);
              const pain = lastPain(p);
              return (
                <li key={p.id} className="flex flex-wrap items-center gap-4 p-4 sm:p-5">
                  <div className="min-w-[12rem] flex-1">
                    <p className="text-xs font-semibold text-ink-500">{p.patient.name}</p>
                    <h2 className="font-display text-base font-bold">{p.title}</h2>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {p.items.length} exercise{p.items.length === 1 ? "" : "s"} ·{" "}
                      {p.status !== "active" ? `ended ${p.endedAt ? dayLabel(localDay(new Date(p.endedAt))) : ""}` : week.notYet ? `starts ${dayLabel(p.startsOn)}` : week.over ? "all weeks done" : `week ${week.number} of ${p.weeks}`}
                      {pain && ` · last pain ${pain.pain}/10`}
                    </p>
                  </div>
                  {p.status === "active" && week.inside ? (
                    <div className="w-full sm:w-48">
                      <div className="mb-1 flex justify-between text-xs font-semibold text-ink-600">
                        <span>This week</span>
                        <span>
                          {progress.done} of {progress.target}
                        </span>
                      </div>
                      <Progress value={progress.target ? (100 * progress.done) / progress.target : 0} tone="magenta" size="sm" />
                    </div>
                  ) : p.status !== "active" ? (
                    <StatusBadge status={p.status} />
                  ) : null}
                  <Button variant="outline" size="sm" onClick={() => setOpen(p)}>
                    Open
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </Card>

      <Modal
        open={Boolean(open)}
        onClose={() => setOpen(null)}
        size="xl"
        title={open?.title}
        subtitle={open ? `${open.patient.name} · from ${dayLabel(open.startsOn)}, ${open.weeks} week${open.weeks === 1 ? "" : "s"}` : undefined}
        footer={
          open && (
            <>
              {open.status === "active" ? (
                <>
                  <Button variant="ghost" size="md" onClick={() => void setStatus(open, "stopped")}>
                    Stop program
                  </Button>
                  <Button variant="outline" size="md" onClick={() => void setStatus(open, "completed")}>
                    Mark finished
                  </Button>
                  <Button variant="magenta" size="md" onClick={() => { setEditing({ id: open.id, draft: fromProgram(open) }); setOpen(null); }}>
                    <Pencil size={15} aria-hidden />
                    Edit
                  </Button>
                </>
              ) : (
                <Button variant="outline" size="md" onClick={() => void setStatus(open, "active")}>
                  Reopen
                </Button>
              )}
            </>
          )
        }
      >
        {open && <ProgramDetail program={open} />}
      </Modal>

      <Builder
        editing={editing}
        onClose={() => setEditing(null)}
        // null until loaded: the builder waits rather than saying "the library is empty" (QA F7).
        library={library.data?.exercises ?? null}
        patients={caseload.data?.patients ?? null}
        loadError={library.error ?? caseload.error ?? null}
        onRetry={() => {
          void library.refresh();
          void caseload.refresh();
        }}
        onSaved={async () => {
          setEditing(null);
          await list.refresh();
        }}
      />
    </>
  );
}

/* --------------------------------- Detail --------------------------------- */

function ProgramDetail({ program: p }: { program: Program }) {
  const today = localDay();
  const end = addDays(p.startsOn, p.weeks * 7);
  const last = today < end ? today : addDays(end, -1);
  // The last two weeks the program ran, oldest first.
  const days = Array.from({ length: 14 }, (_, i) => addDays(last, i - 13)).filter((d) => d >= p.startsOn);
  const byKey = new Map(p.logs.map((l) => [`${l.exerciseId}:${l.day}`, l]));
  const progress = weekProgress(p);

  return (
    <div className="min-w-0 space-y-5">
      {p.note && <p className="rounded-xl bg-cream-100 px-4 py-3 text-sm leading-relaxed text-ink-700">Note to the patient: {p.note}</p>}
      <section>
        <h3 className="font-display text-sm font-bold">Exercises</h3>
        <ul className="mt-2 divide-y divide-ink-100 rounded-2xl border border-ink-100">
          {p.items.map((i) => (
            <li key={i.exercise.id} className="flex flex-wrap items-center justify-between gap-2 px-4 py-3">
              <div className="min-w-0">
                <p className="text-sm font-bold">{i.exercise.name}</p>
                <p className="text-xs text-ink-500">
                  {doseLabel(i)} · {timesLabel(i.timesPerWeek)}
                </p>
              </div>
              {p.status === "active" && programWeek(p).inside && (
                <span className="text-xs font-semibold text-ink-600">
                  {Math.min(progress.per.get(i.exercise.id) ?? 0, i.timesPerWeek)} of {i.timesPerWeek} this week
                </span>
              )}
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="font-display text-sm font-bold">Last two weeks</h3>
        <p className="mt-0.5 text-xs text-ink-500">A tick for each day the patient did it; the number is the pain they noted, out of 10.</p>
        {days.length === 0 ? (
          <p className="mt-3 text-sm text-ink-500">It hasn't started yet.</p>
        ) : (
          <div className="mt-3 overflow-x-auto rounded-2xl border border-ink-100">
            <table className="w-full min-w-[40rem] text-center text-xs">
              <thead>
                <tr className="bg-ink-50/70">
                  <th scope="col" className="sticky left-0 bg-ink-50 px-3 py-2 text-left font-semibold text-ink-600">
                    Exercise
                  </th>
                  {days.map((d) => (
                    <th key={d} scope="col" className="px-1 py-2 font-semibold whitespace-nowrap text-ink-500">
                      {dayLabel(d).replace(/^\w+, /, "")}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {p.items.map((i) => (
                  <tr key={i.exercise.id} className="border-t border-ink-100">
                    <th scope="row" className="sticky left-0 max-w-[10rem] truncate bg-white px-3 py-2 text-left font-semibold text-ink-800">
                      {i.exercise.name}
                    </th>
                    {days.map((d) => {
                      const l = byKey.get(`${i.exercise.id}:${d}`);
                      return (
                        <td key={d} className="px-1 py-2">
                          {l ? (
                            <span className={cn("inline-flex h-7 min-w-7 items-center justify-center rounded-full px-1 font-bold", l.pain !== null && l.pain >= 6 ? "bg-amber-100 text-amber-800" : "bg-mint-100 text-mint-800")}>
                              {l.pain !== null ? l.pain : "✓"}
                              <span className="sr-only">{l.pain !== null ? ` done, pain ${l.pain}` : " done"}</span>
                            </span>
                          ) : (
                            <span className="text-ink-300">
                              <span aria-hidden>·</span>
                              <span className="sr-only">not done</span>
                            </span>
                          )}
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

/* -------------------------------- Builder --------------------------------- */

function Builder({
  editing,
  onClose,
  library: libraryList,
  patients: patientList,
  loadError,
  onRetry,
  onSaved,
}: {
  editing: { id: string | null; draft: Draft } | null;
  onClose: () => void;
  /** null while loading. */
  library: Exercise[] | null;
  patients: { id: string; name: string }[] | null;
  loadError: string | null;
  onRetry: () => void;
  onSaved: () => Promise<void>;
}) {
  const library = libraryList ?? [];
  const patients = patientList ?? [];
  const ready = libraryList !== null && patientList !== null;
  const { toast } = useToast();
  const [draft, setDraft] = useState<Draft | null>(null);
  const [picked, setPicked] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  // A new edit starts from what it was opened with.
  const [openedFor, setOpenedFor] = useState<unknown>(null);
  if (editing !== openedFor) {
    setOpenedFor(editing);
    setDraft(editing?.draft ?? null);
    setPicked("");
    setError(null);
  }
  const byId = new Map(library.map((e) => [e.id, e]));
  const set = (patch: Partial<Draft>) => setDraft((d) => (d ? { ...d, ...patch } : d));
  const setItem = (i: number, patch: Partial<Item>) => setDraft((d) => (d ? { ...d, items: d.items.map((x, j) => (j === i ? { ...x, ...patch } : x)) } : d));

  const add = () => {
    const e = byId.get(picked);
    if (!e || !draft) return;
    set({ items: [...draft.items, { exerciseId: e.id, sets: String(e.sets), reps: e.reps ? String(e.reps) : "", holdSeconds: e.holdSeconds ? String(e.holdSeconds) : "", timesPerWeek: "3" }] });
    setPicked("");
  };

  const save = async () => {
    if (!api || !draft || !editing) return;
    const input = {
      patientId: draft.patientId,
      title: draft.title,
      ...(draft.note.trim() ? { note: draft.note } : editing.id ? { note: "" } : {}),
      startsOn: draft.startsOn,
      weeks: Number(draft.weeks),
      items: draft.items.map((i) => ({ exerciseId: i.exerciseId, sets: Number(i.sets), reps: num(i.reps), holdSeconds: num(i.holdSeconds), timesPerWeek: Number(i.timesPerWeek) })),
    };
    const parsed = programInputSchema.safeParse(input);
    if (!parsed.success) {
      const issue = parsed.error.issues[0]!;
      const where = issue.path[0] === "items" && typeof issue.path[1] === "number" ? `${byId.get(draft.items[issue.path[1]]!.exerciseId)?.name ?? "An exercise"}: ` : "";
      setError(`${where}${issue.message}`);
      return;
    }
    setError(null);
    setBusy(true);
    try {
      if (editing.id) {
        const { patientId: _patientId, ...changes } = parsed.data;
        await api.updateProgram(editing.id, changes);
      } else {
        await api.createProgram(parsed.data);
      }
      toast({ title: editing.id ? "Program updated" : "Program given", body: editing.id ? undefined : "The patient sees it in their portal now.", tone: "success" });
      await onSaved();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && (err.code === "invalid_input" || err.code === "not_found")) setError(err.message);
      else toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const available = library.filter((e) => !draft?.items.some((i) => i.exerciseId === e.id));
  // Unsaved work: anything changed since it opened (QA F2).
  const dirty = Boolean(editing && draft) && JSON.stringify(draft) !== JSON.stringify(editing?.draft);

  return (
    <Modal
      open={Boolean(editing)}
      onClose={onClose}
      dirty={dirty}
      size="xl"
      title={editing?.id ? "Edit program" : "New home program"}
      subtitle="From the practice's exercise library, with this patient's own dose."
      footer={
        <>
          <Button variant="ghost" size="md" onClick={() => (!dirty || confirmDiscard()) && onClose()}>
            Cancel
          </Button>
          <Button variant="magenta" size="md" disabled={busy || !ready} onClick={() => void save()}>
            {busy ? "Saving…" : editing?.id ? "Save changes" : "Give program"}
          </Button>
        </>
      }
    >
      {draft && loadError ? (
        <ErrorState message={loadError} onRetry={onRetry} />
      ) : draft && !ready ? (
        <LoadingState label="Loading the exercise library and your patients…" />
      ) : draft && (
        <div className="space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <SelectInput name="patient" label="Patient" value={draft.patientId} disabled={Boolean(editing?.id)} onChange={(e) => set({ patientId: e.target.value })}>
              <option value="" disabled>
                {patients.length ? "Pick a patient" : "No patients yet: confirm a session first"}
              </option>
              {patients.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </SelectInput>
            <TextInput name="title" label="Program name" placeholder="Knee strength, phase 1" maxLength={100} value={draft.title} onChange={(e) => set({ title: e.target.value })} />
            <TextInput name="startsOn" label="Starts" type="date" value={draft.startsOn} onChange={(e) => set({ startsOn: e.target.value })} />
            <TextInput name="weeks" label="Length (weeks)" type="number" inputMode="numeric" min={1} max={26} value={draft.weeks} onChange={(e) => set({ weeks: e.target.value })} />
            <div className="sm:col-span-2">
              <TextArea name="note" label="Note to the patient (optional)" rows={2} maxLength={1000} placeholder="Stop if the pain goes above 5." value={draft.note} onChange={(e) => set({ note: e.target.value })} />
            </div>
          </div>

          <section>
            <h3 className="font-display text-sm font-bold">Exercises</h3>
            {draft.items.length === 0 && <p className="mt-1 text-xs text-ink-500">Add at least one from the library.</p>}
            <ul className="mt-3 space-y-3">
              {draft.items.map((item, i) => {
                const e = byId.get(item.exerciseId);
                return (
                  <li key={item.exerciseId} className="rounded-2xl border border-ink-100 p-4">
                    <div className="flex items-start justify-between gap-3">
                      <div className="min-w-0">
                        <p className="text-sm font-bold">{e?.name ?? "Retired exercise"}</p>
                        <p className="text-xs text-ink-500">{e ? `${e.category} · ${e.bodyArea}` : "No longer in the library: remove it to save."}</p>
                      </div>
                      <button
                        type="button"
                        aria-label={`Remove ${e?.name ?? "exercise"}`}
                        onClick={() => set({ items: draft.items.filter((_, j) => j !== i) })}
                        className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-ink-500 hover:bg-rose-50 hover:text-rose-600"
                      >
                        <Trash2 size={16} aria-hidden />
                      </button>
                    </div>
                    <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-4">
                      <TextInput name={`sets-${i}`} label="Sets" type="number" inputMode="numeric" min={1} max={10} value={item.sets} onChange={(ev) => setItem(i, { sets: ev.target.value })} />
                      <TextInput name={`reps-${i}`} label="Reps" type="number" inputMode="numeric" min={1} max={50} value={item.reps} onChange={(ev) => setItem(i, { reps: ev.target.value })} />
                      <TextInput name={`hold-${i}`} label="Hold (s)" type="number" inputMode="numeric" min={1} max={300} value={item.holdSeconds} onChange={(ev) => setItem(i, { holdSeconds: ev.target.value })} />
                      <TextInput name={`times-${i}`} label="Times a week" type="number" inputMode="numeric" min={1} max={14} value={item.timesPerWeek} onChange={(ev) => setItem(i, { timesPerWeek: ev.target.value })} />
                    </div>
                  </li>
                );
              })}
            </ul>
            <div className="mt-3 flex flex-wrap items-end gap-2.5">
              <SelectInput name="add-exercise" label="Add from the library" value={picked} wrapClassName="min-w-[14rem] flex-1" onChange={(e) => setPicked(e.target.value)}>
                <option value="">{library.length ? "Pick an exercise" : "The library is empty: ask an admin to add exercises"}</option>
                {available.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.name} · {e.bodyArea}
                  </option>
                ))}
              </SelectInput>
              <Button variant="outline" size="md" disabled={!picked} onClick={add}>
                <Plus size={15} aria-hidden />
                Add
              </Button>
            </div>
          </section>

          {error && (
            <p role="alert" className="rounded-xl bg-rose-50 px-4 py-3 text-sm font-semibold text-rose-700">
              {error}
            </p>
          )}
        </div>
      )}
    </Modal>
  );
}
