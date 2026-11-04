import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/** In-app notifications are a heads-up, not a record: the database removes them after this (TTL index). */
export const NOTIFICATION_RETENTION_DAYS = 90;

/**
 * One line in a patient's or therapist's notification feed (plan §6.2).
 *
 * Only the event, who acted and the appointment's id: no names, times or
 * reasons. The feed reads those from the appointment when it's shown, so the
 * line is always current and nothing clinical is copied here.
 */
const notificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, required: true },
    event: { type: String, required: true },
    by: { type: String, enum: ["patient", "therapist", "practice"], default: null },
    appointmentId: { type: Schema.Types.ObjectId, default: null },
    readAt: { type: Date, default: null },
  },
  { collection: "notifications", timestamps: { createdAt: true, updatedAt: false } },
);

// The feed: one person's, newest first, optionally unread only.
notificationSchema.index({ userId: 1, _id: -1 });
notificationSchema.index({ userId: 1, readAt: 1 });
notificationSchema.index({ createdAt: 1 }, { expireAfterSeconds: NOTIFICATION_RETENTION_DAYS * 24 * 60 * 60 });

export type NotificationDoc = InferSchemaType<typeof notificationSchema>;

export const Notification: Model<NotificationDoc> =
  (models.Notification as Model<NotificationDoc>) ?? model("Notification", notificationSchema);
