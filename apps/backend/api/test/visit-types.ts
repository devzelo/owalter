import { VisitType } from "@owalter/db";

/**
 * The visit types the tests book (client feedback 2026-12-03, 2.1-2.2), with
 * readable ids. Visit types belong to the practice; each test therapist
 * offers some of them through `visitTypeIds`.
 */
export const TEST_VISIT_TYPES = [
  { _id: "in-person-45", name: "Synthetic home visit", mode: "home_visit", durationMinutes: 45, priceCents: 9500, active: true },
  { _id: "video-30", name: "Synthetic video visit", mode: "video", durationMinutes: 30, priceCents: 7000, active: true },
  { _id: "retired", name: "Retired synthetic visit", mode: "home_visit", durationMinutes: 60, priceCents: 13000, active: false },
  { _id: "a", name: "Synthetic A", mode: "video", durationMinutes: 30, priceCents: 1, active: true },
  { _id: "s", name: "Synthetic S", mode: "video", durationMinutes: 30, priceCents: 5000, active: true },
  { _id: "s1", name: "Synthetic S1", mode: "video", durationMinutes: 30, priceCents: 5000, active: true },
].map((v, order) => ({ ...v, order }));

export async function createTestVisitTypes() {
  await VisitType.deleteMany({});
  await VisitType.create(TEST_VISIT_TYPES);
}
