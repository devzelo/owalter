import type { Mailer } from "./mailer.js";

/**
 * Every email the platform sends. Notice-only by rule (BAA Schedule A): a code
 * or "sign in to see the details", never a name, reason, service or time.
 */
export const NOTICES = {
  passwordResetCode: (code: string, minutes: number) => ({
    subject: "Your Owalter password reset code",
    text: [
      `Your password reset code is ${code}.`,
      `It expires in ${minutes} minutes and can only be used once.`,
      "",
      "If you didn't ask to reset your password, you can ignore this email.",
    ].join("\n"),
  }),
  verifyEmailCode: (code: string, minutes: number) => ({
    subject: "Confirm your Owalter email",
    text: [
      `Your confirmation code is ${code}.`,
      `It expires in ${minutes} minutes and can only be used once.`,
      "",
      "If you didn't create an Owalter account, you can ignore this email.",
    ].join("\n"),
  }),
  accountExists: () => ({
    subject: "You already have an Owalter account",
    text: [
      "Someone tried to create an Owalter account with this email address, but it already has one.",
      "",
      "If that was you, sign in, or use \"Forgot Password\" if you've lost your password.",
      "If it wasn't you, you can ignore this email. Your account hasn't changed.",
    ].join("\n"),
  }),
  appointmentUpdate: () => ({
    subject: "You have an appointment update",
    text: "You have an appointment update on Owalter. Sign in to see the details.",
  }),
  therapistApproved: () => ({
    subject: "Your Owalter account is approved",
    text: "Your therapist account has been approved. Sign in to finish your schedule and start taking bookings.",
  }),
};

/**
 * Sends without waiting. A slow or failed email mustn't delay or fail the
 * request, and response time mustn't reveal whether an account exists.
 */
export function sendNotice(mailer: Mailer, to: string, notice: { subject: string; text: string }) {
  mailer
    .send({ to, ...notice })
    .catch((err: Error) => console.error(`[mail] send failed: ${err.name}`));
}
