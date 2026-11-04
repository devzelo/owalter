/* Appointments, programs, exercises, messages, notifications, revenue. */

export type Appointment = {
  id: string;
  therapist: string;
  therapistTitle: string;
  patient: string;
  type: "Video consultation" | "In-person session" | "Home visit" | "Assessment";
  reason: string;
  date: string;
  day: string;
  time: string;
  duration: number;
  status: "upcoming" | "completed" | "cancelled";
  location: string;
  fee: number;
  notes?: string;
};

export const APPOINTMENTS: Appointment[] = [
  {
    id: "a-1041",
    therapist: "Dr. Orlando Walters",
    therapistTitle: "Doctor of Physical Therapy",
    patient: "Jordan Meyer",
    type: "In-person session",
    reason: "Knee rehab — progressive loading review",
    date: "Today",
    day: "Sat, Feb 7",
    time: "09:30",
    duration: 45,
    status: "upcoming",
    location: "Pembroke Pines office · Room 3",
    fee: 95,
  },
  {
    id: "a-1042",
    therapist: "Dr. Priya Raghunath",
    therapistTitle: "Clinical Psychologist",
    patient: "Jordan Meyer",
    type: "Video consultation",
    reason: "Return-to-sport anxiety — session 4",
    date: "Today",
    day: "Sat, Feb 7",
    time: "16:00",
    duration: 50,
    status: "upcoming",
    location: "Owalter secure video",
    fee: 120,
  },
  {
    id: "a-1043",
    therapist: "Dr. Orlando Walters",
    therapistTitle: "Doctor of Physical Therapy",
    patient: "Jordan Meyer",
    type: "In-person session",
    reason: "Strength testing + hop battery",
    date: "Tomorrow",
    day: "Sun, Feb 8",
    time: "10:15",
    duration: 60,
    status: "upcoming",
    location: "Pembroke Pines office · Gym floor",
    fee: 95,
  },
  {
    id: "a-1044",
    therapist: "Chloé Fontaine",
    therapistTitle: "Registered Dietitian",
    patient: "Jordan Meyer",
    type: "Video consultation",
    reason: "Recovery nutrition check-in",
    date: "Feb 11, 2026",
    day: "Wed, Feb 11",
    time: "10:45",
    duration: 30,
    status: "upcoming",
    location: "Owalter secure video",
    fee: 75,
  },
  {
    id: "a-1031",
    therapist: "Dr. Orlando Walters",
    therapistTitle: "Doctor of Physical Therapy",
    patient: "Jordan Meyer",
    type: "In-person session",
    reason: "Quad activation + range of motion",
    date: "Feb 3, 2026",
    day: "Tue, Feb 3",
    time: "09:30",
    duration: 45,
    status: "completed",
    location: "Pembroke Pines office · Room 3",
    fee: 95,
    notes: "Full extension achieved. Flexion 132°. Progressed to single-leg press at 40kg.",
  },
  {
    id: "a-1029",
    therapist: "Dr. Priya Raghunath",
    therapistTitle: "Clinical Psychologist",
    patient: "Jordan Meyer",
    type: "Video consultation",
    reason: "Return-to-sport anxiety — session 3",
    date: "Jan 30, 2026",
    day: "Fri, Jan 30",
    time: "16:00",
    duration: 50,
    status: "completed",
    location: "Owalter secure video",
    fee: 120,
    notes: "Worked through the fear-avoidance ladder. Homework: two pivoting drills before next session.",
  },
  {
    id: "a-1025",
    therapist: "Dr. Orlando Walters",
    therapistTitle: "Doctor of Physical Therapy",
    patient: "Jordan Meyer",
    type: "Assessment",
    reason: "8-week milestone assessment",
    date: "Jan 27, 2026",
    day: "Tue, Jan 27",
    time: "11:00",
    duration: 60,
    status: "completed",
    location: "Pembroke Pines office · Room 3",
    fee: 130,
    notes: "Limb symmetry index 71%. On track. Cleared for bilateral plyometrics.",
  },
  {
    id: "a-1018",
    therapist: "David Osei",
    therapistTitle: "Biokineticist",
    patient: "Jordan Meyer",
    type: "In-person session",
    reason: "Conditioning baseline",
    date: "Jan 20, 2026",
    day: "Tue, Jan 20",
    time: "07:00",
    duration: 45,
    status: "cancelled",
    location: "Fourways Wellness Studio",
    fee: 70,
    notes: "Cancelled by patient — rescheduled into the Phase 2 block.",
  },
  {
    id: "a-1012",
    therapist: "Marcus Delgado",
    therapistTitle: "Occupational Therapist",
    patient: "Jordan Meyer",
    type: "Home visit",
    reason: "Workstation ergonomics review",
    date: "Jan 14, 2026",
    day: "Wed, Jan 14",
    time: "13:00",
    duration: 60,
    status: "cancelled",
    location: "42 Oak Lane, Pembroke Pines, FL",
    fee: 140,
    notes: "Cancelled by clinic — therapist unwell. No charge applied.",
  },
];

/** Today's schedule from the therapist's side. */
export const THERAPIST_SCHEDULE = [
  { time: "08:00", patient: "Omar Haddad", type: "In-person", reason: "Shoulder mobility", duration: 45, status: "completed" as const },
  { time: "09:30", patient: "Jordan Meyer", type: "In-person", reason: "Knee rehab — Phase 2", duration: 45, status: "upcoming" as const },
  { time: "11:00", patient: "Amelia Santos", type: "Video", reason: "Back pain flare review", duration: 30, status: "upcoming" as const },
  { time: "12:00", patient: "—", type: "Break", reason: "Lunch", duration: 45, status: "upcoming" as const },
  { time: "14:00", patient: "Tunde Bakare", type: "In-person", reason: "Discharge planning", duration: 45, status: "upcoming" as const },
  { time: "15:30", patient: "Eli Fischer", type: "In-person", reason: "Hamstring — eccentric block", duration: 45, status: "upcoming" as const },
  { time: "16:30", patient: "Nadia Khoury", type: "Video", reason: "Home program review", duration: 30, status: "upcoming" as const },
];

/* ------------------------------- Programs ------------------------------- */

export type Program = {
  id: string;
  title: string;
  category: string;
  description: string;
  weeks: number;
  sessionsPerWeek: number;
  exercises: number;
  level: "Beginner" | "Intermediate" | "Advanced";
  progress: number;
  enrolled: number;
  favorite: boolean;
  assignedBy: string;
  accent: "flame" | "blue" | "magenta" | "mint" | "violet" | "amber";
};

export const PROGRAMS: Program[] = [
  {
    id: "pr-knee",
    title: "Knee Rebuild — Phase 2",
    category: "Rehabilitation",
    description: "Progressive loading for the twelve weeks after ACL reconstruction. Builds quad symmetry before any return to change-of-direction work.",
    weeks: 6,
    sessionsPerWeek: 4,
    exercises: 14,
    level: "Intermediate",
    progress: 68,
    enrolled: 1240,
    favorite: true,
    assignedBy: "Dr. Orlando Walters",
    accent: "flame",
  },
  {
    id: "pr-spine",
    title: "Spine Care Foundations",
    category: "Rehabilitation",
    description: "A pacing-first approach to persistent lower back pain. Short daily blocks, no heroics, built to survive a flare-up week.",
    weeks: 8,
    sessionsPerWeek: 5,
    exercises: 11,
    level: "Beginner",
    progress: 0,
    enrolled: 3180,
    favorite: false,
    assignedBy: "Dr. Samuel Achebe",
    accent: "blue",
  },
  {
    id: "pr-calm",
    title: "Calm Under Load",
    category: "Mental Wellness",
    description: "Eight weeks of CBT-informed practice for anxiety around returning to sport, structured into ten-minute daily sessions.",
    weeks: 8,
    sessionsPerWeek: 7,
    exercises: 22,
    level: "Beginner",
    progress: 41,
    enrolled: 2640,
    favorite: true,
    assignedBy: "Dr. Priya Raghunath",
    accent: "violet",
  },
  {
    id: "pr-shoulder",
    title: "Shoulder Strength Ladder",
    category: "Rehabilitation",
    description: "Rotator cuff loading from isometric holds through to overhead pressing, with clear criteria for each rung.",
    weeks: 10,
    sessionsPerWeek: 3,
    exercises: 16,
    level: "Intermediate",
    progress: 0,
    enrolled: 1890,
    favorite: false,
    assignedBy: "Dr. Orlando Walters",
    accent: "mint",
  },
  {
    id: "pr-sleep",
    title: "Sleep Reset",
    category: "Wellness Plan",
    description: "A four-week CBT-I protocol. Wind-down routines, stimulus control and a sleep diary that takes thirty seconds a night.",
    weeks: 4,
    sessionsPerWeek: 7,
    exercises: 9,
    level: "Beginner",
    progress: 100,
    enrolled: 4420,
    favorite: true,
    assignedBy: "Dr. Priya Raghunath",
    accent: "magenta",
  },
  {
    id: "pr-mobility",
    title: "Daily Mobility 15",
    category: "Wellness Plan",
    description: "Fifteen minutes of full-body mobility designed for desk workers. No equipment, no floor work required.",
    weeks: 12,
    sessionsPerWeek: 5,
    exercises: 18,
    level: "Beginner",
    progress: 23,
    enrolled: 7310,
    favorite: false,
    assignedBy: "Marcus Delgado",
    accent: "amber",
  },
];

export type Exercise = {
  id: string;
  name: string;
  category: string;
  bodyPart: string;
  sets: string;
  duration: string;
  difficulty: "Easy" | "Moderate" | "Hard";
  equipment: string;
  completed: boolean;
  favorite: boolean;
  instructions: string;
};

export const EXERCISES: Exercise[] = [
  { id: "e-1", name: "Single-leg press", category: "Strength", bodyPart: "Knee", sets: "4 × 8", duration: "6 min", difficulty: "Moderate", equipment: "Leg press", completed: true, favorite: true, instructions: "Drive through mid-foot, control the lowering phase over three seconds. Stop 10° short of full flexion." },
  { id: "e-2", name: "Nordic hamstring curl", category: "Strength", bodyPart: "Hamstring", sets: "3 × 5", duration: "5 min", difficulty: "Hard", equipment: "Partner / anchor", completed: true, favorite: false, instructions: "Lower as slowly as you can control, catch with the hands. Expect soreness for the first two weeks." },
  { id: "e-3", name: "Terminal knee extension", category: "Activation", bodyPart: "Knee", sets: "3 × 15", duration: "4 min", difficulty: "Easy", equipment: "Resistance band", completed: true, favorite: false, instructions: "Band above the knee, straighten fully and squeeze the quad for two seconds at the top." },
  { id: "e-4", name: "Copenhagen plank", category: "Strength", bodyPart: "Adductors", sets: "3 × 20s", duration: "4 min", difficulty: "Hard", equipment: "Bench", completed: false, favorite: false, instructions: "Top leg on the bench, hips level. Start with the knee supported before progressing to the ankle." },
  { id: "e-5", name: "Box step-down", category: "Control", bodyPart: "Knee", sets: "3 × 10", duration: "5 min", difficulty: "Moderate", equipment: "20cm box", completed: false, favorite: true, instructions: "Watch the knee tracking in a mirror — it should not drift inside the second toe." },
  { id: "e-6", name: "Calf raise (bent knee)", category: "Strength", bodyPart: "Calf", sets: "3 × 15", duration: "4 min", difficulty: "Easy", equipment: "Step", completed: false, favorite: false, instructions: "Knee bent 30°, full range through the ankle. Pause one second at the top." },
  { id: "e-7", name: "Glute bridge march", category: "Activation", bodyPart: "Hip", sets: "3 × 12", duration: "4 min", difficulty: "Easy", equipment: "Mat", completed: true, favorite: false, instructions: "Keep the pelvis dead level as you lift each foot. Slow the tempo before adding reps." },
  { id: "e-8", name: "Lateral bound", category: "Plyometric", bodyPart: "Knee", sets: "4 × 6", duration: "6 min", difficulty: "Hard", equipment: "None", completed: false, favorite: false, instructions: "Stick the landing for two seconds before the next rep. Quality over distance." },
  { id: "e-9", name: "Wall sit", category: "Endurance", bodyPart: "Knee", sets: "3 × 45s", duration: "4 min", difficulty: "Moderate", equipment: "Wall", completed: true, favorite: false, instructions: "Thighs parallel to the floor, weight even between both legs." },
  { id: "e-10", name: "Thoracic rotation", category: "Mobility", bodyPart: "Spine", sets: "2 × 10", duration: "3 min", difficulty: "Easy", equipment: "Mat", completed: false, favorite: true, instructions: "Rotate from the mid-back, not the lower back. Breathe out as you turn." },
  { id: "e-11", name: "Dead bug", category: "Control", bodyPart: "Core", sets: "3 × 8", duration: "4 min", difficulty: "Easy", equipment: "Mat", completed: false, favorite: false, instructions: "Lower back stays in contact with the floor throughout. Stop the rep if it lifts." },
  { id: "e-12", name: "Hip airplane", category: "Control", bodyPart: "Hip", sets: "2 × 6", duration: "4 min", difficulty: "Hard", equipment: "None", completed: false, favorite: false, instructions: "Balance on one leg, rotate the pelvis open and closed. Use a wall for support at first." },
];

/* ------------------------------- Messages ------------------------------- */

export type Conversation = {
  id: string;
  name: string;
  role: string;
  lastMessage: string;
  time: string;
  unread: number;
  online: boolean;
  messages: {
    from: "me" | "them";
    text: string;
    time: string;
    attachment?: { name: string; size: string; kind: "pdf" | "image" | "video" };
  }[];
};

export const CONVERSATIONS: Conversation[] = [
  {
    id: "c-ayanda",
    name: "Dr. Orlando Walters",
    role: "Doctor of Physical Therapy",
    lastMessage: "Perfect — bring your running shoes tomorrow and we'll test the hop battery.",
    time: "09:12",
    unread: 2,
    online: true,
    messages: [
      { from: "them", text: "Morning Jordan. How did the single-leg press feel after Tuesday's session?", time: "08:41" },
      { from: "me", text: "Better than expected. A bit of stiffness the next morning but nothing sharp.", time: "08:53" },
      { from: "them", text: "That's exactly what we want. Stiffness settles, sharp doesn't.", time: "08:55" },
      { from: "me", text: "I filmed the step-downs like you asked — the left knee still drifts a bit.", time: "09:02" },
      { from: "me", text: "Sending it through now.", time: "09:02", attachment: { name: "step-down-left.mp4", size: "8.4 MB", kind: "video" } },
      { from: "them", text: "Got it. Slight drift at rep 7 onward, which is a fatigue issue rather than a control issue. Drop to 8 reps and it'll clean up.", time: "09:10" },
      { from: "them", text: "Perfect — bring your running shoes tomorrow and we'll test the hop battery.", time: "09:12" },
    ],
  },
  {
    id: "c-priya",
    name: "Dr. Priya Raghunath",
    role: "Clinical Psychologist",
    lastMessage: "No problem at all. See you at 16:00.",
    time: "Yesterday",
    unread: 0,
    online: false,
    messages: [
      { from: "them", text: "Hi Jordan — just confirming our session this afternoon at 16:00.", time: "Yesterday · 10:20" },
      { from: "me", text: "Confirmed. I managed both pivoting drills this week, which felt like a big one.", time: "Yesterday · 11:05" },
      { from: "them", text: "That's a genuine step forward. We'll unpack what made it feel manageable.", time: "Yesterday · 11:31" },
      { from: "me", text: "One thing — I may be five minutes late, coming straight from physio.", time: "Yesterday · 11:40" },
      { from: "them", text: "No problem at all. See you at 16:00.", time: "Yesterday · 11:42" },
    ],
  },
  {
    id: "c-reception",
    name: "Pembroke Pines office",
    role: "Reception",
    lastMessage: "Your invoice for January has been issued.",
    time: "Feb 5",
    unread: 1,
    online: true,
    messages: [
      { from: "them", text: "Good afternoon Jordan. Your insurance claim for the January block has been submitted.", time: "Feb 5 · 14:02" },
      { from: "them", text: "Your invoice for January has been issued.", time: "Feb 5 · 14:03", attachment: { name: "invoice-jan-2026.pdf", size: "212 KB", kind: "pdf" } },
    ],
  },
  {
    id: "c-chloe",
    name: "Chloé Fontaine",
    role: "Registered Dietitian",
    lastMessage: "Let's review the food diary on Wednesday.",
    time: "Feb 4",
    unread: 0,
    online: false,
    messages: [
      { from: "me", text: "I've been struggling to hit the protein target on training days.", time: "Feb 4 · 18:20" },
      { from: "them", text: "That's very common. Easiest fix is moving a portion to breakfast rather than adding a whole extra meal.", time: "Feb 4 · 18:44" },
      { from: "them", text: "Let's review the food diary on Wednesday.", time: "Feb 4 · 18:45" },
    ],
  },
  {
    id: "c-marcus",
    name: "Marcus Delgado",
    role: "Occupational Therapist",
    lastMessage: "Here's the workstation checklist we discussed.",
    time: "Feb 2",
    unread: 0,
    online: false,
    messages: [
      { from: "them", text: "Following up on the desk setup — monitor height was the main issue.", time: "Feb 2 · 09:15" },
      { from: "them", text: "Here's the workstation checklist we discussed.", time: "Feb 2 · 09:16", attachment: { name: "workstation-checklist.pdf", size: "480 KB", kind: "pdf" } },
    ],
  },
];

export const THERAPIST_CONVERSATIONS: Conversation[] = [
  {
    id: "tc-jordan",
    name: "Jordan Meyer",
    role: "ACL reconstruction — week 9",
    lastMessage: "I filmed the step-downs like you asked.",
    time: "09:02",
    unread: 1,
    online: true,
    messages: [
      { from: "me", text: "Morning Jordan. How did the single-leg press feel after Tuesday's session?", time: "08:41" },
      { from: "them", text: "Better than expected. A bit of stiffness the next morning but nothing sharp.", time: "08:53" },
      { from: "me", text: "That's exactly what we want. Stiffness settles, sharp doesn't.", time: "08:55" },
      { from: "them", text: "I filmed the step-downs like you asked — the left knee still drifts a bit.", time: "09:02", attachment: { name: "step-down-left.mp4", size: "8.4 MB", kind: "video" } },
    ],
  },
  {
    id: "tc-amelia",
    name: "Amelia Santos",
    role: "Chronic lower back pain",
    lastMessage: "The flare has settled a lot since Thursday.",
    time: "08:20",
    unread: 2,
    online: true,
    messages: [
      { from: "them", text: "Morning — quick update before today's call.", time: "08:18" },
      { from: "them", text: "The flare has settled a lot since Thursday.", time: "08:20" },
    ],
  },
  {
    id: "tc-tunde",
    name: "Tunde Bakare",
    role: "Rotator cuff tendinopathy",
    lastMessage: "Thanks doc — see you at 14:00.",
    time: "Yesterday",
    unread: 0,
    online: false,
    messages: [
      { from: "me", text: "We'll plan the discharge and hand-off at tomorrow's session.", time: "Yesterday · 16:40" },
      { from: "them", text: "Thanks doc — see you at 14:00.", time: "Yesterday · 17:02" },
    ],
  },
  {
    id: "tc-eli",
    name: "Eli Fischer",
    role: "Hamstring strain (grade 2)",
    lastMessage: "Can I start sprinting next week?",
    time: "Yesterday",
    unread: 1,
    online: false,
    messages: [
      { from: "them", text: "Feeling really good now, barely notice it walking.", time: "Yesterday · 19:10" },
      { from: "them", text: "Can I start sprinting next week?", time: "Yesterday · 19:11" },
    ],
  },
  {
    id: "tc-nadia",
    name: "Nadia Khoury",
    role: "Post-stroke upper limb rehab",
    lastMessage: "My daughter helped me record the grip test.",
    time: "Feb 5",
    unread: 0,
    online: false,
    messages: [
      { from: "them", text: "My daughter helped me record the grip test.", time: "Feb 5 · 15:22", attachment: { name: "grip-test-feb.mp4", size: "12.1 MB", kind: "video" } },
    ],
  },
];

/* ----------------------------- Notifications ---------------------------- */

export type Notification = {
  id: string;
  kind: "appointment" | "message" | "program" | "billing" | "system";
  title: string;
  body: string;
  time: string;
  unread: boolean;
  href?: string;
};

export const PATIENT_NOTIFICATIONS: Notification[] = [
  { id: "n-1", kind: "appointment", title: "Session starts in 45 minutes", body: "Knee rehab with Dr. Orlando Walters at 09:30, Pembroke Pines office Room 3.", time: "8 min ago", unread: true, href: "/patient/appointments" },
  { id: "n-2", kind: "message", title: "New message from Dr. Orlando Walters", body: "Perfect — bring your running shoes tomorrow and we'll test the hop battery.", time: "22 min ago", unread: true, href: "/patient/messages" },
  { id: "n-3", kind: "program", title: "3 exercises still due today", body: "Box step-down, calf raise and lateral bound are outstanding in Knee Rebuild Phase 2.", time: "1 hour ago", unread: true, href: "/patient/exercises" },
  { id: "n-4", kind: "appointment", title: "Video consultation confirmed", body: "Dr. Priya Raghunath confirmed your 16:00 session today.", time: "3 hours ago", unread: false, href: "/patient/video" },
  { id: "n-5", kind: "billing", title: "January invoice issued", body: "Invoice #INV-2026-0114 for $410 has been issued.", time: "Yesterday", unread: false, href: "/patient/settings" },
  { id: "n-6", kind: "program", title: "Sleep Reset complete", body: "You finished all four weeks. Your average sleep score improved from 62 to 81.", time: "2 days ago", unread: false, href: "/patient/programs" },
  { id: "n-7", kind: "system", title: "Two-factor authentication available", body: "Add an extra layer of protection to your Owalter account.", time: "4 days ago", unread: false, href: "/patient/settings" },
  { id: "n-8", kind: "message", title: "New message from Pembroke Pines office", body: "Your insurance claim for the January block has been submitted.", time: "Feb 5", unread: false, href: "/patient/messages" },
];

export const THERAPIST_NOTIFICATIONS: Notification[] = [
  { id: "tn-1", kind: "appointment", title: "Next session in 45 minutes", body: "Jordan Meyer — knee rehab Phase 2, Room 3.", time: "5 min ago", unread: true, href: "/therapist/appointments" },
  { id: "tn-2", kind: "message", title: "Amelia Santos sent 2 messages", body: "The flare has settled a lot since Thursday.", time: "18 min ago", unread: true, href: "/therapist/messages" },
  { id: "tn-3", kind: "appointment", title: "New booking request", body: "Priya Naidoo requested an assessment for Wed, Feb 11 at 15:00.", time: "40 min ago", unread: true, href: "/therapist/appointments" },
  { id: "tn-4", kind: "billing", title: "Payout processed", body: "$2,840 was released to your account ending 4471.", time: "2 hours ago", unread: false, href: "/therapist/earnings" },
  { id: "tn-5", kind: "program", title: "Eli Fischer missed 2 sessions", body: "Adherence dropped to 81% this week in Return to Sprint.", time: "Yesterday", unread: false, href: "/therapist/patients" },
  { id: "tn-6", kind: "appointment", title: "Cancellation", body: "Grace Mabaso cancelled Thursday's 13:00 session.", time: "Yesterday", unread: false, href: "/therapist/appointments" },
  { id: "tn-7", kind: "system", title: "Monthly report ready", body: "Your January practice report is available to download.", time: "3 days ago", unread: false, href: "/therapist/reports" },
];

/* ------------------------------- Analytics ------------------------------ */

export const MONTHS = ["Aug", "Sep", "Oct", "Nov", "Dec", "Jan", "Feb"];

export const REVENUE_SERIES = {
  labels: MONTHS,
  consultations: [8200, 9100, 8800, 10400, 9700, 11800, 12450],
  programs: [1900, 2300, 2100, 2800, 2600, 3400, 3720],
};

export const SESSION_SERIES = {
  labels: ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"],
  completed: [6, 8, 7, 9, 8, 5, 2],
  cancelled: [1, 0, 2, 1, 0, 1, 0],
};

export const PATIENT_MIX = [
  { name: "Physical Therapy", value: 62 },
  { name: "Sports rehab", value: 31 },
  { name: "Post-surgical", value: 24 },
  { name: "Chronic pain", value: 19 },
  { name: "Neuro rehab", value: 12 },
];

export const RECOVERY_SERIES = {
  labels: ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6", "Wk 7", "Wk 8", "Wk 9"],
  strength: [22, 28, 34, 41, 48, 55, 59, 64, 68],
  mobility: [40, 48, 55, 62, 70, 76, 81, 85, 88],
};

export const PAIN_SERIES = {
  labels: ["Wk 1", "Wk 2", "Wk 3", "Wk 4", "Wk 5", "Wk 6", "Wk 7", "Wk 8", "Wk 9"],
  pain: [7, 6, 6, 5, 4, 4, 3, 3, 2],
};

export type Transaction = {
  id: string;
  patient: string;
  service: string;
  date: string;
  amount: number;
  status: "paid" | "processing" | "pending";
  method: string;
};

export const TRANSACTIONS: Transaction[] = [
  { id: "TX-4412", patient: "Jordan Meyer", service: "In-person session · 45 min", date: "Feb 3, 2026", amount: 95, status: "paid", method: "Insurance" },
  { id: "TX-4411", patient: "Omar Haddad", service: "In-person session · 45 min", date: "Feb 3, 2026", amount: 95, status: "paid", method: "Card" },
  { id: "TX-4409", patient: "Tunde Bakare", service: "In-person session · 45 min", date: "Feb 2, 2026", amount: 95, status: "paid", method: "Card" },
  { id: "TX-4406", patient: "Nadia Khoury", service: "Home visit · 60 min", date: "Feb 1, 2026", amount: 140, status: "processing", method: "Insurance" },
  { id: "TX-4402", patient: "Amelia Santos", service: "Video consultation · 30 min", date: "Jan 30, 2026", amount: 70, status: "paid", method: "Card" },
  { id: "TX-4398", patient: "Eli Fischer", service: "Assessment · 60 min", date: "Jan 29, 2026", amount: 130, status: "pending", method: "Invoice" },
  { id: "TX-4395", patient: "Grace Mabaso", service: "In-person session · 45 min", date: "Jan 27, 2026", amount: 95, status: "paid", method: "Insurance" },
  { id: "TX-4391", patient: "Sofia Lindqvist", service: "Discharge assessment · 60 min", date: "Jan 26, 2026", amount: 130, status: "paid", method: "Card" },
  { id: "TX-4388", patient: "Jordan Meyer", service: "Assessment · 60 min", date: "Jan 27, 2026", amount: 130, status: "paid", method: "Insurance" },
  { id: "TX-4385", patient: "Omar Haddad", service: "Video consultation · 30 min", date: "Jan 24, 2026", amount: 70, status: "paid", method: "Card" },
  { id: "TX-4380", patient: "Tunde Bakare", service: "In-person session · 45 min", date: "Jan 23, 2026", amount: 95, status: "paid", method: "Card" },
  { id: "TX-4377", patient: "Amelia Santos", service: "In-person session · 45 min", date: "Jan 22, 2026", amount: 95, status: "paid", method: "Insurance" },
];

/* ------------------------------ Health data ----------------------------- */

export const HEALTH_METRICS = [
  { label: "Recovery score", value: "68%", delta: "+6 this week", trend: "up" as const, spark: [42, 46, 49, 53, 55, 62, 68], tone: "flame" as const },
  { label: "Pain level", value: "2 / 10", delta: "−1 this week", trend: "down" as const, spark: [5, 5, 4, 4, 3, 3, 2], tone: "mint" as const },
  { label: "Exercise adherence", value: "92%", delta: "+4 this week", trend: "up" as const, spark: [78, 81, 84, 86, 88, 90, 92], tone: "blue" as const },
  { label: "Sessions completed", value: "11 / 16", delta: "3 remaining in phase", trend: "flat" as const, spark: [4, 5, 6, 7, 9, 10, 11], tone: "violet" as const },
];

export const RECENT_ACTIVITY = [
  { icon: "check", title: "Completed Single-leg press", detail: "4 × 8 · Knee Rebuild Phase 2", time: "Today · 07:12", tone: "mint" as const },
  { icon: "message", title: "Dr. Orlando Walters replied", detail: "Reviewed your step-down video", time: "Today · 09:10", tone: "blue" as const },
  { icon: "calendar", title: "Session confirmed", detail: "Video consultation with Dr. Priya Raghunath", time: "Today · 06:40", tone: "violet" as const },
  { icon: "trophy", title: "Sleep Reset completed", detail: "All 4 weeks finished · score 62 → 81", time: "Yesterday", tone: "amber" as const },
  { icon: "file", title: "Assessment report added", detail: "8-week milestone · limb symmetry 71%", time: "Jan 27", tone: "flame" as const },
];

/* ------------------------------- Calendar ------------------------------- */

export const CALENDAR_EVENTS: Record<number, { time: string; patient: string; type: string; tone: string }[]> = {
  2: [{ time: "09:00", patient: "Omar Haddad", type: "In-person", tone: "blue" }],
  3: [
    { time: "09:30", patient: "Jordan Meyer", type: "In-person", tone: "flame" },
    { time: "14:00", patient: "Tunde Bakare", type: "In-person", tone: "blue" },
  ],
  4: [{ time: "10:00", patient: "Nadia Khoury", type: "Home visit", tone: "violet" }],
  5: [
    { time: "08:30", patient: "Omar Haddad", type: "In-person", tone: "blue" },
    { time: "11:00", patient: "Amelia Santos", type: "Video", tone: "mint" },
    { time: "15:30", patient: "Eli Fischer", type: "In-person", tone: "flame" },
  ],
  6: [{ time: "07:00", patient: "David Osei referral", type: "Assessment", tone: "amber" }],
  7: [
    { time: "08:00", patient: "Omar Haddad", type: "In-person", tone: "blue" },
    { time: "09:30", patient: "Jordan Meyer", type: "In-person", tone: "flame" },
    { time: "11:00", patient: "Amelia Santos", type: "Video", tone: "mint" },
    { time: "14:00", patient: "Tunde Bakare", type: "In-person", tone: "blue" },
  ],
  10: [{ time: "09:30", patient: "Jordan Meyer", type: "In-person", tone: "flame" }],
  11: [
    { time: "08:30", patient: "Omar Haddad", type: "In-person", tone: "blue" },
    { time: "15:00", patient: "Priya Naidoo", type: "Assessment", tone: "amber" },
  ],
  12: [{ time: "11:00", patient: "Marcus Delgado handover", type: "Meeting", tone: "violet" }],
  13: [
    { time: "07:00", patient: "Eli Fischer", type: "In-person", tone: "flame" },
    { time: "10:00", patient: "Nadia Khoury", type: "Video", tone: "mint" },
  ],
  17: [{ time: "09:30", patient: "Jordan Meyer", type: "In-person", tone: "flame" }],
  18: [{ time: "13:00", patient: "Grace Mabaso", type: "In-person", tone: "blue" }],
  20: [{ time: "08:00", patient: "Team clinical review", type: "Meeting", tone: "violet" }],
  24: [{ time: "09:30", patient: "Jordan Meyer", type: "Discharge", tone: "mint" }],
};
