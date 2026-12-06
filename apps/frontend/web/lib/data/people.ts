import { BRAND } from "@owalter/contracts";

/* ------------------------------------------------------------------
   Demo data. Everything here is fictional — no real clinicians,
   patients, or records. Dates are fixed strings so the prototype
   renders identically on every visit.
   ------------------------------------------------------------------ */

export type Therapist = {
  id: string;
  name: string;
  title: string;
  specialty: string;
  categories: string[];
  rating: number;
  reviews: number;
  experience: number;
  rate: number;
  location: string;
  mode: ("In-person" | "Video" | "Home visit")[];
  languages: string[];
  nextSlot: string;
  bio: string;
  verified: boolean;
  accepting: boolean;
  patients: number;
  education: string;
  focusAreas: string[];
};

export const THERAPISTS: Therapist[] = [
  {
    id: "t-orlando",
    name: "Dr. Orlando Walters",
    title: "Doctor of Physical Therapy",
    specialty: "Physical Therapy",
    categories: ["Physical Therapy", "Chronic Pain", "Movement Analysis"],
    rating: 0,
    reviews: 0,
    experience: 15,
    rate: 0,
    location: "Pembroke Pines, FL",
    mode: ["In-person", "Video", "Home visit"],
    languages: ["English"],
    nextSlot: "Call the practice to arrange",
    bio: "Licensed practicing health care provider for more than 15 years. Care is built around measurable, personalized strength, mobility and wellness targets, and a clear, easy-to-follow path for self-maintenance.",
    verified: true,
    accepting: true,
    patients: 0,
    education: "Doctor of Physical Therapy",
    focusAreas: [
      "Head & Neck",
      "Shoulder, Elbow, Wrist & Hand",
      "Back Pain & Sciatica",
      "Knee & Hip",
      "Foot & Ankle",
    ],
  },
];

export const SPECIALTIES = [
  "All specialties",
  "Physical Therapy",
  "Chronic Pain",
  "Movement Analysis",
];

/* ------------------------------ Patients ------------------------------ */

export type Patient = {
  id: string;
  name: string;
  age: number;
  gender: string;
  condition: string;
  status: "active" | "paused" | "completed";
  progress: number;
  sessionsDone: number;
  sessionsPlanned: number;
  lastSeen: string;
  nextSession: string;
  program: string;
  adherence: number;
  phone: string;
  email: string;
  since: string;
  notes: string;
};

export const PATIENTS: Patient[] = [
  {
    id: "p-jordan",
    name: "Jordan Meyer",
    age: 34,
    gender: "Male",
    condition: "ACL reconstruction — week 9",
    status: "active",
    progress: 68,
    sessionsDone: 11,
    sessionsPlanned: 16,
    lastSeen: "Feb 3, 2026",
    nextSession: "Today · 09:30",
    program: "Knee Rebuild — Phase 2",
    adherence: 92,
    phone: "(954) 555-0142",
    email: "jordan.meyer@example.com",
    since: "Nov 2025",
    notes: "Quad strength symmetry at 78%. Cleared for light jogging from week 11 if hop test holds.",
  },
  {
    id: "p-amelia",
    name: "Amelia Santos",
    age: 41,
    gender: "Female",
    condition: "Chronic lower back pain",
    status: "active",
    progress: 45,
    sessionsDone: 7,
    sessionsPlanned: 12,
    lastSeen: "Feb 5, 2026",
    nextSession: "Today · 11:00",
    program: "Spine Care Foundations",
    adherence: 74,
    phone: "(954) 555-0143",
    email: "amelia.santos@example.com",
    since: "Dec 2025",
    notes: "Flare-up after long-haul flight. Reduced load for two weeks, prioritize pacing over progression.",
  },
  {
    id: "p-tunde",
    name: "Tunde Bakare",
    age: 27,
    gender: "Male",
    condition: "Rotator cuff tendinopathy",
    status: "active",
    progress: 82,
    sessionsDone: 9,
    sessionsPlanned: 10,
    lastSeen: "Feb 6, 2026",
    nextSession: "Today · 14:00",
    program: "Shoulder Strength Ladder",
    adherence: 96,
    phone: "(954) 555-0144",
    email: "tunde.bakare@example.com",
    since: "Oct 2025",
    notes: "Excellent adherence. Discharge planning at next session — hand off to gym-based program.",
  },
  {
    id: "p-nadia",
    name: "Nadia Khoury",
    age: 52,
    gender: "Female",
    condition: "Post-stroke upper limb rehab",
    status: "active",
    progress: 38,
    sessionsDone: 14,
    sessionsPlanned: 36,
    lastSeen: "Feb 4, 2026",
    nextSession: "Tomorrow · 10:00",
    program: "Neuro Recovery Track",
    adherence: 88,
    phone: "(954) 555-0145",
    email: "nadia.khoury@example.com",
    since: "Sep 2025",
    notes: "Grip strength improving steadily. Home visit scheduled to reassess kitchen adaptations.",
  },
  {
    id: "p-eli",
    name: "Eli Fischer",
    age: 19,
    gender: "Male",
    condition: "Hamstring strain (grade 2)",
    status: "active",
    progress: 55,
    sessionsDone: 5,
    sessionsPlanned: 9,
    lastSeen: "Feb 2, 2026",
    nextSession: "Tomorrow · 15:30",
    program: "Return to Sprint",
    adherence: 81,
    phone: "(954) 555-0146",
    email: "eli.fischer@example.com",
    since: "Jan 2026",
    notes: "Keen to return early — hold the line on the eccentric progression before any sprint work.",
  },
  {
    id: "p-grace",
    name: "Grace Mabaso",
    age: 63,
    gender: "Female",
    condition: "Total knee replacement — week 6",
    status: "paused",
    progress: 30,
    sessionsDone: 4,
    sessionsPlanned: 14,
    lastSeen: "Jan 22, 2026",
    nextSession: "Not scheduled",
    program: "Joint Replacement Recovery",
    adherence: 62,
    phone: "(954) 555-0147",
    email: "grace.mabaso@example.com",
    since: "Jan 2026",
    notes: "Paused for a family commitment. Follow up week of Feb 16 to restart.",
  },
  {
    id: "p-omar",
    name: "Omar Haddad",
    age: 45,
    gender: "Male",
    condition: "Frozen shoulder",
    status: "active",
    progress: 61,
    sessionsDone: 8,
    sessionsPlanned: 14,
    lastSeen: "Feb 5, 2026",
    nextSession: "Wed, Feb 11 · 08:30",
    program: "Shoulder Mobility Reset",
    adherence: 85,
    phone: "(954) 555-0148",
    email: "omar.haddad@example.com",
    since: "Nov 2025",
    notes: "External rotation up 18° since intake. Night pain now intermittent rather than constant.",
  },
  {
    id: "p-sofia",
    name: "Sofia Lindqvist",
    age: 31,
    gender: "Female",
    condition: "Postnatal core rehabilitation",
    status: "completed",
    progress: 100,
    sessionsDone: 12,
    sessionsPlanned: 12,
    lastSeen: "Jan 28, 2026",
    nextSession: "Not scheduled",
    program: "Postnatal Restore",
    adherence: 94,
    phone: "(954) 555-0149",
    email: "sofia.lindqvist@example.com",
    since: "Aug 2025",
    notes: "Discharged. Diastasis closed to 1.5 finger widths; returned to running without symptoms.",
  },
];

/** The signed-in demo patient. */
export const CURRENT_PATIENT = {
  name: "Jordan Meyer",
  firstName: "Jordan",
  email: "jordan.meyer@example.com",
  phone: "(954) 555-0150",
  gender: "Male",
  dob: "March 14, 1991",
  age: 34,
  bloodType: "O+",
  height: "182 cm",
  weight: "79 kg",
  allergies: ["Penicillin", "Latex"],
  conditions: ["ACL reconstruction (Nov 2025)", "Mild asthma"],
  medications: ["Ibuprofen 400mg — as needed", "Salbutamol inhaler"],
  address: "42 Oak Lane, Pembroke Pines, FL 33024",
  medicalAid: "Sample Insurance Plan (demo)",
  memberNo: "DH-8842-1190",
  emergency: {
    name: "Rebecca Meyer",
    relation: "Spouse",
    phone: "(954) 555-0151",
    email: "rebecca.meyer@example.com",
  },
};

/** The signed-in demo therapist. */
export const CURRENT_THERAPIST = {
  name: "Dr. Orlando Walters",
  firstName: "Orlando",
  title: "Doctor of Physical Therapy",
  email: "orlando@orlandowalters.com",
  phone: "(954) 648-3977",
  practice: `${BRAND} Physical Therapy`,
  license: "Licensed physical therapist · 15+ years",
  rate: 0,
  since: "2010",
};
