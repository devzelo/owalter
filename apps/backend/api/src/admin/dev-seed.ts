import { AdminUser } from "@owalter/db";
import type { SecretBox } from "../lib/secret-box.js";
import { createAdminAccount } from "./accounts.js";

/**
 * Synthetic admin for local development only. The authenticator secret is
 * public on purpose: add it to an authenticator app once, or run
 * `npm run dev:totp -w @owalter/api` to print the current code.
 */
export const DEV_ADMIN = {
  name: "Admin Demo",
  email: "admin.demo@example.com",
  password: "Demo-Admin-2026",
  totpSecret: "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP",
} as const;

export async function seedDevAdmin(box: SecretBox) {
  if (process.env.NODE_ENV === "production") {
    throw new Error("Refusing to seed a development admin in production.");
  }
  if (await AdminUser.exists({ email: DEV_ADMIN.email })) return;
  await createAdminAccount({ ...DEV_ADMIN, box });
}
