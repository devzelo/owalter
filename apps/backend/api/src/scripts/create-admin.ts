/*
 * Creates an admin-portal account in the database named by MONGODB_URI.
 *
 *   MONGODB_URI=... MFA_ENCRYPTION_KEY=... \
 *     npm run admin:create -w @owalter/api -- --name "Orlando Walters" --email orlando@example.com
 *
 * - The password comes from ADMIN_PASSWORD, or a strong one is generated and
 *   printed once.
 * - Prints the authenticator secret and otpauth:// URI once. Add it to the
 *   admin's authenticator app straight away; it can't be shown again.
 * - MFA_ENCRYPTION_KEY must be the same key the API runs with.
 */
import { randomBytes } from "node:crypto";
import { parseArgs } from "node:util";
import { connectDb, disconnectDb } from "@owalter/db";
import { createAdminAccount } from "../admin/accounts.js";
import { loadEnv } from "../env.js";
import { createSecretBox } from "../lib/secret-box.js";

const { values } = parseArgs({
  options: { name: { type: "string" }, email: { type: "string" } },
});
if (!values.name || !values.email) {
  console.error('Usage: npm run admin:create -w @owalter/api -- --name "Full Name" --email you@example.com');
  process.exit(1);
}

const env = loadEnv();
if (!env.MONGODB_URI) {
  console.error("Set MONGODB_URI. (The dev API's in-memory database already has an admin; see the README.)");
  process.exit(1);
}

const generated = !process.env.ADMIN_PASSWORD;
const password = process.env.ADMIN_PASSWORD ?? randomBytes(18).toString("base64url");

await connectDb(env.MONGODB_URI);
try {
  const admin = await createAdminAccount({
    name: values.name,
    email: values.email,
    password,
    box: createSecretBox(env.MFA_ENCRYPTION_KEY),
  });
  console.log(`Created admin ${admin.email} (${admin.id})`);
  if (generated) console.log(`Password (shown once): ${password}`);
  console.log(`Authenticator secret (shown once): ${admin.secret}`);
  console.log(`otpauth URI: ${admin.otpauthUri}`);
} finally {
  await disconnectDb();
}
