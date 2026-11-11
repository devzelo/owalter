import mongoose, { type InferSchemaType, type Model } from "mongoose";

const { Schema, model, models } = mongoose;

/**
 * Short lists the practice keeps on its website (plan §7.1), edited in the
 * admin portal and read by the public site at runtime (§7.3). Each is shown
 * in `position` order; a hidden one (`published` false) stays in the admin
 * portal only.
 */

/**
 * A review shown on the website, in the reviewer's own words. Published
 * reviews are public by design; the practice only adds ones the reviewer
 * agreed to share.
 */
const testimonialSchema = new Schema(
  {
    name: { type: String, required: true },
    quote: { type: String, required: true },
    language: { type: String, required: true },
    /** An English rendering of a review written in another language. */
    translation: { type: String, default: null },
    published: { type: Boolean, required: true },
    position: { type: Number, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "testimonials", timestamps: true },
);
testimonialSchema.index({ position: 1 });

export type TestimonialDoc = InferSchemaType<typeof testimonialSchema>;
export const Testimonial: Model<TestimonialDoc> =
  (models.Testimonial as Model<TestimonialDoc>) ?? model("Testimonial", testimonialSchema);

/** A question and answer on the home page. */
const faqSchema = new Schema(
  {
    question: { type: String, required: true },
    answer: { type: String, required: true },
    published: { type: Boolean, required: true },
    position: { type: Number, required: true },
    updatedBy: { type: Schema.Types.ObjectId, default: null },
  },
  { collection: "faqs", timestamps: true },
);
faqSchema.index({ position: 1 });

export type FaqDoc = InferSchemaType<typeof faqSchema>;
export const Faq: Model<FaqDoc> = (models.Faq as Model<FaqDoc>) ?? model("Faq", faqSchema);
