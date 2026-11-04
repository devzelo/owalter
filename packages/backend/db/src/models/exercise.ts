import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * One exercise in the practice's library (plan §6.5), kept by admins. It says
 * how to do the exercise, not who does it, so nothing here is sealed. Therapists
 * build programs from it; an exercise no longer offered is retired, not
 * deleted, so programs that use it still read.
 */
const exerciseSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    category: { type: String, enum: ["Strength", "Mobility", "Balance", "Stretch", "Cardio"], required: true },
    bodyArea: { type: String, required: true, trim: true },
    difficulty: { type: String, enum: ["Easy", "Moderate", "Hard"], required: true },
    equipment: { type: String, default: "" },
    instructions: { type: String, required: true },
    /** The usual dose; a therapist sets the patient's own in the program. */
    sets: { type: Number, required: true },
    reps: { type: Number, default: null },
    holdSeconds: { type: Number, default: null },
    /** A demonstration on the practice's YouTube channel, if there is one. */
    videoUrl: { type: String, default: null },
    active: { type: Boolean, required: true, default: true },
    createdBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "exercises", timestamps: true },
);

exerciseSchema.index({ active: 1, name: 1 });

export type ExerciseDoc = InferSchemaType<typeof exerciseSchema>;

export const Exercise: Model<ExerciseDoc> = (models.Exercise as Model<ExerciseDoc>) ?? model("Exercise", exerciseSchema);
