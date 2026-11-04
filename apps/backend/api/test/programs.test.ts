import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  adminUserExportSchema,
  apiErrorSchema,
  exerciseResponseSchema,
  exercisesResponseSchema,
  programResponseSchema,
  programsResponseSchema,
} from "@owalter/contracts";
import {
  AdminUser,
  Appointment,
  AuditLog,
  Exercise,
  Notification,
  Program,
  ProgressLog,
  RateLimit,
  User,
  WebSession,
  connectDb,
  disconnectDb,
  hashPassword,
} from "@owalter/db";
import { createApp } from "../src/app.js";
import { createAdminAccount } from "../src/admin/accounts.js";
import { totp } from "../src/auth/totp.js";
import { startMemoryDb } from "../src/dev/memory-db.js";
import { loadEnv } from "../src/env.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN });
const app = createApp(env, { mailer: { send: async () => undefined } });
const PASSWORD = "Programs-Synthetic-1";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const DAY = 86_400_000;
const today = () => new Date().toISOString().slice(0, 10);
const dayOffset = (n: number) => new Date(Date.now() + n * DAY).toISOString().slice(0, 10);

// Synthetic people only (BAA §9.1).
const PEOPLE = { patient: "programs.patient@example.com", other: "programs.other@example.com", doc: "programs.doc@example.com", otherDoc: "programs.otherdoc@example.com" } as const;
type Who = keyof typeof PEOPLE;
const ids = {} as Record<Who, string>;
const cookies = {} as Record<Who, string>;
let admin = "";
let squat = "";
let bridge = "";
let retired = "";

let memory: Awaited<ReturnType<typeof startMemoryDb>>;

const send = (method: string, path: string, body?: unknown, cookie?: string) =>
  app.request(path, {
    method,
    headers: {
      origin: /^\/(auth\/)?admin(\/|$)/.test(path) ? ADMIN_ORIGIN : ORIGIN,
      ...(body === undefined ? {} : { "content-type": "application/json" }),
      ...(cookie ? { cookie } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
const errorOf = async (res: Response) => apiErrorSchema.parse(await res.json()).error;
const cookieFrom = (res: Response, name = "ow_session") => {
  const m = (res.headers.get("set-cookie") ?? "").match(new RegExp(`${name}=([^;]+)`));
  return m ? `${name}=${m[1]}` : "";
};
const EXERCISE = {
  name: "Synthetic sit-to-stand",
  category: "Strength",
  bodyArea: "Knee & hip",
  difficulty: "Easy",
  equipment: "Chair",
  instructions: "Synthetic: stand up from the chair without using your hands, then sit back down slowly.",
  sets: 3,
  reps: 10,
};
const program = (overrides: Record<string, unknown> = {}) => ({
  patientId: ids.patient,
  title: "Synthetic knee strength, phase 1",
  note: "Synthetic: stop if the pain goes above 5.",
  startsOn: dayOffset(-3),
  weeks: 4,
  items: [
    { exerciseId: squat, sets: 3, reps: 8, timesPerWeek: 5 },
    { exerciseId: bridge, sets: 2, holdSeconds: 20, timesPerWeek: 3 },
  ],
  ...overrides,
});
const create = async (overrides = {}) => {
  const res = await send("POST", "/therapist/programs", program(overrides), cookies.doc);
  expect(res.status).toBe(201);
  return programResponseSchema.parse(await res.json()).program;
};
const log = (programId: string, body: Record<string, unknown>, who: Who = "patient") => send("POST", `/programs/${programId}/progress`, body, cookies[who]);

let cell = 0;
const appointment = (patientId: string, therapistId: string, status: string) => {
  const startsAt = new Date(Math.floor((Date.now() - 2 * DAY) / 900_000) * 900_000 + cell * 900_000);
  cell += 1;
  return Appointment.create({
    patientId, therapistId, serviceId: "in-person-45", serviceType: "in_person", durationMinutes: 45, priceCents: 9500,
    startsAt, endsAt: new Date(startsAt.getTime() + 45 * 60_000), slotKeys: [cell], active: false, status,
  });
};

beforeAll(async () => {
  memory = await startMemoryDb("test-programs");
  await connectDb(memory.uri("owalter-test-programs"));
  await Promise.all([AuditLog, RateLimit, WebSession, User, AdminUser, Appointment, Exercise, Program, ProgressLog, Notification].map((m) => m.init()));
  const password = await hashPassword(PASSWORD);
  const people: [Who, string, "patient" | "doctor"][] = [
    ["patient", "Rowan Synthetic", "patient"],
    ["other", "Sage Synthetic", "patient"],
    ["doc", "Dr. Program Synthetic", "doctor"],
    ["otherDoc", "Dr. Elsewhere Synthetic", "doctor"],
  ];
  for (const [key, name, userType] of people) {
    ids[key] = String((await User.create({ name, email: PEOPLE[key], password, userType, status: "approved", isVerified: true }))._id);
  }
  // In care: the patient had a session held with the therapist. The other patient never did.
  await appointment(ids.patient, ids.doc, "completed");
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await Promise.all([RateLimit.deleteMany({}), WebSession.deleteMany({}), AuditLog.deleteMany({}), Exercise.deleteMany({}), Program.deleteMany({}), ProgressLog.deleteMany({}), Notification.deleteMany({})]);
  await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  admin = cookieFrom(
    await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
    "ow_admin_session",
  );
  for (const key of Object.keys(PEOPLE) as Who[]) {
    cookies[key] = cookieFrom(await send("POST", "/auth/login", { email: PEOPLE[key], password: PASSWORD }));
  }
  const add = async (body: Record<string, unknown>) =>
    exerciseResponseSchema.parse(await (await send("POST", "/admin/exercises", body, admin)).json()).exercise.id;
  squat = await add(EXERCISE);
  bridge = await add({ ...EXERCISE, name: "Synthetic glute bridge hold", category: "Strength", reps: undefined, holdSeconds: 20, videoUrl: "https://youtu.be/abcdefghijk" });
  retired = await add({ ...EXERCISE, name: "Synthetic retired move", active: false });
});

describe("the exercise library (plan §6.5)", () => {
  it("is kept by admins, and checked", async () => {
    const list = exercisesResponseSchema.parse(await (await send("GET", "/admin/exercises", undefined, admin)).json());
    expect(list.exercises.map((e) => [e.name, e.active])).toEqual([
      ["Synthetic glute bridge hold", true],
      ["Synthetic sit-to-stand", true],
      ["Synthetic retired move", false],
    ]);
    expect(list.exercises.find((e) => e.id === bridge)).toMatchObject({ holdSeconds: 20, reps: null, videoUrl: "https://youtu.be/abcdefghijk" });
    for (const bad of [{ ...EXERCISE, reps: undefined }, { ...EXERCISE, videoUrl: "https://example.com/video" }, { ...EXERCISE, instructions: "short" }, { ...EXERCISE, category: "Dance" }]) {
      expect((await send("POST", "/admin/exercises", bad, admin)).status).toBe(400);
    }
    const updated = await send("PUT", `/admin/exercises/${squat}`, { active: false }, admin);
    expect(exerciseResponseSchema.parse(await updated.json()).exercise.active).toBe(false);
    expect(await AuditLog.countDocuments({ action: { $in: ["admin.exercise_create", "admin.exercise_update"] } })).toBe(4);
    expect((await send("POST", "/admin/exercises", EXERCISE, cookies.doc)).status).toBe(401);
  });

  it("offers therapists only what's in use", async () => {
    const res = exercisesResponseSchema.parse(await (await send("GET", "/exercises", undefined, cookies.doc)).json());
    expect(res.exercises.map((e) => e.name).sort()).toEqual(["Synthetic glute bridge hold", "Synthetic sit-to-stand"]);
    expect((await send("GET", "/exercises", undefined, cookies.patient)).status).toBe(403);
  });
});

describe("home programs (plan §6.5)", () => {
  it("are given only to the therapist's own patients, from the library, with the title sealed", async () => {
    const made = await create();
    expect(made).toMatchObject({ title: "Synthetic knee strength, phase 1", status: "active", weeks: 4, patient: { name: "Rowan Synthetic" } });
    expect(made.items.map((i) => [i.exercise.name, i.sets, i.reps, i.holdSeconds, i.timesPerWeek])).toEqual([
      ["Synthetic sit-to-stand", 3, 8, null, 5],
      ["Synthetic glute bridge hold", 2, null, 20, 3],
    ]);
    const stored = await Program.findById(made.id).lean();
    expect(JSON.stringify(stored)).not.toMatch(/knee strength|pain goes above/);
    expect(await Notification.countDocuments({ userId: ids.patient, event: "program.assigned" })).toBe(1);

    expect((await send("POST", "/therapist/programs", program({ patientId: ids.other }), cookies.doc)).status).toBe(404);
    expect((await send("POST", "/therapist/programs", program(), cookies.otherDoc)).status).toBe(404);
    const withRetired = await send("POST", "/therapist/programs", program({ items: [{ exerciseId: retired, sets: 1, reps: 5, timesPerWeek: 2 }] }), cookies.doc);
    expect(withRetired.status).toBe(400);
    expect((await errorOf(withRetired)).message).toContain("isn't in the library");
    const twice = await send("POST", "/therapist/programs", program({ items: [{ exerciseId: squat, sets: 1, reps: 5, timesPerWeek: 2 }, { exerciseId: squat, sets: 2, reps: 5, timesPerWeek: 2 }] }), cookies.doc);
    expect(twice.status).toBe(400);
    expect((await send("POST", "/therapist/programs", program({ items: [] }), cookies.doc)).status).toBe(400);
    expect((await send("POST", "/therapist/programs", program(), cookies.patient)).status).toBe(403);
  });

  it("are seen only by the patient and their therapist", async () => {
    const made = await create();
    const mine = programsResponseSchema.parse(await (await send("GET", "/programs", undefined, cookies.patient)).json());
    expect(mine.programs.map((p) => p.id)).toEqual([made.id]);
    expect(mine.programs[0]!.items[1]!.exercise.videoUrl).toBe("https://youtu.be/abcdefghijk");
    expect(programsResponseSchema.parse(await (await send("GET", "/programs", undefined, cookies.other)).json()).programs).toEqual([]);
    expect(programsResponseSchema.parse(await (await send("GET", "/therapist/programs", undefined, cookies.otherDoc)).json()).programs).toEqual([]);
    expect((await send("PUT", `/therapist/programs/${made.id}`, { status: "stopped" }, cookies.otherDoc)).status).toBe(404);
    expect(await AuditLog.countDocuments({ action: "program.list" })).toBe(1);
  });

  it("take a tick a day per exercise, with an optional pain score, and the therapist sees it", async () => {
    const made = await create();
    expect((await log(made.id, { exerciseId: squat, day: today(), done: true })).status).toBe(200);
    expect((await log(made.id, { exerciseId: squat, day: today(), done: true, pain: 3 })).status).toBe(200);
    expect((await log(made.id, { exerciseId: bridge, day: dayOffset(-1), done: true, pain: 1 })).status).toBe(200);
    expect(await ProgressLog.countDocuments()).toBe(2);
    const seen = programsResponseSchema.parse(await (await send("GET", "/therapist/programs", undefined, cookies.doc)).json()).programs[0]!;
    expect(seen.logs).toEqual([
      { exerciseId: bridge, day: dayOffset(-1), pain: 1 },
      { exerciseId: squat, day: today(), pain: 3 },
    ]);
    expect((await log(made.id, { exerciseId: squat, day: today(), done: false })).status).toBe(200);
    expect(await ProgressLog.countDocuments()).toBe(1);
  });

  it("refuse ticks for days or exercises the program doesn't cover", async () => {
    const made = await create();
    for (const body of [
      { exerciseId: squat, day: dayOffset(-4), done: true },
      { exerciseId: squat, day: dayOffset(-3 + 28), done: true },
      { exerciseId: squat, day: dayOffset(2), done: true },
      { exerciseId: retired, day: today(), done: true },
      { exerciseId: squat, day: today(), done: true, pain: 11 },
    ]) {
      expect((await log(made.id, body)).status, JSON.stringify(body)).toBe(400);
    }
    expect((await log(made.id, { exerciseId: squat, day: today(), done: true }, "other")).status).toBe(404);
    expect((await send("POST", `/programs/${made.id}/progress`, { exerciseId: squat, day: today(), done: true }, cookies.doc)).status).toBe(403);

    expect((await send("PUT", `/therapist/programs/${made.id}`, { status: "completed" }, cookies.doc)).status).toBe(200);
    const ended = await log(made.id, { exerciseId: squat, day: today(), done: true });
    expect(ended.status).toBe(409);
    expect((await errorOf(ended)).code).toBe("invalid_state");
  });

  it("can be changed and ended by their therapist", async () => {
    const made = await create();
    const res = await send("PUT", `/therapist/programs/${made.id}`, { title: "Synthetic knee strength, phase 2", items: [{ exerciseId: bridge, sets: 3, holdSeconds: 30, timesPerWeek: 4 }] }, cookies.doc);
    const changed = programResponseSchema.parse(await res.json()).program;
    expect(changed.title).toBe("Synthetic knee strength, phase 2");
    expect(changed.items.map((i) => i.exercise.name)).toEqual(["Synthetic glute bridge hold"]);
    const done = programResponseSchema.parse(await (await send("PUT", `/therapist/programs/${made.id}`, { status: "completed" }, cookies.doc)).json()).program;
    expect(done.status).toBe("completed");
    expect(done.endedAt).not.toBeNull();
    expect(await AuditLog.countDocuments({ action: "program.update", targetId: made.id })).toBe(2);
  });

  it("go with the patient's export", async () => {
    const made = await create();
    await log(made.id, { exerciseId: squat, day: today(), done: true, pain: 2 });
    const exported = adminUserExportSchema.parse(await (await send("GET", `/admin/users/${ids.patient}/export`, undefined, admin)).json());
    expect(exported.programs).toMatchObject([{ title: "Synthetic knee strength, phase 1", logs: [{ exerciseId: squat, pain: 2 }] }]);
    const theirs = adminUserExportSchema.parse(await (await send("GET", `/admin/users/${ids.doc}/export`, undefined, admin)).json());
    expect(theirs.programs).toEqual([]);
  });
});
