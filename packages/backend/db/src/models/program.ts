import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * A home program a therapist gives one of their patients (plan §6.5). Its
 * title and note say what's being treated, so both are sealed with
 * DATA_ENCRYPTION_KEY; the exercises are references into the library, with
 * the patient's own dose. Part of the record: no TTL.
 */
const programSchema = new Schema(
  {
    therapistId: { type: Schema.Types.ObjectId, required: true },
    patientId: { type: Schema.Types.ObjectId, required: true },
    titleEnc: { type: String, required: true },
    noteEnc: { type: String, default: null },
    /** The patient's first day, YYYY-MM-DD, as the therapist picked it. */
    startsOn: { type: String, required: true },
    weeks: { type: Number, required: true },
    status: { type: String, enum: ["active", "completed", "stopped"], required: true, default: "active" },
    endedAt: { type: Date, default: null },
    items: [
      {
        _id: false,
        exerciseId: { type: Schema.Types.ObjectId, required: true },
        sets: { type: Number, required: true },
        reps: { type: Number, default: null },
        holdSeconds: { type: Number, default: null },
        timesPerWeek: { type: Number, required: true },
      },
    ],
  },
  { collection: "programs", timestamps: true },
);

programSchema.index({ therapistId: 1, status: 1, _id: -1 });
programSchema.index({ patientId: 1, status: 1, _id: -1 });

export type ProgramDoc = InferSchemaType<typeof programSchema>;

export const Program: Model<ProgramDoc> = (models.Program as Model<ProgramDoc>) ?? model("Program", programSchema);
