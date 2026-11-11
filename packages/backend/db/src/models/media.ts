import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * The practice's podcast and videos (plan §7.1), edited in the admin portal
 * and read by the public site at runtime (§7.3). The audio and video stay
 * where they're hosted (rss.com, YouTube); these are what the website lists
 * and how it links and embeds them. Nothing here is about a patient.
 */

/** One episode of The OW Podcast. Hidden (`published` false) stays in the admin portal only. */
const podcastEpisodeSchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    season: { type: Number, required: true },
    episode: { type: Number, required: true },
    title: { type: String, required: true },
    /** Release day, YYYY-MM-DD. */
    isoDate: { type: String, required: true },
    /** Its page on rss.com, and the id there the embedded player needs. */
    listenUrl: { type: String, required: true },
    rssId: { type: String, required: true },
    durationSeconds: { type: Number, default: null },
    /** Show notes, as the blocks the site renders. */
    notes: { type: [Schema.Types.Mixed], default: [] },
    published: { type: Boolean, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "podcast_episodes", timestamps: true },
);
// The public list: newest first.
podcastEpisodeSchema.index({ isoDate: -1, season: -1, episode: -1 });

export type PodcastEpisodeDoc = InferSchemaType<typeof podcastEpisodeSchema>;
export const PodcastEpisode: Model<PodcastEpisodeDoc> =
  (models.PodcastEpisode as Model<PodcastEpisodeDoc>) ?? model("PodcastEpisode", podcastEpisodeSchema);

/** A video series and its YouTube videos, in order. */
const videoCategorySchema = new Schema(
  {
    slug: { type: String, required: true, unique: true },
    name: { type: String, required: true },
    blurb: { type: String, required: true },
    accent: { type: String, required: true },
    videos: {
      type: [
        new Schema(
          {
            id: { type: String, required: true },
            title: { type: String, required: true },
            thumbnail: { type: String, default: null },
          },
          { _id: false },
        ),
      ],
      default: [],
    },
    published: { type: Boolean, required: true },
    position: { type: Number, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "video_categories", timestamps: true },
);
videoCategorySchema.index({ position: 1 });

export type VideoCategoryDoc = InferSchemaType<typeof videoCategorySchema>;
export const VideoCategory: Model<VideoCategoryDoc> =
  (models.VideoCategory as Model<VideoCategoryDoc>) ?? model("VideoCategory", videoCategorySchema);
