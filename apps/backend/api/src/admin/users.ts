import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  adminDeleteUserInputSchema,
  adminSetUserStatusInputSchema,
  adminUsersQuerySchema,
  type AccountStatus,
  type AdminDeleteUserResponse,
  type AdminUser,
  type AdminUserResponse,
  type AdminUsersResponse,
  type OkResponse,
} from "@owalter/contracts";
import { TherapistProfile, User } from "@owalter/db";
import { cancelFutureAppointments } from "../appointments/routes.js";
import type { Env } from "../env.js";
import type { SecretBox } from "../lib/secret-box.js";
import { deleteAccount, exportAccount } from "./account-data.js";
import { MFA_FIELDS } from "../auth/mfa.js";
import { requireRole } from "../auth/middleware.js";
import { issueCode } from "../auth/one-time-code.js";
import { RESET_RULES } from "../auth/password.js";
import { roleForUserType } from "../auth/roles.js";
import { revokeAllSessions } from "../auth/session.js";
import { validationHook } from "../auth/validation.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { notifyAccount, notifyAppointment } from "../notifications/notify.js";

const PER_PAGE = 20;

/** Password resets an admin can send one person per hour. */
const ADMIN_RESETS_PER_HOUR = 5;

/** Search text is matched literally, never run as a regular expression. */
const escapeRegex = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

type UserRow = {
  _id: mongoose.Types.ObjectId;
  name?: string | null;
  email: string;
  userType?: string | null;
  status?: string | null;
  isVerified?: boolean | null;
  mfaEnabledAt?: Date | null;
  createdAt: Date;
};

const USER_FIELDS = "name email userType status isVerified mfaEnabledAt createdAt";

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
      mfaEnabled: Boolean(u.mfaEnabledAt),
      createdAt: u.createdAt.toISOString(),
      discipline: profile?.discipline ?? null,
      registrationNumber: profile?.registrationNumber ?? null,
    };
  });
}

/**
 * Admin portal: view accounts, approve therapists, suspend and reactivate
 * (Agreement §3.5.1), and help someone locked out. Admins never see or set a
 * password: they can send the person a reset email, or remove a lost
 * authenticator so the person can sign in with their password and set it up
 * again.
 */
export function adminUserRoutes(env: Env, mailer: Mailer, hasher: Hasher, dataBox: SecretBox) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const accountId = (id: string | undefined) => {
    if (!id || !mongoose.isValidObjectId(id)) fail(404, "not_found", "Account not found.");
    return id;
  };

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
        .select(USER_FIELDS)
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
    const id = accountId(c.req.param("id"));
    const { status } = c.req.valid("json");

    const current = await User.findById(id).select("isVerified status userType email").lean();
    if (!current) fail(404, "not_found", "Account not found.");
    if (status === "approved" && !current.isVerified) {
      fail(409, "invalid_state", "This person hasn't confirmed their email yet.");
    }

    const updated = await User.findByIdAndUpdate(id, { $set: { status } }, { new: true })
      .select(USER_FIELDS)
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
      await notifyAccount(id, "account.approved");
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

  /** Emails the person a password-reset code, exactly as "Forgot Password" would. */
  r.post("/:id/password-reset", async (c) => {
    const id = accountId(c.req.param("id"));
    const user = await User.findById(id).select("email userType status isVerified").lean();
    if (!user) fail(404, "not_found", "Account not found.");
    if (!user.isVerified || !roleForUserType(user.userType) || user.status === "rejected" || user.status === "suspended") {
      fail(409, "invalid_state", "Only an active account with a confirmed email can be sent a reset.");
    }
    // Its own allowance, apart from the person's: a stranger who used up
    // theirs with "Forgot Password" can't stop the practice helping.
    const { blocked } = await limiter.reserve([
      { key: `admin:pwreset:${id}`, max: ADMIN_RESETS_PER_HOUR, windowSeconds: 60 * 60 },
    ]);
    if (blocked) {
      fail(429, "rate_limited", "Several resets were sent in the last hour. Ask them to use the most recent email.");
    }

    const code = await issueCode(hasher, user._id, "password_reset", RESET_RULES.codeMinutes);
    sendNotice(mailer, user.email, NOTICES.passwordResetCode(code, RESET_RULES.codeMinutes));
    await audit(c, { action: "admin.user_password_reset", outcome: "success", targetType: "user", targetId: id });
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  /**
   * Everything held about the person, as JSON, for a records request or
   * before deletion. It contains patient information, so it's audited.
   */
  r.get("/:id/export", async (c) => {
    const id = accountId(c.req.param("id"));
    const body = await exportAccount(id, dataBox);
    if (!body) fail(404, "not_found", "Account not found.");
    await audit(c, {
      action: "admin.user_export",
      outcome: "success",
      targetType: "user",
      targetId: id,
      meta: { appointments: body.appointments.length },
    });
    return c.json(body);
  });

  /**
   * Deletes an account for good (Agreement §11.1, BAA §2.5). Only once it's
   * suspended or rejected, so it's already signed out and off the directory,
   * and only with its email typed in full.
   */
  r.post("/:id/delete", zValidator("json", adminDeleteUserInputSchema, validationHook), async (c) => {
    const id = accountId(c.req.param("id"));
    const mode = env.deletedAccountAppointments;
    if (!mode) {
      fail(
        409,
        "invalid_state",
        "Account deletion isn't available yet: the practice hasn't set how long to keep a deleted patient's appointment history.",
      );
    }
    const user = await User.findById(id).select("email userType status").lean();
    if (!user || !roleForUserType(user.userType)) fail(404, "not_found", "Account not found.");
    if (user.status !== "suspended" && user.status !== "rejected") {
      fail(409, "invalid_state", "Suspend the account first, then delete it.");
    }
    if (c.req.valid("json").confirmEmail !== user.email) {
      fail(400, "invalid_input", "That isn't this account's email address.");
    }

    const result = await deleteAccount(user, mode);
    await notifyAppointment(mailer, result.notify, "appointment.cancelled", "practice");
    const { notify: _notify, ...appointments } = result;
    await audit(c, {
      action: "admin.user_delete",
      outcome: "success",
      targetType: "user",
      targetId: id,
      meta: { role: user.userType === "doctor" ? "therapist" : "patient", ...appointments },
    });
    const body: AdminDeleteUserResponse = { deleted: true, appointments };
    return c.json(body);
  });

  /** Removes a lost authenticator. Signs the person out everywhere and tells them by email. */
  r.post("/:id/mfa-reset", async (c) => {
    const id = accountId(c.req.param("id"));
    const updated = await User.findOneAndUpdate({ _id: id, mfaEnabledAt: { $ne: null } }, { $unset: MFA_FIELDS }, { new: true })
      .select(USER_FIELDS)
      .lean();
    if (!updated) {
      if (!(await User.exists({ _id: id }))) fail(404, "not_found", "Account not found.");
      fail(409, "invalid_state", "Two-step sign-in isn't on for this account.");
    }
    await revokeAllSessions(id);
    sendNotice(mailer, updated.email, NOTICES.mfaRemovedByPractice());
    await notifyAccount(id, "account.mfa_removed");
    await audit(c, { action: "admin.user_mfa_reset", outcome: "success", targetType: "user", targetId: id });

    const [user] = await toDtos([updated as UserRow]);
    const body: AdminUserResponse = { user: user! };
    return c.json(body);
  });

  return r;
}
