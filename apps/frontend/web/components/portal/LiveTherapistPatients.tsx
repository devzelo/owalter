"use client";

import { useEffect, useMemo, useState } from "react";
import { CalendarCheck, CalendarDays, CheckCircle2, Clock, FileText, Mail, Phone, Search, Users } from "lucide-react";
import { ApiError } from "@owalter/api-client";
import {
  CLINICAL_NOTE_MAX,
  SERVICE_LABELS,
  clinicalNoteInputSchema,
  type ClinicalNote,
  type TherapistPatient,
  type TherapistPatientRecord,
} from "@owalter/contracts";
import { Avatar } from "@owalter/ui/components/Avatar";
import { Badge, StatusBadge } from "@owalter/ui/components/Badge";
import { EmptyState, PageHeading, SearchInput, Tabs } from "@owalter/ui/components/Bits";
import { Button } from "@owalter/ui/components/Button";
import { Card } from "@owalter/ui/components/Card";
import { SelectInput, TextArea } from "@owalter/ui/components/Field";
import { Modal, confirmDiscard } from "@owalter/ui/components/Modal";
import { useToast } from "@owalter/ui/components/Toast";
import { ErrorState, LoadingState } from "@/components/portal/DataState";
import { StatCard } from "@/components/portal/StatCard";
import { api } from "@/lib/api";
import { formatDay, formatTime } from "@/lib/appointments";
import { apiErrorMessage, redirectIfSessionEnded, useApi } from "@/lib/use-api";

const when = (iso: string) => `${formatDay(new Date(iso))} · ${formatTime(new Date(iso))}`;
const monthYear = (iso: string) => new Date(iso).toLocaleDateString("en-US", { month: "long", year: "numeric" });
const DAY = 86_400_000;

/**
 * A therapist's patients, live (plan §6.3): everyone with a session
 * confirmed or held with them, and for each the appointments and the notes
 * only this therapist can read. Nothing here is invented: no scores, no
 * adherence, only what the appointments say.
 */
export function LiveTherapistPatients() {
  const list = useApi(api?.therapistPatients ?? null);
  const [tab, setTab] = useState("all");
  const [search, setSearch] = useState("");
  const [open, setOpen] = useState<TherapistPatient | null>(null);
  const patients = list.data?.patients ?? [];
  const ready = Boolean(list.data);
  const show = (n: number) => (ready ? String(n) : "—");

  const counts = {
    all: patients.length,
    booked: patients.filter((p) => p.upcoming > 0).length,
    none: patients.filter((p) => p.upcoming === 0).length,
  };
  const shown = useMemo(
    () =>
      patients.filter(
        (p) =>
          (tab === "all" || (tab === "booked" ? p.upcoming > 0 : p.upcoming === 0)) &&
          p.name.toLowerCase().includes(search.trim().toLowerCase()),
      ),
    [patients, tab, search],
  );

  return (
    <>
      <PageHeading
        title="Patients"
        subtitle="Everyone with a session confirmed or held with you. Only you see this list and your notes."
        crumbs={[{ label: "Therapist", href: "/therapist" }, { label: "Patients" }]}
        action={
          <Button href="/therapist/appointments" variant="magenta" size="md">
            <CalendarDays size={16} aria-hidden />
            Appointments
          </Button>
        }
      />

      <div className="mb-6 grid grid-cols-2 gap-3 sm:gap-4 xl:grid-cols-4">
        <StatCard label="Patients" value={show(counts.all)} delta="Confirmed or seen" icon={Users} tone="magenta" />
        <StatCard label="Booked ahead" value={show(counts.booked)} delta="With a session coming up" icon={CalendarCheck} tone="blue" />
        <StatCard label="Sessions held" value={show(patients.reduce((n, p) => n + p.held, 0))} delta="Across all your patients" icon={CheckCircle2} tone="mint" />
        <StatCard
          label="Seen this month"
          value={show(patients.filter((p) => p.lastVisit && Date.now() - Date.parse(p.lastVisit) < 30 * DAY).length)}
          delta="Last 30 days"
          icon={Clock}
          tone="amber"
        />
      </div>

      <Card>
        <div className="flex flex-wrap items-center gap-3 border-b border-ink-100 p-4">
          <Tabs
            tabs={[
              { key: "all", label: "All", count: counts.all },
              { key: "booked", label: "Booked ahead", count: counts.booked },
              { key: "none", label: "Nothing booked", count: counts.none },
            ]}
            value={tab}
            onChange={setTab}
          />
          <SearchInput
            placeholder="Search by name…"
            aria-label="Search patients by name"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            wrapClassName="w-full sm:ml-auto sm:w-64"
          />
        </div>

        {list.error ? (
          <ErrorState message={list.error} onRetry={() => void list.refresh()} />
        ) : !ready ? (
          <LoadingState label="Loading your patients…" />
        ) : shown.length === 0 ? (
          <EmptyState
            icon={<Search size={26} />}
            title={patients.length === 0 ? "No patients yet" : "No patients match"}
            body={
              patients.length === 0
                ? "Patients appear here once you confirm their first session."
                : "Try a different tab or clear the search."
            }
          />
        ) : (
          <ul className="grid gap-4 p-4 sm:grid-cols-2 xl:grid-cols-3">
            {shown.map((p) => (
              <li key={p.id} className="flex flex-col rounded-[1.25rem] border border-ink-100 p-5 transition-[border-color,box-shadow] duration-300 hover:border-accent-line hover:shadow-[var(--shadow-lift)]">
                <div className="flex items-start gap-3.5">
                  <Avatar name={p.name} size="lg" />
                  <div className="min-w-0 flex-1">
                    <h2 className="truncate font-display text-base font-bold">{p.name}</h2>
                    <p className="mt-0.5 text-xs text-ink-500">Patient since {monthYear(p.since)}</p>
                  </div>
                </div>
                <dl className="mt-4 space-y-2 text-[0.8125rem]">
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Next</dt>
                    <dd className="text-right font-semibold text-ink-800">{p.next ? when(p.next) : "Nothing booked"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Last visit</dt>
                    <dd className="text-right font-semibold text-ink-800">{p.lastVisit ? formatDay(new Date(p.lastVisit)) : "Not yet"}</dd>
                  </div>
                  <div className="flex justify-between gap-3">
                    <dt className="text-ink-500">Sessions held</dt>
                    <dd className="font-semibold text-ink-800">{p.held}</dd>
                  </div>
                </dl>
                <Button variant="outline" size="sm" fullWidth className="mt-5" onClick={() => setOpen(p)}>
                  <FileText size={14} aria-hidden />
                  Open record
                </Button>
              </li>
            ))}
          </ul>
        )}
      </Card>

      <PatientRecord patient={open} onClose={() => setOpen(null)} />
    </>
  );
}

/* ----------------------------------- Record ---------------------------------- */

function PatientRecord({ patient, onClose }: { patient: TherapistPatient | null; onClose: () => void }) {
  // A note being written (or edited) mustn't vanish with a stray click or Esc (QA F2).
  const [dirty, setDirty] = useState(false);
  const close = () => {
    setDirty(false);
    onClose();
  };
  return (
    <Modal
      open={Boolean(patient)}
      onClose={close}
      dirty={dirty}
      size="xl"
      title={patient?.name}
      subtitle={patient ? `Patient since ${monthYear(patient.since)} · only you can read your notes` : undefined}
      footer={
        <Button variant="ghost" size="md" onClick={() => (!dirty || confirmDiscard()) && close()}>
          Close
        </Button>
      }
    >
      {/* Keyed by patient, so each record loads fresh and no note draft carries over. */}
      {patient && <RecordBody key={patient.id} id={patient.id} onDirty={setDirty} />}
    </Modal>
  );
}

function RecordBody({ id, onDirty }: { id: string; onDirty: (dirty: boolean) => void }) {
  const record = useApi(api ? () => api!.therapistPatient(id) : null);
  if (record.error) return <ErrorState message={record.error} onRetry={() => void record.refresh()} />;
  if (!record.data) return <LoadingState label="Opening the record…" />;
  const { patient, appointments, notes } = record.data;

  return (
    <div className="min-w-0 space-y-6">
      <div className="flex flex-wrap items-center gap-4 rounded-2xl bg-cream-100 p-5">
        <Avatar name={patient.name} size="xl" />
        <div className="min-w-0 flex-1 space-y-1.5 text-sm">
          {patient.phone && (
            <a href={`tel:${patient.phone.replace(/[^\d+]/g, "")}`} className="flex items-center gap-2 font-semibold text-ink-800 underline-offset-4 hover:underline">
              <Phone size={14} aria-hidden className="text-ink-500" />
              {patient.phone}
            </a>
          )}
          <a href={`mailto:${patient.email}`} className="flex items-center gap-2 font-semibold break-all text-ink-800 underline-offset-4 hover:underline">
            <Mail size={14} aria-hidden className="text-ink-500" />
            {patient.email}
          </a>
        </div>
        <div className="grid grid-cols-3 gap-3 text-center">
          {[
            { v: String(patient.held), l: "Held" },
            { v: String(patient.upcoming), l: "Upcoming" },
            { v: patient.lastVisit ? formatDay(new Date(patient.lastVisit)) : "—", l: "Last visit" },
          ].map((s) => (
            <div key={s.l} className="min-w-[4.5rem] rounded-xl bg-white px-3 py-2.5">
              <p className="font-display text-base font-bold whitespace-nowrap">{s.v}</p>
              <p className="text-[0.6875rem] font-semibold text-ink-500">{s.l}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1.15fr_1fr]">
        <Notes patientId={patient.id} notes={notes} appointments={appointments} onSaved={() => void record.refresh()} onDirty={onDirty} />
        <section>
          <h3 className="font-display text-sm font-bold">Appointments with you</h3>
          <ul className="mt-3 divide-y divide-ink-100 rounded-2xl border border-ink-100">
            {appointments.map((a) => (
              <li key={a.id} className="space-y-1 px-4 py-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-[0.8125rem] font-bold text-ink-900">{when(a.startsAt)}</span>
                  <StatusBadge status={a.status} />
                </div>
                <p className="text-xs text-ink-500">
                  {SERVICE_LABELS[a.serviceType]} · {a.durationMinutes} min
                </p>
                {a.reason && <p className="text-xs leading-relaxed text-ink-700">{a.reason}</p>}
              </li>
            ))}
          </ul>
        </section>
      </div>
    </div>
  );
}

/* ----------------------------------- Notes ----------------------------------- */

function Notes({
  patientId,
  notes,
  appointments,
  onSaved,
  onDirty,
}: {
  patientId: string;
  notes: ClinicalNote[];
  appointments: TherapistPatientRecord["appointments"];
  onSaved: () => void;
  onDirty: (dirty: boolean) => void;
}) {
  const { toast } = useToast();
  const [draft, setDraft] = useState("");
  const [session, setSession] = useState("");
  const [error, setError] = useState<string | undefined>();
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState<{ id: string; body: string } | null>(null);
  // Unsaved: a new note with text in it, or an edit in progress.
  useEffect(() => onDirty(draft.trim().length > 0 || editing !== null), [draft, editing, onDirty]);
  const sessionLabel = new Map(appointments.map((a) => [a.id, `${when(a.startsAt)} · ${a.status}`]));
  // A note is about a session that was agreed or held: never a lapsed request.
  const noteable = appointments.filter((a) => a.status === "confirmed" || a.status === "completed");

  const save = async () => {
    if (!api) return;
    const parsed = clinicalNoteInputSchema.safeParse({ body: draft, ...(session ? { appointmentId: session } : {}) });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message);
      return;
    }
    setError(undefined);
    setBusy(true);
    try {
      await api.addClinicalNote(patientId, parsed.data);
      setDraft("");
      setSession("");
      toast({ title: "Note saved", tone: "success" });
      onSaved();
    } catch (err) {
      if (redirectIfSessionEnded(err)) return;
      if (err instanceof ApiError && err.code === "invalid_input") setError(err.message);
      else toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  const saveEdit = async () => {
    if (!api || !editing) return;
    setBusy(true);
    try {
      await api.updateClinicalNote(editing.id, { body: editing.body });
      setEditing(null);
      toast({ title: "Note updated", tone: "success" });
      onSaved();
    } catch (err) {
      if (!redirectIfSessionEnded(err)) toast({ title: "That didn't save", body: apiErrorMessage(err), tone: "warning" });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section>
      <h3 className="font-display text-sm font-bold">Notes</h3>
      <div className="mt-3 space-y-3 rounded-2xl border border-ink-100 p-4">
        <TextArea
          name="note"
          label="Add a note"
          rows={4}
          maxLength={CLINICAL_NOTE_MAX}
          placeholder="What you saw, what you did, the plan."
          value={draft}
          error={error}
          hint="Sealed when stored. Only you can read it here."
          onChange={(e) => setDraft(e.target.value)}
        />
        <SelectInput name="session" label="About a session (optional)" value={session} onChange={(e) => setSession(e.target.value)}>
          <option value="">Not about one session</option>
          {noteable.map((a) => (
            <option key={a.id} value={a.id}>
              {sessionLabel.get(a.id)}
            </option>
          ))}
        </SelectInput>
        <Button variant="magenta" size="md" fullWidth disabled={busy} onClick={() => void save()}>
          {busy && !editing ? "Saving…" : "Save note"}
        </Button>
      </div>

      {notes.length === 0 ? (
        <p className="mt-4 text-xs text-ink-500">No notes yet.</p>
      ) : (
        <ul className="mt-4 space-y-3">
          {notes.map((n) => (
            <li key={n.id} className="rounded-2xl border border-ink-100 p-4">
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-ink-500">
                <span className="font-semibold text-ink-700">{when(n.createdAt)}</span>
                {n.appointmentId && sessionLabel.get(n.appointmentId) && <Badge tone="neutral">Session {sessionLabel.get(n.appointmentId)!.split(" · ").slice(0, 2).join(" · ")}</Badge>}
                {n.editedAt && <span>Edited {formatDay(new Date(n.editedAt))}</span>}
              </div>
              {editing?.id === n.id ? (
                <div className="mt-3 space-y-2.5">
                  <TextArea
                    name="edit-note"
                    aria-label="Edit note"
                    rows={4}
                    maxLength={CLINICAL_NOTE_MAX}
                    value={editing.body}
                    onChange={(e) => setEditing({ id: n.id, body: e.target.value })}
                  />
                  <div className="flex justify-end gap-2">
                    <Button variant="ghost" size="sm" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                    <Button variant="outline" size="sm" disabled={busy || !editing.body.trim()} onClick={() => void saveEdit()}>
                      {busy ? "Saving…" : "Save changes"}
                    </Button>
                  </div>
                </div>
              ) : (
                <>
                  <p className="mt-2 text-sm leading-relaxed whitespace-pre-line text-ink-800">{n.body}</p>
                  <Button variant="ghost" size="sm" className="mt-2 -ml-3" onClick={() => setEditing({ id: n.id, body: n.body })}>
                    Edit
                  </Button>
                </>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
