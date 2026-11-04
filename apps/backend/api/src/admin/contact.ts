import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import { adminContactRequestsQuerySchema, type AdminContactRequest } from "@owalter/contracts";
import { ContactRequest, type ContactRequestDoc } from "@owalter/db";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { SecretBox } from "../lib/secret-box.js";

const PAGE = 25;

type Lean = ContactRequestDoc & { _id: mongoose.Types.ObjectId; createdAt: Date };

function toDto(d: Lean, box: SecretBox): AdminContactRequest {
  return {
    id: String(d._id),
    name: box.open(d.nameEnc),
    email: box.open(d.emailEnc),
    phone: d.phoneEnc ? box.open(d.phoneEnc) : "",
    area: d.areaEnc ? box.open(d.areaEnc) : "",
    message: box.open(d.messageEnc),
    status: d.status,
    createdAt: d.createdAt.toISOString(),
    handledAt: d.handledAt ? d.handledAt.toISOString() : null,
  };
}

/**
 * Website messages for the practice (plan §5.2). Admins only; each read and
 * change is audited by id, never by content (BAA §8.4).
 */
export function adminContactRoutes(dataBox: SecretBox) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", zValidator("query", adminContactRequestsQuerySchema, validationHook), async (c) => {
    const { status, before } = c.req.valid("query");
    const filter: Record<string, unknown> = {};
    if (status) filter.status = status;
    if (before) filter._id = { $lt: new mongoose.Types.ObjectId(before) };
    const [docs, unhandled] = await Promise.all([
      ContactRequest.find(filter).sort({ _id: -1 }).limit(PAGE + 1).lean<Lean[]>(),
      ContactRequest.countDocuments({ status: "new" }),
    ]);
    const page = docs.slice(0, PAGE);
    await audit(c, { action: "admin.contact_list", outcome: "success", meta: { count: page.length, ...(status ? { status } : {}) } });
    return c.json({
      requests: page.map((d) => toDto(d, dataBox)),
      nextBefore: docs.length > PAGE ? String(page.at(-1)!._id) : null,
      unhandled,
    });
  });

  r.post("/:id/handled", async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Message not found.");
    const doc = await ContactRequest.findOneAndUpdate(
      { _id: id },
      { $set: { status: "handled", handledAt: new Date(), handledBy: new mongoose.Types.ObjectId(c.get("user")!.id) } },
      { new: true },
    ).lean<Lean>();
    if (!doc) fail(404, "not_found", "Message not found.");
    await audit(c, { action: "admin.contact_handled", outcome: "success", targetType: "contact_request", targetId: id });
    return c.json({ request: toDto(doc, dataBox) });
  });

  return r;
}
