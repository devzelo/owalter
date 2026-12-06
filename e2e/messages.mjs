// Messages between a patient and their therapist (plan §6.4), live, on the seeded accounts.
// Adds messages to the seeded patient's thread (they're records: there's no delete); run on a fresh stack.
//   node messages.mjs dev.log shots
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const LOG = process.argv[2];
const SHOTS = process.argv[3];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const PATIENT = { email: "patient.demo@example.com", password: "Demo-Patient-2026", portal: "patient" };
const DOC = { email: "therapist.demo@example.com", password: "Demo-Therapist-2026", portal: "therapist" };
const DOC2 = { email: "therapist2.demo@example.com", password: "Demo-Therapist-2026", portal: "therapist" };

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
const hasText = (page, text) => page.evaluate((t) => document.body.innerText.includes(t), text);
async function fill(page, sel, value) {
  await page.waitForSelector(sel, { timeout: 15000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  if (value) await page.type(sel, value);
}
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
async function signIn(page, who) {
  await page.goto(`${WEB}/login?portal=${who.portal}`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', who.email);
  await fill(page, 'input[name="password"]', who.password);
  await page.click('button[type="submit"]');
  return waitUrl(page, (u) => u.endsWith(`/${who.portal}`));
}
const openThread = (page, name) =>
  page.evaluate((n) => { const b = [...document.querySelectorAll('aside[aria-label="Conversations"] button')].find((x) => x.innerText.includes(n)); b?.click(); return Boolean(b); }, name);

const stamp = Date.now();
const first = `Synthetic ${stamp}: my knee clicks on the stairs, but it doesn't hurt. Is that normal?`;
const reply = `Synthetic ${stamp}: yes, keep going with the step-downs and tell me if it starts to hurt.`;

// ---------- The patient writes ----------
const patient = await session();
check("patient signs in", await signIn(patient, PATIENT));
check("patient menu has Messages", await patient.waitForFunction(() => document.querySelector('aside nav a[href="/patient/messages"]'), { timeout: 15000 }).then(() => true).catch(() => false));
await patient.goto(`${WEB}/patient/messages`, { waitUntil: "networkidle2" });
check("patient: a thread with the therapist in their care", await waitText(patient, "Dr. Orlando Walters"));
await openThread(patient, "Dr. Orlando Walters");
await patient.waitForSelector("#message-draft", { timeout: 15000 });
check("patient: says it's not for emergencies, with the practice's number", await waitText(patient, "Not for emergencies"));
await patient.click('button[aria-label="Send message"]');
check("patient: an empty message is refused", await waitText(patient, "Write a message first"));
let mark = logMark();
await fill(patient, "#message-draft", first);
await patient.keyboard.press("Enter");
check("patient: sent, and shown in the thread", (await waitText(patient, first)) && (await patient.$eval("#message-draft", (t) => t.value === "")));
check("therapist emailed a notice, without the message", Boolean(await mailSince(mark, /\[mail\] to: therapist\.demo@example\.com\n[^\n]*\[mail\] subject: You have a new message/)) && !fs.readFileSync(LOG, "utf8").slice(mark).includes("knee clicks"));
await axe(patient, "patient messages");
await shot(patient, "messages-patient");

// ---------- The therapist reads and replies ----------
const doc = await session();
await signIn(doc, DOC);
check("therapist: Messages shows an unread count", await doc.waitForFunction(() => /\d/.test(document.querySelector('aside nav a[href="/therapist/messages"]')?.innerText ?? ""), { timeout: 20000 }).then(() => true).catch(() => false));
await doc.goto(`${WEB}/therapist/messages`, { waitUntil: "networkidle2" });
await waitText(doc, "Jordan Meyer");
await openThread(doc, "Jordan Meyer");
check("therapist: reads the patient's message", await waitText(doc, first));
await fill(doc, "#message-draft", reply);
await doc.click('button[aria-label="Send message"]');
check("therapist: reply sent", await waitText(doc, reply));
await axe(doc, "therapist messages");
await shot(doc, "messages-therapist");

// ---------- Back to the patient: no reload ----------
check("patient: the reply arrives without a reload", await waitText(patient, reply, 25000));
check("patient: their message shows as seen", await waitText(patient, "Seen", 25000));

// ---------- Privacy ----------
const doc2 = await session();
await signIn(doc2, DOC2);
await doc2.goto(`${WEB}/therapist/messages`, { waitUntil: "networkidle2" });
await waitText(doc2, "Conversations");
await sleep(1500);
check("privacy: a therapist not in this patient's care has no thread with them", !(await hasText(doc2, "Jordan Meyer")) && !(await hasText(doc2, stamp.toString())));

// ---------- Phones ----------
const phone = await session(375);
await signIn(phone, PATIENT);
await phone.goto(`${WEB}/patient/messages`, { waitUntil: "networkidle2" });
await waitText(phone, "Dr. Orlando Walters");
check("phone: the list comes first", await phone.$eval('aside[aria-label="Conversations"]', (a) => a.offsetParent !== null));
await overflow(phone, "messages list");
await openThread(phone, "Dr. Orlando Walters");
check("phone: then the thread, with a way back", (await waitText(phone, reply)) && (await phone.$('button[aria-label="Back to conversations"]')) !== null);
await overflow(phone, "messages thread");
await axe(phone, "messages on a phone");
await shot(phone, "messages-phone");

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
