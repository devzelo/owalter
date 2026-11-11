import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * One-of-a-kind website settings the admin portal edits (plan §7.1), each a
 * document under its own key: "resource-hub" holds what the Programs and
 * Exercises pages link to. The value is checked by its contract on the way in.
 */
const siteSettingSchema = new Schema(
  {
    key: { type: String, required: true, unique: true },
    value: { type: Schema.Types.Mixed, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "site_settings", timestamps: true },
);

export type SiteSettingDoc = InferSchemaType<typeof siteSettingSchema>;
export const SiteSetting: Model<SiteSettingDoc> = (models.SiteSetting as Model<SiteSettingDoc>) ?? model("SiteSetting", siteSettingSchema);
