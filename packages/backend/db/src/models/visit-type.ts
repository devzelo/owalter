import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * The practice's visit types (client feedback 2026-12-03, 2.1-2.2): what
 * patients can book, with its length and price, set by the practice in the
 * admin portal. Therapists choose which ones they offer
 * (TherapistProfile.visitTypeIds). Never deleted: appointments keep a copy
 * of the name, length and price they were booked at, and a switched-off
 * type simply stops being offered.
 */
const visitTypeSchema = new Schema(
  {
    /** A string id (an ObjectId's hex when an admin adds one), so a visit type's id is also a service id. */
    _id: { type: String, default: () => new mongoose.Types.ObjectId().toHexString() },
    name: { type: String, required: true },
    mode: { type: String, enum: ["home_visit", "video"], required: true },
    durationMinutes: { type: Number, required: true },
    priceCents: { type: Number, required: true },
    priceFrom: { type: Boolean, default: false },
    paymentNote: { type: String, default: "" },
    description: { type: String, default: "" },
    active: { type: Boolean, default: true },
    order: { type: Number, required: true },
  },
  { collection: "visit_types", timestamps: true },
);
visitTypeSchema.index({ order: 1 });

export type VisitTypeDoc = InferSchemaType<typeof visitTypeSchema>;
export const VisitType: Model<VisitTypeDoc> = (models.VisitType as Model<VisitTypeDoc>) ?? model("VisitType", visitTypeSchema);
