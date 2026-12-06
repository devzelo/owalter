import type { Mailer } from "./mailer.js";
import { BRAND } from "@owalter/contracts";

/**
 * Every email the platform sends. Notice-only by rule (BAA Schedule A): a code
 * or "sign in to see the details", never a name, reason, service or time.
 */
export const NOTICES = {
  passwordResetCode: (code: string, minutes: number) => ({
    subject: `Your ${BRAND} password reset code`,
    text: [
      `Your password reset code is ${code}.`,
      `It expires in ${minutes} minutes and can only be used once.`,
      "",
      "If you didn't ask to reset your password, you can ignore this email.",
    ].join("\n"),
  }),
  verifyEmailCode: (code: string, minutes: number) => ({
    subject: `Confirm your ${BRAND} email`,
    text: [
      `Your confirmation code is ${code}.`,
      `It expires in ${minutes} minutes and can only be used once.`,
      "",
      `If you didn't create an ${BRAND} account, you can ignore this email.`,
    ].join("\n"),
  }),
  accountExists: () => ({
    subject: `You already have an ${BRAND} account`,
    text: [
      `Someone tried to create an ${BRAND} account with this email address, but it already has one.`,
      "",
      "If that was you, sign in, or use \"Forgot Password\" if you've lost your password.",
      "If it wasn't you, you can ignore this email. Your account hasn't changed.",
    ].join("\n"),
  }),
  adminInvite: (link: string, hours: number) => ({
    subject: `You're invited to the ${BRAND} admin portal`,
    text: [
      `You've been invited to help run the ${BRAND} admin portal.`,
      "",
      `Set up your sign-in here: ${link}`,
      `The link works for ${hours} hours and only once. You'll choose a password and set up an authenticator app.`,
      "",
      "If you weren't expecting this, you can ignore this email.",
    ].join("\n"),
  }),
  adminAuthenticatorReset: (link: string, hours: number) => ({
    subject: `Set up your ${BRAND} authenticator again`,
    text: [
      `Another admin reset the authenticator on your ${BRAND} admin account. Until you set up a new one, you can't sign in.`,
      "",
      `Set it up here: ${link}`,
      `The link works for ${hours} hours and only once. You'll need your password.`,
      "",
      "If you didn't ask for this, tell another admin straight away.",
    ].join("\n"),
  }),
  adminAccessRestored: (link: string, hours: number) => ({
    subject: `Your ${BRAND} admin access is back`,
    text: [
      `Another admin gave you access to the ${BRAND} admin portal again. Before you can sign in, set up a new authenticator: your old one doesn't work any more.`,
      "",
      `Set it up here: ${link}`,
      `The link works for ${hours} hours and only once. You'll need your password.`,
      "",
      "If you weren't expecting this, tell another admin straight away.",
    ].join("\n"),
  }),
  /** To the other admins when someone is invited or finishes setting up: who can sign in has changed. */
  adminTeamChange: (what: string) => ({
    subject: `A change to who can sign in to the ${BRAND} admin portal`,
    text: [what, "", "You can see everyone with access under Team in the admin portal. If this wasn't expected, look into it straight away."].join("\n"),
  }),
  adminPasswordChanged: () => ({
    subject: `Your ${BRAND} admin password was changed`,
    text: [
      `The password for your ${BRAND} admin account was just changed, and every other browser signed in to it was signed out.`,
      "",
      "If you didn't do this, ask another admin to remove your access straight away.",
    ].join("\n"),
  }),
  websiteMessage: () => ({
    subject: `New message from the ${BRAND} website`,
    text: [
      `Someone sent a message through the contact form on the ${BRAND} website.`,
      "",
      "Sign in to the admin portal and open Website messages to read it and reply.",
    ].join("\n"),
  }),
  appointmentUpdate: () => ({
    subject: "You have an appointment update",
    text: `You have an appointment update on ${BRAND}. Sign in to see the details.`,
  }),
  newMessage: () => ({
    subject: "You have a new message",
    text: `You have a new message on ${BRAND}. Sign in to read it.`,
  }),
  mfaTurnedOn: () => ({
    subject: `Two-step sign-in is on for your ${BRAND} account`,
    text: [
      `Two-step sign-in was just turned on for your ${BRAND} account. From now on, signing in asks for a code from your authenticator app.`,
      "",
      "If you didn't do this, contact the practice straight away.",
    ].join("\n"),
  }),
  mfaTurnedOff: () => ({
    subject: `Two-step sign-in is off for your ${BRAND} account`,
    text: [
      `Two-step sign-in was just turned off for your ${BRAND} account.`,
      "",
      "If you didn't do this, reset your password and contact the practice straight away.",
    ].join("\n"),
  }),
  mfaRemovedByPractice: () => ({
    subject: `Your ${BRAND} authenticator was removed`,
    text: [
      `The practice removed the authenticator from your ${BRAND} account, as you asked. You were signed out everywhere.`,
      "Sign in with your password, then set up two-step sign-in again in Settings.",
      "",
      "If you didn't ask for this, contact the practice straight away.",
    ].join("\n"),
  }),
  emailChangeCode: (code: string, minutes: number) => ({
    subject: `Confirm your new ${BRAND} email`,
    text: [
      `Your code: ${code}`,
      "",
      `Enter it in ${BRAND} to sign in with this address from now on. It works for ${minutes} minutes.`,
      "",
      "If you didn't ask for this, you can ignore this email: nothing changes without the code.",
    ].join("\n"),
  }),
  /** To the new address when it already has an account: nothing changes, and the requester can't tell. */
  emailChangeInUse: () => ({
    subject: `This address already has an ${BRAND} account`,
    text: [
      `Someone asked to move an ${BRAND} account to this email address, but it already has an ${BRAND} account, so nothing has changed.`,
      "",
      "If that was you, sign in with this address instead. If it wasn't, you can ignore this email.",
    ].join("\n"),
  }),
  emailChanged: () => ({
    subject: `Your ${BRAND} sign-in email was changed`,
    text: [
      `The email address you sign in to ${BRAND} with was just changed, and any other browser signed in to your account was signed out. Emails now go to the new address.`,
      "",
      "If you didn't do this, contact the practice straight away.",
    ].join("\n"),
  }),
  passwordChanged: () => ({
    subject: `Your ${BRAND} password was changed`,
    text: [
      `The password for your ${BRAND} account was just changed. Any other browser signed in to it was signed out.`,
      "",
      "If you didn't do this, reset your password with \"Forgot Password\" and contact the practice straight away.",
    ].join("\n"),
  }),
  therapistApproved: () => ({
    subject: `Your ${BRAND} account is approved`,
    text: "Your therapist account has been approved. Sign in to finish your schedule and start taking bookings.",
  }),
};

/**
 * Whether to send someone "You have an appointment update" (plan §6.1). On
 * unless they turned it off; load `notificationPrefs` with their email.
 */
export const wantsAppointmentEmails = (user: { notificationPrefs?: { appointmentEmails?: boolean | null } | null }) =>
  user.notificationPrefs?.appointmentEmails !== false;

/** The same for "You have a new message" (plan §6.4). */
export const wantsMessageEmails = (user: { notificationPrefs?: { messageEmails?: boolean | null } | null }) =>
  user.notificationPrefs?.messageEmails !== false;

/**
 * Sends without waiting. A slow or failed email mustn't delay or fail the
 * request, and response time mustn't reveal whether an account exists.
 */
export function sendNotice(mailer: Mailer, to: string, notice: { subject: string; text: string }) {
  mailer
    .send({ to, ...notice })
    .catch((err: Error) => console.error(`[mail] send failed: ${err.name}`));
}
