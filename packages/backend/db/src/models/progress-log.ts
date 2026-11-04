import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * "I did this exercise today" (plan §6.5): one per exercise, per program, per
 * day, so ticking it twice changes nothing and unticking removes it. The day
 * is the patient's own calendar date. A pain score, if they gave one, is
 * health information by itself, so it's stored only here, under their
 * program. Part of the record: no TTL.
 */
const progressLogSchema = new Schema(
  {
    programId: { type: Schema.Types.ObjectId, required: true },
    patientId: { type: Schema.Types.ObjectId, required: true },
    exerciseId: { type: Schema.Types.ObjectId, required: true },
    /** YYYY-MM-DD in the patient's time zone. */
    day: { type: String, required: true },
    /** 0–10, if they said. */
    pain: { type: Number, default: null },
  },
  { collection: "progress_logs", timestamps: { createdAt: true, updatedAt: false } },
);

progressLogSchema.index({ programId: 1, exerciseId: 1, day: 1 }, { unique: true });
progressLogSchema.index({ patientId: 1, day: -1 });

export type ProgressLogDoc = InferSchemaType<typeof progressLogSchema>;

export const ProgressLog: Model<ProgressLogDoc> =
  (models.ProgressLog as Model<ProgressLogDoc>) ?? model("ProgressLog", progressLogSchema);
