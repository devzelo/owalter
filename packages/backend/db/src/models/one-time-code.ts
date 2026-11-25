import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Pending emailed codes: password resets, email verification and a change of
 * sign-in email (bound to the new address), one row per
 * user per purpose. A new request adds a code instead of replacing the last
 * one, so someone requesting codes for another person's address can't
 * invalidate the code that person is about to type. Only a keyed hash (HMAC)
 * of each code is stored, and wrong guesses are counted across all of them.
 */
const oneTimeCodeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    purpose: { type: String, enum: ["password_reset", "email_verification", "email_change"], required: true },
    /** Newest last; at most a few, each with its own expiry. */
    codes: {
      type: [{ _id: false, hash: { type: String, required: true }, expiresAt: { type: Date, required: true } }],
      default: [],
    },
    attempts: { type: Number, required: true, default: 0 },
    /** When the newest code expires; the row is swept after that. */
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: "one_time_codes", versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

oneTimeCodeSchema.index({ userId: 1, purpose: 1 }, { unique: true });

export type OneTimeCodeDoc = InferSchemaType<typeof oneTimeCodeSchema>;

export const OneTimeCode: Model<OneTimeCodeDoc> =
  (models.OneTimeCode as Model<OneTimeCodeDoc>) ??
  model<OneTimeCodeDoc>("OneTimeCode", oneTimeCodeSchema);
