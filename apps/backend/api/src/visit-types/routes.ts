import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import {
  VISIT_TYPE_DEFAULTS,
  visitTypeInputSchema,
  visitTypeOrderInputSchema,
  type TherapistService,
  type VisitType as VisitTypeDto,
  type VisitTypeResponse,
  type VisitTypesResponse,
} from "@owalter/contracts";
import { TherapistProfile, User, VisitType } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";

type LeanVisitType = {
  _id: string;
  name: string;
  mode: string;
  durationMinutes: number;
  priceCents: number;
  priceFrom?: boolean | null;
  paymentNote?: string | null;
  description?: string | null;
  active?: boolean | null;
  order: number;
};

export const toVisitTypeDto = (v: LeanVisitType): VisitTypeDto => ({
  id: String(v._id),
  name: v.name,
  mode: v.mode as VisitTypeDto["mode"],
  durationMinutes: v.durationMinutes,
  priceCents: v.priceCents,
  priceFrom: v.priceFrom ?? false,
  paymentNote: v.paymentNote ?? "",
  description: v.description ?? "",
  active: v.active ?? true,
  order: v.order,
});

/** The practice's visit types in its order; only the ones on offer unless `all`. */
export async function visitTypes({ all = false } = {}): Promise<VisitTypeDto[]> {
  const rows = (await VisitType.find(all ? {} : { active: true }).sort({ order: 1, _id: 1 }).lean()) as unknown as LeanVisitType[];
  return rows.map(toVisitTypeDto);
}

/** A new database starts with the practice's first visit types (Dr. Walters, 2026-12-03). Returns their ids. */
export async function ensureDefaultVisitTypes(): Promise<string[]> {
  if (!(await VisitType.exists({}))) {
    await VisitType.create(VISIT_TYPE_DEFAULTS.map((v, order) => ({ ...v, order })));
  }
  return (await visitTypes()).map((v) => v.id);
}

/** A visit type as a therapist's bookable service. */
const asService = (v: VisitTypeDto): TherapistService => ({
  id: v.id,
  type: v.mode,
  name: v.name,
  durationMinutes: v.durationMinutes,
  priceCents: v.priceCents,
  priceFrom: v.priceFrom,
  active: true,
});

type WithServices = { visitTypeIds?: string[] | null; services: unknown };

/**
 * Fills each profile's `services` with what patients can book with them:
 * the active visit types they offer, in the practice's order. Everything
 * that decides who's bookable, and for how long, reads `services`, so it
 * all follows the practice's visit types (client feedback 2026-12-03, 2.2).
 */
export async function withVisitTypes<P extends WithServices>(profiles: P[]): Promise<P[]> {
  if (profiles.length === 0) return profiles;
  const offered = await visitTypes();
  for (const p of profiles) {
    const chosen = new Set(p.visitTypeIds ?? []);
    (p as { services: TherapistService[] }).services = offered.filter((v) => chosen.has(v.id)).map(asService);
  }
  return profiles;
}

/** One profile, or null. */
export const withVisitTypesOne = async <P extends WithServices>(p: P | null): Promise<P | null> => (p ? (await withVisitTypes([p]))[0]! : null);

/**
 * Visit types in the admin portal (client feedback 2026-12-03, 2.1-2.2):
 * the practice names what patients can book, with its length and price.
 * Never deleted: switching one off stops new bookings, and appointments
 * keep what they were booked at. Every change is audited.
 */
export function adminVisitTypeRoutes() {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", async (c) => {
    const body: VisitTypesResponse = { visitTypes: await visitTypes({ all: true }) };
    return c.json(body);
  });

  r.post("/", zValidator("json", visitTypeInputSchema, validationHook), async (c) => {
    const input = c.req.valid("json");
    const last = await VisitType.findOne().sort({ order: -1 }).select("order").lean();
    const created = await VisitType.create({ ...input, order: (last?.order ?? -1) + 1 });
    // A practice with one provider offers a new type at once; with a team, each therapist chooses.
    const providers = await User.find({ userType: "doctor", status: "approved", isVerified: true }).select("_id").limit(2).lean();
    if (providers.length === 1) {
      await TherapistProfile.updateOne({ userId: providers[0]!._id }, { $addToSet: { visitTypeIds: String(created._id) } });
    }
    await audit(c, { action: "admin.visit_type_create", outcome: "success", targetType: "visit_type", targetId: String(created._id) });
    const body: VisitTypeResponse = { visitType: toVisitTypeDto(created.toObject() as unknown as LeanVisitType) };
    return c.json(body, 201);
  });

  r.put("/order", zValidator("json", visitTypeOrderInputSchema, validationHook), async (c) => {
    const { ids } = c.req.valid("json");
    const all = await VisitType.find().select("_id").lean();
    const known = new Set(all.map((v) => String(v._id)));
    if (ids.length !== known.size || !ids.every((id) => known.has(id)) || new Set(ids).size !== ids.length) {
      fail(400, "invalid_input", "Send every visit type once, in the new order.");
    }
    await VisitType.bulkWrite(ids.map((id, order) => ({ updateOne: { filter: { _id: id }, update: { $set: { order } } } })));
    await audit(c, { action: "admin.visit_type_reorder", outcome: "success", targetType: "visit_type", meta: { count: String(ids.length) } });
    const body: VisitTypesResponse = { visitTypes: await visitTypes({ all: true }) };
    return c.json(body);
  });

  r.put("/:id", zValidator("json", visitTypeInputSchema, validationHook), async (c) => {
    const id = c.req.param("id");
    const updated = (await VisitType.findOneAndUpdate({ _id: id }, { $set: c.req.valid("json") }, { new: true }).lean()) as unknown as LeanVisitType | null;
    if (!updated) fail(404, "not_found", "Visit type not found.");
    await audit(c, { action: "admin.visit_type_update", outcome: "success", targetType: "visit_type", targetId: id });
    const body: VisitTypeResponse = { visitType: toVisitTypeDto(updated) };
    return c.json(body);
  });

  return r;
}
