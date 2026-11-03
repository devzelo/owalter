import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  createAppointmentInputSchema,
  rescheduleAppointmentInputSchema,
  type Appointment as AppointmentDto,
  type AppointmentResponse,
  type AppointmentsResponse,
  type ServiceType,
} from "@owalter/contracts";
import { Appointment, TherapistProfile, User, type AppointmentDoc } from "@owalter/db";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import { availabilityOf, busyBetween, isListable, type PlainProfile } from "../therapists/routes.js";
import { cellsFor, localDate, slotsForDate } from "./slots.js";

type Lean = AppointmentDoc & { _id: mongoose.Types.ObjectId };

const SLOT_TAKEN = "That time was just taken. Please pick another.";
const NOT_CHANGEABLE = "This appointment can't be changed any more.";

/** A confirmed session nobody closed is treated as completed a day after it ends. */
const AUTO_COMPLETE_AFTER_MS = 24 * 3_600_000;

const isDuplicateKey = (err: unknown) => (err as { code?: number }).code === 11000;

/** Fails unless the start time is an open slot on the therapist's calendar right now. */
async function assertSlotOpen(
  therapistId: mongoose.Types.ObjectId,
  profile: PlainProfile,
  start: Date,
  durationMinutes: number,
  excludeId?: string,
) {
  const dayBefore = new Date(start.getTime() - 86_400_000);
  const dayAfter = new Date(start.getTime() + 2 * 86_400_000);
  const slots = slotsForDate({
    date: localDate(start, profile.timeZone),
    timeZone: profile.timeZone,
    availability: availabilityOf(profile),
    durationMinutes,
    busy: await busyBetween(therapistId, dayBefore, dayAfter, excludeId),
  });
  if (!slots.includes(start.toISOString())) fail(409, "slot_unavailable", SLOT_TAKEN);
}

const locationFor = (type: string, profile: PlainProfile) =>
  type === "video" ? "Secure video" : type === "home_visit" ? "Patient's home" : profile.location || "Practice location";

/** Resolves names and titles for a batch of appointments in one go. */
async function toDtos(docs: Lean[]): Promise<AppointmentDto[]> {
  const ids = [...new Set(docs.flatMap((d) => [String(d.patientId), String(d.therapistId)]))];
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: ids } }).select("name").lean(),
    TherapistProfile.find({ userId: { $in: ids } }).select("userId title").lean(),
  ]);
  const names = new Map(users.map((u) => [String(u._id), u.name ?? ""]));
  const titles = new Map(profiles.map((p) => [String(p.userId), p.title]));

  return docs.map((d) => {
    const therapistId = String(d.therapistId);
    const patientId = String(d.patientId);
    const id = String(d._id);
    return {
      id,
      reference: `OW-${id.slice(-6).toUpperCase()}`,
      status: d.status,
      serviceId: d.serviceId,
      serviceType: d.serviceType as ServiceType,
      durationMinutes: d.durationMinutes,
      priceCents: d.priceCents,
      startsAt: d.startsAt.toISOString(),
      endsAt: d.endsAt.toISOString(),
      location: d.location,
      reason: d.reason,
      therapist: { id: therapistId, name: names.get(therapistId) ?? "", title: titles.get(therapistId) ?? "" },
      patient: { id: patientId, name: names.get(patientId) ?? "" },
      cancelledBy: d.cancelledBy ?? null,
    };
  });
}

export function appointmentRoutes(mailer: Mailer) {
  const r = new Hono<AppEnv>();

  /** Every query is scoped to the viewer, so another user's appointment simply isn't found. */
  const ownerFilter = (c: Context<AppEnv>) => {
    const user = c.get("user")!;
    return user.role === "patient" ? { patientId: user.id } : { therapistId: user.id };
  };

  const appointmentId = (c: Context<AppEnv>) => {
    const id = c.req.param("id");
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", "Appointment not found.");
    return id;
  };

  const notifyOther = async (c: Context<AppEnv>, doc: Lean) => {
    const otherId = c.get("user")!.role === "patient" ? doc.therapistId : doc.patientId;
    const other = await User.findById(otherId).select("email").lean();
    if (other?.email) sendNotice(mailer, other.email, NOTICES.appointmentUpdate());
  };

  /**
   * Moves an appointment along, atomically: the status condition is part of the
   * update, so two racing actions can't both succeed. Tells apart "not yours or
   * doesn't exist" (404) from "yours, but no longer in that state" (409).
   */
  const transition = async (
    c: Context<AppEnv>,
    action: string,
    condition: Record<string, unknown>,
    set: Record<string, unknown>,
  ) => {
    const id = appointmentId(c);
    const doc = await Appointment.findOneAndUpdate(
      { _id: id, ...ownerFilter(c), ...condition },
      { $set: set },
      { new: true },
    ).lean();
    if (!doc) {
      const exists = await Appointment.exists({ _id: id, ...ownerFilter(c) });
      if (!exists) fail(404, "not_found", "Appointment not found.");
      await audit(c, { action, outcome: "denied", targetType: "appointment", targetId: id, meta: { reason: "invalid_state" } });
      fail(409, "invalid_state", NOT_CHANGEABLE);
    }
    await audit(c, { action, outcome: "success", targetType: "appointment", targetId: id });
    await notifyOther(c, doc);
    const [dto] = await toDtos([doc]);
    const body: AppointmentResponse = { appointment: dto! };
    return c.json(body);
  };

  r.get("/", requireRole("patient", "therapist"), async (c) => {
    const owner = ownerFilter(c);
    const now = new Date();

    // Settle what time has overtaken: a request nobody answered is off, and a
    // confirmed session nobody closed counts as completed after a day.
    await Appointment.updateMany(
      { ...owner, status: "requested", startsAt: { $lte: now } },
      { $set: { status: "cancelled", active: false, cancelledBy: null } },
    );
    await Appointment.updateMany(
      { ...owner, status: "confirmed", endsAt: { $lte: new Date(now.getTime() - AUTO_COMPLETE_AFTER_MS) } },
      { $set: { status: "completed", active: false } },
    );

    const docs = await Appointment.find(owner).sort({ startsAt: 1 }).limit(500).lean();
    // A therapist listing appointments is access to patient records.
    if (c.get("user")!.role === "therapist") {
      await audit(c, { action: "appointment.list", outcome: "success", meta: { count: docs.length } });
    }
    const body: AppointmentsResponse = { appointments: await toDtos(docs) };
    return c.json(body);
  });

  r.post("/", requireRole("patient"), zValidator("json", createAppointmentInputSchema, validationHook), async (c) => {
    const patient = c.get("user")!;
    const input = c.req.valid("json");

    const therapist = await User.findOne({
      _id: input.therapistId,
      userType: "doctor",
      status: "approved",
      isVerified: true,
    })
      .select("email")
      .lean();
    const profile = therapist ? await TherapistProfile.findOne({ userId: therapist._id }).lean() : null;
    if (!therapist || !profile || !isListable(profile)) fail(404, "not_found", "Therapist not found.");
    if (!profile.acceptingPatients) fail(409, "invalid_state", "This therapist isn't taking new bookings right now.");

    const service = profile.services.find((s) => s.id === input.serviceId && s.active);
    if (!service) fail(404, "not_found", "That service isn't available.");

    const startsAt = new Date(input.startsAt);
    const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);
    await assertSlotOpen(therapist._id, profile, startsAt, service.durationMinutes);

    const patientClash = await Appointment.exists({
      patientId: patient.id,
      active: true,
      startsAt: { $lt: endsAt },
      endsAt: { $gt: startsAt },
    });
    if (patientClash) fail(409, "slot_unavailable", "You already have an appointment at that time.");

    let created;
    try {
      created = await Appointment.create({
        patientId: patient.id,
        therapistId: therapist._id,
        serviceId: service.id,
        serviceType: service.type,
        durationMinutes: service.durationMinutes,
        priceCents: service.priceCents,
        location: locationFor(service.type, profile),
        startsAt,
        endsAt,
        slotKeys: cellsFor(startsAt, service.durationMinutes),
        active: true,
        status: "requested",
        reason: input.reason,
      });
    } catch (err) {
      // The unique index: someone else got this time between the check and the insert.
      if (isDuplicateKey(err)) fail(409, "slot_unavailable", SLOT_TAKEN);
      throw err;
    }

    const doc = created.toObject() as Lean;
    await audit(c, { action: "appointment.create", outcome: "success", targetType: "appointment", targetId: String(doc._id) });
    if (therapist.email) sendNotice(mailer, therapist.email, NOTICES.appointmentUpdate());
    const [dto] = await toDtos([doc]);
    const body: AppointmentResponse = { appointment: dto! };
    return c.json(body, 201);
  });

  r.post("/:id/confirm", requireRole("therapist"), (c) =>
    transition(c, "appointment.confirm", { status: "requested", startsAt: { $gt: new Date() } }, { status: "confirmed" }),
  );

  r.post("/:id/decline", requireRole("therapist"), (c) =>
    transition(c, "appointment.decline", { status: "requested" }, { status: "declined", active: false, cancelledBy: "therapist" }),
  );

  r.post("/:id/cancel", requireRole("patient", "therapist"), (c) =>
    transition(
      c,
      "appointment.cancel",
      { status: { $in: ["requested", "confirmed"] }, startsAt: { $gt: new Date() } },
      { status: "cancelled", active: false, cancelledBy: c.get("user")!.role },
    ),
  );

  r.post("/:id/complete", requireRole("therapist"), (c) =>
    transition(c, "appointment.complete", { status: "confirmed", startsAt: { $lte: new Date() } }, { status: "completed", active: false }),
  );

  r.post(
    "/:id/reschedule",
    requireRole("patient", "therapist"),
    zValidator("json", rescheduleAppointmentInputSchema, validationHook),
    async (c) => {
      const id = appointmentId(c);
      const viewer = c.get("user")!;
      const current = await Appointment.findOne({ _id: id, ...ownerFilter(c) }).lean();
      if (!current) fail(404, "not_found", "Appointment not found.");
      if (!["requested", "confirmed"].includes(current.status) || current.startsAt <= new Date()) {
        fail(409, "invalid_state", NOT_CHANGEABLE);
      }
      const profile = await TherapistProfile.findOne({ userId: current.therapistId }).lean();
      if (!profile) fail(404, "not_found", "Therapist not found.");

      const startsAt = new Date(c.req.valid("json").startsAt);
      const endsAt = new Date(startsAt.getTime() + current.durationMinutes * 60_000);
      await assertSlotOpen(current.therapistId, profile, startsAt, current.durationMinutes, id);

      let doc;
      try {
        doc = await Appointment.findOneAndUpdate(
          { _id: id, ...ownerFilter(c), status: { $in: ["requested", "confirmed"] } },
          {
            $set: {
              startsAt,
              endsAt,
              slotKeys: cellsFor(startsAt, current.durationMinutes),
              // A patient's move needs the therapist's OK; a therapist's own move doesn't.
              status: viewer.role === "patient" ? "requested" : "confirmed",
            },
          },
          { new: true },
        ).lean();
      } catch (err) {
        if (isDuplicateKey(err)) fail(409, "slot_unavailable", SLOT_TAKEN);
        throw err;
      }
      if (!doc) fail(409, "invalid_state", NOT_CHANGEABLE);

      await audit(c, { action: "appointment.reschedule", outcome: "success", targetType: "appointment", targetId: id });
      await notifyOther(c, doc);
      const [dto] = await toDtos([doc]);
      const body: AppointmentResponse = { appointment: dto! };
      return c.json(body);
    },
  );

  return r;
}
