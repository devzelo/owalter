import { randomBytes } from "node:crypto";
import { Hono, type Context } from "hono";
import { setCookie } from "hono/cookie";
import { zValidator } from "@hono/zod-validator";
import mongoose from "mongoose";
import {
  ADMIN_SETUP_HOURS,
  adminInviteInputSchema,
  adminSetupFinishInputSchema,
  adminSetupStartInputSchema,
  newPasswordSchema,
  type AdminSetupStartResponse,
  type AdminTeamResponse,
  type AuthResponse,
} from "@owalter/contracts";
import { AdminInvite, AdminUser, hashPassword, verifyPassword } from "@owalter/db";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { requireRole } from "../auth/middleware.js";
import { ADMIN_SESSION_COOKIE, createSession, revokeAllSessions, sessionCookieOptions } from "../auth/session.js";
import { generateTotpSecret, otpauthUri, verifyTotp } from "../auth/totp.js";
import { validationHook } from "../auth/validation.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";

export const ADMIN_SETUP_LIMITS = {
  /** Setup requests per IP: a link is long and random, so this only slows a scan. */
  perIp: 30,
  windowSeconds: 15 * 60,
  /** Wrong codes or passwords on one link before it stops working. */
  failuresPerLink: 5,
} as const;

const tokenHash = (hasher: Hasher, token: string) => hasher.code("admin", "admin_setup", token);
const newToken = () => randomBytes(32).toString("base64url");
/** In the fragment, so the token never reaches a server log or a Referer header. */
const setupLink = (env: Env, token: string) => `${env.ADMIN_ORIGINS[0] ?? "http://localhost:3001"}/setup#token=${token}`;
const expiry = () => new Date(Date.now() + ADMIN_SETUP_HOURS * 3_600_000);

/**
 * An admin who loses access (removed, or their authenticator reset) loses
 * their own setup link and every invitation they sent: a departing or
 * compromised admin can't leave a working way back in.
 */
const cancelInvitesOf = (adminId: mongoose.Types.ObjectId) =>
  AdminInvite.deleteMany({ $or: [{ kind: "authenticator", adminId }, { kind: "new", invitedBy: adminId }] });

/** Every other admin with access hears about changes to who can sign in (notice only, no link). */
async function tellOtherAdmins(mailer: Mailer, exceptId: string, notice: { subject: string; text: string }) {
  const others = await AdminUser.find({ _id: { $ne: exceptId }, status: { $ne: "suspended" } }).select("email").lean();
  for (const a of others) sendNotice(mailer, a.email, notice);
}

type Account = { _id: mongoose.Types.ObjectId; name: string; email: string; status?: string | null; lastLoginAt?: Date | null; createdAt?: Date };

async function team(viewerId: string): Promise<AdminTeamResponse> {
  const [admins, invites] = await Promise.all([
    AdminUser.find().select("name email status lastLoginAt createdAt").sort({ name: 1 }).lean() as Promise<Account[]>,
    AdminInvite.find({ expiresAt: { $gt: new Date() } }).sort({ createdAt: -1 }).lean(),
  ]);
  const resetting = new Set(invites.filter((i) => i.kind === "authenticator").map((i) => String(i.adminId)));
  return {
    admins: admins.map((a) => ({
      id: String(a._id),
      name: a.name,
      email: a.email,
      status: a.status === "suspended" ? "suspended" : "active",
      lastLoginAt: a.lastLoginAt ? a.lastLoginAt.toISOString() : null,
      createdAt: (a.createdAt ?? new Date()).toISOString(),
      you: String(a._id) === viewerId,
      authenticatorReset: resetting.has(String(a._id)),
    })),
    invites: invites
      .filter((i) => i.kind === "new")
      .map((i) => ({ id: String(i._id), name: i.name, email: i.email, expiresAt: i.expiresAt.toISOString(), createdAt: (i.createdAt ?? new Date()).toISOString() })),
  };
}

/**
 * The admin team (plan §7.5), so adding or removing an admin needs no
 * developer (BAA 8.2, 14.2). Invitations and resets go out as single-use
 * links; nothing an admin types here can sign anyone in by itself. No admin
 * can remove themselves or the last admin with access. Every change is
 * audited by id.
 */
export function adminTeamRoutes(env: Env, mailer: Mailer, hasher: Hasher, box: SecretBox) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("admin"));

  const viewer = (c: Context<AppEnv>) => c.get("user")!;
  const findAdmin = async (id: string) => {
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Admin not found.");
    const admin = (await AdminUser.findById(id).select("name email status").lean()) as Account | null;
    if (!admin) fail(404, "not_found", "Admin not found.");
    return admin;
  };
  const notYourself = (c: Context<AppEnv>, id: string, what: string) => {
    if (viewer(c).id === id) fail(409, "invalid_state", `You can't ${what} your own account. Ask another admin.`);
  };

  /**
   * The admin's current authenticator stops working at once and they're signed
   * out; a single-use link to set up a new one goes to their own email. They
   * need their password to finish.
   */
  const newAuthenticator = async (admin: Account, byId: string, notice: (link: string, hours: number) => { subject: string; text: string }) => {
    await AdminUser.updateOne({ _id: admin._id }, { $set: { totpSecretEnc: box.seal(generateTotpSecret()), totpLastStep: 0 } });
    await revokeAllSessions(String(admin._id));
    await cancelInvitesOf(admin._id);
    const token = newToken();
    await AdminInvite.create({
      kind: "authenticator",
      tokenHash: tokenHash(hasher, token),
      name: admin.name,
      email: admin.email,
      adminId: admin._id,
      invitedBy: byId,
      expiresAt: expiry(),
    });
    sendNotice(mailer, admin.email, notice(setupLink(env, token), ADMIN_SETUP_HOURS));
  };

  r.get("/", async (c) => c.json(await team(viewer(c).id)));

  r.post("/invites", zValidator("json", adminInviteInputSchema, validationHook), async (c) => {
    const { name, email } = c.req.valid("json");
    if (await AdminUser.exists({ email })) fail(409, "invalid_state", "That email already belongs to an admin.");
    // A new invitation replaces any earlier one to the same address.
    await AdminInvite.deleteMany({ kind: "new", email });
    const token = newToken();
    const invite = await AdminInvite.create({ kind: "new", tokenHash: tokenHash(hasher, token), name, email, invitedBy: viewer(c).id, expiresAt: expiry() });
    sendNotice(mailer, email, NOTICES.adminInvite(setupLink(env, token), ADMIN_SETUP_HOURS));
    await tellOtherAdmins(mailer, viewer(c).id, NOTICES.adminTeamChange(`${viewer(c).name} invited ${name} (${email}) to the admin portal.`));
    await audit(c, { action: "admin.team_invite", outcome: "success", targetType: "admin_invite", targetId: String(invite._id) });
    return c.json(await team(viewer(c).id), 201);
  });

  r.delete("/invites/:id", async (c) => {
    const id = c.req.param("id");
    if (!mongoose.isValidObjectId(id)) fail(404, "not_found", "Invitation not found.");
    const removed = await AdminInvite.findOneAndDelete({ _id: id, kind: "new" }).lean();
    if (!removed) fail(404, "not_found", "Invitation not found.");
    await audit(c, { action: "admin.team_invite_cancel", outcome: "success", targetType: "admin_invite", targetId: id });
    return c.json(await team(viewer(c).id));
  });

  // A lost or stolen authenticator: the old one stops working at once, and a
  // link to set up a new one goes to the admin's own email.
  r.post("/:id/authenticator", async (c) => {
    const admin = await findAdmin(c.req.param("id"));
    notYourself(c, String(admin._id), "reset the authenticator on");
    if (admin.status === "suspended") fail(409, "invalid_state", "Give them access again first.");
    await newAuthenticator(admin, viewer(c).id, NOTICES.adminAuthenticatorReset);
    await audit(c, { action: "admin.team_authenticator_reset", outcome: "success", targetType: "admin", targetId: String(admin._id) });
    return c.json(await team(viewer(c).id));
  });

  r.post("/:id/remove", async (c) => {
    const admin = await findAdmin(c.req.param("id"));
    notYourself(c, String(admin._id), "remove access from");
    const LAST = "At least one admin has to keep access.";
    if (admin.status !== "suspended") {
      const others = await AdminUser.countDocuments({ _id: { $ne: admin._id }, status: { $ne: "suspended" } });
      if (others === 0) fail(409, "invalid_state", LAST);
    }
    await AdminUser.updateOne({ _id: admin._id }, { $set: { status: "suspended" } });
    // Checked again after the change: two admins removing each other at once both get put back.
    if (admin.status !== "suspended" && (await AdminUser.countDocuments({ status: { $ne: "suspended" } })) === 0) {
      await AdminUser.updateOne({ _id: admin._id }, { $set: { status: "active" } });
      fail(409, "invalid_state", LAST);
    }
    await revokeAllSessions(String(admin._id));
    await cancelInvitesOf(admin._id);
    await audit(c, { action: "admin.team_remove", outcome: "success", targetType: "admin", targetId: String(admin._id) });
    return c.json(await team(viewer(c).id));
  });

  r.post("/:id/restore", async (c) => {
    const admin = await findAdmin(c.req.param("id"));
    if (admin.status !== "suspended") fail(409, "invalid_state", "They already have access.");
    await AdminUser.updateOne({ _id: admin._id }, { $set: { status: "active" } });
    // They may have been removed because a device or password was lost: the old authenticator doesn't come back.
    await newAuthenticator(admin, viewer(c).id, NOTICES.adminAccessRestored);
    await audit(c, { action: "admin.team_restore", outcome: "success", targetType: "admin", targetId: String(admin._id) });
    return c.json(await team(viewer(c).id));
  });

  return r;
}

const EXPIRED = "This link has expired or was already used. Ask another admin to send a new one.";

/**
 * Setting up from an emailed link (signed out): the first step shows the new
 * authenticator secret; the second takes the first code from it, with a new
 * password (an invitation) or the admin's current one (a reset), and signs
 * them in. A link stops working after a few wrong tries.
 */
export function adminSetupRoutes(env: Env, mailer: Mailer, hasher: Hasher, box: SecretBox) {
  const r = new Hono<AppEnv>();

  r.use("*", async (c, next) => {
    const { blocked, firstRefusal } = await limiter.reserve([{ key: `adminsetup:ip:${c.get("ip")}`, max: ADMIN_SETUP_LIMITS.perIp, windowSeconds: ADMIN_SETUP_LIMITS.windowSeconds }]);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "admin.setup_open", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "Too many attempts. Please wait and try again.");
    }
    await next();
  });

  const findInvite = async (token: string) => {
    const invite = await AdminInvite.findOne({ tokenHash: tokenHash(hasher, token), expiresAt: { $gt: new Date() } })
      .select("+totpPendingEnc")
      .lean();
    if (!invite) fail(400, "invalid_input", EXPIRED);
    return invite;
  };

  r.post("/start", zValidator("json", adminSetupStartInputSchema, validationHook), async (c) => {
    const invite = await findInvite(c.req.valid("json").token);
    // A new secret every time the link is opened, so one copied by someone who
    // opened it first stops working when the admin opens it. Each open is audited.
    const secret = generateTotpSecret();
    await AdminInvite.updateOne({ _id: invite._id }, { $set: { totpPendingEnc: box.seal(secret) } });
    await audit(c, { action: "admin.setup_open", outcome: "success", targetType: "admin_invite", targetId: String(invite._id), meta: { kind: invite.kind } });
    const body: AdminSetupStartResponse = {
      kind: invite.kind as AdminSetupStartResponse["kind"],
      name: invite.name,
      email: invite.email,
      secret,
      otpauthUri: otpauthUri(secret, invite.email),
      expiresAt: invite.expiresAt.toISOString(),
    };
    return c.json(body);
  });

  r.post("/finish", zValidator("json", adminSetupFinishInputSchema, validationHook), async (c) => {
    const { token, password, code } = c.req.valid("json");
    const invite = await findInvite(token);
    if (!invite.totpPendingEnc) fail(409, "invalid_state", "Open the link again to see the code to scan.");

    const wrong = async (message: string, reason: "bad_code" | "bad_password") => {
      await audit(c, { action: "admin.setup_complete", outcome: "failure", targetType: "admin_invite", targetId: String(invite._id), meta: { kind: invite.kind, reason } });
      const after = await AdminInvite.findOneAndUpdate({ _id: invite._id }, { $inc: { failures: 1 } }, { new: true }).lean();
      if (!after || after.failures >= ADMIN_SETUP_LIMITS.failuresPerLink) {
        await AdminInvite.deleteOne({ _id: invite._id });
        fail(400, "invalid_input", "Too many wrong tries: this link doesn't work any more. Ask another admin to send a new one.");
      }
      fail(400, "invalid_input", message);
    };

    // A new admin's password has to meet the rules before anything else is checked,
    // and an invitation works only while the admin who sent it still has access.
    if (invite.kind === "new") {
      const inviter = await AdminUser.findById(invite.invitedBy).select("status").lean();
      if (!inviter || inviter.status === "suspended") {
        await AdminInvite.deleteOne({ _id: invite._id });
        fail(400, "invalid_input", EXPIRED);
      }
      const rules = newPasswordSchema.safeParse(password);
      if (!rules.success) fail(400, "invalid_input", rules.error.issues[0]?.message ?? "Choose a stronger password.");
    }
    const secret = box.open(invite.totpPendingEnc);
    const step = verifyTotp(secret, code, 0);
    if (step === null) return wrong("That code didn't match. Check the authenticator app and try the newest code.", "bad_code");

    // Claimed in one step, and only with the secret just checked: two tabs finishing
    // at once, or a newer open of the link, can't both get through.
    const claim = () => AdminInvite.findOneAndDelete({ _id: invite._id, totpPendingEnc: invite.totpPendingEnc }).lean();
    const OPENED_AGAIN = "This link was opened again somewhere else. Open it from the email once more and scan the new code.";

    let adminId: string;
    let name: string;
    if (invite.kind === "new") {
      if (await AdminUser.exists({ email: invite.email })) fail(409, "invalid_state", "That email already belongs to an admin. Sign in instead.");
      if (!(await claim())) fail(409, "invalid_state", OPENED_AGAIN);
      const admin = await AdminUser.create({
        name: invite.name,
        email: invite.email,
        password: await hashPassword(password),
        totpSecretEnc: box.seal(secret),
        totpLastStep: step,
        lastLoginAt: new Date(),
      });
      adminId = String(admin._id);
      name = admin.name;
    } else {
      const admin = await AdminUser.findById(invite.adminId).select("+password name email status").lean();
      if (!admin || admin.status === "suspended") fail(400, "invalid_input", EXPIRED);
      if (!(await verifyPassword(password, admin.password))) return wrong("That password isn't right for this account.", "bad_password");
      if (!(await claim())) fail(409, "invalid_state", OPENED_AGAIN);
      await AdminUser.updateOne({ _id: admin._id }, { $set: { totpSecretEnc: box.seal(secret), totpLastStep: step, lastLoginAt: new Date() } });
      adminId = String(admin._id);
      name = admin.name;
    }
    await audit(c, { action: "admin.setup_complete", outcome: "success", actorId: adminId, actorRole: "admin", meta: { kind: invite.kind } });
    await tellOtherAdmins(
      mailer,
      adminId,
      NOTICES.adminTeamChange(invite.kind === "new" ? `${name} finished setting up their admin account.` : `${name} set up a new authenticator for their admin account.`),
    );

    const session = await createSession({ userId: adminId, role: "admin", ip: c.get("ip"), userAgent: c.req.header("user-agent"), maxHours: env.ADMIN_SESSION_MAX_HOURS });
    setCookie(c, ADMIN_SESSION_COOKIE, session, sessionCookieOptions(env, env.ADMIN_SESSION_MAX_HOURS));
    const body: AuthResponse = { user: { id: adminId, name, email: invite.email, role: "admin" } };
    return c.json(body);
  });

  return r;
}
