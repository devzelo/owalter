import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * A therapist's note about one of their patients (plan §6.3). The text is
 * health information, so it's sealed with DATA_ENCRYPTION_KEY (AES-256-GCM)
 * and opened only by the API for the therapist who wrote it. Notes are part
 * of the record, so there's no TTL: they go only with the account, following
 * the practice's retention rule.
 */
const clinicalNoteSchema = new Schema(
  {
    therapistId: { type: Schema.Types.ObjectId, required: true },
    patientId: { type: Schema.Types.ObjectId, required: true },
    /** The session it's about, if one was picked. */
    appointmentId: { type: Schema.Types.ObjectId, default: null },
    bodyEnc: { type: String, required: true },
    editedAt: { type: Date, default: null },
  },
  { collection: "clinical_notes", timestamps: { createdAt: true, updatedAt: false } },
);

// One patient's notes for one therapist, newest first.
clinicalNoteSchema.index({ therapistId: 1, patientId: 1, _id: -1 });
// Deleting or exporting a patient's account finds their notes by patient.
clinicalNoteSchema.index({ patientId: 1 });

export type ClinicalNoteDoc = InferSchemaType<typeof clinicalNoteSchema>;

export const ClinicalNote: Model<ClinicalNoteDoc> =
  (models.ClinicalNote as Model<ClinicalNoteDoc>) ?? model("ClinicalNote", clinicalNoteSchema);
