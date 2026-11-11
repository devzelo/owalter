import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * A link that sets up an admin's sign-in (plan §7.5): "new" invites someone
 * to become an admin; "authenticator" lets an existing admin set up a new
 * authenticator after a reset. The link's token is stored only as a keyed
 * hash, and the authenticator secret it hands out only sealed, so a copy of
 * the database can neither use a link nor read a secret. Gone once used, and
 * removed by MongoDB once expired.
 */
const adminInviteSchema = new Schema(
  {
    kind: { type: String, enum: ["new", "authenticator"], required: true },
    tokenHash: { type: String, required: true, unique: true },
    /** For "new": who's invited. For "authenticator": a copy of the admin's, for the list. */
    name: { type: String, required: true },
    email: { type: String, required: true, lowercase: true, trim: true },
    /** For "authenticator": whose. */
    adminId: { type: Schema.Types.ObjectId, default: null },
    /** The secret the setup page showed, until the first code from it proves it's scanned. */
    totpPendingEnc: { type: String, default: null, select: false },
    /** Wrong codes or passwords on this link: past the limit it stops working. */
    failures: { type: Number, default: 0 },
    invitedBy: { type: Schema.Types.ObjectId, required: true },
    expiresAt: { type: Date, required: true },
  },
  { collection: "admin_invites", timestamps: true },
);
adminInviteSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });
adminInviteSchema.index({ email: 1 });

export type AdminInviteDoc = InferSchemaType<typeof adminInviteSchema>;
export const AdminInvite: Model<AdminInviteDoc> = (models.AdminInvite as Model<AdminInviteDoc>) ?? model("AdminInvite", adminInviteSchema);
