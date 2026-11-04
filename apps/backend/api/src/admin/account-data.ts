import mongoose from "mongoose";
import { DELETED_ACCOUNT_ID as DELETED_ID, type AdminDeleteUserResponse, type AdminUserExport, type AccountStatus } from "@owalter/contracts";
import { Appointment, OneTimeCode, TherapistProfile, User, WebSession, type AppointmentDoc } from "@owalter/db";
import { appointmentDtos } from "../appointments/routes.js";
import { roleForUserType } from "../auth/roles.js";
import { wantsAppointmentEmails } from "../lib/notices.js";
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

  const [profile, appointments] = await Promise.all([
    role === "therapist" ? TherapistProfile.findOne({ userId: user._id }).lean() : null,
    Appointment.find({ $or: [{ patientId: user._id }, { therapistId: user._id }] })
      .sort({ startsAt: 1, _id: 1 })
      .lean() as Promise<Lean[]>,
  ]);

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
    appointments: await appointmentDtos(appointments, dataBox),
  };
}

export type DeletionResult = AdminDeleteUserResponse["appointments"] & {
  /** People whose upcoming appointment was cancelled, to be told by notice once it's done. */
  notify: string[];
};

/**
 * Deletes an account and what hangs off it, all or nothing (one transaction):
 *  1. its upcoming appointments are cancelled, and the other side told (by
 *     the caller, after commit);
 *  2. a patient's appointment history is anonymised or removed, as the
 *     practice's retention rule says. A therapist's is always anonymised:
 *     those rows are other patients' records too;
 *  3. sessions, pending codes, the therapist profile and the account go.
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
        result.notify = others.filter(wantsAppointmentEmails).map((o) => o.email).filter(Boolean);
        result.cancelled = upcoming.length;
      }

      if (field === "patientId" && mode === "delete") {
        result.removed = (await Appointment.deleteMany(mine, { session })).deletedCount;
      } else {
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
      await TherapistProfile.deleteOne({ userId: user._id }, { session });
      await User.deleteOne({ _id: user._id }, { session });
    });
  } finally {
    await session.endSession();
  }
  return result;
}
