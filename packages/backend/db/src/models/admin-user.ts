import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Practice staff who use the admin portal (web-owned). Kept apart from the
 * mobile app's `users` collection, so its backend never sees a role it
 * doesn't know, and admin accounts can't be created by public sign-up.
 *
 * MFA is mandatory (Development Agreement §11.1): every account has an
 * authenticator (TOTP) secret, stored encrypted with a key the database never
 * holds. `totpLastStep` rejects a code that has already been used once.
 */
const adminUserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false },
    totpSecretEnc: { type: String, required: true, select: false },
    totpLastStep: { type: Number, default: 0, select: false },
    status: { type: String, enum: ["active", "suspended"], default: "active" },
    lastLoginAt: Date,
  },
  { collection: "admin_users", timestamps: true },
);

export type AdminUserDoc = InferSchemaType<typeof adminUserSchema>;

export const AdminUser: Model<AdminUserDoc> =
  (models.AdminUser as Model<AdminUserDoc>) ??
  model<AdminUserDoc>("AdminUser", adminUserSchema);
