import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/** Kept as long as the audit trail, then removed by the database (TTL index). */
export const CONTACT_RETENTION_DAYS = 400;

/**
 * A message from the website's contact form (plan §5.2).
 *
 * Who wrote it and what they wrote are personal, and the message may hold
 * health information, so all of it is sealed with DATA_ENCRYPTION_KEY
 * (AES-256-GCM) and opened only by the API for an admin. The practice is
 * emailed a notice that a message is waiting, never its content.
 */
const contactRequestSchema = new Schema(
  {
    nameEnc: { type: String, required: true },
    emailEnc: { type: String, required: true },
    phoneEnc: String,
    messageEnc: { type: String, required: true },
    /** The body area picked from the site's own list. Beside a name it's health information. */
    areaEnc: String,
    status: { type: String, enum: ["new", "handled"], required: true, default: "new" },
    handledAt: { type: Date, default: null },
    handledBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "contact_requests", timestamps: true },
);

// The admin list: newest first, optionally only the unhandled ones.
contactRequestSchema.index({ status: 1, _id: -1 });
contactRequestSchema.index({ createdAt: 1 }, { expireAfterSeconds: CONTACT_RETENTION_DAYS * 24 * 60 * 60 });

export type ContactRequestDoc = InferSchemaType<typeof contactRequestSchema>;

export const ContactRequest: Model<ContactRequestDoc> =
  (models.ContactRequest as Model<ContactRequestDoc>) ?? model("ContactRequest", contactRequestSchema);
