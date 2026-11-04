import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  DELETED_ACCOUNT_ID,
  DELETED_ACCOUNT_NAME,
  exerciseInputSchema,
  exerciseUpdateSchema,
  programInputSchema,
  programUpdateSchema,
  progressInputSchema,
  type Exercise as ExerciseDto,
  type ExerciseResponse,
  type ExercisesResponse,
  type OkResponse,
  type Program as ProgramDto,
  type ProgramResponse,
  type ProgramsResponse,
} from "@owalter/contracts";
import { Exercise, Program, ProgressLog, User, type ExerciseDoc } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { careCounterparts } from "../lib/care.js";
import { fail } from "../lib/http.js";
import type { SecretBox } from "../lib/secret-box.js";
import { recordNotifications } from "../notifications/notify.js";

type Ex = ExerciseDoc & { _id: mongoose.Types.ObjectId };
/** A program as `.lean()` returns it: plain arrays, not Mongoose's document arrays. */
export type PlainProgram = {
  _id: mongoose.Types.ObjectId;
  therapistId: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  titleEnc: string;
  noteEnc?: string | null;
  startsOn: string;
  weeks: number;
  status: string;
  endedAt?: Date | null;
  items: { exerciseId: mongoose.Types.ObjectId; sets: number; reps?: number | null; holdSeconds?: number | null; timesPerWeek: number }[];
};
type Prog = PlainProgram;

const exerciseDto = (e: Ex): ExerciseDto => ({
  id: String(e._id),
  name: e.name,
  category: e.category as ExerciseDto["category"],
  bodyArea: e.bodyArea,
  difficulty: e.difficulty as ExerciseDto["difficulty"],
  equipment: e.equipment ?? "",
  instructions: e.instructions,
  sets: e.sets,
  reps: e.reps ?? null,
  holdSeconds: e.holdSeconds ?? null,
  videoUrl: e.videoUrl ?? null,
  active: e.active,
});

/** "YYYY-MM-DD" plus whole days. */
const addDays = (day: string, n: number) => {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
};

/** Programs with their exercises, people and logs, ready to send. */
export async function programDtos(docs: Prog[], dataBox: SecretBox): Promise<ProgramDto[]> {
  const exerciseIds = [...new Set(docs.flatMap((p) => p.items.map((i) => String(i.exerciseId))))];
  const peopleIds = [...new Set(docs.flatMap((p) => [String(p.patientId), String(p.therapistId)]))].filter((id) => id !== DELETED_ACCOUNT_ID);
  const [exercises, people, logs] = await Promise.all([
    Exercise.find({ _id: { $in: exerciseIds } }).lean() as Promise<Ex[]>,
    User.find({ _id: { $in: peopleIds } }).select("name").lean(),
    ProgressLog.find({ programId: { $in: docs.map((p) => p._id) } }).sort({ day: 1 }).lean(),
  ]);
  const exById = new Map(exercises.map((e) => [String(e._id), e]));
  const names = new Map(people.map((u) => [String(u._id), u.name ?? ""]));
  names.set(DELETED_ACCOUNT_ID, DELETED_ACCOUNT_NAME);
  const person = (id: unknown) => ({ id: String(id), name: names.get(String(id)) ?? "" });

  return docs.map((p) => ({
    id: String(p._id),
    title: dataBox.open(p.titleEnc),
    note: p.noteEnc ? dataBox.open(p.noteEnc) : "",
    startsOn: p.startsOn,
    weeks: p.weeks,
    status: p.status as ProgramDto["status"],
    endedAt: p.endedAt ? p.endedAt.toISOString() : null,
    patient: person(p.patientId),
    therapist: person(p.therapistId),
    items: p.items.flatMap((i) => {
      const e = exById.get(String(i.exerciseId));
      return e ? [{ exercise: exerciseDto(e), sets: i.sets, reps: i.reps ?? null, holdSeconds: i.holdSeconds ?? null, timesPerWeek: i.timesPerWeek }] : [];
    }),
    logs: logs
      .filter((l) => String(l.programId) === String(p._id))
      .map((l) => ({ exerciseId: String(l.exerciseId), day: l.day, pain: l.pain ?? null })),
  }));
}

/** The practice's exercise library, kept by admins (plan §6.5). Nothing in it is about a patient. */
export function adminExerciseRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", async (c) => {
    const rows = (await Exercise.find().sort({ active: -1, name: 1 }).lean()) as Ex[];
    const body: ExercisesResponse = { exercises: rows.map(exerciseDto) };
    return c.json(body);
  });

  r.post("/", zValidator("json", exerciseInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    const created = await Exercise.create({ ...input, createdBy: c.get("user")!.id });
    await audit(c, { action: "admin.exercise_create", outcome: "success", targetType: "exercise", targetId: String(created._id) });
    const body: ExerciseResponse = { exercise: exerciseDto(created.toObject() as Ex) };
    return c.json(body, 201);
  });

  r.put("/:id", zValidator("json", exerciseUpdateSchema, validationHook), async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Exercise not found.");
    const input = c.req.valid("json");
    const updated = (await Exercise.findByIdAndUpdate(id, { $set: input }, { new: true }).lean()) as Ex | null;
    if (!updated) fail(404, "not_found", "Exercise not found.");
    await audit(c, { action: "admin.exercise_update", outcome: "success", targetType: "exercise", targetId: id, meta: { fields: Object.keys(input).join(",") } });
    const body: ExerciseResponse = { exercise: exerciseDto(updated) };
    return c.json(body);
  });

  return r;
}

/**
 * Home programs (plan §6.5): a therapist gives one of their patients a set of
 * exercises from the library, with their own dose; the patient ticks them
 * off day by day, with a pain score if they like. Only the two of them see a
 * program; anyone else's isn't found. Opening and changing them is audited.
 */
export function programRoutes(dataBox: SecretBox) {
  const r = new Hono<AppEnv>();

  /* ------------------------------ Library, read ----------------------------- */

  r.get("/exercises", requireRole("therapist"), async (c) => {
    const rows = (await Exercise.find({ active: true }).sort({ name: 1 }).lean()) as Ex[];
    const body: ExercisesResponse = { exercises: rows.map(exerciseDto) };
    return c.json(body);
  });

  /* -------------------------------- Therapists ------------------------------- */

  /** The library exercises a program may use: every one must exist and be on offer. */
  const assertExercises = async (ids: string[]) => {
    const found = await Exercise.countDocuments({ _id: { $in: ids }, active: true });
    if (found !== new Set(ids).size) fail(400, "invalid_input", "One of those exercises isn't in the library any more.");
  };

  const myProgram = async (c: Context<AppEnv>, role: "therapist" | "patient") => {
    const id = c.req.param("id");
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", "Program not found.");
    const doc = (await Program.findOne({ _id: id, [role === "therapist" ? "therapistId" : "patientId"]: c.get("user")!.id }).lean()) as unknown as Prog | null;
    if (!doc) fail(404, "not_found", "Program not found.");
    return doc;
  };

  r.get("/therapist/programs", requireRole("therapist"), async (c) => {
    const docs = (await Program.find({ therapistId: c.get("user")!.id }).sort({ _id: -1 }).lean()) as unknown as Prog[];
    await audit(c, { action: "program.list", outcome: "success", meta: { count: docs.length } });
    const body: ProgramsResponse = { programs: await programDtos(docs, dataBox) };
    return c.json(body);
  });

  r.post("/therapist/programs", requireRole("therapist"), zValidator("json", programInputSchema, validationHook), async (c) => {
    const therapist = c.get("user")!;
    const input = c.req.valid("json");
    // Only for someone in their care: a session with them confirmed or held.
    if (!(await careCounterparts(therapist)).some((p) => p.id === input.patientId)) fail(404, "not_found", "Patient not found.");
    await assertExercises(input.items.map((i) => i.exerciseId));
    const created = await Program.create({
      therapistId: therapist.id,
      patientId: input.patientId,
      titleEnc: dataBox.seal(input.title),
      noteEnc: input.note ? dataBox.seal(input.note) : null,
      startsOn: input.startsOn,
      weeks: input.weeks,
      items: input.items,
    });
    await audit(c, { action: "program.create", outcome: "success", targetType: "program", targetId: String(created._id), meta: { patient: input.patientId } });
    await recordNotifications([{ userId: input.patientId, event: "program.assigned", by: "therapist" }]);
    const [program] = await programDtos([created.toObject() as unknown as Prog], dataBox);
    const body: ProgramResponse = { program: program! };
    return c.json(body, 201);
  });

  r.put("/therapist/programs/:id", requireRole("therapist"), zValidator("json", programUpdateSchema, validationHook), async (c) => {
    const current = await myProgram(c, "therapist");
    const input = c.req.valid("json");
    if (input.items) await assertExercises(input.items.map((i) => i.exerciseId));
    const $set: Record<string, unknown> = {};
    if (input.title !== undefined) $set.titleEnc = dataBox.seal(input.title);
    if (input.note !== undefined) $set.noteEnc = input.note ? dataBox.seal(input.note) : null;
    for (const key of ["startsOn", "weeks", "items"] as const) if (input[key] !== undefined) $set[key] = input[key];
    if (input.status !== undefined && input.status !== current.status) {
      $set.status = input.status;
      $set.endedAt = input.status === "active" ? null : new Date();
    }
    const updated = (await Program.findByIdAndUpdate(current._id, { $set }, { new: true }).lean()) as unknown as Prog;
    await audit(c, { action: "program.update", outcome: "success", targetType: "program", targetId: String(current._id), meta: { fields: Object.keys(input).join(",") } });
    const [program] = await programDtos([updated], dataBox);
    const body: ProgramResponse = { program: program! };
    return c.json(body);
  });

  /* --------------------------------- Patients -------------------------------- */

  r.get("/programs", requireRole("patient"), async (c) => {
    const docs = (await Program.find({ patientId: c.get("user")!.id }).sort({ status: 1, _id: -1 }).lean()) as unknown as Prog[];
    const body: ProgramsResponse = { programs: await programDtos(docs, dataBox) };
    return c.json(body);
  });

  r.post("/programs/:id/progress", requireRole("patient"), zValidator("json", progressInputSchema, validationHook), async (c) => {
    const program = await myProgram(c, "patient");
    const { exerciseId, day, done, pain } = c.req.valid("json");
    if (program.status !== "active") fail(409, "invalid_state", "This program has ended. Ask your therapist if you'd like to keep going.");
    if (!program.items.some((i) => String(i.exerciseId) === exerciseId)) fail(400, "invalid_input", "That exercise isn't in this program.");
    // Only days the program covers, and not ahead of anyone's today (UTC+14 is the earliest).
    const ahead = new Date(Date.now() + 14 * 3_600_000).toISOString().slice(0, 10);
    if (day < program.startsOn || day >= addDays(program.startsOn, program.weeks * 7) || day > ahead) {
      fail(400, "invalid_input", "That day isn't part of this program.");
    }
    const key = { programId: program._id, exerciseId, day };
    if (done) {
      await ProgressLog.updateOne(key, { $set: { pain: pain ?? null }, $setOnInsert: { patientId: program.patientId } }, { upsert: true });
    } else {
      await ProgressLog.deleteOne(key);
    }
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
