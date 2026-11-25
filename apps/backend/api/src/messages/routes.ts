import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  MESSAGES_PAGE,
  sendMessageInputSchema,
  threadMessagesQuerySchema,
  type ChatMessage,
  type MessageThread,
  type MessageThreadsResponse,
  type MessagesUnreadResponse,
  type SendMessageResponse,
  type ThreadMessagesResponse,
} from "@owalter/contracts";
import { Conversation, Message, User, type ConversationDoc, type MessageDoc } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit, type AuditEntry } from "../lib/audit.js";
import { careCounterparts, type Party } from "../lib/care.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice, wantsMessageEmails } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";

/** Messages one person may send in ten minutes: plenty for a conversation, not for a flood. */
export const MESSAGE_SEND_LIMIT = { max: 30, windowSeconds: 10 * 60 } as const;
/** Reading a thread is audited at most once per person per thread in this window, so polling doesn't flood the log. */
export const MESSAGE_AUDIT_SECONDS = 5 * 60;
const PREVIEW = 140;

type Convo = ConversationDoc & { _id: mongoose.Types.ObjectId };
type Msg = MessageDoc & { _id: mongoose.Types.ObjectId; createdAt?: Date };
type Role = "patient" | "therapist";

/**
 * Messages between a patient and their therapist (plan §6.4, ADR 0002: in
 * the web database). Only people in each other's care can write to each
 * other: a session between them confirmed or held, both accounts usable.
 * Anyone else's thread isn't found. Text is sealed at rest; the other side
 * gets a notice-only email when a thread goes from read to unread.
 */
export function messageRoutes(mailer: Mailer, dataBox: SecretBox) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("patient", "therapist"));

  const pair = (role: Role, me: string, other: string) =>
    role === "patient" ? { patientId: me, therapistId: other } : { patientId: other, therapistId: me };
  const readField = (role: Role) => (role === "patient" ? "patientReadAt" : "therapistReadAt");
  const otherReadField = (role: Role) => (role === "patient" ? "therapistReadAt" : "patientReadAt");
  const toDto = (m: Msg, role: Role): ChatMessage => ({
    id: String(m._id),
    mine: m.senderRole === role,
    body: dataBox.open(m.bodyEnc),
    sentAt: (m.createdAt ?? new Date()).toISOString(),
  });
  /** Messages from the other side the viewer hasn't opened yet. */
  const unreadIn = (c: Convo, role: Role) =>
    Message.countDocuments({
      conversationId: c._id,
      senderRole: role === "patient" ? "therapist" : "patient",
      ...(c[readField(role)] ? { createdAt: { $gt: c[readField(role)] } } : {}),
    });

  /** Audits a read, at most once per window for the same viewer and key. */
  const auditRead = async (c: Context<AppEnv>, key: string, entry: AuditEntry) => {
    if ((await limiter.hit(`audit:messages:${c.get("user")!.id}:${key}`, MESSAGE_AUDIT_SECONDS)) === 1) await audit(c, entry);
  };

  /** The person named in the URL, if the viewer is in their care; otherwise 404. */
  const counterpart = async (c: Context<AppEnv>): Promise<Party> => {
    const id = c.req.param("id") ?? "";
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Conversation not found.");
    const party = (await careCounterparts(c.get("user")!)).find((p) => p.id === id);
    if (!party) fail(404, "not_found", "Conversation not found.");
    return party;
  };

  r.get("/unread", async (c) => {
    const viewer = c.get("user")!;
    const role = viewer.role as Role;
    const mine = await Conversation.find({ [role === "patient" ? "patientId" : "therapistId"]: viewer.id, active: true }).lean();
    const counts = await Promise.all(mine.map((x) => unreadIn(x as Convo, role)));
    const body: MessagesUnreadResponse = { unread: counts.reduce((a, b) => a + b, 0) };
    return c.json(body);
  });

  r.get("/threads", async (c) => {
    const viewer = c.get("user")!;
    const role = viewer.role as Role;
    const people = await careCounterparts(viewer);
    const convos = (await Conversation.find({
      [role === "patient" ? "patientId" : "therapistId"]: viewer.id,
      [role === "patient" ? "therapistId" : "patientId"]: { $in: people.map((p) => p.id) },
      active: true,
    }).lean()) as Convo[];
    const byOther = new Map(convos.map((x) => [String(role === "patient" ? x.therapistId : x.patientId), x]));

    const threads: MessageThread[] = await Promise.all(
      people.map(async (p) => {
        const convo = byOther.get(p.id);
        const last = convo ? ((await Message.findOne({ conversationId: convo._id }).sort({ _id: -1 }).lean()) as Msg | null) : null;
        const body = last ? dataBox.open(last.bodyEnc) : "";
        return {
          with: p,
          lastMessage: last
            ? { preview: body.length > PREVIEW ? `${body.slice(0, PREVIEW - 1)}…` : body, sentAt: (last.createdAt ?? new Date()).toISOString(), mine: last.senderRole === role }
            : null,
          unread: convo ? await unreadIn(convo, role) : 0,
        };
      }),
    );
    // Most recent conversation first; people not yet written to after, by name.
    threads.sort((a, b) => (b.lastMessage?.sentAt ?? "").localeCompare(a.lastMessage?.sentAt ?? "") || a.with.name.localeCompare(b.with.name, "en-US"));

    await auditRead(c, "threads", { action: "message.thread_list", outcome: "success", meta: { count: threads.length } });
    const res: MessageThreadsResponse = { threads, unread: threads.reduce((n, t) => n + t.unread, 0) };
    return c.json(res);
  });

  r.get("/threads/:id", zValidator("query", threadMessagesQuerySchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const role = viewer.role as Role;
    const party = await counterpart(c);
    const { before, after } = c.req.valid("query");
    const convo = (await Conversation.findOne({ ...pair(role, viewer.id, party.id), active: true }).lean()) as Convo | null;

    let messages: Msg[] = [];
    let olderBefore: string | null = null;
    if (convo) {
      if (after) {
        messages = (await Message.find({ conversationId: convo._id, _id: { $gt: after } }).sort({ _id: 1 }).limit(MESSAGES_PAGE).lean()) as Msg[];
      } else {
        const page = (await Message.find({ conversationId: convo._id, ...(before ? { _id: { $lt: before } } : {}) })
          .sort({ _id: -1 })
          .limit(MESSAGES_PAGE + 1)
          .lean()) as Msg[];
        messages = page.slice(0, MESSAGES_PAGE).reverse();
        olderBefore = page.length > MESSAGES_PAGE ? String(messages[0]!._id) : null;
      }
      // Opening the thread reads it: written only when something arrived since the last read, so a
      // thread left open (polling) doesn't rewrite the conversation every few seconds.
      const readAt = convo[readField(role)];
      if (!readAt || (convo.lastMessageAt && convo.lastMessageAt > readAt)) {
        await Conversation.updateOne({ _id: convo._id }, { $set: { [readField(role)]: new Date() } });
      }
    }
    if (!after || messages.length > 0) {
      await auditRead(c, party.id, { action: "message.read", outcome: "success", targetType: "user", targetId: party.id, meta: { count: messages.length } });
    }
    const body: ThreadMessagesResponse = {
      with: party,
      messages: messages.map((m) => toDto(m, role)),
      olderBefore,
      theyReadAt: convo?.[otherReadField(role)]?.toISOString() ?? null,
    };
    return c.json(body);
  });

  r.post("/threads/:id", zValidator("json", sendMessageInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const role = viewer.role as Role;
    const party = await counterpart(c);
    const limits = [{ key: `messages:send:${viewer.id}`, ...MESSAGE_SEND_LIMIT }];
    const { blocked, firstRefusal } = await limiter.reserve(limits);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "message.send", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "You've sent a lot of messages. Please wait a few minutes and try again.");
    }

    const now = new Date();
    const keys = { ...pair(role, viewer.id, party.id), active: true };
    let convo: Convo;
    try {
      convo = (await Conversation.findOneAndUpdate(keys, { $setOnInsert: keys }, { upsert: true, new: true }).lean()) as Convo;
    } catch (err) {
      // Two first messages at once: the other made the thread.
      if ((err as { code?: number }).code !== 11000) throw err;
      convo = (await Conversation.findOne(keys).lean()) as Convo;
    }
    // Whether the other side had caught up: then this message makes the thread unread, and they're emailed once.
    const theyWereCaughtUp = (await unreadIn(convo, role === "patient" ? "therapist" : "patient")) === 0;

    const message = await Message.create({ conversationId: convo._id, senderRole: role, bodyEnc: dataBox.seal(c.req.valid("json").body) });
    await Conversation.updateOne({ _id: convo._id }, { $set: { lastMessageAt: now, [readField(role)]: now } });
    await audit(c, { action: "message.send", outcome: "success", targetType: "user", targetId: party.id });

    if (theyWereCaughtUp) {
      const other = await User.findById(party.id).select("email notificationPrefs").lean();
      if (other?.email && wantsMessageEmails(other)) sendNotice(mailer, other.email, NOTICES.newMessage());
    }
    const body: SendMessageResponse = { message: toDto(message.toObject() as Msg, role) };
    return c.json(body, 201);
  });

  return r;
}
