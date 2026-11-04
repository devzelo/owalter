/**
 * Every photo slot on the public site, and what belongs in it
 * (docs/design/MASTER.md §5, docs/design/IMAGES.md).
 *
 * - `src`: the file in public/images.
 * - `realOnly`: only a real photo will do (Dr. Walters, his clinic or his
 *   sessions). No AI or stock image may stand in: it would present invented
 *   care as real.
 * - `prompt`: for generic, illustrative slots, a brief for a generated or
 *   stock image. No recognisable faces, no text, nothing that suggests a
 *   result.
 * - `stock`: an illustrative stock photo. Never presented as one of the
 *   practice's patients or sessions.
 * - `credit`: where a free stock photo came from, for the licence record
 *   (Unsplash License: free commercial use, no endorsement implied).
 */
export type ImageBrief = {
  src?: string;
  alt: string;
  subject: string;
  realOnly?: boolean;
  stock?: boolean;
  prompt?: string;
  credit?: string;
  /** object-position utility, to keep the subject in frame. */
  position?: string;
};

const STYLE =
  "Editorial photograph, natural window light, warm neutral palette with cream and soft white, a touch of deep navy, shallow depth of field, 35mm, calm and unhurried, no text, no logos, no recognisable faces.";

export const IMAGE_BRIEFS = {
  /* ---- Real: Dr. Walters and his clinic ---- */
  hero: {
    src: "/images/clinic-core-training.jpg",
    alt: "Dr. Orlando Walters coaching a patient through a core exercise on a stability ball in his clinic",
    subject: "Dr. Walters at work with a patient, wide crop",
    realOnly: true,
    position: "object-[38%_12%]",
  },
  portrait: {
    src: "/images/walters-portrait.webp",
    alt: "Portrait of Dr. Orlando V. Walters, Doctor of Physical Therapy",
    subject: "Studio portrait of Dr. Walters",
    realOnly: true,
    position: "object-[30%_center]",
  },
  "session-assessment": {
    src: "/images/orlando-walters.jpg",
    alt: "Dr. Walters guiding a patient through a single-leg balance exercise",
    subject: "Assessment and exercise coaching in the clinic",
    realOnly: true,
    position: "object-[50%_30%]",
  },
  "session-treatment": {
    src: "/images/session-neck-treatment.webp",
    alt: "Dr. Walters giving hands-on neck treatment to a patient lying on a treatment table",
    subject: "Hands-on (manual) therapy",
    realOnly: true,
  },
  "session-core": {
    src: "/images/clinic-core-training.jpg",
    alt: "A patient doing a guided core exercise with Dr. Walters",
    subject: "Exercise coaching in the clinic",
    realOnly: true,
    position: "object-[30%_50%]",
  },

  /* ---- Stock, illustrative: where it hurts ---- */
  "condition-head-neck": {
    src: "/images/condition-neck.webp",
    alt: "A person holding the back of their neck",
    subject: "Neck pain",
    stock: true,
  },
  "condition-shoulder-arm": {
    src: "/images/condition-shoulder.webp",
    alt: "A man holding a painful shoulder",
    subject: "Shoulder pain",
    stock: true,
  },
  "condition-back-sciatica": {
    src: "/images/condition-back.webp",
    alt: "A runner holding his lower back",
    subject: "Lower back pain",
    stock: true,
  },
  "condition-knee-hip": {
    src: "/images/condition-knee.webp",
    alt: "A person holding the side of a painful knee",
    subject: "Knee pain",
    stock: true,
  },
  "condition-hip": {
    src: "/images/condition-hip.webp",
    alt: "A woman holding a painful hip",
    subject: "Hip pain",
    stock: true,
  },
  "condition-foot-ankle": {
    src: "/images/condition-foot.webp",
    alt: "Gloved hands working on a patient's foot and ankle",
    subject: "Foot and ankle care",
    stock: true,
    credit: "Toralf Thomassen, unsplash.com/photos/5S40ixhBK-I",
    position: "object-[60%_center]",
  },

  /* ---- Stock, illustrative: services ---- */
  "service-realignment": {
    src: "/images/service-realignment.webp",
    alt: "A therapist's hands working on a patient's upper back",
    subject: "Hands-on work on the upper back (a real session would be better)",
    stock: true,
    credit: "Edward Muntinga, unsplash.com/photos/8qwYA4INVCk",
  },
  "home-visits": {
    src: "/images/home-visit-room.webp",
    alt: "A bright, quiet living room with an armchair and plants",
    subject: "Home visits (a real home visit would be better)",
    stock: true,
    credit: "Jon Stebbe, unsplash.com/photos/paydk0JcIOQ",
    position: "object-[35%_center]",
  },
  cta: {
    src: "/images/cta-beach-walk.webp",
    alt: "Someone walking along a sunny beach by the sea",
    subject: "Back to your best: an easy walk outdoors",
    stock: true,
    credit: "Anne Nygård, unsplash.com/photos/r-ajzI0dM-c",
  },
} satisfies Record<string, ImageBrief>;

export type ImageSlot = keyof typeof IMAGE_BRIEFS;

/** The image for each service, by service id. */
export const SERVICE_IMAGE: Record<string, ImageSlot> = {
  evaluation: "session-assessment",
  treatment: "session-treatment",
  "movement-analysis": "session-core",
  "biomechanical-realignment": "service-realignment",
  "home-health": "home-visits",
  "chronic-pain": "condition-hip",
};

/** The image for each body area, by condition id. */
export const CONDITION_IMAGE: Record<string, ImageSlot> = {
  "head-neck": "condition-head-neck",
  "shoulder-arm": "condition-shoulder-arm",
  "back-sciatica": "condition-back-sciatica",
  "knee-hip": "condition-knee-hip",
  "foot-ankle": "condition-foot-ankle",
};
