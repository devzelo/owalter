import { z } from "zod";

/**
 * The name the practice's patients see (client feedback 2026-12-03, P.S.: "Owalters" for now).
 * Code names (the @owalter packages, cookies, hosting) don't change with it. The logo's
 * wordmark keeps its own copy in @owalter/ui (brand/Logo.tsx): change both together.
 */
export const BRAND = "Owalters";

/* ------------------------------------------------------------------
   Shared API contracts. The API validates every request against these
   schemas; the web and admin apps use the same ones for forms and to
   type responses, so a field can't drift between client and server.
   ------------------------------------------------------------------ */

/**
 * Roles on the web platform. The mobile app's backend stores therapists as
 * `userType: "doctor"`; the API maps that to `therapist` at the boundary.
 */
export const ROLES = ["patient", "therapist", "admin"] as const;
export const roleSchema = z.enum(ROLES);
export type Role = z.infer<typeof roleSchema>;

/** The two sign-in tabs on the public login page. */
export const PORTALS = ["patient", "therapist"] as const;
export const portalSchema = z.enum(PORTALS);
export type Portal = z.infer<typeof portalSchema>;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254)
  .pipe(z.email("Enter a valid email address"));

/**
 * Rules for any password set through the web platform. bcrypt reads only the
 * first 72 bytes, so a longer password would quietly have a weaker tail.
 */
export const newPasswordSchema = z
  .string()
  .min(10, "Use at least 10 characters")
  .max(72, "Use 72 characters or fewer")
  .refine(
    (v) => new TextEncoder().encode(v).length <= 72,
    "That's too long: accented letters and symbols count as more than one character",
  );

/** Six-digit codes: password-reset codes and authenticator (TOTP) codes. */
export const sixDigitCodeSchema = z
  .string()
  .trim()
  .regex(/^\d{6}$/, "Enter the 6-digit code");

export const loginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(200),
  /** Which tab the user signed in from; a mismatch gets a helpful error, not a session. */
  portal: portalSchema.optional(),
  /** Authenticator code, for accounts with two-step sign-in. Asked for with `mfa_required`. */
  code: sixDigitCodeSchema.optional(),
});
export type LoginInput = z.infer<typeof loginInputSchema>;

/* ---- Two-step sign-in for patients and therapists (optional; always on for admins) ---- */

export const mfaStatusResponseSchema = z.object({ enabled: z.boolean() });
export type MfaStatusResponse = z.infer<typeof mfaStatusResponseSchema>;

/** A new authenticator secret, shown once while setting up. Not active until confirmed with a code. */
export const mfaSetupResponseSchema = z.object({ secret: z.string(), otpauthUri: z.string() });
export type MfaSetupResponse = z.infer<typeof mfaSetupResponseSchema>;

/** Turning two-step sign-in on or off takes the password and a current code. */
export const mfaChangeInputSchema = z.object({
  password: z.string().min(1, "Enter your password").max(200),
  code: sixDigitCodeSchema,
});
export type MfaChangeInput = z.infer<typeof mfaChangeInputSchema>;

export const sessionUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: roleSchema,
  /** Therapists awaiting admin approval can sign in, but aren't bookable yet. */
  pendingApproval: z.boolean().optional(),
});
export type SessionUser = z.infer<typeof sessionUserSchema>;

export const authResponseSchema = z.object({ user: sessionUserSchema });
export type AuthResponse = z.infer<typeof authResponseSchema>;

/* ---- Password reset (patients and therapists) ---- */

export const forgotPasswordInputSchema = z.object({ email: emailSchema });
export type ForgotPasswordInput = z.infer<typeof forgotPasswordInputSchema>;

export const resetPasswordInputSchema = z.object({
  email: emailSchema,
  code: sixDigitCodeSchema,
  password: newPasswordSchema,
});
export type ResetPasswordInput = z.infer<typeof resetPasswordInputSchema>;

/* ---- Admin sign-in: password plus authenticator code, always ---- */

export const adminLoginInputSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password").max(200),
  code: sixDigitCodeSchema,
});
export type AdminLoginInput = z.infer<typeof adminLoginInputSchema>;

export const okResponseSchema = z.object({ ok: z.literal(true) });
export type OkResponse = z.infer<typeof okResponseSchema>;

/* ---- Sign-up ---- */

export const GENDERS = ["female", "male", "non-binary", "self-describe", "undisclosed"] as const;
export const DISCIPLINES = [
  "Physical Therapy",
  "Occupational Therapy",
  "Clinical Psychology",
  "Speech & Language Therapy",
  "Dietetics",
] as const;

export const signupInputSchema = z
  .object({
    role: portalSchema,
    name: z.string().trim().min(2, "Enter your full name").max(120),
    email: emailSchema,
    phone: z.string().trim().min(7, "Enter a contact number").max(30),
    gender: z.enum(GENDERS, { error: "Select an option" }),
    password: newPasswordSchema,
    acceptTerms: z.literal(true, { error: "Please accept the terms to continue" }),
    discipline: z.enum(DISCIPLINES, { error: "Select your discipline" }).optional(),
    registrationNumber: z.string().trim().max(60).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.role !== "therapist") return;
    if (!v.discipline) {
      ctx.addIssue({ code: "custom", path: ["discipline"], message: "Select your discipline" });
    }
    if (!v.registrationNumber) {
      ctx.addIssue({
        code: "custom",
        path: ["registrationNumber"],
        message: "Enter your registration number",
      });
    }
  });
export type SignupInput = z.infer<typeof signupInputSchema>;

/**
 * The password too, not just the code: proving the inbox alone would let
 * whoever last signed up with the address (and chose its password) inherit
 * the confirmed account.
 */
export const verifyEmailInputSchema = z.object({
  email: emailSchema,
  code: sixDigitCodeSchema,
  password: z.string().min(1, "Enter your password").max(200),
});
export type VerifyEmailInput = z.infer<typeof verifyEmailInputSchema>;

export const resendVerificationInputSchema = z.object({ email: emailSchema });
export type ResendVerificationInput = z.infer<typeof resendVerificationInputSchema>;

/* ---- Your account: contact details, password, sessions, emails (plan §6.1) ---- */

/**
 * Emails a person may turn off. Security emails (a changed password,
 * two-step sign-in turned on or off) always go out, so they aren't listed.
 */
export const notificationPrefsSchema = z.object({
  /** "You have an appointment update": a notice only, never the details. */
  appointmentEmails: z.boolean(),
  /** "You have a new message": once when a conversation goes unread, never the message. */
  messageEmails: z.boolean(),
});
export type NotificationPrefs = z.infer<typeof notificationPrefsSchema>;

export const accountSchema = z.object({
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  gender: z.enum(GENDERS).nullable(),
  role: portalSchema,
  /** When the account was created, ISO. */
  memberSince: z.string(),
  mfaEnabled: z.boolean(),
  notifications: notificationPrefsSchema,
});
export type Account = z.infer<typeof accountSchema>;

export const accountResponseSchema = z.object({ account: accountSchema });
export type AccountResponse = z.infer<typeof accountResponseSchema>;

/** Any of these, alone or together: the profile sends its fields, settings sends the email choices. */
export const accountUpdateInputSchema = z
  .object({
    name: z.string().trim().min(2, "Enter your full name").max(120),
    phone: z.string().trim().min(7, "Enter a contact number").max(30),
    gender: z.enum(GENDERS, { error: "Select an option" }),
    /** One choice or both: a toggle sends only itself. */
    notifications: notificationPrefsSchema
      .partial()
      .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to change"),
  })
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to change");
export type AccountUpdateInput = z.infer<typeof accountUpdateInputSchema>;

export const changePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(200),
    newPassword: newPasswordSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Choose a new password, not the one you have now",
  });
export type ChangePasswordInput = z.infer<typeof changePasswordInputSchema>;

/**
 * Changing the email someone signs in with (plan 6.1): the current password,
 * then a code sent to the new address proves it's theirs.
 */
export const emailChangeStartInputSchema = z.object({
  newEmail: emailSchema,
  currentPassword: z.string().min(1, "Enter your current password").max(200),
});
export type EmailChangeStartInput = z.infer<typeof emailChangeStartInputSchema>;
export const emailChangeConfirmInputSchema = z.object({ newEmail: emailSchema, code: sixDigitCodeSchema });
export type EmailChangeConfirmInput = z.infer<typeof emailChangeConfirmInputSchema>;

/** An admin changing their own password: the current one and an authenticator code, as at sign-in. */
export const adminChangePasswordInputSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password").max(200),
    newPassword: newPasswordSchema,
    code: sixDigitCodeSchema,
  })
  .refine((v) => v.currentPassword !== v.newPassword, {
    path: ["newPassword"],
    message: "Choose a new password, not the one you have now",
  });
export type AdminChangePasswordInput = z.infer<typeof adminChangePasswordInputSchema>;

/** One signed-in browser. `current` is the one making the request. */
export const accountSessionSchema = z.object({
  id: z.string(),
  /** "Chrome on Windows", from the browser's user agent. */
  device: z.string(),
  ip: z.string(),
  signedInAt: z.string(),
  lastSeenAt: z.string(),
  current: z.boolean(),
});
export type AccountSession = z.infer<typeof accountSessionSchema>;

export const accountSessionsResponseSchema = z.object({ sessions: z.array(accountSessionSchema) });
export type AccountSessionsResponse = z.infer<typeof accountSessionsResponseSchema>;

export const revokeSessionsResponseSchema = z.object({ revoked: z.number().int().nonnegative() });
export type RevokeSessionsResponse = z.infer<typeof revokeSessionsResponseSchema>;

/* ---- Therapists: schedule, services and the directory ---- */

export const SERVICE_TYPES = ["in_person", "video", "home_visit", "assessment"] as const;
export const serviceTypeSchema = z.enum(SERVICE_TYPES);
export type ServiceType = z.infer<typeof serviceTypeSchema>;

export const SERVICE_LABELS: Record<ServiceType, string> = {
  in_person: "In-person session",
  video: "Video consultation",
  home_visit: "Home visit",
  assessment: "Assessment",
};

export const SESSION_LENGTHS = [15, 30, 45, 60, 75, 90, 120] as const;

/** Availability sits on quarter hours, the grid double-booking protection relies on. */
const quarterHourSchema = z
  .string()
  .regex(/^([01]\d|2[0-3]):(00|15|30|45)$/, "Use a quarter-hour time, like 09:30");

const timeZoneSchema = z.string().refine(
  (zone) => {
    try {
      new Intl.DateTimeFormat("en-US", { timeZone: zone });
      return true;
    } catch {
      return false;
    }
  },
  { message: "Choose a valid time zone" },
);

export const availabilityWindowSchema = z
  .object({
    /** 0 = Sunday … 6 = Saturday. */
    day: z.number().int().min(0).max(6),
    from: quarterHourSchema,
    to: quarterHourSchema,
  })
  .refine((w) => w.from < w.to, { message: "End time must be after the start time", path: ["to"] });
export type AvailabilityWindow = z.infer<typeof availabilityWindowSchema>;

/**
 * What a therapist offers, as patients book it: one of the practice's visit
 * types (client feedback 2026-12-03, 2.1-2.2). The practice sets the name,
 * length and price in the admin portal; the therapist chooses which ones
 * they offer. `id` is the visit type's; older appointments keep the id of
 * the service they were booked under.
 */
export const therapistServiceSchema = z.object({
  id: z.string().min(1).max(40),
  type: serviceTypeSchema,
  /** The visit type's name ("In-home visit"); absent on services from before visit types. */
  name: z.string().max(60).optional(),
  durationMinutes: z.number().int().min(15).max(240),
  /** Whole cents, never a float. */
  priceCents: z.number().int().min(0, "Price can't be negative").max(1_000_000),
  /** Shown as "from $70": the price the visit starts at. */
  priceFrom: z.boolean().optional(),
  active: z.boolean(),
});
export type TherapistService = z.infer<typeof therapistServiceSchema>;

/** What a service is called: its visit type's name, or its type's label for older ones. */
export const serviceName = (s: { name?: string | null; type: ServiceType }) => s.name || SERVICE_LABELS[s.type];

/** "$200", or "from $70". */
export const servicePrice = (s: { priceCents: number; priceFrom?: boolean | null }) => {
  const dollars = s.priceCents % 100 === 0 ? `$${s.priceCents / 100}` : `$${(s.priceCents / 100).toFixed(2)}`;
  return s.priceFrom ? `from ${dollars}` : dollars;
};

/* ---- Visit types: what the practice offers, with its lengths and prices (admin portal) ---- */

/** How a visit happens. In person at a practice location isn't offered (client feedback 2026-12-03, 1.1). */
export const VISIT_MODES = ["home_visit", "video"] as const;
export const VISIT_MODE_LABELS: Record<(typeof VISIT_MODES)[number], string> = { home_visit: "In your home", video: "Video" };

const objectIdSchema = z.string().regex(/^[a-f\d]{24}$/i, "Invalid id");

export const visitTypeInputSchema = z
  .object({
    name: z.string().trim().min(2, "Give it a name").max(60, "At most 60 characters"),
    mode: z.enum(VISIT_MODES),
    durationMinutes: z
      .number()
      .int()
      .min(15, "At least 15 minutes")
      .max(240, "At most 4 hours")
      .refine((m) => m % 15 === 0, "Use quarter hours (15, 30, 45, 60…)"),
    /** Whole cents, never a float. */
    priceCents: z.number().int().min(0, "Price can't be negative").max(1_000_000),
    priceFrom: z.boolean(),
    /** Shown with the price ("Private pay · Medicare Part B and Aetna accepted"). */
    paymentNote: z.string().trim().max(120, "At most 120 characters"),
    description: z.string().trim().max(240, "At most 240 characters"),
    active: z.boolean(),
  })
  .refine((v) => v.mode !== "home_visit" || v.durationMinutes >= 60, {
    message: "Home visits are 60 minutes or more",
    path: ["durationMinutes"],
  });
export type VisitTypeInput = z.infer<typeof visitTypeInputSchema>;

export const visitTypeSchema = z.object({
  id: z.string(),
  name: z.string(),
  mode: z.enum(VISIT_MODES),
  durationMinutes: z.number().int(),
  priceCents: z.number().int(),
  priceFrom: z.boolean(),
  paymentNote: z.string(),
  description: z.string(),
  active: z.boolean(),
  order: z.number().int(),
});
export type VisitType = z.infer<typeof visitTypeSchema>;
export const visitTypesResponseSchema = z.object({ visitTypes: z.array(visitTypeSchema) });
export type VisitTypesResponse = z.infer<typeof visitTypesResponseSchema>;
export const visitTypeResponseSchema = z.object({ visitType: visitTypeSchema });
export type VisitTypeResponse = z.infer<typeof visitTypeResponseSchema>;
export const visitTypeOrderInputSchema = z.object({ ids: z.array(z.string().min(1).max(40)).max(40) });

/** The practice's first visit types (Dr. Walters, 2026-12-03): what a new database starts with. */
export const VISIT_TYPE_DEFAULTS: VisitTypeInput[] = [
  {
    name: "In-home visit",
    mode: "home_visit",
    durationMinutes: 60,
    priceCents: 20000,
    priceFrom: false,
    paymentNote: "Private pay · Medicare Part B and Aetna accepted",
    description: "Concierge physical therapy in your home: assessment, hands-on treatment and exercise.",
    active: true,
  },
  {
    name: "Video assessment",
    mode: "video",
    durationMinutes: 30,
    priceCents: 7000,
    priceFrom: true,
    paymentNote: "",
    description: "An assessment or follow-up conference with Dr. Walters by secure video.",
    active: true,
  },
];

/** What patients see of a therapist, edited by the therapist (and by an admin, as Providers). */
const therapistPublicProfileFields = {
  title: z.string().trim().max(120),
  bio: z.string().trim().max(2000),
  location: z.string().trim().max(160),
  languages: z.array(z.string().trim().min(1).max(40)).max(12),
  focusAreas: z.array(z.string().trim().min(1).max(60)).max(20),
  experienceYears: z.number().int().min(0).max(70),
  education: z.string().trim().max(200),
};

export const therapistProfileInputSchema = z
  .object({
    ...therapistPublicProfileFields,
    timeZone: timeZoneSchema,
    acceptingPatients: z.boolean(),
    availability: z.array(availabilityWindowSchema).max(28),
    /** The practice's visit types this therapist offers. */
    visitTypeIds: z.array(z.string().min(1).max(40)).max(40),
    /** The profile's `updatedAt` when the form was opened: a later change by the practice is refused (409), not overwritten. */
    since: z.iso.datetime().nullable().optional(),
  })
  .superRefine((v, ctx) => {
    const byDay = new Map<number, AvailabilityWindow[]>();
    for (const w of v.availability) byDay.set(w.day, [...(byDay.get(w.day) ?? []), w]);
    for (const windows of byDay.values()) {
      const sorted = [...windows].sort((a, b) => a.from.localeCompare(b.from));
      for (let i = 1; i < sorted.length; i++) {
        if (sorted[i]!.from < sorted[i - 1]!.to) {
          ctx.addIssue({ code: "custom", path: ["availability"], message: "Availability windows overlap" });
          return;
        }
      }
    }
    if (new Set(v.visitTypeIds).size !== v.visitTypeIds.length) {
      ctx.addIssue({ code: "custom", path: ["visitTypeIds"], message: "Each visit type once" });
    }
  });
export type TherapistProfileInput = z.infer<typeof therapistProfileInputSchema>;

export const therapistProfileSchema = z.object({
  id: z.string(),
  name: z.string(),
  discipline: z.string(),
  registrationNumber: z.string(),
  title: z.string(),
  bio: z.string(),
  location: z.string(),
  languages: z.array(z.string()),
  focusAreas: z.array(z.string()),
  experienceYears: z.number(),
  education: z.string(),
  timeZone: z.string(),
  acceptingPatients: z.boolean(),
  availability: z.array(availabilityWindowSchema),
  /** What patients can book with them: the active visit types they offer. */
  services: z.array(therapistServiceSchema),
  /** The visit types they chose, including any the practice has since switched off. */
  visitTypeIds: z.array(z.string()),
  /** False when the practice has taken them out of the directory (admin portal, Providers). */
  listed: z.boolean(),
  /** When it last changed; sent back as `since` with an edit. */
  updatedAt: z.string().nullable().optional(),
});
export type TherapistProfile = z.infer<typeof therapistProfileSchema>;

export const therapistProfileResponseSchema = z.object({
  profile: therapistProfileSchema,
  /** The practice's visit types they can choose from (active ones). */
  visitTypes: z.array(visitTypeSchema).optional(),
});
export type TherapistProfileResponse = z.infer<typeof therapistProfileResponseSchema>;

/** What patients see. Omits the registration number and the raw weekly schedule. */
export const therapistListingSchema = therapistProfileSchema
  .omit({ registrationNumber: true, availability: true, listed: true, visitTypeIds: true })
  .extend({ nextAvailableAt: z.string().nullable() });
export type TherapistListing = z.infer<typeof therapistListingSchema>;

export const therapistsResponseSchema = z.object({ therapists: z.array(therapistListingSchema) });
export type TherapistsResponse = z.infer<typeof therapistsResponseSchema>;

/** A real calendar date: 2026-02-30 is refused here, not left to fail deeper down. */
export const isoDateSchema = z.iso.date({ error: "Use a YYYY-MM-DD date" });

/** How far into the future booking is open. */
export const MAX_ADVANCE_DAYS = 90;

export const slotsQuerySchema = z.object({
  serviceId: z.string().min(1).max(40),
  from: isoDateSchema.optional(),
  days: z.coerce.number().int().min(1).max(14).optional(),
  /** When rescheduling: treat this appointment's own time as free. */
  excludeAppointment: z.string().optional(),
});
export type SlotsQuery = z.infer<typeof slotsQuerySchema>;

export const slotsResponseSchema = z.object({
  timeZone: z.string(),
  days: z.array(z.object({ date: isoDateSchema, slots: z.array(z.string()) })),
});
export type SlotsResponse = z.infer<typeof slotsResponseSchema>;

/* ---- Public booking (the website's booking widget, before sign-up) ---- */

/** Who can be booked and for what: public information only, no patient data. */
export const publicBookingResponseSchema = z.object({
  /** False while patient sign-up and booking are closed (BAA §9.4): the widget shows "call to book". */
  open: z.boolean(),
  therapists: z.array(
    z.object({
      id: z.string(),
      name: z.string(),
      title: z.string(),
      timeZone: z.string(),
      services: z.array(therapistServiceSchema),
    }),
  ),
});
export type PublicBookingResponse = z.infer<typeof publicBookingResponseSchema>;

export const publicSlotsQuerySchema = slotsQuerySchema.omit({ excludeAppointment: true });
export type PublicSlotsQuery = z.infer<typeof publicSlotsQuerySchema>;

/* ---- Appointments ---- */

export const APPOINTMENT_STATUSES = ["requested", "confirmed", "completed", "cancelled", "declined"] as const;
export const appointmentStatusSchema = z.enum(APPOINTMENT_STATUSES);
export type AppointmentStatus = z.infer<typeof appointmentStatusSchema>;

export const createAppointmentInputSchema = z.object({
  therapistId: z.string().regex(/^[a-f\d]{24}$/i, "Choose a therapist"),
  serviceId: z.string().min(1, "Choose a service").max(40),
  startsAt: z.iso.datetime({ error: "Choose a time" }),
  reason: z.string().trim().max(500, "Keep this to 500 characters").default(""),
});
export type CreateAppointmentInput = z.input<typeof createAppointmentInputSchema>;

export const rescheduleAppointmentInputSchema = z.object({
  startsAt: z.iso.datetime({ error: "Choose a time" }),
});
export type RescheduleAppointmentInput = z.infer<typeof rescheduleAppointmentInputSchema>;

/**
 * The start time the therapist was looking at. If the patient moved the
 * request in the meantime, confirming fails instead of accepting a time the
 * therapist never saw.
 */
export const confirmAppointmentInputSchema = z.object({
  startsAt: z.iso.datetime(),
});
export type ConfirmAppointmentInput = z.infer<typeof confirmAppointmentInputSchema>;

/** Unanswered requests a patient can have open at once. */
export const MAX_OPEN_REQUESTS = 5;

/** Past appointments per page, newest first. */
export const APPOINTMENT_HISTORY_PAGE = 50;

export const appointmentsQuerySchema = z.object({
  /** `olderCursor` from the previous page: returns the past appointments before it. */
  before: z
    .string()
    .regex(/^\d{1,15}_[a-f\d]{24}$/i, "Invalid cursor")
    .optional(),
});
export type AppointmentsQuery = z.infer<typeof appointmentsQuerySchema>;

export const appointmentSchema = z.object({
  id: z.string(),
  /** Short reference for support conversations. */
  reference: z.string(),
  status: appointmentStatusSchema,
  serviceId: z.string(),
  serviceType: serviceTypeSchema,
  /** The visit type's name when it was booked ("In-home visit"); absent on older appointments. */
  serviceName: z.string().optional(),
  durationMinutes: z.number(),
  priceCents: z.number(),
  startsAt: z.string(),
  endsAt: z.string(),
  location: z.string(),
  reason: z.string(),
  therapist: z.object({ id: z.string(), name: z.string(), title: z.string() }),
  patient: z.object({ id: z.string(), name: z.string() }),
  /** `practice` when an admin's suspension cancelled it; null when an unanswered request lapsed. */
  cancelledBy: z.enum(["patient", "therapist", "practice"]).nullable(),
});
export type Appointment = z.infer<typeof appointmentSchema>;

export const appointmentResponseSchema = z.object({ appointment: appointmentSchema });
export type AppointmentResponse = z.infer<typeof appointmentResponseSchema>;

/**
 * Every appointment from now on, plus the most recent page of past ones, all
 * soonest first. `olderCursor` is set when there's more history to load.
 * With `before`, only that next page of history.
 */
export const appointmentsResponseSchema = z.object({
  appointments: z.array(appointmentSchema),
  olderCursor: z.string().nullable(),
});
export type AppointmentsResponse = z.infer<typeof appointmentsResponseSchema>;

/* ---- In-app notifications (plan §6.2) ---- */

/**
 * What a notification is about. It stores only the event and, for an
 * appointment, its id: names, times and status are read when the feed is,
 * so a line never shows a time that has since moved.
 */
export const NOTIFICATION_EVENTS = [
  "appointment.requested",
  "appointment.moved",
  "appointment.confirmed",
  "appointment.declined",
  "appointment.cancelled",
  "appointment.completed",
  "account.password_changed",
  "account.mfa_on",
  "account.mfa_off",
  "account.mfa_removed",
  "account.approved",
  "program.assigned",
  "account.profile_edited",
  "account.unlisted",
  "account.listed",
] as const;
export const notificationEventSchema = z.enum(NOTIFICATION_EVENTS);
export type NotificationEvent = z.infer<typeof notificationEventSchema>;

/** Who acted, where the line depends on it ("cancelled by the practice"). */
export const NOTIFICATION_ACTORS = ["patient", "therapist", "practice"] as const;

/** Notifications per page, newest first. */
export const NOTIFICATIONS_PAGE = 20;

export const notificationSchema = z.object({
  id: z.string(),
  event: notificationEventSchema,
  by: z.enum(NOTIFICATION_ACTORS).nullable(),
  createdAt: z.string(),
  read: z.boolean(),
  /** The appointment as it is now; null for account events, or once it no longer exists. */
  appointment: z
    .object({
      id: z.string(),
      startsAt: z.string(),
      status: appointmentStatusSchema,
      /** The other person: the therapist for a patient, the patient for a therapist. */
      with: z.string(),
    })
    .nullable(),
});
export type PortalNotification = z.infer<typeof notificationSchema>;

export const notificationsQuerySchema = z.object({
  /** `nextBefore` from the previous page. */
  before: z
    .string()
    .regex(/^[a-f\d]{24}$/i, "Invalid cursor")
    .optional(),
  /** "1": unread only. */
  unread: z.literal("1").optional(),
});
export type NotificationsQuery = z.infer<typeof notificationsQuerySchema>;

export const notificationsResponseSchema = z.object({
  notifications: z.array(notificationSchema),
  /** Across all of the person's notifications, not just this page. */
  unread: z.number().int().nonnegative(),
  nextBefore: z.string().nullable(),
});
export type NotificationsResponse = z.infer<typeof notificationsResponseSchema>;

/* ---- Messages between a patient and their therapist (plan §6.4) ---- */

export const MESSAGE_MAX = 4000;
/** Messages per page, newest page first. */
export const MESSAGES_PAGE = 50;


/** The other person in a conversation. */
export const messagePartySchema = z.object({
  id: z.string(),
  name: z.string(),
  /** A therapist's title, or "Patient". */
  title: z.string(),
});

/**
 * Someone the viewer can write to: a patient and a therapist with a session
 * confirmed or held between them. `lastMessage` is null until either writes.
 */
export const messageThreadSchema = z.object({
  with: messagePartySchema,
  lastMessage: z.object({ preview: z.string(), sentAt: z.string(), mine: z.boolean() }).nullable(),
  unread: z.number().int().nonnegative(),
});
export type MessageThread = z.infer<typeof messageThreadSchema>;

export const messageThreadsResponseSchema = z.object({
  threads: z.array(messageThreadSchema),
  unread: z.number().int().nonnegative(),
});
export type MessageThreadsResponse = z.infer<typeof messageThreadsResponseSchema>;

export const chatMessageSchema = z.object({
  id: z.string(),
  mine: z.boolean(),
  body: z.string(),
  sentAt: z.string(),
});
export type ChatMessage = z.infer<typeof chatMessageSchema>;

/** `after`: only messages newer than this id (polling). `before`: the page older than this id. */
export const threadMessagesQuerySchema = z.object({
  before: objectIdSchema.optional(),
  after: objectIdSchema.optional(),
});
export type ThreadMessagesQuery = z.infer<typeof threadMessagesQuerySchema>;

export const threadMessagesResponseSchema = z.object({
  with: messagePartySchema,
  /** Oldest first. */
  messages: z.array(chatMessageSchema),
  /** For the page before this one; null when this is the start. */
  olderBefore: z.string().nullable(),
  /** When the other person last opened the conversation, for "Seen". */
  theyReadAt: z.string().nullable(),
});
export type ThreadMessagesResponse = z.infer<typeof threadMessagesResponseSchema>;

export const sendMessageInputSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Write a message first")
    .max(MESSAGE_MAX, `Keep it under ${MESSAGE_MAX.toLocaleString("en-US")} characters`),
});
export type SendMessageInput = z.infer<typeof sendMessageInputSchema>;

export const sendMessageResponseSchema = z.object({ message: chatMessageSchema });
export type SendMessageResponse = z.infer<typeof sendMessageResponseSchema>;

/** For the menu badge, polled: a number only. */
export const messagesUnreadResponseSchema = z.object({ unread: z.number().int().nonnegative() });
export type MessagesUnreadResponse = z.infer<typeof messagesUnreadResponseSchema>;

/* ---- Calendar: appointments in a date range (plan §6.3) ---- */

/** The widest range one request may cover: a month view shows six weeks. */
export const CALENDAR_MAX_DAYS = 45;

export const appointmentsRangeQuerySchema = z
  .object({ from: z.iso.datetime(), to: z.iso.datetime() })
  .refine((v) => Date.parse(v.to) > Date.parse(v.from), { path: ["to"], message: "End after the start" })
  .refine((v) => Date.parse(v.to) - Date.parse(v.from) <= CALENDAR_MAX_DAYS * 86_400_000, {
    path: ["to"],
    message: `Ask for ${CALENDAR_MAX_DAYS} days at most`,
  });
export type AppointmentsRangeQuery = z.infer<typeof appointmentsRangeQuerySchema>;

export const appointmentsRangeResponseSchema = z.object({ appointments: z.array(appointmentSchema) });
export type AppointmentsRangeResponse = z.infer<typeof appointmentsRangeResponseSchema>;

/* ---- Therapists: their own patients and clinical notes (plan §6.3) ---- */

/** A therapist's patient: someone with at least one session confirmed or held with them. */
export const therapistPatientSchema = z.object({
  id: z.string(),
  name: z.string(),
  /** The first session confirmed or held with this therapist, ISO. */
  since: z.string(),
  /** The next requested or confirmed session, ISO. */
  next: z.string().nullable(),
  /** The last session held, ISO. */
  lastVisit: z.string().nullable(),
  held: z.number().int().nonnegative(),
  upcoming: z.number().int().nonnegative(),
});
export type TherapistPatient = z.infer<typeof therapistPatientSchema>;

export const therapistPatientsResponseSchema = z.object({ patients: z.array(therapistPatientSchema) });
export type TherapistPatientsResponse = z.infer<typeof therapistPatientsResponseSchema>;

export const CLINICAL_NOTE_MAX = 5000;

/** Sealed at rest; read only by the therapist who wrote it. */
export const clinicalNoteSchema = z.object({
  id: z.string(),
  body: z.string(),
  /** The session it's about, if one was picked. */
  appointmentId: z.string().nullable(),
  createdAt: z.string(),
  editedAt: z.string().nullable(),
});
export type ClinicalNote = z.infer<typeof clinicalNoteSchema>;

export const therapistPatientRecordSchema = z.object({
  patient: therapistPatientSchema.extend({ email: z.string(), phone: z.string() }),
  /** Every appointment with this therapist, newest first, reasons opened. */
  appointments: z.array(appointmentSchema),
  /** Newest first. */
  notes: z.array(clinicalNoteSchema),
});
export type TherapistPatientRecord = z.infer<typeof therapistPatientRecordSchema>;

const noteBodySchema = z
  .string()
  .trim()
  .min(1, "Write the note first")
  .max(CLINICAL_NOTE_MAX, `Keep it under ${CLINICAL_NOTE_MAX.toLocaleString("en-US")} characters`);

export const clinicalNoteInputSchema = z.object({
  body: noteBodySchema,
  appointmentId: z.string().regex(/^[a-f\d]{24}$/i, "Pick a session from the list").optional(),
});
export type ClinicalNoteInput = z.infer<typeof clinicalNoteInputSchema>;

export const clinicalNoteUpdateSchema = z.object({ body: noteBodySchema });
export type ClinicalNoteUpdate = z.infer<typeof clinicalNoteUpdateSchema>;

export const clinicalNoteResponseSchema = z.object({ note: clinicalNoteSchema });
export type ClinicalNoteResponse = z.infer<typeof clinicalNoteResponseSchema>;

/* ---- Programs and exercises (plan §6.5) ---- */

export const EXERCISE_CATEGORIES = ["Strength", "Mobility", "Balance", "Stretch", "Cardio"] as const;
export const EXERCISE_DIFFICULTIES = ["Easy", "Moderate", "Hard"] as const;

/** A demonstration on YouTube: the practice's own channel holds its videos (plan §5.6). */
const youtubeUrlSchema = z
  .string()
  .trim()
  .regex(/^https:\/\/(www\.)?(youtube\.com\/watch\?v=|youtu\.be\/)[\w-]{11}(\S*)$/, "Use a YouTube link, like https://youtu.be/…");

/** One exercise in the practice's library. Nothing in it is about a patient. */
export const exerciseSchema = z.object({
  id: z.string(),
  name: z.string(),
  category: z.enum(EXERCISE_CATEGORIES),
  bodyArea: z.string(),
  difficulty: z.enum(EXERCISE_DIFFICULTIES),
  equipment: z.string(),
  instructions: z.string(),
  /** The usual dose; a therapist sets each patient's own. */
  sets: z.number().int(),
  reps: z.number().int().nullable(),
  holdSeconds: z.number().int().nullable(),
  videoUrl: z.string().nullable(),
  active: z.boolean(),
});
export type Exercise = z.infer<typeof exerciseSchema>;

export const exercisesResponseSchema = z.object({ exercises: z.array(exerciseSchema) });
export type ExercisesResponse = z.infer<typeof exercisesResponseSchema>;
export const exerciseResponseSchema = z.object({ exercise: exerciseSchema });
export type ExerciseResponse = z.infer<typeof exerciseResponseSchema>;

/** Reps for counted moves, a hold for timed ones; at least one. */
const doseSchema = {
  sets: z.number().int().min(1, "At least 1 set").max(10, "10 sets at most"),
  reps: z.number().int().min(1).max(50, "50 reps at most").nullable().optional(),
  holdSeconds: z.number().int().min(1).max(300, "5 minutes at most").nullable().optional(),
};
const hasDose = (v: { reps?: number | null; holdSeconds?: number | null }) => Boolean(v.reps || v.holdSeconds);

const exerciseFields = z.object({
  name: z.string().trim().min(2, "Name the exercise").max(80),
  category: z.enum(EXERCISE_CATEGORIES, { error: "Pick a category" }),
  bodyArea: z.string().trim().min(2, "Say which part of the body").max(40),
  difficulty: z.enum(EXERCISE_DIFFICULTIES, { error: "Pick a level" }),
  equipment: z.string().trim().max(60).default(""),
  instructions: z.string().trim().min(10, "Say how to do it").max(2000),
  ...doseSchema,
  videoUrl: youtubeUrlSchema.nullable().optional(),
  active: z.boolean().optional(),
});
export const exerciseInputSchema = exerciseFields.refine(hasDose, { path: ["reps"], message: "Give reps or a hold time" });
export type ExerciseInput = z.infer<typeof exerciseInputSchema>;
export const exerciseUpdateSchema = exerciseFields
  .partial()
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to change");
export type ExerciseUpdate = z.infer<typeof exerciseUpdateSchema>;

export const PROGRAM_STATUSES = ["active", "completed", "stopped"] as const;

export const programItemInputSchema = z
  .object({
    exerciseId: z.string().regex(/^[a-f\d]{24}$/i, "Pick an exercise from the library"),
    ...doseSchema,
    timesPerWeek: z.number().int().min(1, "At least once a week").max(14, "Twice a day at most"),
  })
  .refine(hasDose, { path: ["reps"], message: "Give reps or a hold time" });

const programFields = z.object({
  patientId: z.string().regex(/^[a-f\d]{24}$/i, "Pick a patient"),
  title: z.string().trim().min(2, "Name the program").max(100),
  note: z.string().trim().max(1000).optional(),
  startsOn: isoDateSchema,
  weeks: z.number().int().min(1, "At least a week").max(26, "26 weeks at most"),
  items: z
    .array(programItemInputSchema)
    .min(1, "Add at least one exercise")
    .max(20, "20 exercises at most")
    .refine((items) => new Set(items.map((i) => i.exerciseId)).size === items.length, "Each exercise once"),
});
export const programInputSchema = programFields;
export type ProgramInput = z.infer<typeof programInputSchema>;
export const programUpdateSchema = programFields
  .omit({ patientId: true })
  .partial()
  .extend({ status: z.enum(PROGRAM_STATUSES).optional() })
  .refine((v) => Object.values(v).some((x) => x !== undefined), "Nothing to change");
export type ProgramUpdate = z.infer<typeof programUpdateSchema>;

export const programSchema = z.object({
  id: z.string(),
  title: z.string(),
  note: z.string(),
  startsOn: z.string(),
  weeks: z.number().int(),
  status: z.enum(PROGRAM_STATUSES),
  endedAt: z.string().nullable(),
  patient: z.object({ id: z.string(), name: z.string() }),
  therapist: z.object({ id: z.string(), name: z.string() }),
  items: z.array(
    z.object({
      exercise: exerciseSchema,
      sets: z.number().int(),
      reps: z.number().int().nullable(),
      holdSeconds: z.number().int().nullable(),
      timesPerWeek: z.number().int(),
    }),
  ),
  /** Each exercise done, by day (the patient's own date), with pain 0–10 if they gave it. */
  logs: z.array(z.object({ exerciseId: z.string(), day: z.string(), pain: z.number().int().nullable() })),
});
export type Program = z.infer<typeof programSchema>;

export const programsResponseSchema = z.object({ programs: z.array(programSchema) });
export type ProgramsResponse = z.infer<typeof programsResponseSchema>;
export const programResponseSchema = z.object({ program: programSchema });
export type ProgramResponse = z.infer<typeof programResponseSchema>;

/** Ticking an exercise off for a day, or untick it; ticking again just updates the pain score. */
export const progressInputSchema = z.object({
  exerciseId: z.string().regex(/^[a-f\d]{24}$/i, "Invalid exercise"),
  day: isoDateSchema,
  done: z.boolean(),
  pain: z.number().int().min(0).max(10).nullable().optional(),
});
export type ProgressInput = z.infer<typeof progressInputSchema>;

/** For the bell, polled: a number only, so it's cheap and carries nothing about anyone. */
export const notificationsUnreadResponseSchema = z.object({ unread: z.number().int().nonnegative() });
export type NotificationsUnreadResponse = z.infer<typeof notificationsUnreadResponseSchema>;

/* ---- Content: blog articles (plan §7.1) ---- */

/** The blog's categories, as the migrated site has them. */
export const ARTICLE_CATEGORIES = [
  "Concierge Care",
  "Back & Sciatica",
  "Knee",
  "Neck",
  "Core & Exercise",
  "Healthy Aging",
  "Wellness",
] as const;

/**
 * One piece of an article. Paragraph, heading, quote and list text may hold
 * links as [label](url); nothing else is markup.
 */
export const articleBlockSchema = z.discriminatedUnion("type", [
  z.object({ type: z.enum(["h2", "h3", "p", "quote"]), text: z.string().trim().min(1).max(5000) }),
  z.object({ type: z.enum(["ul", "ol"]), items: z.array(z.string().trim().min(1).max(1000)).min(1).max(50) }),
  // The migrated articles' image descriptions run to about 600 characters.
  z.object({ type: z.literal("img"), src: z.string().trim().min(1).max(500), alt: z.string().trim().max(1000) }),
  z.object({ type: z.literal("video"), id: z.string().regex(/^[\w-]{11}$/, "Use a YouTube video id"), title: z.string().max(200) }),
]);
export type ArticleBlock = z.infer<typeof articleBlockSchema>;

export const ARTICLE_STATUSES = ["draft", "scheduled", "published"] as const;

/** What a listing shows. */
export const articleSummarySchema = z.object({
  slug: z.string(),
  title: z.string(),
  subtitle: z.string().nullable(),
  excerpt: z.string(),
  /** YYYY-MM-DD: the day it went, or goes, live. */
  isoDate: z.string(),
  category: z.enum(ARTICLE_CATEGORIES),
  author: z.string(),
  readingMinutes: z.number().int(),
  image: z.string().nullable(),
});
export type ArticleSummary = z.infer<typeof articleSummarySchema>;

export const articleSchema = articleSummarySchema.extend({ body: z.array(articleBlockSchema) });
export type Article = z.infer<typeof articleSchema>;

export const publicArticlesResponseSchema = z.object({ articles: z.array(articleSummarySchema) });
export type PublicArticlesResponse = z.infer<typeof publicArticlesResponseSchema>;
export const publicArticleResponseSchema = z.object({ article: articleSchema });
export type PublicArticleResponse = z.infer<typeof publicArticleResponseSchema>;

/** An article as admins see it: its state and history too. */
export const adminArticleSchema = articleSchema.extend({
  id: z.string(),
  status: z.enum(ARTICLE_STATUSES),
  /** When it goes, or went, live; null for a draft. */
  publishAt: z.string().nullable(),
  updatedAt: z.string(),
});
export type AdminArticle = z.infer<typeof adminArticleSchema>;

export const adminArticlesResponseSchema = z.object({ articles: z.array(adminArticleSchema.omit({ body: true })) });
export type AdminArticlesResponse = z.infer<typeof adminArticlesResponseSchema>;
export const adminArticleResponseSchema = z.object({ article: adminArticleSchema });
export type AdminArticleResponse = z.infer<typeof adminArticleResponseSchema>;

export const articleInputSchema = z.object({
  title: z.string().trim().min(3, "Give it a title").max(160),
  slug: z
    .string()
    .trim()
    .min(3, "Give it a web address")
    .max(120)
    .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes, like back-pain-at-work"),
  subtitle: z.string().trim().max(200).nullable().optional(),
  excerpt: z.string().trim().min(20, "Write a sentence or two for listings and search results").max(600),
  category: z.enum(ARTICLE_CATEGORIES, { error: "Pick a category" }),
  author: z.string().trim().min(2).max(80),
  image: z
    .string()
    .trim()
    .max(500)
    // Paths on this site only, until the media library (7.2): a remote image would need its
    // host in the CSP and next/image's remotePatterns, or the article page breaks (QA F13).
    .regex(/^\/images\/[\w./-]+$/, "Use an image path like /images/blog/name.webp")
    .nullable()
    .optional(),
  body: z.array(articleBlockSchema).min(1, "Write the article first").max(400),
});
export type ArticleInput = z.infer<typeof articleInputSchema>;

/** Publish now, or schedule: a future `publishAt` keeps it off the site until then. */
export const articlePublishInputSchema = z.object({ publishAt: z.iso.datetime().optional() });
export type ArticlePublishInput = z.infer<typeof articlePublishInputSchema>;

/** Words a reader gets through in a minute, for "5 min read". */
const WORDS_PER_MINUTE = 220;
export const readingMinutesOf = (blocks: ArticleBlock[]) => {
  const words = blocks
    .flatMap((b) => ("text" in b ? [b.text] : "items" in b ? b.items : []))
    .join(" ")
    .split(/\s+/)
    .filter(Boolean).length;
  return Math.max(1, Math.round(words / WORDS_PER_MINUTE));
};

/**
 * The editor's plain-text form of an article body, and back. One block per
 * paragraph (blank line between): "## " a heading, "### " a subheading,
 * "> " a quote, "- " or "1. " list lines, ![alt](/images/…) an image, and a
 * YouTube link on its own line a video. Links stay as [label](url). A
 * paragraph that would read as one of those (a numbered heading like
 * "3. Rest well", say) starts with a backslash, as in Markdown.
 */
export function articleBlocksToText(blocks: ArticleBlock[]) {
  return blocks
    .map((b) => {
      switch (b.type) {
        case "h2":
          return `## ${b.text}`;
        case "h3":
          return `### ${b.text}`;
        case "quote":
          return `> ${b.text}`;
        case "p":
          return looksLikeMarkup(b.text) ? `\\${b.text}` : b.text;
        case "ul":
          return b.items.map((i) => `- ${i}`).join("\n");
        case "ol":
          return b.items.map((i, n) => `${n + 1}. ${i}`).join("\n");
        case "img":
          return `![${b.alt}](${b.src})`;
        case "video":
          return `https://youtu.be/${b.id}${b.title ? ` ${b.title}` : ""}`;
      }
    })
    .join("\n\n");
}

const YOUTUBE_LINE = /^https:\/\/(?:www\.)?(?:youtu\.be\/|youtube\.com\/watch\?v=)([\w-]{11})\S*(?:\s+(.*))?$/;
const IMAGE_LINE = /^!\[([^\]]*)\]\((\S+)\)$/;

/** Paragraph text the parser would read as something else, so the text form escapes it. */
function looksLikeMarkup(text: string) {
  return /^(#{2,3} |> |[-*] |\d+[.)] |\\)/.test(text) || IMAGE_LINE.test(text) || YOUTUBE_LINE.test(text);
}

export function articleTextToBlocks(text: string): ArticleBlock[] {
  return text
    .replace(/\r\n/g, "\n")
    .split(/\n\s*\n/)
    .map((chunk) => chunk.trim())
    .filter(Boolean)
    .map((chunk): ArticleBlock => {
      const lines = chunk.split("\n").map((l) => l.trim());
      if (chunk.startsWith("\\")) return { type: "p", text: lines.join(" ").slice(1) };
      if (lines.every((l) => /^[-*] /.test(l))) return { type: "ul", items: lines.map((l) => l.slice(2).trim()) };
      if (lines.every((l) => /^\d+[.)] /.test(l))) return { type: "ol", items: lines.map((l) => l.replace(/^\d+[.)] /, "").trim()) };
      const one = lines.join(" ");
      if (one.startsWith("### ")) return { type: "h3", text: one.slice(4).trim() };
      if (one.startsWith("## ")) return { type: "h2", text: one.slice(3).trim() };
      if (one.startsWith("> ")) return { type: "quote", text: lines.map((l) => l.replace(/^>\s?/, "")).join(" ").trim() };
      const img = IMAGE_LINE.exec(one);
      if (img) return { type: "img", alt: img[1]!.trim(), src: img[2]! };
      const video = YOUTUBE_LINE.exec(one);
      if (video) return { type: "video", id: video[1]!, title: (video[2] ?? "").trim() };
      return { type: "p", text: one };
    });
}

/* ---- Content: reviews and FAQs (plan §7.1) ---- */

/**
 * Short website lists the practice keeps in order: the reviews shown on the
 * site and the home page's questions. Hidden items stay in the admin portal.
 */
export const reorderInputSchema = z.object({ ids: z.array(objectIdSchema).min(1).max(200) });
export type ReorderInput = z.infer<typeof reorderInputSchema>;

const listItemAdminFields = { id: z.string(), published: z.boolean(), updatedAt: z.string() };

export const TESTIMONIAL_LANGUAGES = ["en", "es"] as const;
export const TESTIMONIAL_LANGUAGE_LABELS: Record<(typeof TESTIMONIAL_LANGUAGES)[number], string> = { en: "English", es: "Spanish" };

export const testimonialSchema = z.object({
  name: z.string(),
  quote: z.string(),
  language: z.enum(TESTIMONIAL_LANGUAGES),
  /** An English rendering, for a review written in another language. */
  translation: z.string().nullable(),
});
export type Testimonial = z.infer<typeof testimonialSchema>;

export const publicTestimonialsResponseSchema = z.object({ testimonials: z.array(testimonialSchema) });
export type PublicTestimonialsResponse = z.infer<typeof publicTestimonialsResponseSchema>;

export const adminTestimonialSchema = testimonialSchema.extend(listItemAdminFields);
export type AdminTestimonial = z.infer<typeof adminTestimonialSchema>;
export const adminTestimonialsResponseSchema = z.object({ testimonials: z.array(adminTestimonialSchema) });
export type AdminTestimonialsResponse = z.infer<typeof adminTestimonialsResponseSchema>;
export const adminTestimonialResponseSchema = z.object({ testimonial: adminTestimonialSchema });
export type AdminTestimonialResponse = z.infer<typeof adminTestimonialResponseSchema>;

export const testimonialInputSchema = z
  .object({
    name: z.string().trim().min(1, "Add the reviewer's name, as they agreed to be shown").max(80),
    quote: z.string().trim().min(10, "Add the review, in the reviewer's own words").max(1200),
    language: z.enum(TESTIMONIAL_LANGUAGES, { error: "Pick the language it's written in" }),
    translation: z.string().trim().max(1200).nullable().default(null),
    published: z.boolean(),
  })
  .transform((t) => ({ ...t, translation: t.language === "en" ? null : t.translation || null }))
  .refine((t) => t.language === "en" || Boolean(t.translation), {
    message: "Add an English translation: the site shows it under the original",
    path: ["translation"],
  });
export type TestimonialInput = z.input<typeof testimonialInputSchema>;

export const faqSchema = z.object({ question: z.string(), answer: z.string() });
export type Faq = z.infer<typeof faqSchema>;

export const publicFaqsResponseSchema = z.object({ faqs: z.array(faqSchema) });
export type PublicFaqsResponse = z.infer<typeof publicFaqsResponseSchema>;

export const adminFaqSchema = faqSchema.extend(listItemAdminFields);
export type AdminFaq = z.infer<typeof adminFaqSchema>;
export const adminFaqsResponseSchema = z.object({ faqs: z.array(adminFaqSchema) });
export type AdminFaqsResponse = z.infer<typeof adminFaqsResponseSchema>;
export const adminFaqResponseSchema = z.object({ faq: adminFaqSchema });
export type AdminFaqResponse = z.infer<typeof adminFaqResponseSchema>;

export const faqInputSchema = z.object({
  question: z.string().trim().min(5, "Write the question").max(200),
  answer: z.string().trim().min(10, "Write the answer").max(2000),
  published: z.boolean(),
});
export type FaqInput = z.input<typeof faqInputSchema>;

/* ---- Content: podcast and videos (plan §7.1) ---- */

const webAddress = z
  .string()
  .trim()
  .min(3, "Give it a web address")
  .max(120)
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "Lowercase letters, numbers and dashes, like s2e7-shoulder-pain");

/**
 * An episode's page on rss.com, where the show is hosted. The number in it
 * is what the website's embedded player needs.
 */
export const RSS_EPISODE_URL = /^https:\/\/rss\.com\/podcasts\/[\w-]+\/(\d{1,12})\/?$/;

export const episodeSummarySchema = z.object({
  slug: z.string(),
  season: z.number().int(),
  episode: z.number().int(),
  title: z.string(),
  /** The day it was released, YYYY-MM-DD. */
  isoDate: z.string(),
  listenUrl: z.string(),
  rssId: z.string(),
  durationSeconds: z.number().int().nullable(),
});
export type EpisodeSummary = z.infer<typeof episodeSummarySchema>;
export const episodeSchema = episodeSummarySchema.extend({ notes: z.array(articleBlockSchema) });
export type Episode = z.infer<typeof episodeSchema>;

export const publicEpisodesResponseSchema = z.object({ episodes: z.array(episodeSummarySchema) });
export type PublicEpisodesResponse = z.infer<typeof publicEpisodesResponseSchema>;
export const publicEpisodeResponseSchema = z.object({ episode: episodeSchema });
export type PublicEpisodeResponse = z.infer<typeof publicEpisodeResponseSchema>;

export const adminEpisodeSchema = episodeSchema.extend(listItemAdminFields);
export type AdminEpisode = z.infer<typeof adminEpisodeSchema>;
export const adminEpisodesResponseSchema = z.object({ episodes: z.array(adminEpisodeSchema.omit({ notes: true })) });
export type AdminEpisodesResponse = z.infer<typeof adminEpisodesResponseSchema>;
export const adminEpisodeResponseSchema = z.object({ episode: adminEpisodeSchema });
export type AdminEpisodeResponse = z.infer<typeof adminEpisodeResponseSchema>;

export const episodeInputSchema = z
  .object({
    title: z.string().trim().min(3, "Give it a title").max(200),
    slug: webAddress,
    season: z.number({ error: "Which season?" }).int().min(1).max(99),
    episode: z.number({ error: "Which episode?" }).int().min(1).max(999),
    isoDate: z.iso.date({ error: "When was it released?" }),
    listenUrl: z
      .string()
      .trim()
      .regex(RSS_EPISODE_URL, "Paste the episode's rss.com link, like https://rss.com/podcasts/theowpodcast/2087879/"),
    durationSeconds: z.number().int().min(1).max(36_000).nullable().default(null),
    notes: z.array(articleBlockSchema).max(200).default([]),
    published: z.boolean(),
  })
  .transform((e) => ({ ...e, rssId: RSS_EPISODE_URL.exec(e.listenUrl)![1]! }));
export type EpisodeInput = z.input<typeof episodeInputSchema>;

export const VIDEO_ACCENTS = ["flame", "blue", "magenta", "mint", "violet", "amber"] as const;
export const VIDEO_ACCENT_LABELS: Record<(typeof VIDEO_ACCENTS)[number], string> = {
  flame: "Orange",
  blue: "Blue",
  magenta: "Magenta",
  mint: "Green",
  violet: "Violet",
  amber: "Amber",
};

/** A YouTube video's id from a link to it (watch, youtu.be, embed, shorts) or the bare id; null if it isn't one. */
export function youtubeIdFrom(input: string): string | null {
  const text = input.trim();
  if (/^[\w-]{11}$/.test(text)) return text;
  const match = /^https?:\/\/(?:www\.|m\.)?(?:youtu\.be\/|youtube(?:-nocookie)?\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/|live\/))([\w-]{11})(?:[?&#/].*)?$/.exec(text);
  return match ? match[1]! : null;
}

export const videoSchema = z.object({
  /** The YouTube id. */
  id: z.string(),
  title: z.string(),
  /** A thumbnail saved with the site (public/images/videos); without one, the site shows a branded poster. */
  thumbnail: z.string().nullable(),
});
export type Video = z.infer<typeof videoSchema>;

export const videoCategorySchema = z.object({
  slug: z.string(),
  name: z.string(),
  blurb: z.string(),
  accent: z.enum(VIDEO_ACCENTS),
  /** In the series' order. */
  videos: z.array(videoSchema),
});
export type VideoCategory = z.infer<typeof videoCategorySchema>;

export const publicVideosResponseSchema = z.object({ categories: z.array(videoCategorySchema) });
export type PublicVideosResponse = z.infer<typeof publicVideosResponseSchema>;

export const adminVideoCategorySchema = videoCategorySchema.extend(listItemAdminFields);
export type AdminVideoCategory = z.infer<typeof adminVideoCategorySchema>;
export const adminVideoCategoriesResponseSchema = z.object({ categories: z.array(adminVideoCategorySchema) });
export type AdminVideoCategoriesResponse = z.infer<typeof adminVideoCategoriesResponseSchema>;
export const adminVideoCategoryResponseSchema = z.object({ category: adminVideoCategorySchema });
export type AdminVideoCategoryResponse = z.infer<typeof adminVideoCategoryResponseSchema>;

export const videoCategoryInputSchema = z.object({
  name: z.string().trim().min(2, "Name the series").max(80),
  slug: webAddress,
  blurb: z.string().trim().min(10, "Say in a sentence what the series is").max(400),
  accent: z.enum(VIDEO_ACCENTS, { error: "Pick a colour" }),
  published: z.boolean(),
});
export type VideoCategoryInput = z.input<typeof videoCategoryInputSchema>;

/** A series' videos, in order: the whole list each time. */
export const videoListInputSchema = z.object({
  videos: z
    .array(
      z.object({
        id: z.string().regex(/^[\w-]{11}$/, "Not a YouTube video"),
        title: z.string().trim().min(2, "Give the video a title").max(200),
        thumbnail: z.string().regex(/^\/images\/videos\/[\w-]+\.(webp|jpg|png)$/).nullable().default(null),
      }),
    )
    .max(200)
    .refine((list) => new Set(list.map((v) => v.id)).size === list.length, "That video is already in this series"),
});
export type VideoListInput = z.input<typeof videoListInputSchema>;

/* ---- Content: the Resource Hub (plan §7.1) ---- */

/** The five areas the practice treats, as the Programs page groups them. */
export const RESOURCE_AREAS = ["head-neck", "shoulder-arm", "back-sciatica", "knee-hip", "foot-ankle"] as const;
export const RESOURCE_AREA_LABELS: Record<(typeof RESOURCE_AREAS)[number], string> = {
  "head-neck": "Head & neck",
  "shoulder-arm": "Shoulder, elbow, wrist & hand",
  "back-sciatica": "Back pain & sciatica",
  "knee-hip": "Knee & hip",
  "foot-ankle": "Foot & ankle",
};

const slugList = (max: number) =>
  z
    .array(z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/).max(120))
    .max(max)
    .refine((list) => new Set(list).size === list.length, "Each one once");

/**
 * What the Resource Hub's curated pages link to: for each treated area, the
 * articles and podcast episodes the Programs page suggests, and the video
 * series the Exercises page offers to follow along with. By web address;
 * anything no longer on the website is left out when the pages show it.
 */
export const resourceHubSchema = z.object({
  areas: z.array(z.object({ id: z.enum(RESOURCE_AREAS), posts: z.array(z.string()), episodes: z.array(z.string()) })),
  exerciseSeries: z.array(z.string()),
});
export type ResourceHub = z.infer<typeof resourceHubSchema>;
export const resourceHubResponseSchema = z.object({ hub: resourceHubSchema, updatedAt: z.string().nullable() });
export type ResourceHubResponse = z.infer<typeof resourceHubResponseSchema>;

export const resourceHubInputSchema = z.object({
  areas: z
    .array(z.object({ id: z.enum(RESOURCE_AREAS), posts: slugList(8), episodes: slugList(8) }))
    .refine((areas) => RESOURCE_AREAS.every((id) => areas.filter((a) => a.id === id).length === 1), "Every area, once"),
  exerciseSeries: slugList(6),
});
export type ResourceHubInput = z.infer<typeof resourceHubInputSchema>;

/* ---- Content: practice details (client feedback 2026-12-03, §1.3–1.10, §10) ---- */

const line = (max: number) => z.string().trim().min(1, "Required").max(max, `At most ${max} characters`);
const text = (max: number) => z.string().trim().max(max, `At most ${max} characters`);

/**
 * The practice's own facts, which the practice edits in the admin portal
 * and the website shows wherever they appear (footer, sign-in pages, home,
 * contact, structured data). Never a street address: visits are in the
 * patient's home, and the website names a service area only.
 */
export const practiceDetailsSchema = z.object({
  phone: z.string().trim().min(7, "Enter a phone number").max(30),
  email: emailSchema,
  /** One line per group of days, as shown in the footer and on Contact. */
  hours: z.array(z.object({ days: line(40), time: line(40) })).min(1, "Add the hours").max(4),
  /** The same hours, short, where there's room for a few words ("Mon–Sat 7 AM – 7 PM"). */
  hoursShort: line(40),
  /** Languages spoken ("English · Se habla español"). */
  languages: text(80),
  area: z.object({
    /** A few words for tight places ("Pinecrest to Parkland, FL"). */
    short: line(60),
    /** The sentence the city list follows ("Concierge in-home physical therapy from Pinecrest to Parkland"). */
    lead: line(200),
    cities: z.array(line(40)).max(40),
    /** After the list ("Travel outside this area is available for an added fee."). */
    outside: text(200),
  }),
  payment: z.object({
    /** A few words ("Medicare Part B, Aetna and private pay"). */
    summary: line(80),
    /** A sentence or two for the pages that explain it. */
    detail: line(400),
  }),
  experience: z.object({
    /** The badge on the sign-in pages and the home page. */
    badge: line(120),
    /** One or two sentences, where the practitioner is introduced. */
    short: line(300),
    /** The longer version, on About. */
    story: line(600),
  }),
  /** The disciplines the practice offers: sign-up and the filters show only these. */
  disciplines: z.array(z.enum(DISCIPLINES)).min(1, "Choose at least one").max(DISCIPLINES.length),
});
export type PracticeDetails = z.infer<typeof practiceDetailsSchema>;
export const practiceDetailsResponseSchema = z.object({ practice: practiceDetailsSchema, updatedAt: z.string().nullable() });
export type PracticeDetailsResponse = z.infer<typeof practiceDetailsResponseSchema>;

/** What the website shows until the practice saves its own (Dr. Walters' wording of 2026-12-03). */
export const PRACTICE_DEFAULTS: PracticeDetails = {
  phone: "(954) 648-3977",
  email: "orlando@orlandowalters.com",
  hours: [{ days: "Monday – Saturday", time: "7:00 AM – 7:00 PM" }],
  hoursShort: "Mon–Sat 7 AM – 7 PM",
  languages: "English · Se habla español",
  area: {
    short: "Pinecrest to Parkland, FL",
    lead: "Concierge in-home physical therapy from Pinecrest to Parkland",
    cities: [
      "Coral Gables",
      "Miami",
      "Aventura",
      "Hollywood",
      "Fort Lauderdale",
      "Plantation",
      "Davie",
      "Weston",
      "Pembroke Pines",
      "Cooper City",
      "Sunrise",
      "Coral Springs",
    ],
    outside: "Travel outside this area is available for an added fee.",
  },
  payment: {
    summary: "Medicare Part B, Aetna and private pay",
    detail:
      "In-home visits accept Medicare Part B, Aetna and private pay. Call before your first visit and we'll confirm your coverage, so there are no surprises.",
  },
  experience: {
    badge: "20+ years hands-on · Licensed PT since 2009 · Licensed massage therapist since 2004",
    short:
      "Licensed physical therapist since 2009 and licensed massage therapist since 2004, with more than 20 years of hands-on care helping people get out of pain and back to what they love.",
    story:
      "I started helping people as a licensed massage therapist in 2004, easing pain and helping athletes recover. Since 2009 I have been a licensed physical therapist, and I bring more than 20 years of hands-on experience to every visit.",
  },
  disciplines: ["Physical Therapy"],
};

/**
 * The experience badge in pieces, for places that show a figure: its first
 * part split into the figure and its words, and the rest
 * ("20+ years hands-on · Licensed PT since 2009" → "20+", "years hands-on", "Licensed PT since 2009").
 */
export const badgeParts = (badge: string) => {
  const [first = "", ...rest] = badge.split(" · ");
  const m = first.match(/^(\S+)\s+(.+)$/);
  return { first, figure: m?.[1] ?? first, words: m?.[2] ?? "", rest: rest.join(" · ") };
};

/** "a, b and c" */
export const listJoin = (items: readonly string[]) =>
  items.length <= 1 ? (items[0] ?? "") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`;

/** The service-area sentence: "{lead}, including {cities} and nearby communities." */
export const serviceAreaSentence = (area: PracticeDetails["area"]) =>
  area.cities.length ? `${area.lead}, including ${area.cities.join(", ")} and nearby communities.` : `${area.lead}.`;

/** "tel:" link for a US number as written ("(954) 648-3977" → "tel:+19546483977"). */
export const telHref = (phone: string) => {
  const digits = phone.replace(/\D/g, "");
  return `tel:+${digits.length === 10 ? `1${digits}` : digits}`;
};

/* ---- Content: page text (plan §7.1) ---- */

/**
 * Placeholders a page's text may use, filled in when the page is shown so
 * the practice's details and live counts never go stale in edited text.
 */
export const PAGE_TOKENS = {
  practitioner: "the practitioner's name",
  credential: "their credential (DPT)",
  experience: "the experience, in a sentence or two",
  areas: "the service area, in a few words",
  hours: "the hours, short",
  payment: "how visits can be paid, in a few words",
  languages: "the languages spoken",
  brand: "the practice's name",
  articles: "how many articles are on the blog",
  episodes: "how many podcast episodes are shown",
  videoSeries: "how many video series are shown",
} as const;
export type PageToken = keyof typeof PAGE_TOKENS;

export type PageField = {
  label: string;
  /** The wording the site was built with: the text shown until an admin changes it. */
  original: string;
  max: number;
  multiline?: boolean;
  hint?: string;
};

const header = (label: string, title: string, highlight: string, body: string) => ({
  "hero.label": { label: "Label above the heading", original: label, max: 40 },
  "hero.title": { label: "Heading, first part", original: title, max: 80, hint: "Shown lighter" },
  "hero.highlight": { label: "Heading, second part", original: highlight, max: 80, hint: "Shown bold" },
  "hero.body": { label: "Introduction", original: body, max: 400, multiline: true },
});
const seo = (title: string, description: string) => ({
  "seo.title": { label: "Title in search results and browser tabs", original: title, max: 60, hint: `“· ${BRAND}” is added after it` },
  "seo.description": { label: "Description in search results", original: description, max: 320, multiline: true, hint: "Around 150 characters reads best" },
});

/**
 * Every public page whose text the practice can edit in the admin portal,
 * with its fields and their original wording. The website shows an admin's
 * text where there is one, and the original otherwise.
 */
export const SITE_PAGES = {
  home: {
    name: "Home",
    path: "/",
    fields: {
      "hero.eyebrow": { label: "Line above the heading", original: "Concierge in-home physical therapy · {areas}", max: 80 },
      "hero.light": { label: "Heading, first part", original: "Healing starts", max: 60, hint: "Shown lighter" },
      "hero.strong": { label: "Heading, second part", original: "from", max: 40, hint: "Shown bold" },
      "hero.accent": { label: "Heading, last part", original: "within.", max: 40, hint: "Shown in the accent colour" },
      "hero.body": {
        label: "Introduction",
        original:
          "Concierge, in-home physical therapy led by {practitioner}, {credential}, with video visits and remote programs through the {brand} app. We find what is causing your pain, treat it with gentle hands-on care and targeted exercise, and leave you with a plan you can keep up on your own.",
        max: 400,
        multiline: true,
      },
    },
  },
  about: {
    name: "About",
    path: "/about",
    fields: {
      ...header("About", "{practitioner},", "Doctor of Physical Therapy", "{experience} Visits are in your home, from {areas}, with video visits and home programs in between."),
      ...seo(
        "About",
        "Meet {practitioner}, {credential}: concierge in-home physical therapy from {areas}, with video visits and remote programs.",
      ),
    },
  },
  "physical-therapy": {
    name: "Physical Therapy",
    path: "/physical-therapy",
    fields: {
      ...header(
        "Physical Therapy",
        "Find the cause first,",
        "then treat it",
        "Every plan starts with a thorough assessment. Once the cause of the pain is clear, a specialized combination of physical therapy methods is used to manage and relieve it.",
      ),
      ...seo(
        "Physical Therapy",
        "Physical therapy evaluation, treatment, movement analysis, biomechanical realignment, home health and chronic pain care with {practitioner}, {credential}, in your home from {areas}.",
      ),
    },
  },
  "for-patients": {
    name: "For patients",
    path: "/for-patients",
    fields: {
      ...header(
        "For patients",
        "One-to-one care,",
        "and support in between",
        "Let's beat pain and get you back to your best, together! Here is what to expect from your first call to the day you no longer need us.",
      ),
      ...seo(
        "For Patients",
        "What to expect as a patient of {practitioner}, {credential} — how appointments work, and what the {brand} patient portal gives you between visits.",
      ),
    },
  },
  "for-therapists": {
    name: "For therapists",
    path: "/for-therapists",
    fields: {
      ...header("For therapists", "The clinician side", "of {brand}", "Caseload, calendar, programs, messaging and reporting: the tooling that keeps admin out of the treatment room."),
      ...seo("For Therapists", "The {brand} therapist portal — caseload, calendar, programs, messaging and practice reporting in one place."),
    },
  },
  programs: {
    name: "Programs",
    path: "/programs",
    fields: {
      ...header(
        "Programs",
        "Care built around",
        "what's actually wrong",
        "There is no one-size program here. Each plan starts from your assessment and is organized around the area being treated.",
      ),
      ...seo(
        "Programs",
        "Care programs organized around the five areas {practitioner}, {credential} treats — head and neck, upper limb, back and sciatica, knee and hip, and foot and ankle.",
      ),
    },
  },
  exercises: {
    name: "Exercises",
    path: "/exercises",
    fields: {
      ...header(
        "Exercises",
        "A little knowledge,",
        "a little effort",
        "You can do these just about anywhere. Every routine here comes from Dr. Walters' own articles and video series — nothing generic.",
      ),
      ...seo("Exercises", "Follow-along exercises from {practitioner}, {credential} — including five simple core exercises you can do at home with no equipment."),
    },
  },
  resources: {
    name: "Resources",
    path: "/resources",
    fields: {
      ...header(
        "Resources",
        "Everything in",
        "one place",
        "{articles} articles, {episodes} podcast episodes and {videoSeries} video series — all free, all from {practitioner}.",
      ),
      ...seo(
        "Resources",
        "Everything {practitioner} publishes in one place — {articles} articles, {episodes} podcast episodes, {videoSeries} video series, plus exercises and programs.",
      ),
    },
  },
  blog: {
    name: "Blog",
    path: "/blog",
    fields: {
      ...header(
        "Blog",
        "Understand your pain,",
        "then do something about it",
        "{articles} articles written by {practitioner} — on what actually causes pain, what to do about it, and how to keep the progress you make.",
      ),
      ...seo(
        "Blog",
        "Articles on pain, movement and recovery by {practitioner}, {credential} — covering back pain and sciatica, knee and neck pain, core strength and concierge physical therapy.",
      ),
    },
  },
  podcasts: {
    name: "Podcast",
    path: "/podcasts",
    fields: {
      ...header(
        "Podcast",
        "The OW Podcast,",
        "every episode",
        "Conversations with athletes, clinicians and everyday people about movement, injury, recovery and staying in the game — hosted by Dr. Orlando Walters, DPT.",
      ),
      ...seo(
        "Podcasts",
        "The OW Podcast — {episodes} episodes hosted by {practitioner}. Conversations with athletes, clinicians and everyday people about movement, injury and recovery.",
      ),
    },
  },
  videos: {
    name: "Videos",
    path: "/videos",
    fields: {
      ...header(
        "Videos",
        "Watch it done,",
        "then do it yourself",
        "{videoSeries} series from Dr. Walters — guided stretches, short clips, Pilates and conversations about staying well.",
      ),
      ...seo("Videos", "Video series from {practitioner}, {credential} — guided stretches, short clips, Pilates, and interviews on movement and recovery."),
    },
  },
  reviews: {
    name: "Reviews",
    path: "/reviews",
    fields: {
      ...header("Reviews", "What patients", "actually say", "Reviews published by patients of the practice, shown exactly as they were written."),
      ...seo("Reviews", "What patients say about working with {practitioner}, {credential}."),
    },
  },
  contact: {
    name: "Contact",
    path: "/contact",
    fields: {
      ...header("Contact", "Book an appointment,", "or just ask a question", "Relieving your pain is my priority. Send me a message and I'll be in touch shortly."),
      ...seo("Contact", "Call, email or message the practice of {practitioner}, {credential}: concierge in-home visits from {areas}. {hours}."),
    },
  },
} as const satisfies Record<string, { name: string; path: string; fields: Record<string, PageField> }>;

export type SitePageId = keyof typeof SITE_PAGES;
export const SITE_PAGE_IDS = Object.keys(SITE_PAGES) as SitePageId[];
export type PageFieldKey<P extends SitePageId> = keyof (typeof SITE_PAGES)[P]["fields"] & string;

/** An admin's text for some fields of some pages. A field not here shows its original. */
export const pageTextSchema = z.record(z.string(), z.record(z.string(), z.string()));
export type PageText = z.infer<typeof pageTextSchema>;
export const pageTextResponseSchema = z.object({ pages: pageTextSchema, updatedAt: z.string().nullable() });
export type PageTextResponse = z.infer<typeof pageTextResponseSchema>;

/** Placeholders a text uses that aren't known. */
export const unknownTokens = (text: string) => [...text.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]!).filter((t) => !(t in PAGE_TOKENS));

/** One page's changes: a text per field, or null to go back to the original. */
export const pageTextInputSchema = z.object({ fields: z.record(z.string(), z.string().nullable()) });
export type PageTextInput = z.infer<typeof pageTextInputSchema>;

/** Checks one page's changes against its fields; the messages say what to fix, by field. */
export function checkPageText(page: SitePageId, fields: Record<string, string | null>): Record<string, string> {
  const known: Record<string, PageField> = SITE_PAGES[page].fields;
  const problems: Record<string, string> = {};
  for (const [key, text] of Object.entries(fields)) {
    const field = known[key];
    if (!field) {
      problems[key] = "There's no such text on this page";
      continue;
    }
    if (text === null) continue;
    if (!text.trim()) problems[key] = "Write something, or put back the original";
    else if (text.length > field.max) problems[key] = `Keep it to ${field.max} characters`;
    else {
      const unknown = unknownTokens(text);
      if (unknown.length) problems[key] = `Unknown placeholder: {${unknown[0]}}`;
    }
  }
  return problems;
}

/** Fills a page text's placeholders. */
export const fillPageText = (text: string, values: Partial<Record<PageToken, string | number>>) =>
  text.replace(/\{([^{}]*)\}/g, (whole, token: string) => (token in values ? String(values[token as PageToken]) : whole));

/* ---- Admin: user accounts ---- */

export const ACCOUNT_STATUSES = ["pending", "approved", "rejected", "suspended"] as const;
export const accountStatusSchema = z.enum(ACCOUNT_STATUSES);
export type AccountStatus = z.infer<typeof accountStatusSchema>;

export const adminUsersQuerySchema = z.object({
  role: portalSchema.optional(),
  status: accountStatusSchema.optional(),
  q: z.string().trim().max(120).optional(),
  page: z.coerce.number().int().min(1).optional(),
});
export type AdminUsersQuery = z.infer<typeof adminUsersQuerySchema>;

export const adminUserSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  role: portalSchema,
  status: accountStatusSchema,
  emailVerified: z.boolean(),
  /** Two-step sign-in is on, so an admin can clear it if the person loses their authenticator. */
  mfaEnabled: z.boolean(),
  createdAt: z.string(),
  discipline: z.string().nullable(),
  registrationNumber: z.string().nullable(),
});
export type AdminUser = z.infer<typeof adminUserSchema>;

export const adminUsersResponseSchema = z.object({
  users: z.array(adminUserSchema),
  total: z.number(),
  page: z.number(),
  pages: z.number(),
  /** Across all accounts, so the screen can flag approvals waiting. */
  pendingTherapists: z.number(),
});
export type AdminUsersResponse = z.infer<typeof adminUsersResponseSchema>;

export const adminSetUserStatusInputSchema = z.object({
  status: z.enum(["approved", "rejected", "suspended"]),
});
export type AdminSetUserStatusInput = z.infer<typeof adminSetUserStatusInputSchema>;

export const adminUserResponseSchema = z.object({ user: adminUserSchema });
export type AdminUserResponse = z.infer<typeof adminUserResponseSchema>;

/**
 * Everything the platform holds about one person, for a records request or
 * before deletion (Agreement §11.1, BAA §2.5). Contains patient information.
 */
export const adminUserExportSchema = z.object({
  exportedAt: z.string(),
  account: z.object({
    id: z.string(),
    name: z.string(),
    email: z.string(),
    phone: z.string().nullable(),
    gender: z.string().nullable(),
    role: portalSchema,
    status: accountStatusSchema,
    emailVerified: z.boolean(),
    mfaEnabled: z.boolean(),
    createdAt: z.string(),
    termsAcceptedAt: z.string().nullable(),
  }),
  therapistProfile: therapistProfileSchema.nullable(),
  /** As patient or as therapist, oldest first, with reasons opened. */
  appointments: z.array(appointmentSchema),
  /**
   * A patient's: every clinical note about them, opened, oldest first. Empty
   * for a therapist, whose notes are their patients' records, not theirs.
   */
  clinicalNotes: z.array(clinicalNoteSchema.extend({ therapist: z.object({ id: z.string(), name: z.string() }) })),
  /** A patient's: the home programs they were given, with what they logged. Empty for a therapist. */
  programs: z.array(programSchema),
  /** A patient's: their messages with each therapist, oldest first. Empty for a therapist, as notes are. */
  messages: z.array(
    z.object({
      with: z.object({ id: z.string(), name: z.string() }),
      from: z.enum(["patient", "therapist"]),
      body: z.string(),
      sentAt: z.string(),
    }),
  ),
});
export type AdminUserExport = z.infer<typeof adminUserExportSchema>;

/** Deleting takes the person's email, typed in full, so it can't be done by a slip. */
export const adminDeleteUserInputSchema = z.object({ confirmEmail: emailSchema });
export type AdminDeleteUserInput = z.infer<typeof adminDeleteUserInputSchema>;

export const adminDeleteUserResponseSchema = z.object({
  deleted: z.literal(true),
  /** What happened to the person's appointment history. */
  appointments: z.object({
    mode: z.enum(["anonymise", "delete"]),
    cancelled: z.number(),
    anonymised: z.number(),
    removed: z.number(),
  }),
});
export type AdminDeleteUserResponse = z.infer<typeof adminDeleteUserResponseSchema>;

/** How a deleted account appears in the appointment records that remain: this id, and this name. */
export const DELETED_ACCOUNT_ID = "000000000000000000000000";
export const DELETED_ACCOUNT_NAME = "Deleted account";

/* ---- Admin: providers (plan §7.1) ---- */

/** Why patients can't find or book a therapist, if they can't. */
export const NOT_LISTED_REASONS = ["not_approved", "hidden", "no_hours", "no_services", "not_accepting"] as const;
export const NOT_LISTED_LABELS: Record<(typeof NOT_LISTED_REASONS)[number], string> = {
  not_approved: "Account not approved",
  hidden: "Taken out of the directory by the practice",
  no_hours: "No weekly hours set",
  no_services: "No services offered",
  not_accepting: "Not taking new patients",
};

export const adminProviderSchema = z.object({
  /** The therapist's account id. */
  id: z.string(),
  name: z.string(),
  status: accountStatusSchema,
  discipline: z.string(),
  title: z.string(),
  bio: z.string(),
  location: z.string(),
  languages: z.array(z.string()),
  focusAreas: z.array(z.string()),
  experienceYears: z.number(),
  education: z.string(),
  acceptingPatients: z.boolean(),
  listed: z.boolean(),
  /** Empty when patients can find and book them. */
  notListedBecause: z.array(z.enum(NOT_LISTED_REASONS)),
  updatedAt: z.string().nullable(),
});
export type AdminProvider = z.infer<typeof adminProviderSchema>;
export const adminProvidersResponseSchema = z.object({ providers: z.array(adminProviderSchema) });
export type AdminProvidersResponse = z.infer<typeof adminProvidersResponseSchema>;
export const adminProviderResponseSchema = z.object({ provider: adminProviderSchema });
export type AdminProviderResponse = z.infer<typeof adminProviderResponseSchema>;

/** What an admin may change: the public profile, taking new patients, and the listing. Hours, services and prices stay the therapist's. */
export const providerProfileInputSchema = z.object({
  ...therapistPublicProfileFields,
  acceptingPatients: z.boolean(),
  listed: z.boolean(),
  /** The profile's `updatedAt` when the form was opened: a later change by the therapist is refused (409), not overwritten. */
  since: z.iso.datetime().nullable().optional(),
});
export type ProviderProfileInput = z.infer<typeof providerProfileInputSchema>;

/* ---- Admin: the admin team (plan §7.5) ---- */

/**
 * The practice's admins, managed in the admin portal so no developer is
 * needed (BAA 8.2, 14.2): invite one by email, reset a lost authenticator,
 * remove access or give it back. Every admin signs in with a password and an
 * authenticator code; an invitation sets up both.
 */
export const ADMIN_STATUSES = ["active", "suspended"] as const;

export const adminTeamMemberSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  status: z.enum(ADMIN_STATUSES),
  lastLoginAt: z.string().nullable(),
  createdAt: z.string(),
  /** The admin looking at the list. */
  you: z.boolean(),
  /** A reset is waiting for them to set up their authenticator again. */
  authenticatorReset: z.boolean(),
});
export type AdminTeamMember = z.infer<typeof adminTeamMemberSchema>;

export const adminInviteSummarySchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  expiresAt: z.string(),
  createdAt: z.string(),
});
export type AdminInviteSummary = z.infer<typeof adminInviteSummarySchema>;

export const adminTeamResponseSchema = z.object({
  admins: z.array(adminTeamMemberSchema),
  /** Invitations not yet used, newest first. */
  invites: z.array(adminInviteSummarySchema),
});
export type AdminTeamResponse = z.infer<typeof adminTeamResponseSchema>;

export const adminInviteInputSchema = z.object({
  name: z.string().trim().min(2, "Their name, as the portal should show it").max(80),
  email: emailSchema,
});
export type AdminInviteInput = z.infer<typeof adminInviteInputSchema>;

/** Hours an invitation or reset link works. */
export const ADMIN_SETUP_HOURS = 72;

export const adminSetupTokenSchema = z.string().regex(/^[A-Za-z0-9_-]{40,64}$/, "This link isn't complete. Open it from the email again.");

export const adminSetupStartInputSchema = z.object({ token: adminSetupTokenSchema });
export type AdminSetupStartInput = z.infer<typeof adminSetupStartInputSchema>;

/** What the setup page shows: who it's for, and the new authenticator secret to scan. */
export const adminSetupStartResponseSchema = z.object({
  /** "new": a new admin chooses a password; "authenticator": an admin confirms theirs. */
  kind: z.enum(["new", "authenticator"]),
  name: z.string(),
  email: z.string(),
  secret: z.string(),
  otpauthUri: z.string(),
  expiresAt: z.string(),
});
export type AdminSetupStartResponse = z.infer<typeof adminSetupStartResponseSchema>;

export const adminSetupFinishInputSchema = z.object({
  token: adminSetupTokenSchema,
  /** A new password for a new admin (checked against the password rules); the current one for a reset. */
  password: z.string().min(1, "Enter a password").max(200),
  code: sixDigitCodeSchema,
});
export type AdminSetupFinishInput = z.infer<typeof adminSetupFinishInputSchema>;

/* ---- Admin: appointments across the practice (plan §7.4) ---- */

export const adminAppointmentsQuerySchema = z
  .object({
    from: z.iso.datetime(),
    to: z.iso.datetime(),
    therapistId: objectIdSchema.optional(),
    status: appointmentStatusSchema.optional(),
  })
  .refine((q) => new Date(q.to).getTime() > new Date(q.from).getTime(), { message: "The range ends before it starts", path: ["to"] })
  .refine((q) => new Date(q.to).getTime() - new Date(q.from).getTime() <= 45 * 86_400_000, { message: "At most 45 days at a time", path: ["to"] });
export type AdminAppointmentsQuery = z.infer<typeof adminAppointmentsQuerySchema>;

/**
 * One appointment as the overview shows it: who, when, what and where it
 * stands. Never the reason a patient gave: that's for their therapist.
 */
export const adminAppointmentSchema = z.object({
  id: z.string(),
  startsAt: z.string(),
  durationMinutes: z.number(),
  serviceType: z.enum(SERVICE_TYPES),
  status: appointmentStatusSchema,
  cancelledBy: z.enum(["patient", "therapist", "practice"]).nullable(),
  patient: z.object({ id: z.string(), name: z.string() }),
  therapist: z.object({ id: z.string(), name: z.string() }),
  createdAt: z.string(),
});
export type AdminAppointment = z.infer<typeof adminAppointmentSchema>;

export const adminAppointmentsResponseSchema = z.object({
  appointments: z.array(adminAppointmentSchema),
  /** In the range, by status, before the status filter. */
  counts: z.record(appointmentStatusSchema, z.number()),
  /** Every therapist, for the filter. */
  therapists: z.array(z.object({ id: z.string(), name: z.string() })),
});
export type AdminAppointmentsResponse = z.infer<typeof adminAppointmentsResponseSchema>;
export const adminAppointmentResponseSchema = z.object({ appointment: adminAppointmentSchema });
export type AdminAppointmentResponse = z.infer<typeof adminAppointmentResponseSchema>;

/* ---- Admin: audit log (Agreement §11.1, BAA §8.4) ---- */

export const AUDIT_OUTCOMES = ["success", "failure", "denied"] as const;

/** Entries per page in the viewer, newest first. */
export const AUDIT_PAGE = 50;

/** The most rows one export returns; a longer period needs splitting. */
export const AUDIT_EXPORT_LIMIT = 10_000;

const auditFilterSchema = z.object({
  /** Who did it: a user or admin id. */
  actorId: z.string().trim().max(40).optional(),
  /** What it was done to: an appointment or account id. */
  targetId: z.string().trim().max(40).optional(),
  /** An event kind, like `auth.login`, or a prefix like `admin.`. */
  action: z
    .string()
    .trim()
    .max(60)
    .regex(/^[a-z_.]*$/, "Use an event name like auth.login")
    .optional(),
  outcome: z.enum(AUDIT_OUTCOMES).optional(),
  from: z.iso.datetime().optional(),
  to: z.iso.datetime().optional(),
});

export const auditQuerySchema = auditFilterSchema.extend({
  /** `olderCursor` from the previous page. */
  before: z
    .string()
    .regex(/^\d{1,15}_[a-f\d]{24}$/i, "Invalid cursor")
    .optional(),
});
export type AuditQuery = z.infer<typeof auditQuerySchema>;

/** An export always names its period. */
export const auditExportQuerySchema = auditFilterSchema.extend({
  from: z.iso.datetime({ error: "Choose a start date" }),
  to: z.iso.datetime({ error: "Choose an end date" }),
});
export type AuditExportQuery = z.infer<typeof auditExportQuerySchema>;

export const auditEntrySchema = z.object({
  id: z.string(),
  at: z.string(),
  action: z.string(),
  outcome: z.enum(AUDIT_OUTCOMES),
  actorId: z.string().nullable(),
  actorRole: z.string().nullable(),
  targetType: z.string().nullable(),
  targetId: z.string().nullable(),
  ip: z.string().nullable(),
  requestId: z.string().nullable(),
  /** Identifiers and reason codes only; never patient data. */
  meta: z.record(z.string(), z.union([z.string(), z.number(), z.boolean()])).nullable(),
});
export type AuditEntry = z.infer<typeof auditEntrySchema>;

export const auditResponseSchema = z.object({
  entries: z.array(auditEntrySchema),
  olderCursor: z.string().nullable(),
});
export type AuditResponse = z.infer<typeof auditResponseSchema>;

export const auditExportResponseSchema = z.object({
  entries: z.array(auditEntrySchema),
  /** More matched than AUDIT_EXPORT_LIMIT: the newest are returned; split the period. */
  truncated: z.boolean(),
});
export type AuditExportResponse = z.infer<typeof auditExportResponseSchema>;

/* ---- Website messages (contact form) ---- */

/**
 * A message from the website's contact form (plan §5.2). Nothing clinical is
 * required: the area is optional, and the message can be a plain question.
 * `website` is a field people never see (spam check); `startedAt` is when the
 * form was opened, in ms.
 */
export const contactInputSchema = z.object({
  name: z.string().trim().min(2, "Please tell us your name").max(120),
  email: emailSchema,
  phone: z.string().trim().max(30).default(""),
  area: z.string().trim().max(80).default(""),
  message: z.string().trim().min(12, "A little more detail helps us help you").max(4000, "Keep this to 4,000 characters"),
  website: z.string().max(200).default(""),
  startedAt: z.number().int().optional(),
});
export type ContactInput = z.input<typeof contactInputSchema>;

export const CONTACT_STATUSES = ["new", "handled"] as const;

export const adminContactRequestSchema = z.object({
  id: z.string(),
  name: z.string(),
  email: z.string(),
  phone: z.string(),
  area: z.string(),
  message: z.string(),
  status: z.enum(CONTACT_STATUSES),
  createdAt: z.string(),
  handledAt: z.string().nullable(),
});
export type AdminContactRequest = z.infer<typeof adminContactRequestSchema>;

export const adminContactRequestsQuerySchema = z.object({
  status: z.enum(CONTACT_STATUSES).optional(),
  before: z.string().regex(/^[a-f\d]{24}$/i).optional(),
});
export type AdminContactRequestsQuery = z.infer<typeof adminContactRequestsQuerySchema>;

export const adminContactRequestsResponseSchema = z.object({
  requests: z.array(adminContactRequestSchema),
  /** Pass as `before` for the next page; null when there is none. */
  nextBefore: z.string().nullable(),
  unhandled: z.number().int(),
});
export type AdminContactRequestsResponse = z.infer<typeof adminContactRequestsResponseSchema>;

export const adminContactRequestResponseSchema = z.object({ request: adminContactRequestSchema });

/**
 * Machine-readable codes for every error the API returns. `message` beside it
 * is always safe to show to the user — never an internal detail.
 */
export const ERROR_CODES = [
  "invalid_input",
  "invalid_credentials",
  "invalid_code",
  "account_disabled",
  /** The password was right; now the authenticator code is needed. */
  "mfa_required",
  "wrong_portal",
  /** Patient sign-up and booking are closed until the client authorizes them (BAA §9.4). */
  "patient_data_disabled",
  "slot_unavailable",
  "invalid_state",
  "unauthenticated",
  "forbidden",
  "rate_limited",
  "origin_not_allowed",
  "not_found",
  "unavailable",
  "internal",
] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export const apiErrorSchema = z.object({
  error: z.object({
    code: z.enum(ERROR_CODES),
    message: z.string(),
  }),
});
export type ApiError = z.infer<typeof apiErrorSchema>;
