import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import {
  MESSAGES_PAGE,
  adminDeleteUserResponseSchema,
  adminUserExportSchema,
  apiErrorSchema,
  messageThreadsResponseSchema,
  messagesUnreadResponseSchema,
  sendMessageResponseSchema,
  threadMessagesResponseSchema,
} from "@owalter/contracts";
import {
  AdminUser,
  Appointment,
  AuditLog,
  Conversation,
  Message,
  RateLimit,
  TherapistProfile,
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
import type { MailMessage } from "../src/lib/mailer.js";
import { MESSAGE_SEND_LIMIT } from "../src/messages/routes.js";
import { createSecretBox } from "../src/lib/secret-box.js";

const ORIGIN = "http://localhost:3000";
const ADMIN_ORIGIN = "http://localhost:3001";
const env = loadEnv({ NODE_ENV: "test", WEB_ORIGINS: ORIGIN, ADMIN_ORIGINS: ADMIN_ORIGIN, DELETED_ACCOUNT_APPOINTMENTS: "anonymise" });
const outbox: MailMessage[] = [];
const app = createApp(env, { mailer: { send: async (m) => void outbox.push(m) } });
const PASSWORD = "Messages-Synthetic-1";
const ADMIN = { name: "Admin Synthetic", email: "admin@example.com", password: "Admin-Pass-2026", secret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP" };
const DAY = 86_400_000;

// Synthetic people only (BAA §9.1).
const PEOPLE = {
  patient: "messages.patient@example.com",
  doc: "messages.doc@example.com",
  asked: "messages.asked@example.com",
  otherPatient: "messages.other@example.com",
} as const;
const ids: Record<keyof typeof PEOPLE, string> = { patient: "", doc: "", asked: "", otherPatient: "" };
const cookies: Record<keyof typeof PEOPLE, string> = { patient: "", doc: "", asked: "", otherPatient: "" };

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
const settle = () => new Promise((r) => setTimeout(r, 10));
const write = (from: keyof typeof PEOPLE, to: keyof typeof PEOPLE, body: string) => send("POST", `/messages/threads/${ids[to]}`, { body }, cookies[from]);
const thread = async (who: keyof typeof PEOPLE, other: keyof typeof PEOPLE, q = "") =>
  threadMessagesResponseSchema.parse(await (await send("GET", `/messages/threads/${ids[other]}${q}`, undefined, cookies[who])).json());
const unread = async (who: keyof typeof PEOPLE) =>
  messagesUnreadResponseSchema.parse(await (await send("GET", "/messages/unread", undefined, cookies[who])).json()).unread;

let cell = 0;
const appointment = (patientId: string, therapistId: string, offset: number, status: string) => {
  const startsAt = new Date(Math.floor((Date.now() + offset) / 900_000) * 900_000);
  cell += 1;
  return Appointment.create({
    patientId, therapistId, serviceId: "in-person-45", serviceType: "in_person", durationMinutes: 45, priceCents: 9500,
    startsAt, endsAt: new Date(startsAt.getTime() + 45 * 60_000), slotKeys: [cell], active: status === "confirmed" || status === "requested", status,
  });
};

beforeAll(async () => {
  memory = await startMemoryDb("test-messages");
  await connectDb(memory.uri("owalter-test-messages"));
  await Promise.all([AuditLog, RateLimit, WebSession, User, AdminUser, TherapistProfile, Appointment, Conversation, Message].map((m) => m.init()));
  await createAdminAccount({ ...ADMIN, totpSecret: ADMIN.secret, box: createSecretBox(env.MFA_ENCRYPTION_KEY) });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  outbox.length = 0;
  await Promise.all([
    RateLimit.deleteMany({}),
    WebSession.deleteMany({}),
    AuditLog.deleteMany({}),
    Appointment.deleteMany({}),
    Conversation.deleteMany({}),
    Message.deleteMany({}),
    User.deleteMany({}),
    TherapistProfile.deleteMany({}),
  ]);
  const password = await hashPassword(PASSWORD);
  const make = async (key: keyof typeof PEOPLE, name: string, userType: "patient" | "doctor") => {
    ids[key] = String((await User.create({ name, email: PEOPLE[key], password, userType, status: "approved", isVerified: true }))._id);
  };
  await make("patient", "Morgan Synthetic", "patient");
  await make("doc", "Dr. Message Synthetic", "doctor");
  await make("asked", "Dr. Only Asked Synthetic", "doctor");
  await make("otherPatient", "Quinn Synthetic", "patient");
  await TherapistProfile.create({ userId: ids.doc, title: "Physical Therapist", location: "Synthetic Clinic", timeZone: "America/New_York", availability: [], services: [] });
  // In care: a session held. Only asked: a request nobody answered yet, so no thread.
  await appointment(ids.patient, ids.doc, -3 * DAY, "completed");
  await appointment(ids.patient, ids.asked, 4 * DAY, "requested");
  for (const key of Object.keys(PEOPLE) as (keyof typeof PEOPLE)[]) {
    const res = await send("POST", "/auth/login", { email: PEOPLE[key], password: PASSWORD });
    expect(res.status).toBe(200);
    cookies[key] = cookieFrom(res);
  }
});

describe("messages (plan §6.4)", () => {
  it("open a thread only between people in each other's care", async () => {
    const mine = messageThreadsResponseSchema.parse(await (await send("GET", "/messages/threads", undefined, cookies.patient)).json());
    expect(mine.threads).toMatchObject([{ with: { id: ids.doc, name: "Dr. Message Synthetic", title: "Physical Therapist" }, lastMessage: null, unread: 0 }]);
    const theirs = messageThreadsResponseSchema.parse(await (await send("GET", "/messages/threads", undefined, cookies.doc)).json());
    expect(theirs.threads.map((t) => [t.with.name, t.with.title])).toEqual([["Morgan Synthetic", "Patient"]]);

    for (const [from, to] of [["patient", "asked"], ["patient", "otherPatient"], ["doc", "otherPatient"], ["otherPatient", "doc"]] as const) {
      const res = await write(from, to, "Synthetic hello");
      expect(res.status, `${from} → ${to}`).toBe(404);
      expect((await errorOf(res)).code).toBe("not_found");
      expect((await send("GET", `/messages/threads/${ids[to]}`, undefined, cookies[from])).status).toBe(404);
    }
    expect((await send("GET", "/messages/threads/not-an-id", undefined, cookies.patient)).status).toBe(404);
    expect((await send("GET", "/messages/threads")).status).toBe(401);
  });

  it("deliver both ways, count unread, and mark read on opening", async () => {
    const sent = await write("patient", "doc", "Synthetic: is it normal for my knee to click on stairs?");
    expect(sent.status).toBe(201);
    expect(sendMessageResponseSchema.parse(await sent.json()).message).toMatchObject({ mine: true, body: "Synthetic: is it normal for my knee to click on stairs?" });
    expect(await unread("doc")).toBe(1);
    expect(await unread("patient")).toBe(0);

    const list = messageThreadsResponseSchema.parse(await (await send("GET", "/messages/threads", undefined, cookies.doc)).json());
    expect(list.threads[0]).toMatchObject({ unread: 1, lastMessage: { mine: false, preview: "Synthetic: is it normal for my knee to click on stairs?" } });

    const opened = await thread("doc", "patient");
    expect(opened.messages.map((m) => [m.mine, m.body])).toEqual([[false, "Synthetic: is it normal for my knee to click on stairs?"]]);
    expect(await unread("doc")).toBe(0);

    expect((await write("doc", "patient", "Synthetic: yes, if it doesn't hurt. Keep going.")).status).toBe(201);
    const patientView = await thread("patient", "doc");
    expect(patientView.messages.map((m) => m.mine)).toEqual([true, false]);
    expect(patientView.theyReadAt).not.toBeNull();
  });

  it("are sealed at rest, and the audit log holds no text", async () => {
    await write("patient", "doc", "Synthetic: my left ankle swelled after the walk.");
    const stored = await Message.findOne().lean();
    expect(JSON.stringify(stored)).not.toContain("ankle");
    expect(JSON.stringify(await AuditLog.find().lean())).not.toContain("ankle");
  });

  it("email once when a thread goes unread, and not at all when turned off", async () => {
    for (const n of [1, 2, 3]) await write("patient", "doc", `Synthetic message ${n}`);
    await settle();
    expect(outbox.filter((m) => m.to === PEOPLE.doc).map((m) => m.subject)).toEqual(["You have a new message"]);
    expect(outbox.some((m) => m.text.includes("Synthetic message"))).toBe(false);

    await thread("doc", "patient");
    await write("patient", "doc", "Synthetic message 4");
    await settle();
    expect(outbox.filter((m) => m.to === PEOPLE.doc)).toHaveLength(2);

    expect((await send("PUT", "/account", { notifications: { messageEmails: false } }, cookies.doc)).status).toBe(200);
    await thread("doc", "patient");
    await write("patient", "doc", "Synthetic message 5");
    await settle();
    expect(outbox.filter((m) => m.to === PEOPLE.doc)).toHaveLength(2);
  });

  it("poll for what's new, and page back through older messages", async () => {
    const convoMessages = async (n: number) => {
      for (let i = 0; i < n; i++) await write(i % 2 ? "doc" : "patient", i % 2 ? "patient" : "doc", `Synthetic ${i}`);
    };
    await convoMessages(3);
    const first = await thread("patient", "doc");
    const lastId = first.messages.at(-1)!.id;
    expect((await thread("patient", "doc", `?after=${lastId}`)).messages).toEqual([]);
    await write("doc", "patient", "Synthetic newest");
    expect((await thread("patient", "doc", `?after=${lastId}`)).messages.map((m) => m.body)).toEqual(["Synthetic newest"]);

    await Message.deleteMany({});
    const convo = await Conversation.findOne().lean();
    await Message.insertMany(Array.from({ length: MESSAGES_PAGE + 5 }, (_, i) => ({ conversationId: convo!._id, senderRole: "patient", bodyEnc: createSecretBox(env.DATA_ENCRYPTION_KEY).seal(`Synthetic page ${i}`) })));
    const page = await thread("doc", "patient");
    expect(page.messages).toHaveLength(MESSAGES_PAGE);
    expect(page.messages.at(-1)!.body).toBe(`Synthetic page ${MESSAGES_PAGE + 4}`);
    const older = await thread("doc", "patient", `?before=${page.olderBefore}`);
    expect(older.messages.map((m) => m.body)).toEqual([0, 1, 2, 3, 4].map((i) => `Synthetic page ${i}`));
    expect(older.olderBefore).toBeNull();
  });

  it("audit reading at most once per thread per few minutes, so polling doesn't flood the log", async () => {
    await write("patient", "doc", "Synthetic");
    await thread("doc", "patient");
    await thread("doc", "patient");
    await send("GET", "/messages/threads", undefined, cookies.doc);
    await send("GET", "/messages/threads", undefined, cookies.doc);
    expect(await AuditLog.countDocuments({ action: "message.read", actorId: ids.doc })).toBe(1);
    expect(await AuditLog.countDocuments({ action: "message.thread_list", actorId: ids.doc })).toBe(1);
    expect(await AuditLog.countDocuments({ action: "message.send" })).toBe(1);
  });

  it("limit how many can be sent in a few minutes", async () => {
    for (let i = 0; i < MESSAGE_SEND_LIMIT.max; i++) expect((await write("patient", "doc", `Synthetic ${i}`)).status).toBe(201);
    const blocked = await write("patient", "doc", "Synthetic one too many");
    expect(blocked.status).toBe(429);
    expect((await errorOf(blocked)).code).toBe("rate_limited");
    for (const body of ["", "   ", "x".repeat(4001)]) expect((await write("doc", "patient", body)).status).toBe(400);
  });

  it("close when the therapist is suspended, and go with a deleted patient", async () => {
    await write("patient", "doc", "Synthetic: see you Thursday.");
    const admin = cookieFrom(
      await send("POST", "/auth/admin/login", { email: ADMIN.email, password: ADMIN.password, code: totp(ADMIN.secret) }),
      "ow_admin_session",
    );
    const exported = adminUserExportSchema.parse(await (await send("GET", `/admin/users/${ids.patient}/export`, undefined, admin)).json());
    expect(exported.messages).toMatchObject([{ with: { name: "Dr. Message Synthetic" }, from: "patient", body: "Synthetic: see you Thursday." }]);

    expect((await send("POST", `/admin/users/${ids.doc}/status`, { status: "suspended" }, admin)).status).toBe(200);
    const after = messageThreadsResponseSchema.parse(await (await send("GET", "/messages/threads", undefined, cookies.patient)).json());
    expect(after.threads).toEqual([]);
    expect((await write("patient", "doc", "Synthetic")).status).toBe(404);

    expect((await send("POST", `/admin/users/${ids.patient}/status`, { status: "suspended" }, admin)).status).toBe(200);
    const deleted = await send("POST", `/admin/users/${ids.patient}/delete`, { confirmEmail: PEOPLE.patient }, admin);
    expect(deleted.status).toBe(200);
    adminDeleteUserResponseSchema.parse(await deleted.json());
    expect(await Conversation.countDocuments()).toBe(0);
    expect(await Message.countDocuments()).toBe(0);
    await AdminUser.updateMany({}, { $set: { totpLastStep: 0 } });
  });
});
