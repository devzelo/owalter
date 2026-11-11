import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { faqInputSchema, testimonialInputSchema } from "@owalter/contracts";
import { Faq, Testimonial } from "@owalter/db";

/** The website's content snapshots (apps/frontend/web/content). */
export const WEB_CONTENT_DIR = fileURLToPath(new URL("../../../../frontend/web/content/", import.meta.url));

type Result = { added: number; skipped: boolean; invalid: number };

/**
 * Fills an empty list from the website's snapshot, in the snapshot's order,
 * each item checked against the contract the admin portal saves with. A list
 * that already has anything in it is left alone, so running this again
 * never brings back an item an admin deleted or undoes their order.
 */
async function fill(
  model: typeof Testimonial | typeof Faq,
  file: string,
  key: string,
  check: (raw: unknown) => { success: true; data: object } | { success: false },
): Promise<Result> {
  if (await model.exists({})) return { added: 0, skipped: true, invalid: 0 };
  const items = (JSON.parse(fs.readFileSync(file, "utf8")) as Record<string, unknown[]>)[key] ?? [];
  let added = 0;
  let invalid = 0;
  for (const raw of items) {
    const parsed = check({ ...(raw as object), published: true });
    if (!parsed.success) {
      invalid += 1;
      continue;
    }
    await (model as typeof Faq).create({ ...parsed.data, position: added });
    added += 1;
  }
  return { added, skipped: false, invalid };
}

/** The reviews and the home page's questions, from the snapshots. */
export async function importSiteContent(dir = WEB_CONTENT_DIR) {
  return {
    testimonials: await fill(Testimonial, path.join(dir, "testimonials.json"), "testimonials", (raw) => testimonialInputSchema.safeParse(raw)),
    faqs: await fill(Faq, path.join(dir, "faqs.json"), "faqs", (raw) => faqInputSchema.safeParse(raw)),
  };
}
