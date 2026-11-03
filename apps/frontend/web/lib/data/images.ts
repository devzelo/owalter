/**
 * Every photo slot on the public site, and what belongs in it
 * (docs/design/MASTER.md §5, docs/design/IMAGES.md).
 *
 * - `src`: the file in public/images, once the practice supplies it.
 * - `realOnly`: only a real photo will do (Dr. Walters, his clinic or his
 *   sessions). No AI or stock image may stand in: it would present invented
 *   care as real.
 * - `prompt`: for generic, illustrative slots, a brief for a generated or
 *   stock image. No recognisable faces, no text, nothing that suggests a
 *   result.
 */
export type ImageBrief = {
  src?: string;
  alt: string;
  subject: string;
  realOnly?: boolean;
  prompt?: string;
  /** object-position utility, to keep the subject in frame. */
  position?: string;
};

const STYLE =
  "Editorial photograph, natural window light, warm neutral palette with cream and soft white, a touch of deep navy, shallow depth of field, 35mm, calm and unhurried, no text, no logos, no recognisable faces.";

export const IMAGE_BRIEFS = {
  hero: {
    src: "/images/orlando-walters.jpg",
    alt: "Dr. Orlando Walters treating a patient's shoulder in his clinic",
    subject: "Dr. Walters at work with a patient, landscape or tall crop, his face visible",
    realOnly: true,
    position: "object-[50%_30%]",
  },
  "about-main": {
    src: "/images/clinic-core-training.jpg",
    alt: "A patient doing a guided core exercise in Dr. Walters' clinic",
    subject: "A session in the clinic: guided exercise with Dr. Walters",
    realOnly: true,
  },
  "about-portrait": {
    alt: "Portrait of Dr. Orlando Walters",
    subject: "Studio-style portrait of Dr. Walters, shoulders up, plain warm background",
    realOnly: true,
  },
  "service-evaluation": {
    alt: "A physical therapist assessing a patient's knee movement",
    subject: "Assessment: a therapist's hands measuring a knee's range of motion",
    prompt: `Close-up of a physical therapist's hands holding a goniometer against a patient's bent knee on a treatment table, clinic setting. ${STYLE}`,
  },
  "service-treatment": {
    alt: "Hands-on manual therapy on a patient's shoulder",
    subject: "Manual therapy: therapist's hands on a shoulder, patient lying on a treatment table",
    prompt: `Physical therapist's hands performing gentle manual therapy on a patient's shoulder, patient lying on a treatment table, cropped so no faces show. ${STYLE}`,
  },
  "service-movement-analysis": {
    alt: "A person walking while their movement is observed",
    subject: "Movement analysis: a person mid-stride or doing a squat, seen from the side",
    prompt: `Side view of a person in athletic clothes doing a slow bodyweight squat in a bright minimal studio, cropped at the shoulders. ${STYLE}`,
  },
  "service-biomechanical-realignment": {
    alt: "A therapist guiding a patient's posture",
    subject: "Realignment: posture correction, hands guiding the spine or hips",
    prompt: `Physical therapist gently guiding a standing patient's hips into alignment, viewed from behind, cropped above the shoulders. ${STYLE}`,
  },
  "service-home-health": {
    alt: "A home exercise session in a bright living room",
    subject: "Home visit: a guided exercise session in a patient's living room",
    prompt: `Older adult doing a supported sit-to-stand exercise from a dining chair in a bright, tidy living room, therapist's hand steadying them, faces not visible. ${STYLE}`,
  },
  "service-chronic-pain": {
    alt: "A person stretching gently at home",
    subject: "Chronic pain: a gentle, controlled stretch at home",
    prompt: `Person doing a slow seated spinal twist on a yoga mat beside a window, soft morning light, face turned away. ${STYLE}`,
  },
  "step-evaluation": {
    alt: "A first appointment conversation",
    subject: "Step 1: the first conversation and assessment (real session with Dr. Walters preferred)",
    realOnly: true,
  },
  "step-plan": {
    alt: "A therapist demonstrating an exercise",
    subject: "Step 2: treatment and a personal plan (real session preferred)",
    realOnly: true,
  },
  "step-maintenance": {
    alt: "Exercising at home with a band",
    subject: "Step 3: keeping progress at home",
    prompt: `Person doing a resistance-band exercise at home in a calm room, band anchored to a door, cropped at the shoulders. ${STYLE}`,
  },
  "home-visits": {
    alt: "A bright, quiet living room ready for a home session",
    subject: "Home visits: a calm living room with a chair and an exercise mat",
    prompt: `Bright, uncluttered living room with an armchair, a rolled exercise mat and a resistance band on the floor, afternoon sun, no people. ${STYLE}`,
  },
  cta: {
    alt: "Walking outdoors without pain",
    subject: "Closing call to action: easy movement outdoors",
    prompt: `Person walking along a tree-lined South Florida path in the morning, seen from behind at a distance, relaxed stride. ${STYLE}`,
  },
} satisfies Record<string, ImageBrief>;

export type ImageSlot = keyof typeof IMAGE_BRIEFS;

/** The image slot for each service, by service id. */
export const SERVICE_IMAGE: Record<string, ImageSlot> = {
  evaluation: "service-evaluation",
  treatment: "service-treatment",
  "movement-analysis": "service-movement-analysis",
  "biomechanical-realignment": "service-biomechanical-realignment",
  "home-health": "service-home-health",
  "chronic-pain": "service-chronic-pain",
};
