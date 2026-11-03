import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Pending emailed codes: password resets and email verification, one per user
 * per purpose. Only a salted SHA-256 of the 6-digit code is stored; with the
 * short expiry and the attempt cap, a leaked row can't be used in time.
 */
const oneTimeCodeSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    purpose: { type: String, enum: ["password_reset", "email_verification"], required: true },
    codeHash: { type: String, required: true },
    salt: { type: String, required: true },
    attempts: { type: Number, required: true, default: 0 },
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: "one_time_codes", versionKey: false, timestamps: { createdAt: true, updatedAt: false } },
);

oneTimeCodeSchema.index({ userId: 1, purpose: 1 }, { unique: true });

export type OneTimeCodeDoc = InferSchemaType<typeof oneTimeCodeSchema>;

export const OneTimeCode: Model<OneTimeCodeDoc> =
  (models.OneTimeCode as Model<OneTimeCodeDoc>) ??
  model<OneTimeCodeDoc>("OneTimeCode", oneTimeCodeSchema);
