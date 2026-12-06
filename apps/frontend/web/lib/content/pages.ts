import { BRAND, SITE_PAGES, fillPageText, pageTextResponseSchema, type PageText, type PageToken, type SitePageId } from "@owalter/contracts";
import { PRACTICE } from "@/lib/data/site";
import { fromApi, readPublic } from "./api";
import { getPractice } from "./practice";

/*
 * The text of the website's pages as the practice keeps it in the admin
 * portal (plan §7.1), read on the server: ./api says where it comes from.
 * Only edited fields come from there; every other field shows the wording
 * the site was built with (SITE_PAGES). Placeholders are filled here, so the
 * practice's details and live counts are always current.
 */

/** Filled into any page's text: the practitioner, and the practice's details as saved in the admin portal. */
async function practiceValues(): Promise<Partial<Record<PageToken, string>>> {
  const practice = await getPractice();
  return {
    practitioner: PRACTICE.practitioner.name,
    credential: PRACTICE.practitioner.credential,
    experience: practice.experience.short,
    areas: practice.area.short,
    hours: practice.hoursShort,
    payment: practice.payment.summary,
    languages: practice.languages,
    brand: BRAND,
  };
}

const getEdits = (): Promise<PageText> =>
  fromApi(async () => pageTextResponseSchema.parse(await readPublic("/pages", ["pages"])).pages, () => ({}));

type FieldsOf<P extends SitePageId> = Record<keyof (typeof SITE_PAGES)[P]["fields"] & string, string>;

/** A page's text, ready to show: `values` fills its live counts. */
export async function getPageText<P extends SitePageId>(page: P, values: Partial<Record<PageToken, string | number>> = {}): Promise<FieldsOf<P>> {
  const edits = (await getEdits())[page] ?? {};
  const all = { ...(await practiceValues()), ...values };
  const fields = SITE_PAGES[page].fields as Record<string, { original: string }>;
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, fillPageText(edits[key] ?? field.original, all)])) as FieldsOf<P>;
}
