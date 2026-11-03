import { newPasswordSchema } from "@owalter/contracts";
import { AdminUser, User, hashPassword } from "@owalter/db";
import type { SecretBox } from "../lib/secret-box.js";
import { generateTotpSecret, otpauthUri } from "../auth/totp.js";

/**
 * Creates an admin account with a fresh authenticator secret. There is no
 * public sign-up for admins; this runs from `npm run admin:create` (or the
 * development seed). Returns the secret once, for the authenticator app.
 */
export async function createAdminAccount(opts: {
  name: string;
  email: string;
  password: string;
  box: SecretBox;
  /** Only the development seed passes a fixed secret. */
  totpSecret?: string;
}) {
  const password = newPasswordSchema.parse(opts.password);
  const email = opts.email.trim().toLowerCase();
  const secret = opts.totpSecret ?? generateTotpSecret();
  const admin = await AdminUser.create({
    name: opts.name.trim(),
    email,
    password: await hashPassword(password),
    totpSecretEnc: opts.box.seal(secret),
    totpLastStep: 0,
  });
  return { id: String(admin._id), email, secret, otpauthUri: otpauthUri(secret, email) };
}

/**
 * Re-seals every stored authenticator secret (admins', and therapists' active
 * or half-set-up ones) still sealed with the previous key. Each write is
 * conditional on the value it read, so a secret changed meanwhile is left
 * alone, and running it twice does nothing the second time. Returns how many
 * were re-sealed.
 */
export async function resealAuthenticatorSecrets(box: SecretBox) {
  let resealed = 0;
  for await (const admin of AdminUser.find({}).select("+totpSecretEnc").lean().cursor()) {
    if (!box.needsReseal(admin.totpSecretEnc)) continue;
    const result = await AdminUser.updateOne(
      { _id: admin._id, totpSecretEnc: admin.totpSecretEnc },
      { $set: { totpSecretEnc: box.seal(box.open(admin.totpSecretEnc)) } },
    );
    resealed += result.modifiedCount;
  }
  const withSecrets = User.find({ $or: [{ totpSecretEnc: { $exists: true } }, { totpPendingEnc: { $exists: true } }] });
  for await (const user of withSecrets.select("+totpSecretEnc +totpPendingEnc").lean().cursor()) {
    for (const field of ["totpSecretEnc", "totpPendingEnc"] as const) {
      const sealed = user[field];
      if (!sealed || !box.needsReseal(sealed)) continue;
      const result = await User.updateOne({ _id: user._id, [field]: sealed }, { $set: { [field]: box.seal(box.open(sealed)) } });
      resealed += result.modifiedCount;
    }
  }
  return resealed;
}
