import type { Env } from "../env.js";

/**
 * Transactional email. Content is notice-only: codes and "you have a new
 * message", never diagnoses, treatment or other clinical detail (BAA
 * Schedule A, Amazon SES line).
 */
export type MailMessage = { to: string; subject: string; text: string };

export type Mailer = { send(message: MailMessage): Promise<void> };

/** Development only (env validation refuses it in production): prints the email. */
export function consoleMailer(): Mailer {
  return {
    async send(m) {
      console.log(`[mail] to: ${m.to}\n[mail] subject: ${m.subject}\n${m.text.replace(/^/gm, "[mail] ")}`);
    },
  };
}

/** Amazon SES (covered by the AWS BAA, us-east-1). Credentials come from the runtime's IAM role. */
export function sesMailer(region: string, from: string): Mailer {
  let client: import("@aws-sdk/client-sesv2").SESv2Client | undefined;
  return {
    async send(m) {
      const ses = await import("@aws-sdk/client-sesv2");
      client ??= new ses.SESv2Client({ region });
      await client.send(
        new ses.SendEmailCommand({
          FromEmailAddress: from,
          Destination: { ToAddresses: [m.to] },
          Content: {
            Simple: {
              Subject: { Data: m.subject, Charset: "UTF-8" },
              Body: { Text: { Data: m.text, Charset: "UTF-8" } },
            },
          },
        }),
      );
    },
  };
}

/**
 * An SMTP account, such as a Gmail address with an app password. For a
 * preview with synthetic data only: it isn't covered by the BAA, so real
 * patients' mail goes through SES.
 */
export function smtpMailer(opts: { host: string; port: number; user: string; pass: string; from: string }): Mailer {
  let transport: import("nodemailer").Transporter | undefined;
  return {
    async send(m) {
      const nodemailer = await import("nodemailer");
      transport ??= nodemailer.createTransport({
        host: opts.host,
        port: opts.port,
        secure: opts.port === 465,
        auth: { user: opts.user, pass: opts.pass },
      });
      await transport.sendMail({ from: opts.from, to: m.to, subject: m.subject, text: m.text });
    },
  };
}

export function createMailer(env: Env): Mailer {
  if (env.MAIL_TRANSPORT === "ses" && env.MAIL_FROM) return sesMailer(env.AWS_REGION, env.MAIL_FROM);
  if (env.MAIL_TRANSPORT === "smtp" && env.MAIL_FROM && env.SMTP_USER && env.SMTP_PASS) {
    return smtpMailer({ host: env.SMTP_HOST, port: env.SMTP_PORT, user: env.SMTP_USER, pass: env.SMTP_PASS, from: env.MAIL_FROM });
  }
  return consoleMailer();
}
