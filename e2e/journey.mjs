// End-to-end journey against the dev stack: sign-up → booking → therapist → admin.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const LOG = process.argv[2];
const SHOTS = process.argv[3];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
const API = process.env.E2E_API ?? "http://localhost:4000";
const ADMIN_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

const step = () => Math.floor(Date.now() / 30000);
function totp(secret, at = step()) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out = [];
  for (const ch of secret) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok, detail }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });
const browserErrors = [];

async function session(width = 1280) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000); // `next dev` (CI) compiles a page on its first visit
  await page.setViewport({ width, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.on("pageerror", (e) => browserErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) browserErrors.push(m.text()); });
  return page;
}
const waitText = async (page, text, ms = 20000) => { try { await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t), { timeout: ms }, text.toLowerCase()); return true; } catch { return false; } };
const waitUrl = async (page, pred, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (pred(page.url())) return true; await sleep(120); } return false; };
const hasText = (page, text) => page.evaluate((t) => document.body.innerText.includes(t), text);
async function fill(page, sel, value) { await page.waitForSelector(sel, { timeout: 15000 }); await page.$eval(sel, (el) => { el.value = ""; }); await page.type(sel, value); }
const clickText = (page, text, scope = "button,a,label,[role=checkbox]") =>
  page.evaluate((t, s) => { const el = [...document.querySelectorAll(s)].find((b) => b.textContent.trim() === t && !b.disabled); if (!el) return false; el.click(); return true; }, text, scope);
const clickWithin = (page, cardText, label) =>
  page.evaluate((c, l) => {
    const btn = [...document.querySelectorAll("button,a")].filter((b) => b.textContent.trim() === l && !b.disabled && b.offsetParent !== null)
      .find((b) => { let p = b.parentElement; for (let i = 0; i < 8 && p; i++, p = p.parentElement) if (p.innerText.includes(c)) return true; return false; });
    if (!btn) return false; btn.click(); return true;
  }, cardText, label);
const axe = async (page, label) => {
  await sleep(350);
  await page.evaluate(AXE);
  const v = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}(${x.nodes.length}): ${x.nodes[0].html.slice(0, 90)}`));
  check(`a11y: ${label}`, v.length === 0, v.join(" | "));
};
const overflow = async (page, label) => {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`no sideways scroll at 375px: ${label}`, o <= 1, o > 1 ? `${o}px` : "");
};
// Up to 15 s: CI runners are slower than a laptop.
const mailSince = async (mark, pattern) => {
  for (let i = 0; i < 100; i++) { const m = fs.readFileSync(LOG, "utf8").slice(mark).match(pattern); if (m) return m; await sleep(150); }
  return null;
};
const logMark = () => fs.readFileSync(LOG, "utf8").length;
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

/** Chooses "Patient" on sign-up, again if the page wasn't ready for the first click (a busy dev server). */
async function choosePatient(page) {
  for (let i = 0; i < 10; i++) {
    await page.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Patient"))?.click());
    if (await page.waitForSelector('input[name="name"]', { timeout: 3000 }).then(() => true, () => false)) return;
  }
  await page.waitForSelector('input[name="name"]');
}

// ---------- 1. Patient signs up ----------
const stamp = Date.now();
const patient = await session();
const newEmail = `riley.${stamp}@example.com`;
await patient.goto(`${WEB}/signup`, { waitUntil: "networkidle2" });
await choosePatient(patient);
await axe(patient, "sign-up form");
await patient.click('button[type="submit"]');
check("sign-up: empty form shows field errors", await waitText(patient, "Enter your full name"));
await fill(patient, 'input[name="name"]', "Riley Synthetic");
await fill(patient, 'input[name="email"]', newEmail);
await fill(patient, 'input[name="phone"]', "(954) 555-0177");
await patient.select('select[name="gender"]', "undisclosed");
await fill(patient, 'input[name="password"]', "Riley-Synthetic-2026");
await fill(patient, 'input[name="confirm"]', "Riley-Synthetic-2026");
await patient.click('button[type="submit"]');
check("sign-up: terms must be ticked", await waitText(patient, "Please accept the terms"));
await patient.click('[role="checkbox"]');
let mark = logMark();
await patient.click('button[type="submit"]');
check("sign-up: goes to the code page", await waitUrl(patient, (u) => u.endsWith("/verify-email")), patient.url());
check("sign-up: email address isn't in the URL", !patient.url().includes("riley"));
await waitText(patient, "Confirm your email");
await axe(patient, "verify-email");
let mail = await mailSince(mark, /confirmation code is (\d{6})/);
check("sign-up: confirmation code emailed", Boolean(mail));
if (!mail) {
  // Nothing else can run without the code. Usually the log isn't being written as it happens.
  console.log(`\nNo email found in ${LOG}. Emails print to the API's console: start the stack with its output streaming into that file (turbo --log-order=stream).`);
  await browser.close();
  process.exit(1);
}
await fill(patient, 'input[name="code"]', mail[1] === "000000" ? "111111" : "000000");
await fill(patient, 'input[name="password"]', "Riley-Synthetic-2026");
await clickText(patient, "Confirm email");
check("sign-up: wrong code refused", await waitText(patient, "That code or password isn't right"));
await fill(patient, 'input[name="code"]', mail[1]);
await fill(patient, 'input[name="password"]', "Not-Rileys-Password-1");
await clickText(patient, "Confirm email");
await sleep(1500);
check("sign-up: right code with the wrong password refused", patient.url().endsWith("/verify-email") && (await hasText(patient, "That code or password isn't right")), patient.url());
await fill(patient, 'input[name="password"]', "Riley-Synthetic-2026");
await clickText(patient, "Confirm email");
check("sign-up: confirmed patient lands in the portal", await waitUrl(patient, (u) => u.endsWith("/patient")), patient.url());
check("dashboard greets the new patient", await waitText(patient, ", Riley"));
check("dashboard: new patient has no appointments", await waitText(patient, "No upcoming appointments"));

// A taken address gets the same answer.
const stranger = await session();
await stranger.goto(`${WEB}/signup`, { waitUntil: "networkidle2" });
await choosePatient(stranger);
await fill(stranger, 'input[name="name"]', "Someone Else");
await fill(stranger, 'input[name="email"]', newEmail);
await fill(stranger, 'input[name="phone"]', "(954) 555-0100");
await stranger.select('select[name="gender"]', "undisclosed");
await fill(stranger, 'input[name="password"]', "Attacker-Pass-2026");
await fill(stranger, 'input[name="confirm"]', "Attacker-Pass-2026");
await stranger.click('[role="checkbox"]');
mark = logMark();
await stranger.click('button[type="submit"]');
check("sign-up: a taken email looks the same to the visitor", await waitUrl(stranger, (u) => u.endsWith("/verify-email")));
check("sign-up: its owner is told instead", Boolean(await mailSince(mark, /already have an Owalters account/)));

// ---------- 2. Patient books ----------
await patient.goto(`${WEB}/patient/find-therapist`, { waitUntil: "networkidle2" });
check("book a visit: Dr. Walters and the practice's visit types", (await waitText(patient, "Dr. Orlando Walters")) && (await waitText(patient, "In-home visit")));
check("book a visit: no directory, no other therapist, no price filter", !(await hasText(patient, "Dr. Sam Rivera")) && !(await hasText(patient, "Max session fee")));
check("directory hides the therapist awaiting approval", !(await hasText(patient, "Taylor Brooks")));
check("directory shows no made-up reviews", !(await hasText(patient, "Omar H.")));
await axe(patient, "find therapist");
await patient.click('button[aria-label="Book In-home visit"]');
check("booking: real open times load", await waitText(patient, "Available times"));
await patient.waitForSelector('input[name="booking-slot"]', { timeout: 15000 });
await axe(patient, "booking dialog");
await shot(patient, "booking-dialog");
// Late in the day today may have only a time or two left: move on to the next day with three.
for (let i = 0; i < 7 && (await patient.$$('input[name="booking-slot"]')).length < 3; i++) {
  const moved = await patient.evaluate(() => {
    const days = [...document.querySelectorAll('[role="dialog"] button[aria-pressed]:not(:disabled)')];
    const next = days[days.findIndex((b) => b.getAttribute("aria-pressed") === "true") + 1];
    next?.click();
    return Boolean(next);
  });
  if (!moved) break;
  await sleep(300);
}
await patient.evaluate(() => [...document.querySelectorAll("textarea")].at(-1).focus());
await patient.keyboard.type("Synthetic knee pain when climbing stairs");
const pickedTime = await patient.evaluate(() => { const r = document.querySelectorAll('input[name="booking-slot"]')[2]; r.click(); return r.parentElement.textContent.trim(); });
await sleep(200);
await clickText(patient, "Request appointment");
check("booking: lands on appointments", await waitUrl(patient, (u) => u.endsWith("/patient/appointments")), patient.url());
check("booking: shows the new request", (await waitText(patient, "Synthetic knee pain when climbing stairs")) && (await waitText(patient, "Requested")));
check("booking: fee comes from the server", await hasText(patient, "$200"));
check("booking: shows the chosen time", await hasText(patient, pickedTime), pickedTime);
await axe(patient, "patient appointments");
await shot(patient, "patient-appointments");

// ---------- 3. Therapist answers ----------
const therapist = await session();
await therapist.goto(`${WEB}/login?portal=therapist`, { waitUntil: "networkidle2" });
await fill(therapist, 'input[name="email"]', "therapist.demo@example.com");
await fill(therapist, 'input[name="password"]', "Demo-Therapist-2026");
await therapist.click('button[type="submit"]');
await waitUrl(therapist, (u) => u.endsWith("/therapist"));
check("therapist dashboard uses real counts", await waitText(therapist, "Pending requests"));
await therapist.goto(`${WEB}/therapist/appointments`, { waitUntil: "networkidle2" });
check("therapist sees the patient's request", (await waitText(therapist, "Riley Synthetic")) && (await waitText(therapist, "Synthetic knee pain")));
await axe(therapist, "therapist appointments");
await shot(therapist, "therapist-appointments");
check("notifications: the therapist's bell counts the request", await therapist.$eval('button[aria-label^="Notifications"]', (b) => /\d+ unread/.test(b.getAttribute("aria-label"))).catch(() => false));
await clickWithin(therapist, "Riley Synthetic", "Accept");
check("therapist accepts", await waitText(therapist, "Appointment confirmed"));
await patient.reload({ waitUntil: "networkidle2" });
check("patient sees it confirmed", (await waitText(patient, "Confirmed")) && !(await hasText(patient, "Requested")));

// Notifications (plan §6.2): each side is told, in their own words, with the appointment as it is now.
await patient.goto(`${WEB}/patient/notifications`, { waitUntil: "networkidle2" });
check("notifications: the patient is told it's confirmed", (await waitText(patient, "Appointment confirmed")) && (await waitText(patient, "Dr. Orlando Walters")));
await axe(patient, "patient notifications");
await shot(patient, "patient-notifications");
await therapist.goto(`${WEB}/therapist/notifications`, { waitUntil: "networkidle2" });
check("notifications: the therapist was told of the request", await waitText(therapist, "Riley Synthetic asked for"));
await clickText(therapist, "Mark all read");
check("notifications: all marked read", await waitText(therapist, "You're all caught up"));
await patient.goto(`${WEB}/patient/appointments`, { waitUntil: "networkidle2" });
await waitText(patient, "Confirmed");

// ---------- 4. Reschedule and cancel ----------
await patient.evaluate(() => document.querySelector('button[aria-label="More actions"]').click());
await sleep(200);
await clickText(patient, "Reschedule");
await patient.waitForSelector('input[name="booking-slot"]', { timeout: 15000 });
await patient.evaluate(() => document.querySelectorAll('input[name="booking-slot"]')[0].click());
await sleep(150);
await clickText(patient, "Move appointment");
check("reschedule: moved and back to needing confirmation", (await waitText(patient, "Appointment moved")) && (await waitText(patient, "Requested")));
await patient.evaluate(() => document.querySelector('button[aria-label="More actions"]').click());
await sleep(200);
await clickText(patient, "Cancel appointment");
await waitText(patient, "Cancel this appointment?");
await axe(patient, "cancel dialog");
await clickText(patient, "Yes, cancel");
check("cancel: toast confirms", await waitText(patient, "Appointment cancelled"));
await sleep(500);
const tabClicked = await patient.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Cancelled\s*\d*$/.test(x.textContent.trim())); b?.click(); return Boolean(b); });
await sleep(400);
const cancelledList = await patient.evaluate(() => document.querySelector("main").innerText);
check("cancel: moved to the cancelled tab", tabClicked && cancelledList.includes("Synthetic knee pain when climbing stairs") && /cancelled/i.test(cancelledList));
await therapist.goto(`${WEB}/therapist/notifications`, { waitUntil: "networkidle2" });
check("notifications: the therapist is told of the move and the cancellation", (await waitText(therapist, "A patient asked to move a session")) && (await waitText(therapist, "A patient cancelled")));

// ---------- 5. Therapist edits their profile ----------
await therapist.goto(`${WEB}/therapist/profile`, { waitUntil: "networkidle2" });
check("profile: live editor loads saved data", await waitText(therapist, "Weekly hours"));
await therapist.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value === "Pinecrest to Parkland, FL"), { timeout: 15000 });
await axe(therapist, "therapist profile");
await shot(therapist, "therapist-profile");
await therapist.evaluate(() => {
  const input = [...document.querySelectorAll("input")].find((i) => i.value === "Pinecrest to Parkland, FL");
  input.focus(); input.select();
});
await therapist.keyboard.type("Hollywood, FL");
check("profile: offers the practice's visit types", (await waitText(therapist, "Visit types I offer")) && (await waitText(therapist, "In-home visit")));
await clickText(therapist, "Save changes");
check("profile: saved", await waitText(therapist, "Profile saved"));
await therapist.reload({ waitUntil: "networkidle2" });
await therapist.waitForFunction(() => [...document.querySelectorAll("input")].some((i) => i.value === "Hollywood, FL"), { timeout: 15000 }).then(() => check("profile: survives a reload", true)).catch(() => check("profile: survives a reload", false));
await patient.goto(`${WEB}/patient/find-therapist`, { waitUntil: "networkidle2" });
check("profile: change reaches the directory", await waitText(patient, "Hollywood, FL"));

// ---------- 6. A new therapist waits for approval ----------
const newDoc = await session();
const docEmail = `casey.${stamp}@example.com`;
await newDoc.goto(`${WEB}/signup`, { waitUntil: "networkidle2" });
await newDoc.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Therapist"))?.click());
await newDoc.waitForSelector('input[name="name"]');
await fill(newDoc, 'input[name="name"]', "Casey Synthetic");
await fill(newDoc, 'input[name="email"]', docEmail);
await fill(newDoc, 'input[name="phone"]', "(954) 555-0188");
await newDoc.select('select[name="gender"]', "undisclosed");
await newDoc.select('select[name="discipline"]', "Physical Therapy");
await fill(newDoc, 'input[name="registration"]', "PT-SYNTH-77");
await fill(newDoc, 'input[name="password"]', "Casey-Synthetic-2026");
await fill(newDoc, 'input[name="confirm"]', "Casey-Synthetic-2026");
await newDoc.click('[role="checkbox"]');
mark = logMark();
await newDoc.click('button[type="submit"]');
await waitUrl(newDoc, (u) => u.endsWith("/verify-email"));
mail = await mailSince(mark, /confirmation code is (\d{6})/);
await fill(newDoc, 'input[name="code"]', mail[1]);
await fill(newDoc, 'input[name="password"]', "Casey-Synthetic-2026");
await clickText(newDoc, "Confirm email");
check("new therapist lands on their profile", await waitUrl(newDoc, (u) => u.endsWith("/therapist/profile")), newDoc.url());
check("new therapist told they're awaiting approval", await waitText(newDoc, "Your account is waiting for approval"));
check("new therapist told what's missing", await waitText(newDoc, "Patients can't book you yet"));
await axe(newDoc, "pending therapist profile");

// ---------- 7. Admin ----------
const admin = await session();
await admin.goto(`${ADMIN}/`, { waitUntil: "networkidle2" });
await waitUrl(admin, (u) => u.startsWith(`${ADMIN}/login`));
await fill(admin, 'input[name="email"]', "admin.demo@example.com");
await fill(admin, 'input[name="password"]', "Demo-Admin-2026");
await fill(admin, 'input[name="code"]', totp(ADMIN_SECRET));
await admin.click('button[type="submit"]');
check("admin: signs in", await waitText(admin, "Welcome, Admin"));
check("admin: flags therapists awaiting approval", await waitText(admin, "waiting for approval"));
await axe(admin, "admin overview");
await admin.goto(`${ADMIN}/users`, { waitUntil: "networkidle2" });
check("admin users: lists accounts", (await waitText(admin, "Riley Synthetic")) && (await waitText(admin, "Casey Synthetic")));
await axe(admin, "admin users");
await shot(admin, "admin-users");
await clickWithin(admin, "Casey Synthetic", "Approve");
await waitText(admin, "Approve this account?");
await axe(admin, "admin confirm dialog");
await clickText(admin, "Approve", "[role=dialog] button, button");
await admin.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Approve").at(-1); b?.click(); });
check("admin: approves the therapist", await waitText(admin, "Account approved"));
await newDoc.reload({ waitUntil: "networkidle2" });
await sleep(800);
check("therapist: approval banner gone", !(await hasText(newDoc, "Your account is waiting for approval")));

// The new therapist turns on two-step sign-in, then signs in with it.
await newDoc.goto(`${WEB}/therapist/settings`, { waitUntil: "networkidle2" });
check("settings: live sign-in security screen", await waitText(newDoc, "Two-step sign-in is off"));
await clickText(newDoc, "Set up two-step sign-in");
check("settings: QR code drawn on the page", await newDoc.waitForSelector('svg[aria-label="QR code for your authenticator app"]', { timeout: 15000 }).then(() => true).catch(() => false));
const caseySecret = (await newDoc.$eval("p.font-mono", (el) => el.textContent)).replace(/\s/g, "");
await axe(newDoc, "two-step setup");
const enabledAt = step();
await fill(newDoc, 'input[name="code"]', totp(caseySecret, enabledAt));
await fill(newDoc, 'input[name="password"]', "Casey-Synthetic-2026");
await clickText(newDoc, "Turn on");
check("settings: two-step sign-in turned on", await waitText(newDoc, "Two-step sign-in is on"));
const casey = await session();
await casey.goto(`${WEB}/login?portal=therapist`, { waitUntil: "networkidle2" });
await fill(casey, 'input[name="email"]', docEmail);
await fill(casey, 'input[name="password"]', "Casey-Synthetic-2026");
await casey.click('button[type="submit"]');
check("login: asks for the authenticator code", await waitText(casey, "Code from your authenticator app"));
// The next step's code: the one used to turn it on can't be used again.
await fill(casey, 'input[name="code"]', totp(caseySecret, enabledAt + 1));
await casey.click('button[type="submit"]');
check("login: the code signs the therapist in", await waitUrl(casey, (u) => u.endsWith("/therapist")), casey.url());

// The admin helps someone who lost their phone, and can send a password reset.
await admin.reload({ waitUntil: "networkidle2" });
await waitText(admin, "Casey Synthetic");
await clickWithin(admin, "Casey Synthetic", "Remove authenticator");
await waitText(admin, "Remove their authenticator?");
await axe(admin, "admin remove-authenticator dialog");
await admin.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Remove authenticator").at(-1); b?.click(); });
check("admin: removes a lost authenticator", await waitText(admin, "Authenticator removed"));
await casey.goto(`${WEB}/therapist`, { waitUntil: "networkidle2" }).catch(() => undefined);
check("therapist signed out when the authenticator is removed", await waitUrl(casey, (u) => u.includes("/login")), casey.url());
mark = logMark();
await clickWithin(admin, "Casey Synthetic", "Send reset");
await waitText(admin, "Send a password reset?");
await admin.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Send reset").at(-1); b?.click(); });
check("admin: sends a password reset", (await waitText(admin, "Reset email sent")) && Boolean(await mailSince(mark, /password reset code is \d{6}/)));

const searchInput = 'input[aria-label="Search users"]';
await admin.waitForSelector(searchInput);
await admin.type(searchInput, "riley");
await waitText(admin, "Riley Synthetic");
await sleep(700);
const adminRows = await admin.evaluate(() => [...document.querySelectorAll("tbody tr")].map((r) => r.innerText.split("\n")[0]));
check("admin: search narrows the list", adminRows.length === 1 && adminRows[0] === "Riley Synthetic", JSON.stringify(adminRows));
await clickWithin(admin, "Riley Synthetic", "Suspend");
await waitText(admin, "Suspend this account?");
await admin.evaluate(() => { const b = [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Suspend").at(-1); b?.click(); });
check("admin: suspends the patient", await waitText(admin, "Account suspended"));
await patient.goto(`${WEB}/patient`, { waitUntil: "networkidle2" });
check("suspended patient is signed out at once", await waitUrl(patient, (u) => u.includes("/login")), patient.url());
await fill(patient, 'input[name="email"]', newEmail);
await fill(patient, 'input[name="password"]', "Riley-Synthetic-2026");
await patient.click('button[type="submit"]');
check("suspended patient can't sign back in", await waitText(patient, "This account can't sign in"));

// Website messages (plan §5.2): the practice is told one is waiting, and reads it only in the admin portal.
const writer = await session();
await writer.goto(`${WEB}/contact`, { waitUntil: "networkidle2" });
await fill(writer, 'input[autocomplete="name"]', "Jordan Synthetic");
await fill(writer, 'input[autocomplete="email"]', "jordan.synthetic@example.com");
await fill(writer, "textarea", "Synthetic: is there parking near the practice?");
await sleep(3200); // past the API's minimum fill time, or it's dropped as a bot
mark = logMark();
await clickText(writer, "Send message");
check("contact: a visitor's message is sent", await waitText(writer, "your message is with the practice"));
const notice = await mailSince(mark, /\[mail\] to: (.+)[\s\S]*?open Website messages/);
check("contact: the practice gets a notice with nothing from the message", Boolean(notice) && !/Jordan|parking/i.test(notice[0]), notice?.[1]);
await admin.goto(`${ADMIN}/`, { waitUntil: "networkidle2" });
check("admin: flags website messages waiting", await waitText(admin, "website message"));
await admin.goto(`${ADMIN}/messages`, { waitUntil: "networkidle2" });
check("admin messages: shows the message", await waitText(admin, "is there parking near the practice?"));
await axe(admin, "admin messages");
await shot(admin, "admin-messages");
await admin.setViewport({ width: 375, height: 812 });
await sleep(300);
check("admin messages: no sideways scroll on a phone", await admin.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
await shot(admin, "admin-messages-phone");
await admin.setViewport({ width: 1280, height: 900 });
await clickWithin(admin, "is there parking", "Mark handled");
check("admin messages: marks one handled", await waitText(admin, "Marked as handled"));
check("admin messages: it leaves the New list", !(await hasText(admin, "is there parking")));
await clickText(admin, "All");
check("admin messages: All keeps it, marked handled", (await waitText(admin, "is there parking")) && (await hasText(admin, "Handled")));

// ---------- 8. Phones ----------
const phone = await session(375);
await phone.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
await phone.goto(`${WEB}/login?portal=patient`, { waitUntil: "networkidle2" });
await fill(phone, 'input[name="email"]', "patient.demo@example.com");
await fill(phone, 'input[name="password"]', "Demo-Patient-2026");
await phone.click('button[type="submit"]');
await waitUrl(phone, (u) => u.endsWith("/patient"));
await waitText(phone, "upcoming appointment");
await overflow(phone, "patient dashboard");
await shot(phone, "phone-dashboard");
await phone.goto(`${WEB}/patient/appointments`, { waitUntil: "networkidle2" });
await waitText(phone, "Knee rehab");
await overflow(phone, "patient appointments");
await phone.goto(`${WEB}/patient/find-therapist`, { waitUntil: "networkidle2" });
await waitText(phone, "Dr. Orlando Walters");
await overflow(phone, "find therapist");
await phone.click('button[aria-label="Book In-home visit"]');
await phone.waitForSelector('input[name="booking-slot"]', { timeout: 15000 });
await overflow(phone, "booking dialog");
await shot(phone, "phone-booking");
const phoneDoc = await session(375);
await phoneDoc.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
await phoneDoc.goto(`${WEB}/login?portal=therapist`, { waitUntil: "networkidle2" });
await fill(phoneDoc, 'input[name="email"]', "therapist2.demo@example.com");
await fill(phoneDoc, 'input[name="password"]', "Demo-Therapist-2026");
await phoneDoc.click('button[type="submit"]');
await waitUrl(phoneDoc, (u) => u.endsWith("/therapist"));
await phoneDoc.goto(`${WEB}/therapist/appointments`, { waitUntil: "networkidle2" });
await waitText(phoneDoc, "Booking requests");
await overflow(phoneDoc, "therapist appointments");
await phoneDoc.goto(`${WEB}/therapist/profile`, { waitUntil: "networkidle2" });
await waitText(phoneDoc, "Weekly hours");
await overflow(phoneDoc, "therapist profile");
await shot(phoneDoc, "phone-profile");
const phoneAdmin = await session(375);
await phoneAdmin.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
await phoneAdmin.goto(`${WEB}/verify-email`, { waitUntil: "networkidle2" });
await waitText(phoneAdmin, "Confirm your email");
await overflow(phoneAdmin, "verify email");

// ---------- Booking from the website, before having an account ----------
const visitor = await session();
await visitor.goto(`${WEB}/`, { waitUntil: "networkidle2" });
check("home: booking widget offers real services", Boolean(await visitor.waitForSelector('input[name="hb-service"]', { timeout: 20000 }).catch(() => null)) && (await hasText(visitor, "In-home visit")));
await axe(visitor, "home with booking widget");
await clickText(visitor, "Back", "label");
await clickText(visitor, "See open times");
await visitor.waitForSelector('input[name="hb-slot"]', { timeout: 15000 });
check("booking widget: moves focus to the new step", await visitor.evaluate(() => document.activeElement?.textContent === "Pick a time"));
await axe(visitor, "booking widget: times");
const heroTime = await visitor.evaluate(() => { const r = document.querySelector('input[name="hb-slot"]'); r.click(); return r.parentElement.textContent.trim(); });
await sleep(150);
await clickText(visitor, "Continue");
await visitor.waitForSelector('#book input[name="email"]');
await clickText(visitor, "Continue to sign up");
check("booking widget: asks for contact details", await waitText(visitor, "Enter an email for your confirmation code"));
await axe(visitor, "booking widget: details");
const heroEmail = `jordan.${stamp}@example.com`;
await fill(visitor, '#book input[name="name"]', "Jordan Synthetic");
await fill(visitor, '#book input[name="email"]', heroEmail);
await fill(visitor, '#book input[name="phone"]', "(954) 555-0142");
await clickText(visitor, "Continue to sign up");
check("booking widget: hands over to sign-up", await waitUrl(visitor, (u) => u.endsWith("/signup")), visitor.url());
check("sign-up: shows the time picked on the website", await waitText(visitor, heroTime), heroTime);
check("sign-up: skips the role choice and fills in the details", await visitor.evaluate((e) => document.querySelector('input[name="email"]')?.value === e && document.querySelector('input[name="name"]')?.value === "Jordan Synthetic", heroEmail));
await axe(visitor, "sign-up with a booking waiting");
await visitor.select('select[name="gender"]', "undisclosed");
await fill(visitor, 'input[name="password"]', "Jordan-Synthetic-2026");
await fill(visitor, 'input[name="confirm"]', "Jordan-Synthetic-2026");
await visitor.click('[role="checkbox"]');
mark = logMark();
await visitor.click('button[type="submit"]');
await waitUrl(visitor, (u) => u.endsWith("/verify-email"));
check("sign-up: contact details leave browser storage", await visitor.evaluate(() => !(sessionStorage.getItem("owalter.bookingDraft") ?? "").includes("contact")));
mail = await mailSince(mark, /confirmation code is (\d{6})/);
await fill(visitor, 'input[name="code"]', mail?.[1] ?? "");
await fill(visitor, 'input[name="password"]', "Jordan-Synthetic-2026");
await clickText(visitor, "Confirm and book");
// The confirmation is a toast: on a slow first page load it can come and go before it's looked for, so the record decides.
const landed = await waitUrl(visitor, (u) => u.includes("/patient/appointments"));
const requested =
  (await waitText(visitor, "Appointment requested", 8000)) ||
  (await visitor.evaluate(async (api) => {
    const res = await fetch(`${api}/appointments`, { credentials: "include" });
    return res.ok && (await res.json()).appointments.some((a) => a.status === "requested");
  }, API));
check("verify: the waiting booking is requested", landed && requested, visitor.url());
check("verify: appointment has the time and where it hurts", (await waitText(visitor, heroTime)) && (await waitText(visitor, "Back Pain & Sciatica")));
check("verify: nothing left waiting in storage", await visitor.evaluate(() => sessionStorage.getItem("owalter.bookingDraft") === null));

const relevant = browserErrors.filter((e) => !/Failed to load resource/.test(e));
check("no unexpected browser errors", relevant.length === 0, [...new Set(relevant)].slice(0, 4).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
