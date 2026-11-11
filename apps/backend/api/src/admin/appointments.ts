import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  APPOINTMENT_STATUSES,
  adminAppointmentsQuerySchema,
  type AdminAppointment,
  type AdminAppointmentResponse,
  type AdminAppointmentsResponse,
  type AppointmentStatus,
  type ServiceType,
} from "@owalter/contracts";
import { Appointment, User } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { notifyAppointment } from "../notifications/notify.js";

/** More than a practice books in 45 days; past it the overview asks for a shorter range. */
const MAX_ROWS = 1000;

type Row = {
  _id: mongoose.Types.ObjectId;
  patientId: mongoose.Types.ObjectId;
  therapistId: mongoose.Types.ObjectId;
  startsAt: Date;
  durationMinutes: number;
  serviceType: string;
  status: string;
  cancelledBy?: string | null;
  createdAt?: Date;
};

/** Without the reason a patient gave: that stays between them and their therapist. */
const FIELDS = "patientId therapistId startsAt durationMinutes serviceType status cancelledBy createdAt";

const toDto = (a: Row, names: Map<string, string>): AdminAppointment => ({
  id: String(a._id),
  startsAt: a.startsAt.toISOString(),
  durationMinutes: a.durationMinutes,
  serviceType: a.serviceType as ServiceType,
  status: a.status as AppointmentStatus,
  cancelledBy: (a.cancelledBy ?? null) as AdminAppointment["cancelledBy"],
  patient: { id: String(a.patientId), name: names.get(String(a.patientId)) ?? "Deleted account" },
  therapist: { id: String(a.therapistId), name: names.get(String(a.therapistId)) ?? "Deleted account" },
  createdAt: (a.createdAt ?? a.startsAt).toISOString(),
});

const namesOf = async (rows: Row[]) => {
  const ids = [...new Set(rows.flatMap((a) => [String(a.patientId), String(a.therapistId)]))];
  const users = await User.find({ _id: { $in: ids } }).select("name").lean();
  return new Map(users.map((u) => [String(u._id), u.name ?? ""]));
};

/**
 * Appointments across the practice (plan §7.4): who sees whom, when, and
 * where each stands, for a range of up to 45 days. Viewing it is audited
 * (patients' names are on it). An admin can cancel an upcoming one on the
 * practice's behalf; both sides are told, by notice.
 */
export function adminAppointmentRoutes(mailer: Mailer) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", zValidator("query", adminAppointmentsQuerySchema, validationHook), async (c) => {
    const { from, to, therapistId, status } = c.req.valid("query");
    const range = { startsAt: { $gte: new Date(from), $lt: new Date(to) }, ...(therapistId ? { therapistId: new mongoose.Types.ObjectId(therapistId) } : {}) };
    const [byStatus, rows, therapists] = await Promise.all([
      Appointment.aggregate<{ _id: string; n: number }>([{ $match: range }, { $group: { _id: "$status", n: { $sum: 1 } } }]),
      Appointment.find({ ...range, ...(status ? { status } : {}) }).select(FIELDS).sort({ startsAt: 1 }).limit(MAX_ROWS + 1).lean() as Promise<Row[]>,
      User.find({ userType: "doctor", isVerified: true }).select("name").sort({ name: 1 }).lean(),
    ]);
    if (rows.length > MAX_ROWS) fail(400, "invalid_input", "More appointments than the overview can show at once. Choose a shorter range or one therapist.");
    const counts = Object.fromEntries(APPOINTMENT_STATUSES.map((s) => [s, byStatus.find((b) => b._id === s)?.n ?? 0])) as AdminAppointmentsResponse["counts"];
    const names = await namesOf(rows);
    await audit(c, { action: "admin.appointments_view", outcome: "success", targetType: "appointment", meta: { count: rows.length, from, to } });
    const body: AdminAppointmentsResponse = {
      appointments: rows.map((a) => toDto(a, names)),
      counts,
      therapists: therapists.map((t) => ({ id: String(t._id), name: t.name ?? "" })),
    };
    return c.json(body);
  });

  r.post("/:id/cancel", async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Appointment not found.");
    const current = (await Appointment.findById(id).select(FIELDS).lean()) as Row | null;
    if (!current) fail(404, "not_found", "Appointment not found.");
    if (!["requested", "confirmed"].includes(current.status) || current.startsAt <= new Date()) {
      fail(409, "invalid_state", "Only an upcoming appointment that's requested or confirmed can be cancelled.");
    }
    // Conditional, so a change made meanwhile by the patient or therapist wins.
    const done = (await Appointment.findOneAndUpdate(
      { _id: current._id, status: { $in: ["requested", "confirmed"] } },
      { $set: { status: "cancelled", active: false, cancelledBy: "practice" } },
      { new: true },
    )
      .select(FIELDS)
      .lean()) as Row | null;
    if (!done) fail(409, "invalid_state", "It changed meanwhile. Reload to see where it stands.");
    const people = await User.find({ _id: { $in: [done.patientId, done.therapistId] } }).select("email notificationPrefs").lean();
    await notifyAppointment(
      mailer,
      people.map((to) => ({ to, appointmentId: done._id })),
      "appointment.cancelled",
      "practice",
    );
    await audit(c, { action: "admin.appointment_cancel", outcome: "success", targetType: "appointment", targetId: id });
    const body: AdminAppointmentResponse = { appointment: toDto(done, await namesOf([done])) };
    return c.json(body);
  });

  return r;
}
