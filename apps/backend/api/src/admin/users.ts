import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  adminSetUserStatusInputSchema,
  adminUsersQuerySchema,
  type AccountStatus,
  type AdminUser,
  type AdminUserResponse,
  type AdminUsersResponse,
} from "@owalter/contracts";
import { TherapistProfile, User } from "@owalter/db";
import { cancelFutureAppointments } from "../appointments/routes.js";
import { requireRole } from "../auth/middleware.js";
import { revokeAllSessions } from "../auth/session.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";

const PER_PAGE = 20;

/** Search text is matched literally, never run as a regular expression. */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type UserRow = {
  _id: mongoose.Types.ObjectId;
  name?: string | null;
  email: string;
  userType?: string | null;
  status?: string | null;
  isVerified?: boolean | null;
  createdAt: Date;
};

async function toDtos(users: UserRow[]): Promise<AdminUser[]> {
  const therapistIds = users.filter((u) => u.userType === "doctor").map((u) => u._id);
  const profiles = await TherapistProfile.find({ userId: { $in: therapistIds } })
    .select("userId discipline registrationNumber")
    .lean();
  const byUser = new Map(profiles.map((p) => [String(p.userId), p]));
  return users.map((u) => {
    const profile = byUser.get(String(u._id));
    return {
      id: String(u._id),
      name: u.name ?? "",
      email: u.email,
      role: u.userType === "doctor" ? "therapist" : "patient",
      status: (u.status ?? "pending") as AccountStatus,
      emailVerified: Boolean(u.isVerified),
      createdAt: u.createdAt.toISOString(),
      discipline: profile?.discipline ?? null,
      registrationNumber: profile?.registrationNumber ?? null,
    };
  });
}

/** Admin portal: view accounts, approve therapists, suspend and reactivate (Agreement §3.5.1). */
export function adminUserRoutes(mailer: Mailer) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  r.get("/", zValidator("query", adminUsersQuerySchema, validationHook), async (c) => {
    const { role, status, q, page = 1 } = c.req.valid("query");
    const filter: Record<string, unknown> = {
      userType: role === "therapist" ? "doctor" : role === "patient" ? "patient" : { $in: ["patient", "doctor"] },
    };
    if (status) filter.status = status;
    if (q) {
      const match = new RegExp(escapeRegex(q), "i");
      filter.$or = [{ name: match }, { email: match }];
    }

    const [users, total, pendingTherapists] = await Promise.all([
      User.find(filter)
        .select("name email userType status isVerified createdAt")
        .sort({ createdAt: -1 })
        .skip((page - 1) * PER_PAGE)
        .limit(PER_PAGE)
        .lean(),
      User.countDocuments(filter),
      User.countDocuments({ userType: "doctor", status: "pending", isVerified: true }),
    ]);
    await audit(c, { action: "admin.user_list", outcome: "success", meta: { count: users.length, page } });

    const body: AdminUsersResponse = {
      users: await toDtos(users as UserRow[]),
      total,
      page,
      pages: Math.max(1, Math.ceil(total / PER_PAGE)),
      pendingTherapists,
    };
    return c.json(body);
  });

  r.post("/:id/status", zValidator("json", adminSetUserStatusInputSchema, validationHook), async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Account not found.");
    const { status } = c.req.valid("json");

    const current = await User.findById(id).select("isVerified status userType email").lean();
    if (!current) fail(404, "not_found", "Account not found.");
    if (status === "approved" && !current.isVerified) {
      fail(409, "invalid_state", "This person hasn't confirmed their email yet.");
    }

    const updated = await User.findByIdAndUpdate(id, { $set: { status } }, { new: true })
      .select("name email userType status isVerified createdAt")
      .lean();
    if (!updated) fail(404, "not_found", "Account not found.");

    // Removing access takes effect now, not when their session runs out, and
    // their future appointments go with it: the other side is told, instead
    // of turning up for a session that won't happen.
    let cancelledAppointments = 0;
    if (status !== "approved") {
      await revokeAllSessions(id);
      cancelledAppointments = await cancelFutureAppointments(
        current.userType === "doctor" ? { therapistId: id } : { patientId: id },
        mailer,
      );
    }
    if (status === "approved" && current.status === "pending" && current.userType === "doctor") {
      sendNotice(mailer, current.email, NOTICES.therapistApproved());
    }
    await audit(c, {
      action: "admin.user_status",
      outcome: "success",
      targetType: "user",
      targetId: id,
      meta: { from: current.status ?? "none", to: status, cancelledAppointments },
    });

    const [user] = await toDtos([updated as UserRow]);
    const body: AdminUserResponse = { user: user! };
    return c.json(body);
  });

  return r;
}
