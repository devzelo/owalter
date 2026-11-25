import { z } from "zod";

const csv = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Public, dev-only key for encrypting TOTP secrets. Refused in production. */
export const DEV_MFA_ENCRYPTION_KEY = "b3dhbHRlci1kZXYtb25seS1tZmEta2V5LTMyYnl0ZXM=";

/** Public, dev-only key for the HMACs of codes and email handles. Refused in production. */
export const DEV_HMAC_KEY = "b3dhbHRlci1kZXYtb25seS1obWFjLWtleS0zMmJ5dGU=";

/** Public, dev-only key for sealing patients' free text. Refused in production. */
export const DEV_DATA_ENCRYPTION_KEY = "b3dhbHRlci1kZXYtb25seS1kYXRhLWtleS0zMmJ5dGU=";

/** Where website-message notices go in development: a synthetic address, logged, never mailed. */
export const DEV_PRACTICE_INBOX = "practice.inbox@example.com";

/**
 * Public, dev-only secret the API and the website share for on-demand page
 * refreshes (apps/frontend/web/.env.development has the same value). Refused
 * in production, by both.
 */
export const DEV_REVALIDATE_SECRET = "owalter-dev-only-revalidate-secret-not-for-production";

const isBase64Key = (value: string) => Buffer.from(value, "base64").length === 32;

/**
 * TLS on, and certificates checked. `mongodb+srv://` turns TLS on by default,
 * but a query option can still turn it off or skip the checks.
 */
function usesVerifiedTls(uri: string) {
  const options = new URLSearchParams(uri.split("?")[1] ?? "");
  const option = (name: string) => {
    for (const [key, value] of options) if (key.toLowerCase() === name.toLowerCase()) return value.toLowerCase();
    return undefined;
  };
  if (option("tls") === "false" || option("ssl") === "false") return false;
  for (const name of ["tlsInsecure", "tlsAllowInvalidCertificates", "tlsAllowInvalidHostnames"]) {
    if (option(name) === "true") return false;
  }
  return uri.startsWith("mongodb+srv://") || option("tls") === "true" || option("ssl") === "true";
}

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    /** Unset in development → an in-memory MongoDB seeded with synthetic data. */
    MONGODB_URI: z.string().min(1).optional(),
    /** The migration user, for `npm run db:migrate` only: it may build indexes, the API's user may not. */
    MONGODB_MIGRATE_URI: z.string().min(1).optional(),
    /** Origins allowed to call the patient and therapist routes with credentials. */
    WEB_ORIGINS: z.string().default("http://localhost:3000").transform(csv),
    /** Origins allowed to call the admin routes. Kept apart, so a flaw on the public site can't drive admin calls. */
    ADMIN_ORIGINS: z.string().default("http://localhost:3001").transform(csv),
    /** Idle timeout (BAA §8.2 "reasonable automatic session timeouts"). */
    SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    /** Absolute session lifetime, regardless of activity. */
    SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(24).default(12),
    /** Admin sessions are shorter: they can reach every account. */
    ADMIN_SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
    ADMIN_SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(12).default(8),
    /**
     * How many proxies in front of the API append to X-Forwarded-For. The
     * client IP is that many hops from the right; anything further left is
     * client-supplied. Cloud Run on its own URL is 1. Required in production.
     */
    TRUST_PROXY_HOPS: z.coerce.number().int().min(0).max(5).optional(),
    /** 32 random bytes, base64. Encrypts TOTP secrets at rest (AES-256-GCM). */
    MFA_ENCRYPTION_KEY: z.string().default(DEV_MFA_ENCRYPTION_KEY),
    /** The key being rotated out: secrets sealed with it still open while `npm run mfa:rotate` re-seals them. */
    MFA_ENCRYPTION_KEY_PREVIOUS: z.string().optional(),
    /**
     * 32 random bytes, base64. Keys the hashes of emailed codes and of the
     * email handles in rate limits and audit rows, so a database copy can't
     * reverse them. Separate from MFA_ENCRYPTION_KEY, so rotating that one
     * doesn't change every handle in the audit log.
     */
    HMAC_KEY: z.string().default(DEV_HMAC_KEY),
    /**
     * 32 random bytes, base64. Seals what patients write in free text (the
     * reason for an appointment) with AES-256-GCM, so a database copy alone
     * doesn't reveal it. Separate from the other keys.
     */
    DATA_ENCRYPTION_KEY: z.string().default(DEV_DATA_ENCRYPTION_KEY),
    /**
     * `console` prints mail to the terminal (development only); `ses` sends via
     * Amazon SES (production, under the BAA); `smtp` sends through an SMTP
     * account, such as a Gmail address with an app password, for a preview
     * with synthetic data only.
     */
    MAIL_TRANSPORT: z.enum(["console", "ses", "smtp"]).default("console"),
    MAIL_FROM: z.string().min(3).optional(),
    SMTP_HOST: z.string().min(1).default("smtp.gmail.com"),
    SMTP_PORT: z.coerce.number().int().positive().default(465),
    SMTP_USER: z.string().min(1).optional(),
    SMTP_PASS: z.string().min(1).optional(),
    /**
     * A preview with no email service: production accepts MAIL_TRANSPORT=console,
     * so emails (sign-up and reset codes, invitations, notices) only go to the
     * server log. Synthetic data only; never on a real launch.
     */
    PREVIEW_NO_EMAIL: z.enum(["true", "false"]).optional(),
    /**
     * Where "a website message is waiting" notices go (plan §5.2): the
     * practice's inbox. Notice only; the message itself stays in the admin portal.
     */
    PRACTICE_INBOX: z.string().email().optional(),
    /**
     * The website's on-demand revalidation endpoint (plan §7.3), e.g.
     * https://www.orlandowalters.com/api/revalidate, and the secret it shares
     * with it. Both or neither: without them published changes still reach
     * the site within its refresh window, only not at once.
     */
    WEB_REVALIDATE_URL: z.url().optional(),
    REVALIDATE_SECRET: z.string().min(32, "Use at least 32 characters").optional(),
    /** SES region. Schedule A pins AWS to us-east-1. */
    AWS_REGION: z.string().default("us-east-1"),
    /**
     * Patient-data functions (sign-up and booking). Off in production until the
     * client authorizes them in writing (BAA §9.4); on elsewhere, with synthetic data.
     */
    PATIENT_DATA_ENABLED: z.enum(["true", "false"]).optional(),
    /**
     * What happens to a deleted patient's appointment history: `anonymise`
     * keeps the rows with nothing that identifies them, `delete` removes them.
     * The client's retention rule decides; until it's set in production,
     * accounts can't be deleted. (Other patients' records are never removed
     * when a therapist's account is deleted: the therapist is anonymised.)
     */
    DELETED_ACCOUNT_APPOINTMENTS: z.enum(["anonymise", "delete"]).optional(),
  })
  .refine((e) => e.NODE_ENV !== "production" || Boolean(e.MONGODB_URI), {
    message: "MONGODB_URI is required in production",
    path: ["MONGODB_URI"],
  })
  .refine((e) => e.NODE_ENV !== "production" || usesVerifiedTls(e.MONGODB_URI ?? ""), {
    message:
      "Production MONGODB_URI must use TLS with certificate checks (mongodb+srv:// or tls=true, and no tls=false, tlsInsecure or tlsAllowInvalid* options)",
    path: ["MONGODB_URI"],
  })
  .refine((e) => e.NODE_ENV !== "production" || !e.MONGODB_MIGRATE_URI || usesVerifiedTls(e.MONGODB_MIGRATE_URI), {
    message: "Production MONGODB_MIGRATE_URI must use TLS with certificate checks, like MONGODB_URI",
    path: ["MONGODB_MIGRATE_URI"],
  })
  .refine((e) => isBase64Key(e.MFA_ENCRYPTION_KEY), {
    message: "MFA_ENCRYPTION_KEY must be 32 bytes, base64-encoded",
    path: ["MFA_ENCRYPTION_KEY"],
  })
  .refine((e) => !e.MFA_ENCRYPTION_KEY_PREVIOUS || isBase64Key(e.MFA_ENCRYPTION_KEY_PREVIOUS), {
    message: "MFA_ENCRYPTION_KEY_PREVIOUS must be 32 bytes, base64-encoded",
    path: ["MFA_ENCRYPTION_KEY_PREVIOUS"],
  })
  .refine((e) => e.NODE_ENV !== "production" || e.MFA_ENCRYPTION_KEY !== DEV_MFA_ENCRYPTION_KEY, {
    message: "Set a real MFA_ENCRYPTION_KEY in production (the default is public)",
    path: ["MFA_ENCRYPTION_KEY"],
  })
  .refine((e) => isBase64Key(e.HMAC_KEY), {
    message: "HMAC_KEY must be 32 bytes, base64-encoded",
    path: ["HMAC_KEY"],
  })
  .refine((e) => e.NODE_ENV !== "production" || (e.HMAC_KEY !== DEV_HMAC_KEY && e.HMAC_KEY !== e.MFA_ENCRYPTION_KEY), {
    message: "Set a real HMAC_KEY in production, different from MFA_ENCRYPTION_KEY (the default is public)",
    path: ["HMAC_KEY"],
  })
  .refine((e) => isBase64Key(e.DATA_ENCRYPTION_KEY), {
    message: "DATA_ENCRYPTION_KEY must be 32 bytes, base64-encoded",
    path: ["DATA_ENCRYPTION_KEY"],
  })
  .refine(
    (e) =>
      e.NODE_ENV !== "production" ||
      (e.DATA_ENCRYPTION_KEY !== DEV_DATA_ENCRYPTION_KEY &&
        e.DATA_ENCRYPTION_KEY !== e.MFA_ENCRYPTION_KEY &&
        e.DATA_ENCRYPTION_KEY !== e.HMAC_KEY),
    {
      message: "Set a real DATA_ENCRYPTION_KEY in production, different from the other keys (the default is public)",
      path: ["DATA_ENCRYPTION_KEY"],
    },
  )
  .refine(
    (e) =>
      e.NODE_ENV !== "production" ||
      (e.MAIL_TRANSPORT === "ses" && Boolean(e.MAIL_FROM)) ||
      (e.MAIL_TRANSPORT === "smtp" && Boolean(e.MAIL_FROM && e.SMTP_USER && e.SMTP_PASS)) ||
      (e.MAIL_TRANSPORT === "console" && e.PREVIEW_NO_EMAIL === "true"),
    {
      message:
        "Production mail needs MAIL_TRANSPORT=ses with MAIL_FROM, or (a synthetic-data preview) smtp with MAIL_FROM, SMTP_USER and SMTP_PASS, or console with PREVIEW_NO_EMAIL=true",
      path: ["MAIL_TRANSPORT"],
    },
  )
  .refine((e) => e.NODE_ENV !== "production" || e.PATIENT_DATA_ENABLED !== "true" || Boolean(e.PRACTICE_INBOX), {
    message: "Set PRACTICE_INBOX in production once patient data is on, or website messages arrive with no one told",
    path: ["PRACTICE_INBOX"],
  })
  .refine((e) => Boolean(e.WEB_REVALIDATE_URL) === Boolean(e.REVALIDATE_SECRET), {
    message: "Set WEB_REVALIDATE_URL and REVALIDATE_SECRET together, or neither",
    path: ["REVALIDATE_SECRET"],
  })
  .refine((e) => e.NODE_ENV !== "production" || e.REVALIDATE_SECRET !== DEV_REVALIDATE_SECRET, {
    message: "Set a real REVALIDATE_SECRET in production (the development one is public)",
    path: ["REVALIDATE_SECRET"],
  })
  .refine((e) => e.NODE_ENV !== "production" || e.TRUST_PROXY_HOPS !== undefined, {
    message: "Set TRUST_PROXY_HOPS in production (1 for Cloud Run on its own URL)",
    path: ["TRUST_PROXY_HOPS"],
  })
  .transform(({ PATIENT_DATA_ENABLED, TRUST_PROXY_HOPS, DELETED_ACCOUNT_APPOINTMENTS, ...e }) => ({
    ...e,
    // On a developer's machine (and CI) a synthetic inbox, so the "a website
    // message is waiting" notice shows in the dev log. Production must name
    // the practice's own (checked above); tests say which they want.
    PRACTICE_INBOX: e.PRACTICE_INBOX ?? (e.NODE_ENV === "development" ? DEV_PRACTICE_INBOX : undefined),
    // Development refreshes the local website the moment an article changes,
    // as production will; production sets its own pair (or neither).
    ...(e.NODE_ENV === "development" && !e.WEB_REVALIDATE_URL
      ? { WEB_REVALIDATE_URL: `${e.WEB_ORIGINS[0] ?? "http://localhost:3000"}/api/revalidate`, REVALIDATE_SECRET: DEV_REVALIDATE_SECRET }
      : {}),
    TRUST_PROXY_HOPS: TRUST_PROXY_HOPS ?? 0,
    patientDataEnabled: PATIENT_DATA_ENABLED ? PATIENT_DATA_ENABLED === "true" : e.NODE_ENV !== "production",
    /** Null in production until the client's retention rule is set: deletion stays closed. */
    deletedAccountAppointments:
      DELETED_ACCOUNT_APPOINTMENTS ?? (e.NODE_ENV === "production" ? null : ("anonymise" as const)),
  }));

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  // Development defaults are only safe on a developer's machine. A cloud
  // runtime or a real database must say explicitly that it's production, so a
  // forgotten variable can't quietly turn off every production safeguard.
  const declared = source.NODE_ENV;
  if (source.K_SERVICE && declared !== "production") {
    throw new Error("Invalid API environment:\n✖ Running on Cloud Run (K_SERVICE is set) requires NODE_ENV=production");
  }
  if (source.MONGODB_URI && !declared) {
    throw new Error("Invalid API environment:\n✖ MONGODB_URI is set but NODE_ENV isn't: set NODE_ENV explicitly");
  }
  if ("TRUST_PROXY" in source) {
    throw new Error("Invalid API environment:\n✖ TRUST_PROXY was replaced by TRUST_PROXY_HOPS (a number)");
  }
  if ("COOKIE_DOMAIN" in source) {
    throw new Error("Invalid API environment:\n✖ COOKIE_DOMAIN was removed: session cookies stay on the API host");
  }

  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid API environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
