import mongoose from "mongoose";
import { DELETED_ACCOUNT_ID } from "@owalter/contracts";
import { Appointment, TherapistProfile, User } from "@owalter/db";

/**
 * What makes a patient and a therapist part of each other's care: a session
 * between them was agreed or held. The caseload (plan §6.3) and messaging
 * (§6.4) both use it, so who sees whom can't drift apart.
 */
export const CARED_STATUSES = ["confirmed", "completed"];

export type Party = { id: string; name: string; title: string };

/**
 * The people a patient or therapist is in care with, whose accounts are
 * still usable (approved and confirmed), by name. A suspended or deleted
 * account drops out.
 */
export async function careCounterparts(viewer: { id: string; role: string }): Promise<Party[]> {
  const mine = viewer.role === "patient" ? "patientId" : "therapistId";
  const theirs = viewer.role === "patient" ? "therapistId" : "patientId";
  const ids: mongoose.Types.ObjectId[] = await Appointment.distinct(theirs, {
    [mine]: new mongoose.Types.ObjectId(viewer.id),
    status: { $in: CARED_STATUSES },
  });
  const live = ids.filter((id) => String(id) !== DELETED_ACCOUNT_ID);
  const [people, profiles] = await Promise.all([
    User.find({
      _id: { $in: live },
      userType: viewer.role === "patient" ? "doctor" : "patient",
      status: "approved",
      isVerified: true,
    })
      .select("name")
      .lean(),
    viewer.role === "patient" ? TherapistProfile.find({ userId: { $in: live } }).select("userId title").lean() : [],
  ]);
  const titles = new Map(profiles.map((p) => [String(p.userId), p.title ?? ""]));
  return people
    .map((p) => ({ id: String(p._id), name: p.name ?? "", title: viewer.role === "patient" ? titles.get(String(p._id)) || "Therapist" : "Patient" }))
    .sort((a, b) => a.name.localeCompare(b.name, "en-US"));
}
