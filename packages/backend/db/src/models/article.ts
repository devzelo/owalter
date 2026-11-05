import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * A blog article (plan §7.1), edited in the admin portal and read by the
 * public site at runtime (§7.3). Nothing in it is about a patient.
 *
 * Draft: `publishAt` null, off the site. Published: on the site from
 * `publishAt`; a future one is scheduled. Unpublishing sets it back to draft.
 * The body is the blocks the site renders (validated by the contract).
 */
const articleSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    subtitle: { type: String, default: null },
    excerpt: { type: String, required: true },
    category: { type: String, required: true },
    author: { type: String, required: true },
    image: { type: String, default: null },
    body: { type: [Schema.Types.Mixed], required: true },
    readingMinutes: { type: Number, required: true },
    publishAt: { type: Date, default: null },
    /** Where it lived on the old site, for the redirect map. */
    sourceUrl: { type: String, default: null },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "articles", timestamps: true },
);

// The public list: published, newest first.
articleSchema.index({ publishAt: -1 });

export type ArticleDoc = InferSchemaType<typeof articleSchema>;

export const Article: Model<ArticleDoc> = (models.Article as Model<ArticleDoc>) ?? model("Article", articleSchema);
