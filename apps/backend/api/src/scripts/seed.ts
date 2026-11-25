/*
 * Puts the synthetic demo accounts into a shared development database (the
 * in-memory one seeds itself on every start):
 *
 *   npm run db:seed -w @owalter/api      (reads MONGODB_URI from .env.local)
 *
 * Safe to run again: existing demo accounts are left as they are. Refuses to
 * run in production. The accounts and passwords are public on purpose.
 *
 * For a preview others can reach (docs/runbooks/preview-deploy.md): set
 * SEED_PASSWORD (12+ characters) to give every synthetic account that private
 * password instead, and the public demo admin isn't created (make a real one
 * with `npm run admin:create`). Run it with the preview API's own
 * DATA_ENCRYPTION_KEY and MFA_ENCRYPTION_KEY, so the API can read what it seals.
 */
import { connectDb, disconnectDb } from "@owalter/db";
import { DEV_ADMIN, seedDevAdmin } from "../admin/dev-seed.js";
import { SYNTHETIC_ACCOUNTS, seedDevData } from "../dev/seed.js";
import { loadEnv } from "../env.js";
import { createSecretBox } from "../lib/secret-box.js";

const env = loadEnv();
if (env.NODE_ENV === "production") {
  console.error("Refusing to put synthetic accounts into a production database.");
  process.exit(1);
}
if (!env.MONGODB_URI) {
  console.error("Set MONGODB_URI (see apps/backend/api/.env.example). The in-memory dev database seeds itself.");
  process.exit(1);
}

const password = process.env.SEED_PASSWORD;
if (password !== undefined && password.length < 12) {
  console.error("SEED_PASSWORD must be at least 12 characters.");
  process.exit(1);
}

await connectDb(env.MONGODB_URI);
try {
  await seedDevData(createSecretBox(env.DATA_ENCRYPTION_KEY), { password });
  console.log("[seed] synthetic accounts ready:");
  for (const a of Object.values(SYNTHETIC_ACCOUNTS)) console.log(`        ${a.email} / ${password ? "(your SEED_PASSWORD)" : a.password}`);
  if (password) {
    console.log("        no demo admin: create one with npm run admin:create -w @owalter/api");
  } else {
    await seedDevAdmin(createSecretBox(env.MFA_ENCRYPTION_KEY));
    console.log(`        admin portal: ${DEV_ADMIN.email} / ${DEV_ADMIN.password} (code: npm run dev:totp -w @owalter/api)`);
  }
} finally {
  await disconnectDb();
}
