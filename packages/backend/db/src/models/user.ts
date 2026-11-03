import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Patients and therapists. The web platform owns this collection (ADR 0002).
 *
 * Field names match the OW mobile backend where nothing is lost
 * (`userType: "doctor"` is a therapist), so connecting the two later is a
 * mapping job rather than a rewrite.
 */
const userSchema = new Schema(
  {
    name: { type: String, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    phoneNumber: String,
    gender: String,
    password: { type: String, select: false },
    userType: { type: String, enum: ["patient", "doctor"] },
    /** Patients are approved once their email is verified; therapists wait for an admin. */
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"], index: true },
    isVerified: { type: Boolean, default: false },
    isOnboarded: Boolean,
    photo: String,
    termsAcceptedAt: Date,
    /**
     * Optional two-step sign-in (therapists). The authenticator secret is
     * sealed with MFA_ENCRYPTION_KEY; `totpLastStep` stops a code being used
     * twice. A secret being set up waits in `totpPendingEnc` until the person
     * proves their app has it.
     */
    mfaEnabledAt: Date,
    totpSecretEnc: { type: String, select: false },
    totpLastStep: { type: Number, select: false },
    totpPendingEnc: { type: String, select: false },
  },
  { collection: "users", timestamps: true },
);

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);
