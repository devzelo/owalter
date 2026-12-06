import {
  BRAND,
  accountResponseSchema,
  accountSessionsResponseSchema,
  adminAppointmentResponseSchema,
  adminAppointmentsResponseSchema,
  adminArticleResponseSchema,
  adminArticlesResponseSchema,
  adminEpisodeResponseSchema,
  adminEpisodesResponseSchema,
  adminFaqResponseSchema,
  adminProviderResponseSchema,
  adminSetupStartResponseSchema,
  adminTeamResponseSchema,
  adminProvidersResponseSchema,
  adminFaqsResponseSchema,
  adminTestimonialResponseSchema,
  adminTestimonialsResponseSchema,
  adminVideoCategoriesResponseSchema,
  adminVideoCategoryResponseSchema,
  adminContactRequestResponseSchema,
  adminContactRequestsResponseSchema,
  adminDeleteUserResponseSchema,
  adminUserExportSchema,
  adminUserResponseSchema,
  adminUsersResponseSchema,
  apiErrorSchema,
  appointmentResponseSchema,
  appointmentsRangeResponseSchema,
  appointmentsResponseSchema,
  auditExportResponseSchema,
  auditResponseSchema,
  authResponseSchema,
  exerciseResponseSchema,
  exercisesResponseSchema,
  clinicalNoteResponseSchema,
  messageThreadsResponseSchema,
  messagesUnreadResponseSchema,
  mfaSetupResponseSchema,
  mfaStatusResponseSchema,
  notificationsResponseSchema,
  notificationsUnreadResponseSchema,
  okResponseSchema,
  publicTestimonialsResponseSchema,
  pageTextResponseSchema,
  resourceHubResponseSchema,
  practiceDetailsResponseSchema,
  visitTypeResponseSchema,
  visitTypesResponseSchema,
  programResponseSchema,
  programsResponseSchema,
  publicBookingResponseSchema,
  revokeSessionsResponseSchema,
  sendMessageResponseSchema,
  slotsResponseSchema,
  therapistPatientRecordSchema,
  threadMessagesResponseSchema,
  therapistPatientsResponseSchema,
  therapistProfileResponseSchema,
  therapistsResponseSchema,
  type AccountUpdateInput,
  type ArticleInput,
  type ArticlePublishInput,
  type EpisodeInput,
  type AdminAppointmentsQuery,
  type AdminInviteInput,
  type AdminSetupFinishInput,
  type AdminSetupStartInput,
  type FaqInput,
  type PageTextInput,
  type ProviderProfileInput,
  type ResourceHubInput,
  type PracticeDetails,
  type VisitTypeInput,
  type ReorderInput,
  type TestimonialInput,
  type VideoCategoryInput,
  type VideoListInput,
  type AdminContactRequestsQuery,
  type AdminDeleteUserInput,
  type AdminLoginInput,
  type AdminSetUserStatusInput,
  type AdminUsersQuery,
  type AppointmentsQuery,
  type AppointmentsRangeQuery,
  type AuditExportQuery,
  type AuditQuery,
  type AuthResponse,
  type ChangePasswordInput,
  type AdminChangePasswordInput,
  type EmailChangeConfirmInput,
  type EmailChangeStartInput,
  type ClinicalNoteInput,
  type ClinicalNoteUpdate,
  type ConfirmAppointmentInput,
  type ContactInput,
  type CreateAppointmentInput,
  type ExerciseInput,
  type ExerciseUpdate,
  type ForgotPasswordInput,
  type LoginInput,
  type MfaChangeInput,
  type NotificationsQuery,
  type ProgramInput,
  type ProgramUpdate,
  type ProgressInput,
  type PublicSlotsQuery,
  type ResendVerificationInput,
  type SendMessageInput,
  type ResetPasswordInput,
  type RescheduleAppointmentInput,
  type SignupInput,
  type SlotsQuery,
  type TherapistProfileInput,
  type ThreadMessagesQuery,
  type VerifyEmailInput,
} from "@owalter/contracts";

/**
 * Browser client for the Owalter API.
 *
 * Patient data is fetched straight from the browser to the API (Cloud Run),
 * never through the Next.js servers on Vercel (BAA Schedule A). Cookies carry
 * the session (`credentials: "include"`); nothing is cached.
 */

export class ApiError extends Error {
  constructor(
    /** One of the contract's error codes, or `network` when the API couldn't be reached. */
    readonly code: string,
    message: string,
    readonly status: number,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

type Parser<T> = { parse(data: unknown): T };

/** Builds a query string, leaving out anything unset. */
function query(params: Record<string, string | number | undefined>) {
  const entries = Object.entries(params).filter(([, v]) => v !== undefined && v !== "");
  return entries.length ? `?${new URLSearchParams(entries.map(([k, v]) => [k, String(v)]))}` : "";
}

export function createApiClient(baseUrl: string) {
  const root = baseUrl.replace(/\/+$/, "");

  async function request<T>(
    path: string,
    parser: Parser<T> | null,
    init: { method?: "GET" | "POST" | "PUT" | "DELETE"; body?: unknown } = {},
  ): Promise<T> {
    let res: Response;
    try {
      res = await fetch(`${root}${path}`, {
        method: init.method ?? "GET",
        credentials: "include",
        cache: "no-store",
        headers: init.body === undefined ? undefined : { "Content-Type": "application/json" },
        body: init.body === undefined ? undefined : JSON.stringify(init.body),
      });
    } catch {
      throw new ApiError(
        "network",
        `We can't reach ${BRAND} right now. Check your connection and try again.`,
        0,
      );
    }

    if (res.status === 204) return undefined as T;
    const data: unknown = await res.json().catch(() => null);
    if (!res.ok) {
      const parsed = apiErrorSchema.safeParse(data);
      throw parsed.success
        ? new ApiError(parsed.data.error.code, parsed.data.error.message, res.status)
        : new ApiError("internal", "Something went wrong. Please try again.", res.status);
    }
    return parser ? parser.parse(data) : (data as T);
  }

  /** `me` endpoints answer 401 when signed out; that's a normal state, not an error. */
  async function currentUser(path: string): Promise<AuthResponse | null> {
    try {
      return await request(path, authResponseSchema);
    } catch (err) {
      if (err instanceof ApiError && err.status === 401) return null;
      throw err;
    }
  }

  return {
    login: (input: LoginInput) => request("/auth/login", authResponseSchema, { method: "POST", body: input }),
    logout: () => request<void>("/auth/logout", null, { method: "POST" }),
    me: () => currentUser("/auth/me"),

    forgotPassword: (input: ForgotPasswordInput) =>
      request("/auth/password/forgot", okResponseSchema, { method: "POST", body: input }),
    resetPassword: (input: ResetPasswordInput) =>
      request("/auth/password/reset", okResponseSchema, { method: "POST", body: input }),

    adminLogin: (input: AdminLoginInput) =>
      request("/auth/admin/login", authResponseSchema, { method: "POST", body: input }),
    adminLogout: () => request<void>("/auth/admin/logout", null, { method: "POST" }),
    adminMe: () => currentUser("/auth/admin/me"),
    /** An admin's own password: needs the current one and an authenticator code; signs out the admin's other browsers. */
    adminChangePassword: (input: AdminChangePasswordInput) =>
      request("/auth/admin/password", okResponseSchema, { method: "POST", body: input }),

    signup: (input: SignupInput) => request("/auth/signup", okResponseSchema, { method: "POST", body: input }),
    verifyEmail: (input: VerifyEmailInput) =>
      request("/auth/signup/verify", authResponseSchema, { method: "POST", body: input }),
    resendVerification: (input: ResendVerificationInput) =>
      request("/auth/signup/resend", okResponseSchema, { method: "POST", body: input }),

    // Signed out: what the website's booking widget shows before anyone has an account.
    publicBooking: () => request("/public/booking", publicBookingResponseSchema),
    publicSlots: (therapistId: string, q: PublicSlotsQuery) =>
      request(`/public/therapists/${therapistId}/slots${query(q)}`, slotsResponseSchema),
    /** The reviews the practice shows on its website, in its order. */
    publicTestimonials: () => request("/public/testimonials", publicTestimonialsResponseSchema),
    /** The website's contact form. Answers "sent" even when it quietly drops spam. */
    sendContact: (input: ContactInput) => request("/contact", okResponseSchema, { method: "POST", body: input }),
    therapists: () => request("/therapists", therapistsResponseSchema),
    therapistSlots: (therapistId: string, q: SlotsQuery) =>
      request(`/therapists/${therapistId}/slots${query(q)}`, slotsResponseSchema),
    myTherapistProfile: () => request("/therapist/profile", therapistProfileResponseSchema),
    saveTherapistProfile: (input: TherapistProfileInput) =>
      request("/therapist/profile", therapistProfileResponseSchema, { method: "PUT", body: input }),

    /** Upcoming plus recent history; pass `olderCursor` as `before` for the next page of history. */
    appointments: (q: AppointmentsQuery = {}) => request(`/appointments${query(q)}`, appointmentsResponseSchema),
    /** The calendar: everything overlapping a range of at most 45 days. */
    appointmentsRange: (q: AppointmentsRangeQuery) => request(`/appointments/range${query(q)}`, appointmentsRangeResponseSchema),
    createAppointment: (input: CreateAppointmentInput) =>
      request("/appointments", appointmentResponseSchema, { method: "POST", body: input }),
    /** `startsAt` is the time the therapist was shown; it fails if the patient has moved it since. */
    confirmAppointment: (id: string, input: ConfirmAppointmentInput) =>
      request(`/appointments/${id}/confirm`, appointmentResponseSchema, { method: "POST", body: input }),
    declineAppointment: (id: string) =>
      request(`/appointments/${id}/decline`, appointmentResponseSchema, { method: "POST" }),
    cancelAppointment: (id: string) =>
      request(`/appointments/${id}/cancel`, appointmentResponseSchema, { method: "POST" }),
    completeAppointment: (id: string) =>
      request(`/appointments/${id}/complete`, appointmentResponseSchema, { method: "POST" }),
    rescheduleAppointment: (id: string, input: RescheduleAppointmentInput) =>
      request(`/appointments/${id}/reschedule`, appointmentResponseSchema, { method: "POST", body: input }),

    /** Your own account: contact details, email choices, password, signed-in browsers. */
    account: () => request("/account", accountResponseSchema),
    updateAccount: (input: AccountUpdateInput) => request("/account", accountResponseSchema, { method: "PUT", body: input }),
    /** Signs every other browser out; this one stays signed in. */
    changePassword: (input: ChangePasswordInput) =>
      request("/account/password", okResponseSchema, { method: "POST", body: input }),
    /** Sends a code to the new address; the same answer whether or not it can be used. */
    startEmailChange: (input: EmailChangeStartInput) => request("/account/email", okResponseSchema, { method: "POST", body: input }),
    /** Switches the sign-in email; other browsers are signed out. */
    confirmEmailChange: (input: EmailChangeConfirmInput) =>
      request("/account/email/confirm", accountResponseSchema, { method: "POST", body: input }),
    accountSessions: () => request("/account/sessions", accountSessionsResponseSchema),
    revokeAccountSession: (id: string) =>
      request(`/account/sessions/${id}/revoke`, okResponseSchema, { method: "POST" }),
    revokeOtherSessions: () =>
      request("/account/sessions/revoke-others", revokeSessionsResponseSchema, { method: "POST" }),

    /** A therapist's own patients, their records and clinical notes. Contains patient information. */
    therapistPatients: () => request("/therapist/patients", therapistPatientsResponseSchema),
    therapistPatient: (id: string) => request(`/therapist/patients/${id}`, therapistPatientRecordSchema),
    addClinicalNote: (patientId: string, input: ClinicalNoteInput) =>
      request(`/therapist/patients/${patientId}/notes`, clinicalNoteResponseSchema, { method: "POST", body: input }),
    updateClinicalNote: (noteId: string, input: ClinicalNoteUpdate) =>
      request(`/therapist/notes/${noteId}`, clinicalNoteResponseSchema, { method: "PUT", body: input }),

    /** Home programs (plan §6.5). A therapist's own, built from the library; a patient's, with their ticks. */
    exercises: () => request("/exercises", exercisesResponseSchema),
    therapistPrograms: () => request("/therapist/programs", programsResponseSchema),
    createProgram: (input: ProgramInput) => request("/therapist/programs", programResponseSchema, { method: "POST", body: input }),
    updateProgram: (id: string, input: ProgramUpdate) =>
      request(`/therapist/programs/${id}`, programResponseSchema, { method: "PUT", body: input }),
    myPrograms: () => request("/programs", programsResponseSchema),
    /** Ticks an exercise off for a day, or unticks it. */
    logProgress: (programId: string, input: ProgressInput) =>
      request(`/programs/${programId}/progress`, okResponseSchema, { method: "POST", body: input }),

    /** Messages with the people in your care, or your therapists. Contains patient information. */
    messageThreads: () => request("/messages/threads", messageThreadsResponseSchema),
    /** `after` for what's new since a message (polling); `before` for an older page. */
    messageThread: (withId: string, q: ThreadMessagesQuery = {}) =>
      request(`/messages/threads/${withId}${query(q)}`, threadMessagesResponseSchema),
    sendMessage: (withId: string, input: SendMessageInput) =>
      request(`/messages/threads/${withId}`, sendMessageResponseSchema, { method: "POST", body: input }),
    /** A count only: what the menu badge polls. */
    messagesUnread: () => request("/messages/unread", messagesUnreadResponseSchema),

    /** Your notifications, newest first; pass `nextBefore` as `before` for more. */
    notifications: (q: NotificationsQuery = {}) => request(`/notifications${query(q)}`, notificationsResponseSchema),
    /** A count only: what the bell polls. */
    notificationsUnread: () => request("/notifications/unread", notificationsUnreadResponseSchema),
    markNotificationRead: (id: string) => request(`/notifications/${id}/read`, okResponseSchema, { method: "POST" }),
    markAllNotificationsRead: () => request("/notifications/read-all", okResponseSchema, { method: "POST" }),

    /** Two-step sign-in (patients and therapists). */
    mfaStatus: () => request("/auth/mfa", mfaStatusResponseSchema),
    mfaSetup: () => request("/auth/mfa/setup", mfaSetupResponseSchema, { method: "POST" }),
    mfaEnable: (input: MfaChangeInput) => request("/auth/mfa/enable", okResponseSchema, { method: "POST", body: input }),
    mfaDisable: (input: MfaChangeInput) => request("/auth/mfa/disable", okResponseSchema, { method: "POST", body: input }),

    adminUsers: (q: AdminUsersQuery = {}) => request(`/admin/users${query(q)}`, adminUsersResponseSchema),
    adminSetUserStatus: (id: string, input: AdminSetUserStatusInput) =>
      request(`/admin/users/${id}/status`, adminUserResponseSchema, { method: "POST", body: input }),
    adminSendPasswordReset: (id: string) =>
      request(`/admin/users/${id}/password-reset`, okResponseSchema, { method: "POST" }),
    adminResetMfa: (id: string) => request(`/admin/users/${id}/mfa-reset`, adminUserResponseSchema, { method: "POST" }),
    /** Everything held about one person. Contains patient information. */
    adminExportUser: (id: string) => request(`/admin/users/${id}/export`, adminUserExportSchema),
    adminDeleteUser: (id: string, input: AdminDeleteUserInput) =>
      request(`/admin/users/${id}/delete`, adminDeleteUserResponseSchema, { method: "POST", body: input }),

    /** The audit log, newest first; pass `olderCursor` as `before` for the next page. */
    adminAudit: (q: AuditQuery = {}) => request(`/admin/audit${query(q)}`, auditResponseSchema),
    adminAuditExport: (q: AuditExportQuery) => request(`/admin/audit/export${query(q)}`, auditExportResponseSchema),

    /** The blog (admins): drafts, scheduled and published articles. */
    adminArticles: () => request("/admin/articles", adminArticlesResponseSchema),
    adminArticle: (id: string) => request(`/admin/articles/${id}`, adminArticleResponseSchema),
    adminCreateArticle: (input: ArticleInput) => request("/admin/articles", adminArticleResponseSchema, { method: "POST", body: input }),
    adminUpdateArticle: (id: string, input: ArticleInput) =>
      request(`/admin/articles/${id}`, adminArticleResponseSchema, { method: "PUT", body: input }),
    /** Now, or on `publishAt`. */
    adminPublishArticle: (id: string, input: ArticlePublishInput = {}) =>
      request(`/admin/articles/${id}/publish`, adminArticleResponseSchema, { method: "POST", body: input }),
    adminUnpublishArticle: (id: string) =>
      request(`/admin/articles/${id}/unpublish`, adminArticleResponseSchema, { method: "POST" }),

    /** The website's reviews (admins), hidden ones included, in the site's order. */
    adminTestimonials: () => request("/admin/testimonials", adminTestimonialsResponseSchema),
    adminCreateTestimonial: (input: TestimonialInput) =>
      request("/admin/testimonials", adminTestimonialResponseSchema, { method: "POST", body: input }),
    adminUpdateTestimonial: (id: string, input: TestimonialInput) =>
      request(`/admin/testimonials/${id}`, adminTestimonialResponseSchema, { method: "PUT", body: input }),
    /** Every review's id, in the new order. */
    adminReorderTestimonials: (input: ReorderInput) =>
      request("/admin/testimonials/order", adminTestimonialsResponseSchema, { method: "PUT", body: input }),
    adminDeleteTestimonial: (id: string) => request(`/admin/testimonials/${id}`, okResponseSchema, { method: "DELETE" }),

    /** The home page's questions (admins), hidden ones included, in the site's order. */
    adminFaqs: () => request("/admin/faqs", adminFaqsResponseSchema),
    adminCreateFaq: (input: FaqInput) => request("/admin/faqs", adminFaqResponseSchema, { method: "POST", body: input }),
    adminUpdateFaq: (id: string, input: FaqInput) => request(`/admin/faqs/${id}`, adminFaqResponseSchema, { method: "PUT", body: input }),
    /** Every question's id, in the new order. */
    adminReorderFaqs: (input: ReorderInput) => request("/admin/faqs/order", adminFaqsResponseSchema, { method: "PUT", body: input }),
    adminDeleteFaq: (id: string) => request(`/admin/faqs/${id}`, okResponseSchema, { method: "DELETE" }),

    /** The podcast (admins): every episode, hidden ones included, newest first. */
    adminEpisodes: () => request("/admin/podcast", adminEpisodesResponseSchema),
    adminEpisode: (id: string) => request(`/admin/podcast/${id}`, adminEpisodeResponseSchema),
    adminCreateEpisode: (input: EpisodeInput) => request("/admin/podcast", adminEpisodeResponseSchema, { method: "POST", body: input }),
    adminUpdateEpisode: (id: string, input: EpisodeInput) =>
      request(`/admin/podcast/${id}`, adminEpisodeResponseSchema, { method: "PUT", body: input }),
    adminDeleteEpisode: (id: string) => request(`/admin/podcast/${id}`, okResponseSchema, { method: "DELETE" }),

    /** Video series (admins), hidden ones included, in the site's order, each with its videos. */
    adminVideoCategories: () => request("/admin/video-categories", adminVideoCategoriesResponseSchema),
    adminCreateVideoCategory: (input: VideoCategoryInput) =>
      request("/admin/video-categories", adminVideoCategoryResponseSchema, { method: "POST", body: input }),
    adminUpdateVideoCategory: (id: string, input: VideoCategoryInput) =>
      request(`/admin/video-categories/${id}`, adminVideoCategoryResponseSchema, { method: "PUT", body: input }),
    /** Every series' id, in the new order. */
    adminReorderVideoCategories: (input: ReorderInput) =>
      request("/admin/video-categories/order", adminVideoCategoriesResponseSchema, { method: "PUT", body: input }),
    adminDeleteVideoCategory: (id: string) => request(`/admin/video-categories/${id}`, okResponseSchema, { method: "DELETE" }),
    /** A series' videos, in order: the whole list. */
    adminSetVideos: (id: string, input: VideoListInput) =>
      request(`/admin/video-categories/${id}/videos`, adminVideoCategoryResponseSchema, { method: "PUT", body: input }),

    /** Signed out, from an emailed link: the authenticator secret to scan, then the first code from it. */
    adminSetupStart: (input: AdminSetupStartInput) =>
      request("/auth/admin/setup/start", adminSetupStartResponseSchema, { method: "POST", body: input }),
    adminSetupFinish: (input: AdminSetupFinishInput) => request("/auth/admin/setup/finish", authResponseSchema, { method: "POST", body: input }),

    /** The admin team: who has access, and invitations not yet used. */
    adminTeam: () => request("/admin/team", adminTeamResponseSchema),
    adminInvite: (input: AdminInviteInput) => request("/admin/team/invites", adminTeamResponseSchema, { method: "POST", body: input }),
    adminCancelInvite: (id: string) => request(`/admin/team/invites/${id}`, adminTeamResponseSchema, { method: "DELETE" }),
    /** Their authenticator stops working at once; a link to set up a new one goes to their email. */
    adminResetAuthenticator: (id: string) => request(`/admin/team/${id}/authenticator`, adminTeamResponseSchema, { method: "POST" }),
    adminRemoveAdmin: (id: string) => request(`/admin/team/${id}/remove`, adminTeamResponseSchema, { method: "POST" }),
    adminRestoreAdmin: (id: string) => request(`/admin/team/${id}/restore`, adminTeamResponseSchema, { method: "POST" }),

    /** Appointments across the practice for up to 45 days. Contains patient information. */
    adminAppointments: (q: AdminAppointmentsQuery) => request(`/admin/appointments${query(q)}`, adminAppointmentsResponseSchema),
    /** Cancels an upcoming one for the practice; both sides are told. */
    adminCancelAppointment: (id: string) => request(`/admin/appointments/${id}/cancel`, adminAppointmentResponseSchema, { method: "POST" }),

    /** Every therapist's public profile (admins), with why patients can or can't book them. */
    adminProviders: () => request("/admin/providers", adminProvidersResponseSchema),
    adminProvider: (id: string) => request(`/admin/providers/${id}`, adminProviderResponseSchema),
    /** The therapist is told of every change, in their notifications. */
    adminUpdateProvider: (id: string, input: ProviderProfileInput) =>
      request(`/admin/providers/${id}`, adminProviderResponseSchema, { method: "PUT", body: input }),

    /** The website pages' text that admins changed; every other field shows as built. */
    adminPageText: () => request("/admin/pages", pageTextResponseSchema),
    /** One page's changes: a text per field, or null to go back to the original. */
    adminUpdatePageText: (page: string, input: PageTextInput) =>
      request(`/admin/pages/${page}`, pageTextResponseSchema, { method: "PUT", body: input }),

    /** What the Programs and Exercises pages link to (admins). */
    adminResourceHub: () => request("/admin/resource-hub", resourceHubResponseSchema),
    adminUpdateResourceHub: (input: ResourceHubInput) => request("/admin/resource-hub", resourceHubResponseSchema, { method: "PUT", body: input }),

    /** The practice's details: hours, service area, payment, experience, disciplines (admins). */
    adminPractice: () => request("/admin/practice", practiceDetailsResponseSchema),
    adminUpdatePractice: (input: PracticeDetails) => request("/admin/practice", practiceDetailsResponseSchema, { method: "PUT", body: input }),

    /** The practice's visit types, switched-off ones included (admins). */
    adminVisitTypes: () => request("/admin/visit-types", visitTypesResponseSchema),
    adminCreateVisitType: (input: VisitTypeInput) => request("/admin/visit-types", visitTypeResponseSchema, { method: "POST", body: input }),
    adminUpdateVisitType: (id: string, input: VisitTypeInput) =>
      request(`/admin/visit-types/${encodeURIComponent(id)}`, visitTypeResponseSchema, { method: "PUT", body: input }),
    adminReorderVisitTypes: (ids: string[]) => request("/admin/visit-types/order", visitTypesResponseSchema, { method: "PUT", body: { ids } }),

    /** The practice's exercise library (admins), retired ones included. */
    adminExercises: () => request("/admin/exercises", exercisesResponseSchema),
    adminCreateExercise: (input: ExerciseInput) => request("/admin/exercises", exerciseResponseSchema, { method: "POST", body: input }),
    adminUpdateExercise: (id: string, input: ExerciseUpdate) =>
      request(`/admin/exercises/${id}`, exerciseResponseSchema, { method: "PUT", body: input }),

    /** Messages from the website's contact form, newest first; pass `nextBefore` as `before` for more. */
    adminContactRequests: (q: AdminContactRequestsQuery = {}) =>
      request(`/admin/contact-requests${query(q)}`, adminContactRequestsResponseSchema),
    adminMarkContactHandled: (id: string) =>
      request(`/admin/contact-requests/${id}/handled`, adminContactRequestResponseSchema, { method: "POST" }),
  };
}

export type ApiClient = ReturnType<typeof createApiClient>;
