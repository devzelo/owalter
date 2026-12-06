import { PRACTICE_DEFAULTS, practiceDetailsResponseSchema, type PracticeDetails } from "@owalter/contracts";
import { fromApi, readPublic } from "./api";

/*
 * The practice's own details (phone, hours, service area, payment,
 * experience, disciplines) as the practice keeps them in the admin portal,
 * read on the server: ./api says where they come from. Browser components
 * get the same value from PracticeProvider, which the root layout fills.
 */
export const getPractice = (): Promise<PracticeDetails> =>
  fromApi(async () => practiceDetailsResponseSchema.parse(await readPublic("/practice", ["practice"])).practice, () => PRACTICE_DEFAULTS);
