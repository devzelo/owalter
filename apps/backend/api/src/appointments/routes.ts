import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  APPOINTMENT_HISTORY_PAGE,
  DELETED_ACCOUNT_ID,
  DELETED_ACCOUNT_NAME,
  MAX_OPEN_REQUESTS,
  appointmentsQuerySchema,
  appointmentsRangeQuerySchema,
  confirmAppointmentInputSchema,
  createAppointmentInputSchema,
  rescheduleAppointmentInputSchema,
  type Appointment as AppointmentDto,
  type AppointmentResponse,
  type AppointmentsResponse,
  type AppointmentsRangeResponse,
  type NotificationEvent,
  type ServiceType,
} from "@owalter/contracts";
import { Appointment, TherapistProfile, User, type AppointmentDoc } from "@owalter/db";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import { withVisitTypesOne } from "../visit-types/routes.js";
import type { Mailer } from "../lib/mailer.js";
import { notifyAppointment } from "../notifications/notify.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";
import { availabilityOf, busyBetween, isListable, type PlainProfile } from "../therapists/routes.js";
import { cellsFor, localDate, slotsForDate } from "./slots.js";

type Lean = AppointmentDoc & { _id: mongoose.Types.ObjectId };

const SLOT_TAKEN = "That time was just taken. Please pick another.";
const NOT_CHANGEABLE = "This appointment can't be changed any more.";

/** Bookings and moves per account per hour: plenty for a person, too few to block a calendar. */
export const BOOKING_CHANGES_PER_HOUR = 20;

const PATIENT_BUSY = "You already have an appointment at that time.";

const isDuplicateKey = (err: unknown) => (err as { code?: number }).code === 11000;

/** Which calendar a write clashed with, going by the unique index it hit. */
const clashOf = (err: unknown): "patient" | "therapist" | null => {
  if (!isDuplicateKey(err)) return null;
  const pattern = (err as { keyPattern?: Record<string, unknown> }).keyPattern ?? {};
  return "patientId" in pattern ? "patient" : "therapist";
};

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

/** Resolves names and titles for a batch of appointments in one go, and opens their sealed reasons. */
export async function appointmentDtos(docs: Lean[], dataBox: SecretBox): Promise<AppointmentDto[]> {
  const ids = [...new Set(docs.flatMap((d) => [String(d.patientId), String(d.therapistId)]))];
  const [users, profiles] = await Promise.all([
    User.find({ _id: { $in: ids } }).select("name").lean(),
    TherapistProfile.find({ userId: { $in: ids } }).select("userId title").lean(),
  ]);
  const names = new Map(users.map((u) => [String(u._id), u.name ?? ""]));
  names.set(DELETED_ACCOUNT_ID, DELETED_ACCOUNT_NAME);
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
      ...(d.serviceName ? { serviceName: d.serviceName } : {}),
      durationMinutes: d.durationMinutes,
      priceCents: d.priceCents,
      startsAt: d.startsAt.toISOString(),
      endsAt: d.endsAt.toISOString(),
      location: d.location,
      reason: d.reasonEnc ? dataBox.open(d.reasonEnc) : "",
      therapist: { id: therapistId, name: names.get(therapistId) ?? "", title: titles.get(therapistId) ?? "" },
      patient: { id: patientId, name: names.get(patientId) ?? "" },
      cancelledBy: d.cancelledBy ?? null,
    };
  });
}

const historyCursor = (doc: Lean) => `${doc.startsAt.getTime()}_${String(doc._id)}`;

/**
 * Cancels every future appointment of an account an admin just suspended or
 * rejected, and tells the other side of each by notice. Without it, their
 * patients would keep bookings that will never happen.
 */
export async function cancelFutureAppointments(
  account: { patientId: string } | { therapistId: string },
  mailer: Mailer,
) {
  const filter = { ...account, status: { $in: ["requested", "confirmed"] }, startsAt: { $gt: new Date() } };
  const affected = await Appointment.find(filter).select("patientId therapistId").lean();
  if (affected.length === 0) return 0;
  await Appointment.updateMany(
    { _id: { $in: affected.map((a) => a._id) }, status: { $in: ["requested", "confirmed"] } },
    { $set: { status: "cancelled", active: false, cancelledBy: "practice" } },
  );
  const otherSide = "patientId" in account ? "therapistId" : "patientId";
  const others = await User.find({ _id: { $in: [...new Set(affected.map((a) => String(a[otherSide])))] } })
    .select("email notificationPrefs")
    .lean();
  const byId = new Map(others.map((o) => [String(o._id), o]));
  const items = affected.flatMap((a) => {
    const to = byId.get(String(a[otherSide]));
    return to ? [{ to, appointmentId: a._id }] : [];
  });
  await notifyAppointment(mailer, items, "appointment.cancelled", "practice");
  return affected.length;
}

export function appointmentRoutes(env: Env, mailer: Mailer, dataBox: SecretBox) {
  const r = new Hono<AppEnv>();
  const toDtos = (docs: Lean[]) => appointmentDtos(docs, dataBox);

  /** Booking and moving appointments stay closed until the client authorizes patient data (BAA §9.4). */
  const requirePatientData = () => {
    if (!env.patientDataEnabled) {
      fail(403, "patient_data_disabled", "Online booking isn't open yet. Please contact the practice to book.");
    }
  };

  /** Counts a booking or a move against the account's hourly allowance. */
  const throttleChanges = async (c: Context<AppEnv>) => {
    const user = c.get("user")!;
    const { blocked, firstRefusal } = await limiter.reserve([
      { key: `appointments:change:${user.id}`, max: BOOKING_CHANGES_PER_HOUR, windowSeconds: 60 * 60 },
    ]);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "appointment.change", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "You've made a lot of booking changes. Please wait a while and try again.");
    }
  };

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

  /** Tells the other side of an appointment what the viewer just did to it. */
  const notifyOther = async (c: Context<AppEnv>, doc: Lean, event: NotificationEvent) => {
    const role = c.get("user")!.role as "patient" | "therapist";
    const other = await User.findById(role === "patient" ? doc.therapistId : doc.patientId).select("email notificationPrefs").lean();
    if (other) await notifyAppointment(mailer, [{ to: other, appointmentId: doc._id }], event, role);
  };

  /**
   * Moves an appointment along, atomically: the status condition is part of the
   * update, so two racing actions can't both succeed. Tells apart "not yours or
   * doesn't exist" (404) from "yours, but no longer in that state" (409).
   */
  const transition = async (
    c: Context<AppEnv>,
    action: string,
    event: NotificationEvent,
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
    await notifyOther(c, doc, event);
    const [dto] = await toDtos([doc]);
    const body: AppointmentResponse = { appointment: dto! };
    return c.json(body);
  };

  /**
   * A request nobody answered before its time is off. A confirmed session
   * stays confirmed until the therapist marks it held: the record never
   * claims a session took place on its own.
   */
  const lapseUnanswered = (owner: ReturnType<typeof ownerFilter>, now: Date) =>
    Appointment.updateMany(
      { ...owner, status: "requested", startsAt: { $lte: now } },
      { $set: { status: "cancelled", active: false, cancelledBy: null } },
    );

  r.get("/", requireRole("patient", "therapist"), zValidator("query", appointmentsQuerySchema, validationHook), async (c) => {
    const owner = ownerFilter(c);
    const { before } = c.req.valid("query");
    const now = new Date();
    await lapseUnanswered(owner, now);

    // Everything from now on, then history a page at a time, newest first.
    let upcoming: Lean[] = [];
    let historyFilter: Record<string, unknown> = { startsAt: { $lt: now } };
    if (before) {
      const [ms, id] = before.split("_") as [string, string];
      const at = new Date(Number(ms));
      historyFilter = {
        $or: [{ startsAt: { $lt: at } }, { startsAt: at, _id: { $lt: new mongoose.Types.ObjectId(id) } }],
      };
    } else {
      // Bounded by how far ahead anyone can book.
      upcoming = await Appointment.find({ ...owner, startsAt: { $gte: now } }).sort({ startsAt: 1, _id: 1 }).lean();
    }
    const page = await Appointment.find({ ...owner, ...historyFilter })
      .sort({ startsAt: -1, _id: -1 })
      .limit(APPOINTMENT_HISTORY_PAGE + 1)
      .lean();
    const history = page.slice(0, APPOINTMENT_HISTORY_PAGE);
    const oldest = history.at(-1);
    const docs = [...history.reverse(), ...upcoming];

    // A therapist listing appointments is access to patient records.
    if (c.get("user")!.role === "therapist") {
      await audit(c, { action: "appointment.list", outcome: "success", meta: { count: docs.length } });
    }
    const body: AppointmentsResponse = {
      appointments: await toDtos(docs),
      olderCursor: page.length > APPOINTMENT_HISTORY_PAGE && oldest ? historyCursor(oldest) : null,
    };
    return c.json(body);
  });

  /** The calendar (plan §6.3): everything overlapping a range, oldest first. Declined requests never happened, so they're left out. */
  r.get("/range", requireRole("patient", "therapist"), zValidator("query", appointmentsRangeQuerySchema, validationHook), async (c) => {
    const owner = ownerFilter(c);
    const { from, to } = c.req.valid("query");
    await lapseUnanswered(owner, new Date());
    const docs = await Appointment.find({
      ...owner,
      status: { $ne: "declined" },
      startsAt: { $lt: new Date(to) },
      endsAt: { $gt: new Date(from) },
    })
      .sort({ startsAt: 1, _id: 1 })
      .lean();
    if (c.get("user")!.role === "therapist") {
      await audit(c, { action: "appointment.list", outcome: "success", meta: { count: docs.length, range: true } });
    }
    const body: AppointmentsRangeResponse = { appointments: await toDtos(docs) };
    return c.json(body);
  });

  r.post("/", requireRole("patient"), zValidator("json", createAppointmentInputSchema, validationHook), async (c) => {
    requirePatientData();
    const patient = c.get("user")!;
    const input = c.req.valid("json");
    await throttleChanges(c);

    const openRequests = (extra: Record<string, unknown> = {}) =>
      Appointment.countDocuments({ patientId: patient.id, status: "requested", startsAt: { $gt: new Date() }, ...extra });
    const tooManyOpen = () =>
      fail(
        409,
        "invalid_state",
        `You have ${MAX_OPEN_REQUESTS} requests waiting for an answer. Please wait for a reply, or cancel one, before asking for another.`,
      );
    if ((await openRequests()) >= MAX_OPEN_REQUESTS) tooManyOpen();

    const therapist = await User.findOne({
      _id: input.therapistId,
      userType: "doctor",
      status: "approved",
      isVerified: true,
    })
      .select("email notificationPrefs")
      .lean();
    const profile = therapist ? await withVisitTypesOne(await TherapistProfile.findOne({ userId: therapist._id }).lean()) : null;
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
    if (patientClash) fail(409, "slot_unavailable", PATIENT_BUSY);

    let created;
    try {
      created = await Appointment.create({
        patientId: patient.id,
        therapistId: therapist._id,
        serviceId: service.id,
        serviceType: service.type,
        serviceName: (service as { name?: string }).name ?? "",
        durationMinutes: service.durationMinutes,
        priceCents: service.priceCents,
        location: locationFor(service.type, profile),
        startsAt,
        endsAt,
        slotKeys: cellsFor(startsAt, service.durationMinutes),
        active: true,
        status: "requested",
        ...(input.reason ? { reasonEnc: dataBox.seal(input.reason) } : {}),
      });
    } catch (err) {
      // A unique index: this time was taken, on either calendar, between the checks and the insert.
      const clash = clashOf(err);
      if (clash) fail(409, "slot_unavailable", clash === "patient" ? PATIENT_BUSY : SLOT_TAKEN);
      throw err;
    }
    // The cap again, now that the request exists: of requests racing in
    // together, the earliest few stay and the rest are withdrawn.
    if ((await openRequests({ _id: { $lt: created._id } })) >= MAX_OPEN_REQUESTS) {
      await Appointment.deleteOne({ _id: created._id });
      tooManyOpen();
    }

    const doc = created.toObject() as Lean;
    await audit(c, { action: "appointment.create", outcome: "success", targetType: "appointment", targetId: String(doc._id) });
    await notifyAppointment(mailer, [{ to: therapist, appointmentId: doc._id }], "appointment.requested", "patient");
    const [dto] = await toDtos([doc]);
    const body: AppointmentResponse = { appointment: dto! };
    return c.json(body, 201);
  });

  r.post("/:id/confirm", requireRole("therapist"), zValidator("json", confirmAppointmentInputSchema, validationHook), (c) => {
    const seen = new Date(c.req.valid("json").startsAt);
    // Must still be the time the therapist was shown: a patient may have just moved it.
    if (seen <= new Date()) fail(409, "invalid_state", NOT_CHANGEABLE);
    return transition(c, "appointment.confirm", "appointment.confirmed", { status: "requested", startsAt: seen }, { status: "confirmed" });
  });

  r.post("/:id/decline", requireRole("therapist"), (c) =>
    transition(c, "appointment.decline", "appointment.declined", { status: "requested" }, { status: "declined", active: false, cancelledBy: "therapist" }),
  );

  r.post("/:id/cancel", requireRole("patient", "therapist"), (c) =>
    transition(
      c,
      "appointment.cancel",
      "appointment.cancelled",
      { status: { $in: ["requested", "confirmed"] }, startsAt: { $gt: new Date() } },
      { status: "cancelled", active: false, cancelledBy: c.get("user")!.role },
    ),
  );

  r.post("/:id/complete", requireRole("therapist"), (c) =>
    transition(c, "appointment.complete", "appointment.completed", { status: "confirmed", startsAt: { $lte: new Date() } }, { status: "completed", active: false }),
  );

  r.post(
    "/:id/reschedule",
    requireRole("patient", "therapist"),
    zValidator("json", rescheduleAppointmentInputSchema, validationHook),
    async (c) => {
      requirePatientData();
      const id = appointmentId(c);
      const viewer = c.get("user")!;
      await throttleChanges(c);
      const current = await Appointment.findOne({ _id: id, ...ownerFilter(c) }).lean();
      if (!current) fail(404, "not_found", "Appointment not found.");
      if (!["requested", "confirmed"].includes(current.status) || current.startsAt <= new Date()) {
        fail(409, "invalid_state", NOT_CHANGEABLE);
      }
      // A suspended or rejected therapist takes no new times, even for existing bookings.
      const bookable = await User.exists({ _id: current.therapistId, userType: "doctor", status: "approved", isVerified: true });
      if (!bookable) fail(409, "invalid_state", "This therapist isn't taking bookings right now.");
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
        const clash = clashOf(err);
        if (clash === "therapist") fail(409, "slot_unavailable", SLOT_TAKEN);
        if (clash === "patient") {
          fail(409, "slot_unavailable", viewer.role === "patient" ? PATIENT_BUSY : "The patient already has another appointment at that time.");
        }
        throw err;
      }
      if (!doc) fail(409, "invalid_state", NOT_CHANGEABLE);

      await audit(c, { action: "appointment.reschedule", outcome: "success", targetType: "appointment", targetId: id });
      await notifyOther(c, doc, "appointment.moved");
      const [dto] = await toDtos([doc]);
      const body: AppointmentResponse = { appointment: dto! };
      return c.json(body);
    },
  );

  return r;
}
