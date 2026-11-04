import { Hono } from "hono";
import { zValidator } from "@hono/zod-validator";
import { contactInputSchema } from "@owalter/contracts";
import { ContactRequest } from "@owalter/db";
import { validationHook } from "../auth/validation.js";
import type { Env } from "../env.js";
import type { AppEnv } from "../types.js";
import { audit } from "../lib/audit.js";
import { inBackground } from "../lib/background.js";
import { fail } from "../lib/http.js";
import type { Hasher } from "../lib/identifiers.js";
import type { Mailer } from "../lib/mailer.js";
import { NOTICES, sendNotice } from "../lib/notices.js";
import * as limiter from "../lib/rate-limit.js";
import type { SecretBox } from "../lib/secret-box.js";

export const CONTACT_RULES = {
  perIpPerHour: 5,
  perEmailPerDay: 3,
  /** A person takes longer than this to fill the form in. */
  minFillMs: 3_000,
  /** Links in a message, beyond which it's almost certainly spam. */
  maxLinks: 3,
} as const;

/**
 * The website's contact form (plan §5.2). Public, so it's guarded in layers:
 * - it closes, like booking, until patient data is authorised (BAA §9.4);
 * - it's rate-limited per address and per email;
 * - a hidden field, a minimum fill time and a link count drop bots. Those
 *   get the same "sent" answer as a person, so they learn nothing.
 * What's stored is sealed; the practice is emailed a notice, never the message.
 */
export function contactRoutes(env: Env, mailer: Mailer, hasher: Hasher, dataBox: SecretBox) {
  const r = new Hono<AppEnv>();

  r.post("/", zValidator("json", contactInputSchema, validationHook), async (c) => {
    if (!env.patientDataEnabled) {
      fail(403, "patient_data_disabled", "Online messages aren't open yet. Please call or email the practice.");
    }
    const input = c.req.valid("json");
    const sender = hasher.emailHandle(input.email);

    const { blocked } = await limiter.reserve([
      { key: `contact:ip:${c.get("ip")}`, max: CONTACT_RULES.perIpPerHour, windowSeconds: 60 * 60 },
      { key: `contact:email:${sender}`, max: CONTACT_RULES.perEmailPerDay, windowSeconds: 24 * 60 * 60 },
    ]);
    if (blocked) fail(429, "rate_limited", "You've sent a few messages already. Please call the practice, or try again tomorrow.");

    const links = (input.message.match(/https?:\/\//gi) ?? []).length;
    const tooFast = input.startedAt !== undefined && Date.now() - input.startedAt < CONTACT_RULES.minFillMs;
    const spam = input.website !== "" || tooFast || links > CONTACT_RULES.maxLinks;
    if (spam) {
      await audit(c, {
        action: "contact.received",
        outcome: "denied",
        meta: { reason: input.website ? "honeypot" : tooFast ? "too_fast" : "links", sender },
      });
      return c.json({ ok: true as const });
    }

    const doc = await ContactRequest.create({
      nameEnc: dataBox.seal(input.name),
      emailEnc: dataBox.seal(input.email),
      ...(input.phone ? { phoneEnc: dataBox.seal(input.phone) } : {}),
      messageEnc: dataBox.seal(input.message),
      ...(input.area ? { areaEnc: dataBox.seal(input.area) } : {}),
    });
    await audit(c, { action: "contact.received", outcome: "success", targetType: "contact_request", targetId: String(doc._id), meta: { sender } });

    const inbox = env.PRACTICE_INBOX;
    if (inbox) inBackground("contact_notice", async () => sendNotice(mailer, inbox, NOTICES.websiteMessage()));
    else console.warn("[contact] PRACTICE_INBOX isn't set: a website message is waiting with no notice sent");

    return c.json({ ok: true as const });
  });

  return r;
}
