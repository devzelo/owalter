/* ------------------------------------------------------------------
   Real practice information for Dr. Orlando Walters, DPT.

   SOURCE OF TRUTH: https://www.orlandowalters.com/
   Everything in this file is taken or adapted from that site. Nothing
   here is invented — where the original site does not state something
   (pricing, ratings, patient counts, staff beyond Dr. Walters), it is
   deliberately absent rather than filled in.
   ------------------------------------------------------------------ */

export const PRACTICE = {
  /** Brand shorthand used throughout the product and the mobile app. */
  brand: "Owalter",
  legalName: "Orlando Walters, DPT",
  practitioner: {
    name: "Dr. Orlando Walters",
    shortName: "Dr. Walters",
    firstName: "Orlando",
    credential: "DPT",
    title: "Doctor of Physical Therapy",
    /**
     * Only claims verified against orlandowalters.com appear here. Specific
     * degree-awarding institutions and teaching posts are NOT listed on the
     * pages we were able to read, so they are deliberately omitted rather
     * than guessed at. Add them once confirmed with the practice.
     */
    experience: "Licensed practicing health care provider for more than 15 years",
  },
  tagline: "Healing starts from within",
  subTagline: "Let's beat pain and get you back to your best, together!",
  mission: "My goal is to enable you to live a pain-free life, with full mobility.",
  greeting: "Hello! I'm Dr. Orlando Walters",
  contactPromise:
    "Relieving your pain is my priority. Send me a message and I'll be in touch shortly.",

  phone: "(954) 648-3977",
  phoneHref: "tel:+19546483977",
  email: "orlando@orlandowalters.com",
  emailHref: "mailto:orlando@orlandowalters.com",
  location: "Pembroke Pines, FL, USA",
  serviceAreas: ["Pembroke Pines, FL", "Fort Lauderdale, FL"],
  originalSite: "https://www.orlandowalters.com/",

  hours: [
    { days: "Monday – Friday", time: "8:00 AM – 7:00 PM" },
    { days: "Saturday – Sunday", time: "By appointment only" },
  ],

  social: {
    facebook: "https://www.facebook.com/OWaltersDPT",
    twitter: "https://twitter.com/owaltersdpt",
    instagram: "https://www.instagram.com/owaltersdpt",
    youtube:
      "https://www.youtube.com/channel/UCoZ-8Ox0GA7IJHT453uTzOQ/featured",
    tiktok: "https://www.tiktok.com/@orlandowaltersdpt",
  },
} as const;

/* ------------------------- Google Business Profile ---------------------- */

/**
 * The practice's Google Business Profile.
 *
 * `url` opens a Google search for the profile until its exact share link is
 * confirmed; replace it with that link. `rating` and `reviewCount` are copied
 * from the profile itself, never estimated: while they're null the site says
 * "Read our reviews on Google" and shows no stars (FTC rules on reviews).
 */
export const GOOGLE_BUSINESS = {
  url: "https://www.google.com/search?q=Orlando+Walters+DPT+Pembroke+Pines+FL",
  rating: null as number | null,
  reviewCount: null as number | null,
};

/* ------------------------------- Payment ------------------------------- */

/**
 * How payment works, in words the practice can stand behind without a price
 * list or an insurer list (neither is published yet). Update once confirmed.
 */
export const PAYMENT = {
  summary: "Self-pay and insurance",
  detail:
    "Call before your first visit and we'll go through the cost of your evaluation and whether your insurance plan can be used, so there are no surprises.",
};

/* ------------------------------- Services ------------------------------ */

export type Service = {
  id: string;
  name: string;
  summary: string;
  icon: string;
  accent: "flame" | "blue" | "magenta" | "mint" | "violet" | "amber";
};

/** The six services listed on orlandowalters.com. */
export const SERVICES: Service[] = [
  {
    id: "evaluation",
    name: "Physical Therapy Evaluation",
    summary:
      "A thorough assessment to establish what is actually driving your pain before any treatment begins.",
    icon: "clipboard",
    accent: "flame",
  },
  {
    id: "treatment",
    name: "Physical Therapy Treatment",
    summary:
      "A holistic treatment approach that includes a thorough medical assessment, then a specialized combination of methods to manage and relieve your pain.",
    icon: "hand",
    accent: "blue",
  },
  {
    id: "movement-analysis",
    name: "Movement Analysis",
    summary:
      "Structured analysis of how you move, to find the patterns behind recurring pain and injury.",
    icon: "activity",
    accent: "violet",
  },
  {
    id: "biomechanical-realignment",
    name: "Biomechanical Realignment",
    summary:
      "Restoring alignment and mechanics so the body can load and move the way it is meant to.",
    icon: "align",
    accent: "mint",
  },
  {
    id: "home-health",
    name: "Home Health",
    summary:
      "One-to-one care delivered at a time and place that works for you, including in your own home.",
    icon: "home",
    accent: "magenta",
  },
  {
    id: "chronic-pain",
    name: "Chronic Pain",
    summary:
      "Ongoing, personalized support for long-standing pain, built around pacing and steady progress.",
    icon: "heart",
    accent: "amber",
  },
];

/* ------------------------------ Conditions ----------------------------- */

export type Condition = {
  id: string;
  name: string;
  blurb: string;
};

/** "What do I treat?" — the five regions listed on the original site. */
export const CONDITIONS: Condition[] = [
  {
    id: "head-neck",
    name: "Head & Neck",
    blurb: "Neck pain, stiffness and related headaches.",
  },
  {
    id: "shoulder-arm",
    name: "Shoulder, Elbow, Wrist & Hand",
    blurb: "Upper limb pain, restricted range and post-surgical recovery.",
  },
  {
    id: "back-sciatica",
    name: "Back Pain & Sciatica",
    blurb: "Lower back pain, sciatica and pinched nerves.",
  },
  {
    id: "knee-hip",
    name: "Knee & Hip",
    blurb: "Joint pain, weakness and difficulty walking or climbing stairs.",
  },
  {
    id: "foot-ankle",
    name: "Foot & Ankle",
    blurb: "Heel spurs, ankle pain and problems with standing or walking.",
  },
];

/**
 * Back pain is the one condition the original site details in full.
 * Other regions are treated but not separately written up there, so we
 * do not invent copy for them.
 */
export const BACK_PAIN_DETAIL = {
  title: "Back Pain Physical Therapy",
  treats: [
    "Joint irritation",
    "Disk injuries",
    "Sciatica or pinched nerves",
    "Posture imbalance",
    "Muscle spasms and strains",
    "Arthritis",
  ],
  approaches: [
    {
      name: "Passive Physical Therapy",
      body: "Involves hot treatment, using a heating pad, to warm the injured area prior to exercising, and cold treatment, using an ice pack, to cool the same area after exercising.",
    },
    {
      name: "Active Physical Therapy",
      body: "This form of treatment focuses on unique and specific stretching exercises.",
    },
  ],
  process:
    "Once the cause of the pain is established, a specialized combination of physical therapy methods is used to manage and relieve it — gentle manual therapy to restore mobility and release muscle tension, followed by targeted exercise to rebuild strength and flexibility.",
} as const;

/* ----------------------------- Testimonials ---------------------------- */

export type Testimonial = {
  name: string;
  quote: string;
  language: "es" | "en";
  translation?: string;
};

/**
 * The three reviews published on orlandowalters.com/reviews, quoted
 * verbatim. They are in Spanish on the original site; English renderings
 * are provided for accessibility and clearly marked as translations.
 * No star ratings or review counts are published, so none are shown.
 */
export const TESTIMONIALS: Testimonial[] = [
  {
    name: "Shanni P.",
    language: "es",
    quote:
      "He trabajado con el Dr. Walters durante muchos años y su objetivo número uno es educarlo, SIEMPRE adoptará un enfoque natural.",
    translation:
      "I have worked with Dr. Walters for many years and his number one goal is to educate you — he will ALWAYS take a natural approach.",
  },
  {
    name: "Esa O.",
    language: "es",
    quote:
      "Recomiendo altamente a Orlando Walters DPT a cualquier persona que experimente dolor de espalda, hombros, cadera o rigidez.",
    translation:
      "I highly recommend Orlando Walters DPT to anyone experiencing back, shoulder or hip pain, or stiffness.",
  },
  {
    name: "Judy N.",
    language: "es",
    quote:
      "Orlando me ha ayudado con varios problemas, desde espolones en el talón hasta dolor de espalda. Está muy bien informado.",
    translation:
      "Orlando has helped me with several problems, from heel spurs to back pain. He is extremely knowledgeable.",
  },
];

/* ------------------------------- Approach ------------------------------ */

/**
 * Drawn from the About page: personalized targets, one-to-one care and a
 * self-maintenance path the patient can follow independently.
 */
export const APPROACH = [
  {
    title: "Measurable, personalized targets",
    body: "Strength, mobility and wellness goals set specifically for you, so progress is something you can see rather than guess at.",
  },
  {
    title: "One-to-one care",
    body: "Personalized, one-on-one therapy rather than a shared room and a printed sheet — the whole session is yours.",
  },
  {
    title: "A clear path for self-maintenance",
    body: "A clear and easy-to-follow path for self-maintenance, so you leave knowing how to look after the progress you've made.",
  },
  {
    title: "Knowledge and body awareness",
    body: "Building your understanding of your own body, because patients who know why an exercise matters are the ones who keep doing it.",
  },
];
