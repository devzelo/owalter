import mongoose from "mongoose";
import { DELETED_ACCOUNT_ID as DELETED_ID, DELETED_ACCOUNT_NAME, type AdminDeleteUserResponse, type AdminUserExport, type AccountStatus } from "@owalter/contracts";
import { Appointment, ClinicalNote, Conversation, Message, Notification, OneTimeCode, Program, ProgressLog, TherapistProfile, User, WebSession, type AppointmentDoc } from "@owalter/db";
import { programDtos, type PlainProgram } from "../programs/routes.js";
import { appointmentDtos } from "../appointments/routes.js";
import { roleForUserType } from "../auth/roles.js";
import type { Recipient } from "../notifications/notify.js";
import type { SecretBox } from "../lib/secret-box.js";
import { toDto as therapistProfileDto, type PlainProfile } from "../therapists/routes.js";

/**
 * Stands in for a deleted account in the appointment records that remain, so
 * they keep their shape but point at nobody.
 */
export const DELETED_ACCOUNT_ID = new mongoose.Types.ObjectId(DELETED_ID);

type Lean = AppointmentDoc & { _id: mongoose.Types.ObjectId };

/** Everything held about one account. Null if there's no such account. */
export async function exportAccount(id: string, dataBox: SecretBox): Promise<AdminUserExport | null> {
  const user = await User.findById(id)
    .select("name email phoneNumber gender userType status isVerified mfaEnabledAt createdAt termsAcceptedAt")
    .lean();
  const role = user ? roleForUserType(user.userType) : null;
  if (!user || (role !== "patient" && role !== "therapist")) return null;

  const [profile, appointments, notes] = await Promise.all([
    role === "therapist" ? TherapistProfile.findOne({ userId: user._id }).lean() : null,
    Appointment.find({ $or: [{ patientId: user._id }, { therapistId: user._id }] })
      .sort({ startsAt: 1, _id: 1 })
      .lean() as Promise<Lean[]>,
    // A patient's record includes what their therapists wrote about them (HIPAA right of access).
    role === "patient" ? ClinicalNote.find({ patientId: user._id }).sort({ _id: 1 }).lean() : [],
  ]);
  // And their messages with each therapist, as notes: a therapist's are their patients' records, not theirs.
  const convos = role === "patient" ? await Conversation.find({ patientId: user._id }).lean() : [];
  const messages = convos.length
    ? await Message.find({ conversationId: { $in: convos.map((x) => x._id) } }).sort({ _id: 1 }).lean()
    : [];
  const therapistOf = new Map(convos.map((x) => [String(x._id), String(x.therapistId)]));
  const authors = new Map(
    (
      await User.find({ _id: { $in: [...new Set([...notes.map((n) => String(n.therapistId)), ...therapistOf.values()])] } })
        .select("name")
        .lean()
    ).map((u) => [String(u._id), u.name ?? ""]),
  );
  authors.set(DELETED_ID, DELETED_ACCOUNT_NAME);

  return {
    exportedAt: new Date().toISOString(),
    account: {
      id: String(user._id),
      name: user.name ?? "",
      email: user.email,
      phone: user.phoneNumber ?? null,
      gender: user.gender ?? null,
      role,
      status: (user.status ?? "pending") as AccountStatus,
      emailVerified: Boolean(user.isVerified),
      mfaEnabled: Boolean(user.mfaEnabledAt),
      createdAt: (user as { createdAt: Date }).createdAt.toISOString(),
      termsAcceptedAt: user.termsAcceptedAt?.toISOString() ?? null,
    },
    therapistProfile: profile ? therapistProfileDto(user, profile as unknown as PlainProfile) : null,
    // A patient's reasons for booking are in their own export. A therapist's leaves them out (never
    // decrypted): they belong to each patient's record, and this export names only the therapist.
    appointments: await appointmentDtos(
      role === "therapist" ? appointments.map(({ reasonEnc: _reason, ...rest }) => rest as Lean) : appointments,
      dataBox,
    ),
    clinicalNotes: notes.map((n) => ({
      id: String(n._id),
      body: dataBox.open(n.bodyEnc),
      appointmentId: n.appointmentId ? String(n.appointmentId) : null,
      createdAt: ((n as { createdAt?: Date }).createdAt ?? new Date()).toISOString(),
      editedAt: n.editedAt ? n.editedAt.toISOString() : null,
      therapist: { id: String(n.therapistId), name: authors.get(String(n.therapistId)) ?? "" },
    })),
    programs: role === "patient"
      ? await programDtos((await Program.find({ patientId: user._id }).sort({ _id: 1 }).lean()) as unknown as PlainProgram[], dataBox)
      : [],
    messages: messages.map((m) => {
      const therapistId = therapistOf.get(String(m.conversationId)) ?? "";
      return {
        with: { id: therapistId, name: authors.get(therapistId) ?? "" },
        from: m.senderRole as "patient" | "therapist",
        body: dataBox.open(m.bodyEnc),
        sentAt: ((m as { createdAt?: Date }).createdAt ?? new Date()).toISOString(),
      };
    }),
  };
}

export type DeletionResult = AdminDeleteUserResponse["appointments"] & {
  /** Each cancelled upcoming appointment and the person on its other side, to be told once it's done. */
  notify: { to: Recipient; appointmentId: mongoose.Types.ObjectId }[];
};

/**
 * Deletes an account and what hangs off it, all or nothing (one transaction):
 *  1. its upcoming appointments are cancelled, and the other side told (by
 *     the caller, after commit);
 *  2. a patient's appointment history, and the clinical notes about them,
 *     are anonymised or removed, as the practice's retention rule says. A
 *     therapist's are always anonymised: those rows are other patients'
 *     records too;
 *  3. a patient's messages are deleted; a therapist's threads stay in their
 *     patients' records, pointing at nobody;
 *  4. sessions, pending codes, notifications, the therapist profile and the
 *     account go.
 * Audit rows stay: they hold identifiers only, and are kept 400 days.
 */
export async function deleteAccount(
  user: { _id: mongoose.Types.ObjectId; userType?: string | null },
  mode: "anonymise" | "delete",
): Promise<DeletionResult> {
  const field = user.userType === "doctor" ? "therapistId" : "patientId";
  const otherSide = field === "patientId" ? "therapistId" : "patientId";
  const result: DeletionResult = { mode, cancelled: 0, anonymised: 0, removed: 0, notify: [] };

  const session = await mongoose.startSession();
  try {
    await session.withTransaction(async () => {
      Object.assign(result, { cancelled: 0, anonymised: 0, removed: 0, notify: [] });
      const mine = { [field]: user._id };

      const upcoming = await Appointment.find(
        { ...mine, status: { $in: ["requested", "confirmed"] }, startsAt: { $gt: new Date() } },
        { [otherSide]: 1 },
        { session },
      ).lean();
      if (upcoming.length > 0) {
        await Appointment.updateMany(
          { _id: { $in: upcoming.map((a) => a._id) } },
          { $set: { status: "cancelled", active: false, cancelledBy: "practice" } },
          { session },
        );
        const others = await User.find(
          { _id: { $in: upcoming.map((a) => (a as Record<string, unknown>)[otherSide]) } },
          { email: 1, notificationPrefs: 1 },
          { session },
        ).lean();
        const byId = new Map(others.map((o) => [String(o._id), o]));
        result.notify = upcoming.flatMap((a) => {
          const to = byId.get(String((a as Record<string, unknown>)[otherSide]));
          return to ? [{ to, appointmentId: a._id }] : [];
        });
        result.cancelled = upcoming.length;
      }

      // Messages a patient wrote go with them, whatever the rule: like their
      // appointment reasons, nothing they wrote stays. A therapist's threads
      // stay in their patients' records, pointing at nobody.
      if (field === "patientId") {
        const theirs = await Conversation.find(mine, { _id: 1 }, { session }).lean();
        await Message.deleteMany({ conversationId: { $in: theirs.map((x) => x._id) } }, { session });
        await Conversation.deleteMany(mine, { session });
      } else {
        await Conversation.updateMany(mine, { $set: { therapistId: DELETED_ACCOUNT_ID, active: false } }, { session });
      }

      // What a patient logged goes with them, like their messages; the program
      // itself is the therapist's, and follows the retention rule like notes.
      if (field === "patientId") {
        await ProgressLog.deleteMany({ patientId: user._id }, { session });
        if (mode === "delete") await Program.deleteMany(mine, { session });
        else await Program.updateMany(mine, { $set: { [field]: DELETED_ACCOUNT_ID } }, { session });
      } else {
        await Program.updateMany(mine, { $set: { [field]: DELETED_ACCOUNT_ID } }, { session });
      }

      // Clinical notes follow the same rule as the appointment history they belong to.
      if (field === "patientId" && mode === "delete") {
        result.removed = (await Appointment.deleteMany(mine, { session })).deletedCount;
        await ClinicalNote.deleteMany(mine, { session });
      } else {
        await ClinicalNote.updateMany(mine, { $set: { [field]: DELETED_ACCOUNT_ID } }, { session });
        // Nothing left that points at the person, or that they wrote. Off
        // every calendar too, so the stand-in id can't collide in the
        // double-booking indexes.
        const anonymised = await Appointment.updateMany(
          mine,
          { $set: { [field]: DELETED_ACCOUNT_ID, active: false }, ...(field === "patientId" ? { $unset: { reasonEnc: 1 } } : {}) },
          { session },
        );
        result.anonymised = anonymised.modifiedCount;
      }

      await WebSession.deleteMany({ userId: user._id }, { session });
      await OneTimeCode.deleteMany({ userId: user._id }, { session });
      await Notification.deleteMany({ userId: user._id }, { session });
      await TherapistProfile.deleteOne({ userId: user._id }, { session });
      await User.deleteOne({ _id: user._id }, { session });
    });
  } finally {
    await session.endSession();
  }
  return result;
}
