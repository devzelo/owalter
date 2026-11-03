import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Fixed-window counters for throttling (failed logins today; OTP checks next).
 * Kept in the database rather than in memory so limits hold across every
 * API instance Cloud Run starts.
 */
const rateLimitSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    count: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: "rate_limits", versionKey: false },
);

export type RateLimitDoc = InferSchemaType<typeof rateLimitSchema>;

export const RateLimit: Model<RateLimitDoc> =
  (models.RateLimit as Model<RateLimitDoc>) ??
  model<RateLimitDoc>("RateLimit", rateLimitSchema);
