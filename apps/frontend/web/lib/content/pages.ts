import { SITE_PAGES, fillPageText, pageTextResponseSchema, type PageText, type PageToken, type SitePageId } from "@owalter/contracts";
import { PRACTICE } from "@/lib/data/site";
import { fromApi, readPublic } from "./api";

/*
 * The text of the website's pages as the practice keeps it in the admin
 * portal (plan §7.1), read on the server: ./api says where it comes from.
 * Only edited fields come from there; every other field shows the wording
 * the site was built with (SITE_PAGES). Placeholders are filled here, so the
 * practice's details and live counts are always current.
 */

/** Filled into any page's text. */
const PRACTICE_VALUES: Partial<Record<PageToken, string>> = {
  practitioner: PRACTICE.practitioner.name,
  credential: PRACTICE.practitioner.credential,
  experience: PRACTICE.practitioner.experience,
  areas: PRACTICE.serviceAreas.join(" and "),
  hours: `${PRACTICE.hours[0]!.days}, ${PRACTICE.hours[0]!.time}`,
};

const getEdits = (): Promise<PageText> =>
  fromApi(async () => pageTextResponseSchema.parse(await readPublic("/pages", ["pages"])).pages, () => ({}));

type FieldsOf<P extends SitePageId> = Record<keyof (typeof SITE_PAGES)[P]["fields"] & string, string>;

/** A page's text, ready to show: `values` fills its live counts. */
export async function getPageText<P extends SitePageId>(page: P, values: Partial<Record<PageToken, string | number>> = {}): Promise<FieldsOf<P>> {
  const edits = (await getEdits())[page] ?? {};
  const all = { ...PRACTICE_VALUES, ...values };
  const fields = SITE_PAGES[page].fields as Record<string, { original: string }>;
  return Object.fromEntries(Object.entries(fields).map(([key, field]) => [key, fillPageText(edits[key] ?? field.original, all)])) as FieldsOf<P>;
}
