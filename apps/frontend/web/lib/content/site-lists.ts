import { publicFaqsResponseSchema, publicTestimonialsResponseSchema, type Faq, type Testimonial } from "@owalter/contracts";
import FAQ_SNAPSHOT from "@/content/faqs.json";
import REVIEW_SNAPSHOT from "@/content/testimonials.json";
import { fromApi, readPublic } from "./api";

/*
 * The reviews and the home page's questions, as the practice keeps them in
 * the admin portal (plan §7.1), read on the server: ./api says where they
 * come from. Only the shown ones, in the practice's order; either list may
 * be empty, and the pages leave their section out then.
 */

/** The reviews published on orlandowalters.com, until the API has its own. */
export const REVIEWS_SNAPSHOT: Testimonial[] = publicTestimonialsResponseSchema.parse({
  testimonials: REVIEW_SNAPSHOT.testimonials,
}).testimonials;
const FAQS_SNAPSHOT: Faq[] = publicFaqsResponseSchema.parse({ faqs: FAQ_SNAPSHOT.faqs }).faqs;

export const getTestimonials = (): Promise<Testimonial[]> =>
  fromApi(async () => publicTestimonialsResponseSchema.parse(await readPublic("/testimonials", ["testimonials"])).testimonials, () => REVIEWS_SNAPSHOT);

export const getFaqs = (): Promise<Faq[]> =>
  fromApi(async () => publicFaqsResponseSchema.parse(await readPublic("/faqs", ["faqs"])).faqs, () => FAQS_SNAPSHOT);
