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
 * - `stock`: an illustrative stock photo (body-area pain). Never presented as
 *   one of the practice's patients.
 */
export type ImageBrief = {
  src?: string;
  alt: string;
  subject: string;
  realOnly?: boolean;
  stock?: boolean;
  prompt?: string;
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
    alt: "A person holding a sore ankle",
    subject: "Foot and ankle pain",
    prompt: `Close-up of a person sitting on a bench outdoors, holding their ankle above a running shoe, soft red glow at the ankle like the other body-area photos, face not visible. ${STYLE}`,
  },

  /* ---- Generic, still needed ---- */
  "service-realignment": {
    alt: "A therapist guiding a patient's posture",
    subject: "Realignment: posture correction, hands guiding the spine or hips (a real session is better)",
    prompt: `Physical therapist gently guiding a standing patient's hips into alignment, viewed from behind, cropped above the shoulders. ${STYLE}`,
  },
  "home-visits": {
    alt: "A bright living room ready for a home session",
    subject: "Home visits: a real home visit is best; otherwise a calm living room",
    prompt: `Bright, uncluttered living room with an armchair, a rolled exercise mat and a resistance band on the floor, afternoon sun, no people. ${STYLE}`,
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
