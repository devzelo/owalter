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
    status: { type: String, enum: ["pending", "approved", "rejected", "suspended"] },
    isVerified: { type: Boolean, default: false },
    /**
     * Set by every web sign-up and removed once the email is confirmed. An
     * account still unconfirmed 7 days after its last sign-up is deleted by
     * the TTL index below: it has proven nothing and shouldn't be kept.
     * Accounts without the field (confirmed ones, and any created elsewhere)
     * are never touched.
     */
    unverifiedSince: Date,
    isOnboarded: Boolean,
    photo: String,
    termsAcceptedAt: Date,
    /**
     * Emails the person may turn off (plan §6.1). Unset means on, so accounts
     * made before this field existed keep getting them.
     */
    notificationPrefs: {
      appointmentEmails: Boolean,
      messageEmails: Boolean,
    },
    /**
     * Optional two-step sign-in (patients and therapists). The authenticator secret is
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

/** How long an unconfirmed sign-up is kept. */
export const UNVERIFIED_SIGNUP_DAYS = 7;

userSchema.index({ unverifiedSince: 1 }, { expireAfterSeconds: UNVERIFIED_SIGNUP_DAYS * 24 * 60 * 60 });
// The admin list (by role and status, newest first) and the directory.
userSchema.index({ userType: 1, status: 1, createdAt: -1 });

export type UserDoc = InferSchemaType<typeof userSchema>;

export const User: Model<UserDoc> =
  (models.User as Model<UserDoc>) ?? model<UserDoc>("User", userSchema);
