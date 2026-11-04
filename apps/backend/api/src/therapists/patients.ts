import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  DELETED_ACCOUNT_ID,
  clinicalNoteInputSchema,
  clinicalNoteUpdateSchema,
  type ClinicalNote as NoteDto,
  type ClinicalNoteResponse,
  type TherapistPatient,
  type TherapistPatientRecord,
  type TherapistPatientsResponse,
} from "@owalter/contracts";
import { Appointment, ClinicalNote, User, type AppointmentDoc, type ClinicalNoteDoc } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { appointmentDtos } from "../appointments/routes.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { CARED_STATUSES } from "../lib/care.js";
import { fail } from "../lib/http.js";
import type { SecretBox } from "../lib/secret-box.js";

const { ObjectId } = mongoose.Types;

/** What makes someone a therapist's patient: a session with them was agreed or held (lib/care.ts). */
const CARED = CARED_STATUSES;
const OPEN = ["requested", "confirmed"];

type Note = ClinicalNoteDoc & { _id: mongoose.Types.ObjectId; createdAt?: Date };
type Lean = AppointmentDoc & { _id: mongoose.Types.ObjectId };

/**
 * A therapist's own patients and their notes (plan §6.3). Only people with a
 * session confirmed or held with this therapist are listed or opened; anyone
 * else isn't found. Opening a record and every note change is audited by id.
 */
export function therapistPatientRoutes(dataBox: SecretBox) {
  const r = new Hono<AppEnv>();
  // On each route, not "*": this mounts at /therapist, beside routes it doesn't own.
  const therapist = requireRole("therapist");

  const noteDto = (n: Note): NoteDto => ({
    id: String(n._id),
    body: dataBox.open(n.bodyEnc),
    appointmentId: n.appointmentId ? String(n.appointmentId) : null,
    createdAt: (n.createdAt ?? new Date()).toISOString(),
    editedAt: n.editedAt ? n.editedAt.toISOString() : null,
  });

  /** The numbers the list and the record show, for this therapist's patients (or one of them). */
  const caseload = async (therapistId: string, patientId?: string): Promise<TherapistPatient[]> => {
    const now = new Date();
    const upcoming = { $and: [{ $in: ["$status", OPEN] }, { $gt: ["$startsAt", now] }] };
    const rows = await Appointment.aggregate<{
      _id: mongoose.Types.ObjectId;
      since: Date | null;
      next: Date | null;
      lastVisit: Date | null;
      held: number;
      upcoming: number;
    }>([
      {
        $match: {
          therapistId: new ObjectId(therapistId),
          patientId: patientId ? new ObjectId(patientId) : { $ne: new ObjectId(DELETED_ACCOUNT_ID) },
        },
      },
      {
        $group: {
          _id: "$patientId",
          // $min and $max skip nulls, so each only looks at the sessions that count.
          since: { $min: { $cond: [{ $in: ["$status", CARED] }, "$startsAt", null] } },
          next: { $min: { $cond: [upcoming, "$startsAt", null] } },
          lastVisit: { $max: { $cond: [{ $eq: ["$status", "completed"] }, "$startsAt", null] } },
          held: { $sum: { $cond: [{ $eq: ["$status", "completed"] }, 1, 0] } },
          upcoming: { $sum: { $cond: [upcoming, 1, 0] } },
        },
      },
      { $match: { since: { $ne: null } } },
    ]);
    const names = new Map(
      (await User.find({ _id: { $in: rows.map((x) => x._id) } }).select("name").lean()).map((u) => [String(u._id), u.name ?? ""]),
    );
    return rows
      .filter((x) => names.has(String(x._id)))
      .map((x) => ({
        id: String(x._id),
        name: names.get(String(x._id))!,
        since: x.since!.toISOString(),
        next: x.next ? x.next.toISOString() : null,
        lastVisit: x.lastVisit ? x.lastVisit.toISOString() : null,
        held: x.held,
        upcoming: x.upcoming,
      }))
      .sort((a, b) => a.name.localeCompare(b.name, "en-US"));
  };

  /** This therapist's patient, or 404: anyone else's simply isn't found. */
  const myPatient = async (c: Context<AppEnv>) => {
    const id = c.req.param("id") ?? "";
    if (!mongoose.isValidObjectId(id) || id === DELETED_ACCOUNT_ID) fail(404, "not_found", "Patient not found.");
    const [patient] = await caseload(c.get("user")!.id, id);
    if (!patient) fail(404, "not_found", "Patient not found.");
    return patient;
  };

  r.get("/patients", therapist, async (c) => {
    const patients = await caseload(c.get("user")!.id);
    await audit(c, { action: "therapist.patient_list", outcome: "success", meta: { count: patients.length } });
    const body: TherapistPatientsResponse = { patients };
    return c.json(body);
  });

  r.get("/patients/:id", therapist, async (c) => {
    const therapistId = c.get("user")!.id;
    const patient = await myPatient(c);
    const [user, appointments, notes] = await Promise.all([
      User.findById(patient.id).select("email phoneNumber").lean(),
      Appointment.find({ therapistId, patientId: patient.id }).sort({ startsAt: -1, _id: -1 }).lean() as Promise<Lean[]>,
      ClinicalNote.find({ therapistId, patientId: patient.id }).sort({ _id: -1 }).lean() as Promise<Note[]>,
    ]);
    await audit(c, { action: "therapist.patient_view", outcome: "success", targetType: "user", targetId: patient.id });
    const body: TherapistPatientRecord = {
      patient: { ...patient, email: user?.email ?? "", phone: user?.phoneNumber ?? "" },
      appointments: await appointmentDtos(appointments, dataBox),
      notes: notes.map(noteDto),
    };
    return c.json(body);
  });

  r.post("/patients/:id/notes", therapist, zValidator("json", clinicalNoteInputSchema, validationHook), async (c) => {
    const therapistId = c.get("user")!.id;
    const patient = await myPatient(c);
    const { body, appointmentId } = c.req.valid("json");
    if (appointmentId && !(await Appointment.exists({ _id: appointmentId, therapistId, patientId: patient.id }))) {
      fail(400, "invalid_input", "That session isn't one of this patient's.");
    }
    const note = await ClinicalNote.create({ therapistId, patientId: patient.id, appointmentId: appointmentId ?? null, bodyEnc: dataBox.seal(body) });
    await audit(c, { action: "clinical_note.create", outcome: "success", targetType: "clinical_note", targetId: String(note._id), meta: { patient: patient.id } });
    const res: ClinicalNoteResponse = { note: noteDto(note.toObject() as Note) };
    return c.json(res, 201);
  });

  r.put("/notes/:id", therapist, zValidator("json", clinicalNoteUpdateSchema, validationHook), async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Note not found.");
    // Only the therapist who wrote it: anyone else's isn't found.
    const note = await ClinicalNote.findOneAndUpdate(
      { _id: id, therapistId: c.get("user")!.id },
      { $set: { bodyEnc: dataBox.seal(c.req.valid("json").body), editedAt: new Date() } },
      { new: true },
    ).lean();
    if (!note) fail(404, "not_found", "Note not found.");
    await audit(c, { action: "clinical_note.update", outcome: "success", targetType: "clinical_note", targetId: id, meta: { patient: String(note.patientId) } });
    const res: ClinicalNoteResponse = { note: noteDto(note as Note) };
    return c.json(res);
  });

  return r;
}
