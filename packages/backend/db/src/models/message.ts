import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * One message in a conversation (plan §6.4). What a patient and their
 * therapist write is health information, so the text is sealed with
 * DATA_ENCRYPTION_KEY (AES-256-GCM) and opened only by the API for the two of
 * them. Part of the record: no TTL.
 */
const messageSchema = new Schema(
  {
    conversationId: { type: Schema.Types.ObjectId, required: true },
    senderRole: { type: String, enum: ["patient", "therapist"], required: true },
    bodyEnc: { type: String, required: true },
  },
  { collection: "messages", timestamps: { createdAt: true, updatedAt: false } },
);

// A conversation's messages in order, paged and polled by id.
messageSchema.index({ conversationId: 1, _id: -1 });
// Unread counts: the other side's messages since the last read.
messageSchema.index({ conversationId: 1, senderRole: 1, createdAt: 1 });

export type MessageDoc = InferSchemaType<typeof messageSchema>;

export const Message: Model<MessageDoc> = (models.Message as Model<MessageDoc>) ?? model("Message", messageSchema);
