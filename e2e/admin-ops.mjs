// The admin team and the appointment overview (plan §7.4, §7.5): invite an admin by email, who sets
// up a password and an authenticator from the link; reset an authenticator; remove and give back
// access; see every appointment and cancel one for the practice. Reads emailed links from the API log.
//   node admin-ops.mjs <api log> shots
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

function totp(secret, at = Math.floor(Date.now() / 30000)) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out = [];
  for (const ch of secret) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}

const results = [];
const check = (name, ok, detail = "") => { results.push(ok); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });
const browserErrors = [];

async function session(width = 1280) {
  const page = await (await browser.createBrowserContext()).newPage();
  page.setDefaultNavigationTimeout(90_000); // `next dev` (CI) compiles a page on its first visit
  await page.setViewport({ width, height: 900, isMobile: width < 600, hasTouch: width < 600 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  page.on("pageerror", (e) => browserErrors.push(e.message));
  page.on("console", (m) => { if (m.type() === "error" && !/status of 4\d\d/.test(m.text())) browserErrors.push(m.text()); });
  return page;
}
const waitText = async (page, text, ms = 20000) => { try { await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t), { timeout: ms }, text.toLowerCase()); return true; } catch { return false; } };
async function fill(page, sel, value) {
  await page.waitForSelector(sel, { timeout: 15000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  if (value) await page.type(sel, value);
}
const clickText = (page, text) =>
  page.evaluate((t) => { const el = [...document.querySelectorAll("button,a")].find((b) => b.textContent.trim() === t && !b.disabled && b.offsetParent !== null); if (!el) return false; el.click(); return true; }, text);
/** Confirms in the open dialog: its button can share its words with the action that opened it. */
const clickInDialog = (page, text) =>
  page.evaluate((t) => { const el = [...document.querySelectorAll('[role="dialog"] button')].find((b) => b.textContent.trim() === t && !b.disabled); if (!el) return false; el.click(); return true; }, text);
const clickLabel = (page, label) =>
  page.evaluate((l) => { const el = [...document.querySelectorAll("a[aria-label],button[aria-label]")].find((b) => b.getAttribute("aria-label") === l); if (!el) return false; el.click(); return true; }, label);
const axe = async (page, label) => {
  await sleep(350);
  await page.evaluate(AXE); // injects axe-core into the page under test, as the other suites do
  const v = await page.evaluate(async () => (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((x) => `${x.id}(${x.nodes.length}): ${x.nodes[0].html.slice(0, 90)}`));
  check(`a11y: ${label}`, v.length === 0, v.join(" | "));
};
const overflow = async (page, label) => {
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`no sideways scroll at 375px: ${label}`, o <= 1, o > 1 ? `${o}px` : "");
};
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

/** The emailed link's token for this address, from mail logged after `mark`. */
const logMark = () => fs.readFileSync(LOG, "utf8").length;
async function linkSince(mark, email) {
  const pattern = new RegExp(`\\[mail\\] to: ${email.replace(/[.+]/g, "\\$&")}[\\s\\S]*?/setup#token=([A-Za-z0-9_-]+)`);
  for (let i = 0; i < 100; i++) {
    const m = fs.readFileSync(LOG, "utf8").slice(mark).match(pattern);
    if (m) return m[1];
    await sleep(150);
  }
  return null;
}

/** A code works once per 30-second step, per authenticator: never resend one this run already used. */
const usedStep = new Map();
async function nextStep(secret) {
  while (Math.floor(Date.now() / 30000) <= (usedStep.get(secret) ?? -1)) await sleep(500);
  const step = Math.floor(Date.now() / 30000);
  usedStep.set(secret, step);
  return step;
}
async function adminSignIn(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    await page.goto(`${ADMIN}/login`, { waitUntil: "networkidle2" });
    await fill(page, 'input[name="email"]', "admin.demo@example.com");
    await fill(page, 'input[name="password"]', "Demo-Admin-2026");
    await fill(page, 'input[name="code"]', totp(ADMIN_SECRET, await nextStep(ADMIN_SECRET)));
    await page.click('button[type="submit"]');
    if (await waitText(page, "Welcome,", 10000)) return true;
  }
  return false;
}

/** Fills in setup from a link; returns the authenticator key it showed. `spend`: false when the page itself will refuse it. */
async function setUpFrom(page, token, password, spend = true) {
  await page.goto(`${ADMIN}/setup#token=${token}`, { waitUntil: "networkidle2" });
  await page.waitForSelector('[data-testid="setup-key"]', { timeout: 15000 });
  const key = (await page.$eval('[data-testid="setup-key"]', (el) => el.textContent)).replace(/\s/g, "");
  await fill(page, 'input[name="password"]', password);
  await fill(page, 'input[name="code"]', spend ? totp(key, await nextStep(key)) : totp(key));
  return key;
}

const stamp = Date.now();
const NEW = { name: `Synthetic Admin ${stamp}`, email: `synthetic.admin.${stamp}@example.com`, password: `Synthetic-Admin-${stamp}` };

// ---------- An appointment to look at, booked by the demo patient ----------
const patient = await session();
await patient.goto(`${WEB}/login?portal=patient`, { waitUntil: "networkidle2" });
await fill(patient, 'input[name="email"]', "patient.demo@example.com");
await fill(patient, 'input[name="password"]', "Demo-Patient-2026");
await patient.click('button[type="submit"]');
await patient.waitForFunction(() => location.pathname.endsWith("/patient"), { timeout: 20000 }).catch(() => {});
const booked = await patient.evaluate(async (api) => {
  const get = async (path) => (await fetch(`${api}${path}`, { credentials: "include" })).json();
  const { therapists } = await get("/therapists");
  for (const t of therapists) {
    const service = t.services.find((s) => s.active);
    if (!service) continue;
    const from = new Date(Date.now() + 2 * 86_400_000).toISOString().slice(0, 10);
    const { days } = await get(`/therapists/${t.id}/slots?serviceId=${service.id}&from=${from}&days=14`);
    const startsAt = days.flatMap((d) => d.slots)[0];
    if (!startsAt) continue;
    const res = await fetch(`${api}/appointments`, {
      method: "POST",
      credentials: "include",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ therapistId: t.id, serviceId: service.id, startsAt, reason: "Synthetic: for the admin overview check" }),
    });
    if (res.ok) return { id: (await res.json()).appointment.id, startsAt, therapist: t.name };
  }
  return null;
}, API);
check("patient: books an appointment to look at", Boolean(booked), booked ? `${booked.therapist} ${booked.startsAt}` : "no open time");

// ---------- Appointments ----------
const admin = await session();
check("admin signs in", await adminSignIn(admin));
await admin.goto(`${ADMIN}/appointments`, { waitUntil: "networkidle2" });
await admin.select('select[name="length"]', "28");
check("appointments: the next four weeks, by day", await admin.waitForFunction((id) => Boolean(document.querySelector(`li[data-id="${id}"]`)), { timeout: 20000 }, booked?.id ?? "none").then(() => true, () => false));
check("appointments: no reason a patient gave is shown", !(await admin.evaluate(() => document.body.innerText.includes("Synthetic: for the admin overview check"))));
check("appointments: under Appointments in the menu", await admin.evaluate(() => document.querySelector('nav[aria-label="Admin"] a[aria-current="page"]')?.textContent === "Appointments"));
await axe(admin, "appointments");
await shot(admin, "admin-appointments");
await admin.select('select[name="therapist"]', await admin.evaluate((name) => [...document.querySelectorAll('select[name="therapist"] option')].find((o) => o.textContent === name)?.value ?? "", booked?.therapist ?? ""));
check(
  "appointments: one therapist's only",
  await admin.evaluate((name) => [...document.querySelectorAll("main li[data-id]")].every((li) => li.textContent.includes(name)), booked?.therapist ?? ""),
);
await admin.evaluate((id) => document.querySelector(`li[data-id="${id}"] button`)?.click(), booked?.id ?? "none");
check("appointments: cancelling asks first, naming both", await waitText(admin, "Both are told"));
await axe(admin, "cancel appointment dialog");
await clickInDialog(admin, "Cancel appointment");
check("appointments: cancelled by the practice", (await waitText(admin, "Appointment cancelled")) && (await admin.evaluate((id) => document.querySelector(`li[data-id="${id}"]`)?.textContent.includes("by the practice"), booked?.id ?? "none")));
await patient.goto(`${WEB}/patient/notifications`, { waitUntil: "networkidle2" });
check("patient: told the practice cancelled it", await waitText(patient, "The practice cancelled an appointment"));

// ---------- Inviting an admin ----------
await admin.goto(`${ADMIN}/team`, { waitUntil: "networkidle2" });
check("team: lists the admins, you among them", (await waitText(admin, "Admin Demo")) && (await waitText(admin, "You")));
await axe(admin, "team");
await clickText(admin, "Invite an admin");
await fill(admin, 'input[name="name"]', NEW.name);
await fill(admin, 'input[name="email"]', NEW.email);
await axe(admin, "invite dialog");
let mark = logMark();
await clickText(admin, "Send invitation");
check("team: invitation sent, and waiting", (await waitText(admin, "Invitation sent")) && (await waitText(admin, NEW.email)));
const invite = await linkSince(mark, NEW.email);
check("email: a single-use setup link", Boolean(invite));

const newcomer = await session();
await newcomer.goto(`${ADMIN}/setup#token=${invite}`, { waitUntil: "networkidle2" });
check("setup: welcomes them, with a QR code to scan", (await waitText(newcomer, "Welcome, Synthetic")) && (await newcomer.$('svg[role="img"]')) !== null);
check("setup: the link is cleared from the address bar", await newcomer.evaluate(() => location.hash === "" && location.pathname === "/setup"));
await axe(newcomer, "setup page");
await shot(newcomer, "admin-setup");
let key = await setUpFrom(newcomer, invite, "short", false);
await clickText(newcomer, "Finish and sign in");
check("setup: a weak password is refused", await waitText(newcomer, "at least 10 characters"));
key = await setUpFrom(newcomer, invite, NEW.password);
await clickText(newcomer, "Finish and sign in");
check("setup: done, and signed in", await waitText(newcomer, "Welcome,"));
await admin.goto(`${ADMIN}/team`, { waitUntil: "networkidle2" });
check("team: the new admin is on it; nothing waiting", (await waitText(admin, NEW.name)) && (await waitText(admin, "None waiting")));

// ---------- Resetting their authenticator ----------
mark = logMark();
await clickLabel(admin, `Reset ${NEW.name}'s authenticator`);
await clickInDialog(admin, "Reset authenticator");
check("team: reset, with a link sent", await waitText(admin, "A setup link went to"));
await newcomer.goto(`${ADMIN}/`, { waitUntil: "networkidle2" });
check("the reset admin is signed out at once", await newcomer.waitForFunction(() => location.pathname === "/login", { timeout: 15000 }).then(() => true, () => false));
const reset = await linkSince(mark, NEW.email);
const newKey = await setUpFrom(newcomer, reset, NEW.password);
check("reset: a new authenticator key", newKey !== key);
check("reset: asks for their own password", await waitText(newcomer, "Your password"));
await clickText(newcomer, "Finish and sign in");
check("reset: done, and signed in again", await waitText(newcomer, "Welcome,"));

// ---------- Removing access, and giving it back ----------
await admin.goto(`${ADMIN}/team`, { waitUntil: "networkidle2" });
await waitText(admin, NEW.name);
check("team: you can't remove yourself", !(await admin.evaluate(() => [...document.querySelectorAll("button[aria-label]")].some((b) => b.getAttribute("aria-label") === "Remove Admin Demo's access"))));
await clickLabel(admin, `Remove ${NEW.name}'s access`);
await clickInDialog(admin, "Remove access");
check("team: access removed", await waitText(admin, "Access removed"));
await newcomer.goto(`${ADMIN}/`, { waitUntil: "networkidle2" });
check("the removed admin is signed out at once", await newcomer.waitForFunction(() => location.pathname === "/login", { timeout: 15000 }).then(() => true, () => false));
mark = logMark();
await clickLabel(admin, `Give ${NEW.name} access again`);
check("team: giving access back asks first, and says a new authenticator is needed", await waitText(admin, "Their old authenticator doesn't come back"));
await clickInDialog(admin, "Give access back");
check("team: access given back, with a setup link sent", await waitText(admin, "A link to set up a new authenticator went to"));
const restored = await linkSince(mark, NEW.email);
const restoredKey = await setUpFrom(newcomer, restored, NEW.password);
check("restore: a new authenticator key, not the old one", restoredKey !== newKey);
await clickText(newcomer, "Finish and sign in");
check("restore: set up again, and signed in", await waitText(newcomer, "Welcome,"));

// ---------- Your own password ----------
await admin.goto(`${ADMIN}/team`, { waitUntil: "networkidle2" });
await clickText(admin, "Change your password");
check("team: you can change your own password, with your authenticator", (await waitText(admin, "Current password")) && (await waitText(admin, "Authenticator code")));
await axe(admin, "change password dialog");
await clickInDialog(admin, "Cancel");

// ---------- Phones ----------
const phone = await session(375);
for (const path of ["/team", "/appointments"]) {
  if (path === "/team") check("admin signs in on a phone", await adminSignIn(phone));
  await phone.goto(`${ADMIN}${path}`, { waitUntil: "networkidle2" });
  await sleep(800);
  await overflow(phone, path);
}

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
