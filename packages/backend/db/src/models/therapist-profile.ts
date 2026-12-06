import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * A therapist's public profile, weekly hours and bookable services. A therapist
 * is listed for booking only once approved, with at least one active service
 * and one availability window, and while the practice lists them.
 */
const therapistProfileSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true, unique: true },
    discipline: { type: String, default: "" },
    registrationNumber: { type: String, default: "" },
    title: { type: String, default: "" },
    bio: { type: String, default: "" },
    location: { type: String, default: "" },
    languages: { type: [String], default: [] },
    focusAreas: { type: [String], default: [] },
    experienceYears: { type: Number, default: 0 },
    education: { type: String, default: "" },
    /** IANA zone the weekly hours are written in. */
    timeZone: { type: String, default: "America/New_York" },
    acceptingPatients: { type: Boolean, default: true },
    /** The practice can take a therapist out of the directory (admin portal, Providers); they keep their account. */
    listed: { type: Boolean, default: true },
    availability: {
      type: [
        {
          _id: false,
          day: { type: Number, required: true, min: 0, max: 6 },
          from: { type: String, required: true },
          to: { type: String, required: true },
        },
      ],
      default: [],
    },
    /** The practice's visit types this therapist offers (client feedback 2026-12-03, 2.2). */
    visitTypeIds: { type: [String], default: [] },
    /** Before visit types: each therapist's own services and prices. Kept for the record; booking reads visit types. */
    services: {
      type: [
        {
          _id: false,
          id: { type: String, required: true },
          type: { type: String, enum: ["in_person", "video", "home_visit", "assessment"], required: true },
          durationMinutes: { type: Number, required: true },
          priceCents: { type: Number, required: true },
          active: { type: Boolean, default: true },
        },
      ],
      default: [],
    },
  },
  { collection: "therapist_profiles", timestamps: true },
);

export type TherapistProfileDoc = InferSchemaType<typeof therapistProfileSchema>;

export const TherapistProfile: Model<TherapistProfileDoc> =
  (models.TherapistProfile as Model<TherapistProfileDoc>) ??
  model<TherapistProfileDoc>("TherapistProfile", therapistProfileSchema);
