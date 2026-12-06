import { Hono, type Context } from "hono";
import { zValidator } from "@hono/zod-validator";
import type { Types } from "mongoose";
import {
  BRAND,
  mfaChangeInputSchema,
  type MfaChangeInput,
  type MfaSetupResponse,
  type MfaStatusResponse,
  type OkResponse,
} from "@owalter/contracts";
import { User, verifyPassword } from "@owalter/db";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { fail } from "../lib/http.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import { notifyAccount } from "../notifications/notify.js";
import type { SecretBox } from "../lib/secret-box.js";
import { requireRole } from "./middleware.js";
import { generateTotpSecret, otpauthUri, verifyTotp } from "./totp.js";
import { validationHook } from "./validation.js";

/** Wrong password-or-code attempts allowed per account while turning two-step sign-in on or off. */
export const MFA_CHANGE_LIMITS = { failures: 10, windowSeconds: 15 * 60 } as const;

const WRONG = "That password or code isn't right. Please try again.";

/** Fields that hold a person's two-step sign-in, all cleared together when it's turned off. */
export const MFA_FIELDS = { mfaEnabledAt: 1, totpSecretEnc: 1, totpLastStep: 1, totpPendingEnc: 1 } as const;

/**
 * Uses up the code's time step, atomically: a replayed code, even one racing
 * this request, finds the step already used. False if it was.
 */
export async function claimTotpStep(userId: Types.ObjectId | string, step: number) {
  const claimed = await User.updateOne(
    { _id: userId, $or: [{ totpLastStep: { $lt: step } }, { totpLastStep: { $exists: false } }] },
    { $set: { totpLastStep: step } },
  );
  return claimed.modifiedCount === 1;
}

/**
 * Optional two-step sign-in for patients and therapists, reusing the admin
 * portal's TOTP (Development Agreement §11.1). Setting up issues a secret that does nothing
 * until a code from the app confirms it. Turning it on or off takes the
 * password and a current code, so a borrowed session can't do either, and
 * each change is emailed as a notice.
 */
export function mfaRoutes(box: SecretBox, mailer: Mailer) {
  const r = new Hono<AppEnv>();
  r.use("*", requireRole("patient", "therapist"));

  r.get("/", async (c) => {
    const user = await User.findById(c.get("user")!.id).select("mfaEnabledAt").lean();
    const body: MfaStatusResponse = { enabled: Boolean(user?.mfaEnabledAt) };
    return c.json(body);
  });

  r.post("/setup", async (c) => {
    const viewer = c.get("user")!;
    const secret = generateTotpSecret();
    const started = await User.updateOne(
      { _id: viewer.id, mfaEnabledAt: null },
      { $set: { totpPendingEnc: box.seal(secret) } },
    );
    if (started.matchedCount !== 1) fail(409, "invalid_state", "Two-step sign-in is already on.");
    await audit(c, { action: "auth.mfa_setup", outcome: "success" });
    const body: MfaSetupResponse = { secret, otpauthUri: otpauthUri(secret, viewer.email, BRAND) };
    return c.json(body);
  });

  /** Checks the password and a code against one of the stored secrets, counting failures per account. */
  const verify = async (c: Context<AppEnv>, input: MfaChangeInput, field: "totpPendingEnc" | "totpSecretEnc") => {
    const viewer = c.get("user")!;
    const tries = [{ key: `mfa:change:${viewer.id}`, max: MFA_CHANGE_LIMITS.failures, windowSeconds: MFA_CHANGE_LIMITS.windowSeconds }];
    const { blocked, firstRefusal } = await limiter.reserve(tries);
    if (blocked) {
      if (firstRefusal) await audit(c, { action: "auth.mfa_change", outcome: "denied", meta: { reason: "rate_limited" } });
      fail(429, "rate_limited", "Too many attempts. Please wait 15 minutes and try again.");
    }
    const user = await User.findById(viewer.id)
      .select("+password +totpSecretEnc +totpPendingEnc +totpLastStep mfaEnabledAt")
      .lean();
    const sealed = user?.[field];
    const passwordOk = user?.password ? await verifyPassword(input.password, user.password) : false;
    const step = passwordOk && sealed ? verifyTotp(box.open(sealed), input.code, user.totpLastStep ?? 0) : null;
    if (!user || !sealed || step === null) {
      await audit(c, { action: "auth.mfa_change", outcome: "failure", meta: { reason: passwordOk ? "bad_code" : "bad_password" } });
      fail(400, "invalid_code", WRONG);
    }
    await limiter.release(tries);
    return { user, sealed, step };
  };

  r.post("/enable", zValidator("json", mfaChangeInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const current = await User.findById(viewer.id).select("+totpPendingEnc mfaEnabledAt").lean();
    if (current?.mfaEnabledAt) fail(409, "invalid_state", "Two-step sign-in is already on.");
    if (!current?.totpPendingEnc) fail(409, "invalid_state", "Start setting up two-step sign-in first.");

    const { user, sealed, step } = await verify(c, c.req.valid("json"), "totpPendingEnc");
    const enabled = await User.updateOne(
      { _id: user._id, totpPendingEnc: sealed, mfaEnabledAt: null },
      { $set: { totpSecretEnc: sealed, totpLastStep: step, mfaEnabledAt: new Date() }, $unset: { totpPendingEnc: 1 } },
    );
    if (enabled.modifiedCount !== 1) fail(409, "invalid_state", "This changed in another window. Please reload and try again.");

    await audit(c, { action: "auth.mfa_enable", outcome: "success" });
    sendNotice(mailer, viewer.email, NOTICES.mfaTurnedOn());
    await notifyAccount(viewer.id, "account.mfa_on");
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  r.post("/disable", zValidator("json", mfaChangeInputSchema, validationHook), async (c) => {
    const viewer = c.get("user")!;
    const current = await User.findById(viewer.id).select("mfaEnabledAt").lean();
    if (!current?.mfaEnabledAt) fail(409, "invalid_state", "Two-step sign-in is already off.");

    const { user, sealed, step } = await verify(c, c.req.valid("json"), "totpSecretEnc");
    // Conditional on the code's step being unused: the same code can't turn it off twice.
    const disabled = await User.updateOne(
      {
        _id: user._id,
        totpSecretEnc: sealed,
        $or: [{ totpLastStep: { $lt: step } }, { totpLastStep: { $exists: false } }],
      },
      { $unset: MFA_FIELDS },
    );
    if (disabled.modifiedCount !== 1) fail(400, "invalid_code", WRONG);

    await audit(c, { action: "auth.mfa_disable", outcome: "success" });
    sendNotice(mailer, viewer.email, NOTICES.mfaTurnedOff());
    await notifyAccount(viewer.id, "account.mfa_off");
    const body: OkResponse = { ok: true };
    return c.json(body);
  });

  return r;
}
