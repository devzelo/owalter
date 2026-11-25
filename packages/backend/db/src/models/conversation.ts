import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * One patient and one therapist writing to each other (plan §6.4). Made with
 * the first message. Each side's `readAt` says how far they've read, which
 * gives the unread counts and "Seen".
 *
 * `active` turns off when the therapist's account is deleted: the thread
 * stays in the patient's record but points at nobody, and the unique index
 * covers live threads only, so stand-in ids can't collide.
 */
const conversationSchema = new Schema(
  {
    patientId: { type: Schema.Types.ObjectId, required: true },
    therapistId: { type: Schema.Types.ObjectId, required: true },
    lastMessageAt: { type: Date, default: null },
    patientReadAt: { type: Date, default: null },
    therapistReadAt: { type: Date, default: null },
    active: { type: Boolean, required: true, default: true },
  },
  { collection: "conversations", timestamps: true },
);

conversationSchema.index({ patientId: 1, therapistId: 1 }, { unique: true, partialFilterExpression: { active: true } });
conversationSchema.index({ therapistId: 1 });
// A patient's conversations; the unique pair index above is partial (active only), so it can't serve these.
conversationSchema.index({ patientId: 1 });

export type ConversationDoc = InferSchemaType<typeof conversationSchema>;

export const Conversation: Model<ConversationDoc> =
  (models.Conversation as Model<ConversationDoc>) ?? model("Conversation", conversationSchema);
