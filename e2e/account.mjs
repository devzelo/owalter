// Your account (plan §6.1), live: profile, password, two-step sign-in, signed-in browsers, emails.
// Uses the seeded patient and puts everything back, so it can run before or after the other suites.
//   node account.mjs dev.log shots
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const LOG = process.argv[2];
const SHOTS = process.argv[3];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const PATIENT = { email: "patient.demo@example.com", password: "Demo-Patient-2026" };
const NEW_PASSWORD = "Demo-Patient-2027";

const step = () => Math.floor(Date.now() / 30000);
function totp(secret, at = step()) {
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
const waitUrl = async (page, pred, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (pred(page.url())) return true; await sleep(120); } return false; };
// Selects and deletes like a person, so React sees the field emptied (setting .value fires no input event).
async function fill(page, sel, value) {
  await page.waitForSelector(sel, { timeout: 15000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  if (value) await page.type(sel, value);
}
const clickText = (page, text) =>
  page.evaluate((t) => { const el = [...document.querySelectorAll("button,a")].find((b) => b.textContent.trim() === t && !b.disabled && b.offsetParent !== null); if (!el) return false; el.click(); return true; }, text);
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
const logMark = () => fs.readFileSync(LOG, "utf8").length;
const mailSince = async (mark, pattern) => {
  for (let i = 0; i < 100; i++) { const m = fs.readFileSync(LOG, "utf8").slice(mark).match(pattern); if (m) return m; await sleep(150); }
  return null;
};
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });

async function signIn(page, password = PATIENT.password, code) {
  await page.goto(`${WEB}/login?portal=patient`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', PATIENT.email);
  await fill(page, 'input[name="password"]', password);
  await page.click('button[type="submit"]');
  if (code) {
    await waitText(page, "Code from your authenticator app");
    await fill(page, 'input[name="code"]', code);
    await page.click('button[type="submit"]');
  }
  return waitUrl(page, (u) => u.endsWith("/patient"));
}
const goSettings = async (page, tab) => {
  await page.goto(`${WEB}/patient/settings`, { waitUntil: "networkidle2" });
  await waitText(page, "Where you're signed in");
  if (tab) { await clickText(page, tab); await sleep(400); }
};
const switchState = (page) => page.$eval('button[role="switch"][aria-label="Appointment updates"]', (b) => b.getAttribute("aria-checked"));

// ---------- Profile ----------
const here = await session();
check("signs in as the seeded patient", await signIn(here));
// The menu draws once the portal has checked the session, a moment after the URL changes.
check("menu now has Profile and Settings", await here.waitForFunction(() => ["/patient/profile", "/patient/settings"].every((h) => document.querySelector(`aside nav a[href="${h}"]`)), { timeout: 15000 }).then(() => true).catch(() => false));
await here.goto(`${WEB}/patient/profile`, { waitUntil: "networkidle2" });
check("profile: live contact details", await waitText(here, "Contact details"));
const original = await here.evaluate(() => ({ name: document.querySelector('input[name="name"]').value, phone: document.querySelector('input[name="phone"]').value }));
// The seed has no phone (sign-up always asks for one): the form must still start from what's saved.
check("profile: starts from what's saved", original.name === "Jordan Meyer", JSON.stringify(original));
check("profile: email can't be edited here", await here.$eval('input[name="email"]', (el) => el.readOnly && el.value === "patient.demo@example.com"));
check("profile: Save waits for a change", await here.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.includes("Save changes"))?.disabled === true));
await axe(here, "patient profile");
await shot(here, "account-profile");

await fill(here, 'input[name="name"]', "J");
await fill(here, 'input[name="phone"]', "12");
await clickText(here, "Save changes");
check("profile: a too-short name is refused", await waitText(here, "Enter your full name"));
check("profile: so is a phone number that can't be one", await waitText(here, "Enter a contact number"));
// Only changed fields are sent, so the phone left as it was isn't checked or saved.
await fill(here, 'input[name="phone"]', original.phone);
await fill(here, 'input[name="name"]', "Jordan Q. Meyer");
await clickText(here, "Save changes");
check("profile: saved", await waitText(here, "Profile saved"));
check("profile: the header shows the new name at once", await here.waitForFunction(() => document.querySelector("header")?.innerText.includes("Jordan Q. Meyer"), { timeout: 10000 }).then(() => true).catch(() => false));
await here.reload({ waitUntil: "networkidle2" });
await waitText(here, "Contact details");
check("profile: kept after a reload", await here.evaluate((phone) => document.querySelector('input[name="name"]').value === "Jordan Q. Meyer" && document.querySelector('input[name="phone"]').value === phone, original.phone));

// ---------- Signed-in browsers ----------
await goSettings(here);
check("settings: lists this browser", await waitText(here, "This browser"));
await axe(here, "patient settings, sign-in & security");
const phone = await session(375);
// The viewport alone keeps a desktop user agent; the list names browsers from it.
await phone.setUserAgent("Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1");
check("second sign-in, on a phone", await signIn(phone));
await goSettings(phone);
await overflow(phone, "patient settings");
await axe(phone, "patient settings on a phone");
await shot(phone, "account-settings-phone");
await goSettings(here);
check("settings: sees the phone too, by name", await waitText(here, "Safari on iOS"));
check("settings: offers to sign out everywhere else", await clickText(here, "Sign out everywhere else"));
// Earlier suites may have left this patient signed in elsewhere too, so the count can be more than one.
check("settings: says how many were signed out", await here.waitForFunction(() => /\b\d+ browsers? signed out\b/.test(document.body.innerText), { timeout: 15000 }).then(() => true).catch(() => false));
check("settings: only this browser left", await here.waitForFunction(() => document.body.innerText.includes("This is the only browser signed in to your account"), { timeout: 15000 }).then(() => true).catch(() => false));
await phone.goto(`${WEB}/patient`, { waitUntil: "networkidle2" });
check("the phone is signed out", await waitUrl(phone, (u) => u.includes("/login")), phone.url());
check("this browser is still signed in", await (async () => { await here.reload({ waitUntil: "networkidle2" }); return waitText(here, "This browser"); })());

// ---------- Emails ----------
await goSettings(here, "Emails");
check("emails: appointment updates start on", (await switchState(here)) === "true");
check("emails: security notices are always on", await waitText(here, "Always on"));
await axe(here, "patient settings, emails");
await here.click('button[role="switch"][aria-label="Appointment updates"]');
check("emails: turned off", await waitText(here, "Appointment emails are off"));
await goSettings(here, "Emails");
await waitText(here, "Appointment updates");
check("emails: still off after a reload", (await switchState(here)) === "false");
await here.click('button[role="switch"][aria-label="Appointment updates"]');
check("emails: back on", await waitText(here, "Appointment emails are on"));

// ---------- Password ----------
await goSettings(here);
const other = await session();
await signIn(other);
await fill(here, 'input[name="currentPassword"]', "not-the-password");
await fill(here, 'input[name="newPassword"]', NEW_PASSWORD);
await fill(here, 'input[name="confirm"]', NEW_PASSWORD);
await clickText(here, "Change password");
check("password: the current one is checked", await waitText(here, "That isn't your current password"));
await fill(here, 'input[name="confirm"]', "Something-else-1");
await fill(here, 'input[name="currentPassword"]', PATIENT.password);
await clickText(here, "Change password");
check("password: the two new ones must match", await waitText(here, "The two new passwords don't match"));
await fill(here, 'input[name="confirm"]', NEW_PASSWORD);
let mark = logMark();
await clickText(here, "Change password");
check("password: changed", await waitText(here, "Password changed"));
check("password: a notice is emailed, without the password", Boolean(await mailSince(mark, /\[mail\] to: patient\.demo@example\.com\n[^\n]*\[mail\] subject: Your Owalters password was changed/)) && !fs.readFileSync(LOG, "utf8").slice(mark).includes(NEW_PASSWORD));
await other.goto(`${WEB}/patient`, { waitUntil: "networkidle2" });
check("password: the other browser is signed out", await waitUrl(other, (u) => u.includes("/login")), other.url());
const fresh = await session();
check("password: the new one signs in", await signIn(fresh, NEW_PASSWORD));

// ---------- Two-step sign-in, now for patients ----------
await goSettings(here);
check("two-step: off to begin with", await waitText(here, "Two-step sign-in is off"));
await clickText(here, "Set up two-step sign-in");
check("two-step: QR code drawn on the page", await here.waitForSelector('svg[aria-label="QR code for your authenticator app"]', { timeout: 15000 }).then(() => true).catch(() => false));
const secret = (await here.$eval("p.font-mono", (el) => el.textContent)).replace(/\s/g, "");
await axe(here, "patient two-step setup");
const enabledAt = step();
await fill(here, 'input[name="code"]', totp(secret, enabledAt));
await fill(here, 'input[name="password"]', NEW_PASSWORD);
await clickText(here, "Turn on");
check("two-step: on", await waitText(here, "Two-step sign-in is on"));
const withCode = await session();
// The next step's code: the one used to turn it on can't be used again.
check("two-step: sign-in asks for a code, then lets the patient in", await signIn(withCode, NEW_PASSWORD, totp(secret, enabledAt + 1)));

// ---------- Put everything back ----------
// Turning it off needs a code from a step not used yet: wait until the clock reaches the login's step.
while (step() < enabledAt + 1) await sleep(500);
await clickText(here, "Turn off");
await fill(here, 'input[name="code"]', totp(secret, step() + 1));
await fill(here, 'input[name="password"]', NEW_PASSWORD);
await here.evaluate(() => [...document.querySelectorAll('button[type="submit"]')].find((b) => b.textContent.trim() === "Turn off")?.click());
check("two-step: off again", await waitText(here, "Two-step sign-in is off"));
await fill(here, 'input[name="currentPassword"]', NEW_PASSWORD);
await fill(here, 'input[name="newPassword"]', PATIENT.password);
await fill(here, 'input[name="confirm"]', PATIENT.password);
await clickText(here, "Change password");
check("restored: the seeded password", await waitText(here, "Password changed"));
await here.goto(`${WEB}/patient/profile`, { waitUntil: "networkidle2" });
await waitText(here, "Contact details");
await fill(here, 'input[name="name"]', original.name);
await fill(here, 'input[name="phone"]', original.phone);
await clickText(here, "Save changes");
check("restored: the seeded name and phone", await waitText(here, "Profile saved"));
const again = await session();
check("restored: signs in as before", await signIn(again));

// ---------- Changing the sign-in email (plan 6.1), and back ----------
const moveEmail = async (to) => {
  await goSettings(here);
  await fill(here, 'input[name="newEmail"]', to);
  await fill(here, 'input[name="emailPassword"]', PATIENT.password);
  const sent = logMark();
  await clickText(here, "Send a code to the new address");
  const escaped = to.replace(/[.+]/g, "\\$&");
  const code = (await mailSince(sent, new RegExp(`\\[mail\\] to: ${escaped}[\\s\\S]*?Your code: (\\d{6})`)))?.[1];
  if (!code) return false;
  await fill(here, 'input[name="emailCode"]', code);
  await clickText(here, "Change email");
  return waitText(here, `You sign in with ${to} now`);
};
const MOVED = "patient.demo.moved@example.com";
check("email: a code to the new address changes it", await moveEmail(MOVED));
check("email: the old address is told", Boolean(await mailSince(0, /\[mail\] to: patient\.demo@example\.com\n[^\n]*\[mail\] subject: Your Owalters sign-in email was changed/)));
check("email: the settings show the new address", await waitText(here, MOVED));
await axe(here, "patient settings after an email change");
check("restored: the seeded email", await moveEmail(PATIENT.email));

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
