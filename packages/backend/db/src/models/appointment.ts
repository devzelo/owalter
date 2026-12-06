import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Patient–therapist bookings.
 *
 * Double-booking is impossible at the database level: each live appointment
 * lists the 15-minute cells it occupies in `slotKeys`, and unique multikey
 * indexes on (therapistId, slotKeys) and (patientId, slotKeys) cover live
 * appointments only. Two overlapping bookings would share a cell, so the
 * second write fails, however close together they arrive. Cancelling flips
 * `active` off, which frees the cells at once.
 *
 * The reason is free text from the patient and may hold health information:
 * it's stored sealed, and never logged, emailed or sent to a third party.
 */
const appointmentSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, required: true },
    therapistId: { type: Schema.Types.ObjectId, required: true },
    /** Copied from the therapist's service when booked: the server sets the price, never the client. */
    serviceId: { type: String, required: true },
    serviceType: { type: String, enum: ["in_person", "video", "home_visit", "assessment"], required: true },
    /** The visit type's name when booked; the length and price below are copied with it. */
    serviceName: { type: String, default: "" },
    durationMinutes: { type: Number, required: true },
    priceCents: { type: Number, required: true },
    location: { type: String, default: "" },
    startsAt: { type: Date, required: true },
    endsAt: { type: Date, required: true },
    slotKeys: { type: [Number], required: true },
    active: { type: Boolean, required: true, default: true },
    status: {
      type: String,
      enum: ["requested", "confirmed", "completed", "cancelled", "declined"],
      required: true,
      default: "requested",
    },
    /**
     * The patient's reason, sealed with DATA_ENCRYPTION_KEY (AES-256-GCM).
     * Absent when they gave none. Opened only by the API, for the patient and
     * their therapist.
     */
    reasonEnc: String,
    /** `practice`: cancelled because an admin suspended or rejected one of the two accounts. */
    cancelledBy: { type: String, enum: ["patient", "therapist", "practice", null], default: null },
  },
  { collection: "appointments", timestamps: true },
);

appointmentSchema.index(
  { therapistId: 1, slotKeys: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);
// The same for the patient: one person can't be in two live sessions at once,
// with the same therapist or different ones, by booking or by rescheduling.
appointmentSchema.index(
  { patientId: 1, slotKeys: 1 },
  { unique: true, partialFilterExpression: { active: true } },
);
// Each side's list: upcoming in time order, history paged newest first.
appointmentSchema.index({ patientId: 1, startsAt: 1, _id: 1 });
appointmentSchema.index({ therapistId: 1, startsAt: 1, _id: 1 });
// The admin overview: every booking in a date range, across therapists.
appointmentSchema.index({ startsAt: 1, _id: 1 });

export type AppointmentDoc = InferSchemaType<typeof appointmentSchema>;

export const Appointment: Model<AppointmentDoc> =
  (models.Appointment as Model<AppointmentDoc>) ??
  model<AppointmentDoc>("Appointment", appointmentSchema);
