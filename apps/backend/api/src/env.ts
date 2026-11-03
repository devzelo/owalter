import { z } from "zod";

const csv = (value: string) =>
  value
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

/** Public, dev-only key for encrypting TOTP secrets. Refused in production. */
export const DEV_MFA_ENCRYPTION_KEY = "b3dhbHRlci1kZXYtb25seS1tZmEta2V5LTMyYnl0ZXM=";

const envSchema = z
  .object({
    NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
    PORT: z.coerce.number().int().positive().default(4000),
    /** Unset in development → an in-memory MongoDB seeded with synthetic data. */
    MONGODB_URI: z.string().min(1).optional(),
    /** Browser origins allowed to call the API with credentials. */
    WEB_ORIGINS: z.string().default("http://localhost:3000,http://localhost:3001").transform(csv),
    /** Idle timeout (BAA §8.2 "reasonable automatic session timeouts"). */
    SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(120).default(30),
    /** Absolute session lifetime, regardless of activity. */
    SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(24).default(12),
    /** Admin sessions are shorter: they can reach every account. */
    ADMIN_SESSION_IDLE_MINUTES: z.coerce.number().int().min(5).max(60).default(15),
    ADMIN_SESSION_MAX_HOURS: z.coerce.number().int().min(1).max(12).default(8),
    /** Set to the parent domain in production so web and admin share the cookie. */
    COOKIE_DOMAIN: z.string().min(1).optional(),
    /** "true" behind Cloud Run / a load balancer: client IP is the last X-Forwarded-For hop. */
    TRUST_PROXY: z.string().default("false").transform((v) => v === "true"),
    /** 32 random bytes, base64. Encrypts admin TOTP secrets at rest (AES-256-GCM). */
    MFA_ENCRYPTION_KEY: z.string().default(DEV_MFA_ENCRYPTION_KEY),
    /** `console` prints mail to the terminal (development only); `ses` sends via Amazon SES. */
    MAIL_TRANSPORT: z.enum(["console", "ses"]).default("console"),
    MAIL_FROM: z.string().min(3).optional(),
    /** SES region. Schedule A pins AWS to us-east-1. */
    AWS_REGION: z.string().default("us-east-1"),
  })
  .refine((e) => e.NODE_ENV !== "production" || Boolean(e.MONGODB_URI), {
    message: "MONGODB_URI is required in production",
    path: ["MONGODB_URI"],
  })
  .refine((e) => Buffer.from(e.MFA_ENCRYPTION_KEY, "base64").length === 32, {
    message: "MFA_ENCRYPTION_KEY must be 32 bytes, base64-encoded",
    path: ["MFA_ENCRYPTION_KEY"],
  })
  .refine((e) => e.NODE_ENV !== "production" || e.MFA_ENCRYPTION_KEY !== DEV_MFA_ENCRYPTION_KEY, {
    message: "Set a real MFA_ENCRYPTION_KEY in production (the default is public)",
    path: ["MFA_ENCRYPTION_KEY"],
  })
  .refine((e) => e.NODE_ENV !== "production" || (e.MAIL_TRANSPORT === "ses" && Boolean(e.MAIL_FROM)), {
    message: "Production mail must use MAIL_TRANSPORT=ses with MAIL_FROM set",
    path: ["MAIL_TRANSPORT"],
  });

export type Env = z.infer<typeof envSchema>;

export function loadEnv(source: Record<string, string | undefined> = process.env): Env {
  const parsed = envSchema.safeParse(source);
  if (!parsed.success) {
    throw new Error(`Invalid API environment:\n${z.prettifyError(parsed.error)}`);
  }
  return parsed.data;
}
