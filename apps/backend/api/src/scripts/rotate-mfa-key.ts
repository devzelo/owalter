/*
 * Re-seals stored authenticator secrets with a new MFA_ENCRYPTION_KEY.
 *
 *   1. Deploy the API with the new key as MFA_ENCRYPTION_KEY and the old one
 *      as MFA_ENCRYPTION_KEY_PREVIOUS. Both open; only the new one seals.
 *   2. Run this with the same two keys:
 *        MONGODB_URI=... NODE_ENV=production MFA_ENCRYPTION_KEY=... MFA_ENCRYPTION_KEY_PREVIOUS=... \
 *          npm run mfa:rotate -w @owalter/api
 *   3. Deploy again without MFA_ENCRYPTION_KEY_PREVIOUS, and destroy the old key.
 *
 * Prints counts only, never a secret. Safe to run more than once.
 */
import { connectDb, disconnectDb } from "@owalter/db";
import { resealAuthenticatorSecrets } from "../admin/accounts.js";
import { loadEnv } from "../env.js";
import { createSecretBox } from "../lib/secret-box.js";

const env = loadEnv();
if (!env.MONGODB_URI) {
  console.error("Set MONGODB_URI. (The dev API's in-memory database is rebuilt on every start; nothing to rotate.)");
  process.exit(1);
}
if (!env.MFA_ENCRYPTION_KEY_PREVIOUS) {
  console.error("Set MFA_ENCRYPTION_KEY_PREVIOUS to the key being retired.");
  process.exit(1);
}

await connectDb(env.MONGODB_URI);
try {
  const resealed = await resealAuthenticatorSecrets(
    createSecretBox(env.MFA_ENCRYPTION_KEY, env.MFA_ENCRYPTION_KEY_PREVIOUS),
  );
  console.log(`[mfa:rotate] re-sealed ${resealed} authenticator secret(s) with the new key`);
} finally {
  await disconnectDb();
}
