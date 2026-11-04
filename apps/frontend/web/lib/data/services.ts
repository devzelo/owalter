import type { ImageSlot } from "./images";

/**
 * The five condition pages kept from the old site at /services/<area>
 * (plan §5.3, docs/migration/URL_MAP_DRAFT.md). Their text is migrated
 * (content/services); this ties each one to the redesign's body areas.
 */
export type ServiceArea = {
  area: string;
  /** Short name for links and breadcrumbs. */
  name: string;
  /** CONDITIONS id it belongs to (lib/data/site.ts). */
  condition: string;
  /** Blog category for "Related reading", plus title words that also count. */
  category: string;
  keywords: RegExp;
  image: ImageSlot;
};

export const SERVICE_AREAS: ServiceArea[] = [
  { area: "back-pain", name: "Back pain", condition: "back-sciatica", category: "Back & Sciatica", keywords: /\b(back|sciatica|spine)\b/i, image: "condition-back-sciatica" },
  { area: "neck-pain", name: "Neck pain", condition: "head-neck", category: "Neck", keywords: /\b(neck|posture)\b/i, image: "condition-head-neck" },
  { area: "knee-pain", name: "Knee pain", condition: "knee-hip", category: "Knee", keywords: /\bknee/i, image: "condition-knee-hip" },
  { area: "hip-pain", name: "Hip pain", condition: "knee-hip", category: "Knee", keywords: /\b(hip|hips|joint)\b/i, image: "condition-hip" },
  { area: "shoulder-pain", name: "Shoulder pain", condition: "shoulder-arm", category: "Wellness", keywords: /\b(shoulder|arm|rotator)\b/i, image: "condition-shoulder-arm" },
];

export const serviceArea = (area: string) => SERVICE_AREAS.find((s) => s.area === area);

/** The condition page for a CONDITIONS id, when there is one (Foot & Ankle has none). */
export const serviceHrefFor = (conditionId: string) => {
  const s = SERVICE_AREAS.find((x) => x.condition === conditionId);
  return s ? `/services/${s.area}` : null;
};
