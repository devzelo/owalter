import { newPasswordSchema } from "@owalter/contracts";
import { AdminUser, hashPassword } from "@owalter/db";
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
