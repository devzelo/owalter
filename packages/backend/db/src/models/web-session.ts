import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Server-side web sessions. Only a SHA-256 hash of the session token is
 * stored, so a database read can't be replayed as a login. Server-side
 * sessions (not long-lived JWTs) give the idle timeout and instant revocation
 * BAA §8.2 requires.
 */
const webSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    userId: { type: Schema.Types.ObjectId, required: true, index: true },
    role: { type: String, enum: ["patient", "therapist", "admin"], required: true },
    ip: String,
    userAgent: String,
    lastSeenAt: { type: Date, required: true },
    /** Absolute expiry. The TTL index removes the document soon after; the API
        also checks it, because the TTL monitor only runs about once a minute. */
    expiresAt: { type: Date, required: true, index: { expires: 0 } },
  },
  { collection: "web_sessions", timestamps: { createdAt: true, updatedAt: false } },
);

export type WebSessionDoc = InferSchemaType<typeof webSessionSchema>;

export const WebSession: Model<WebSessionDoc> =
  (models.WebSession as Model<WebSessionDoc>) ??
  model<WebSessionDoc>("WebSession", webSessionSchema);
