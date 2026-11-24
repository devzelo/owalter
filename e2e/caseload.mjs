// A therapist's patients, notes and calendar (plan §6.3), live, on the seeded data.
// Adds a note to the seeded patient's record (notes are records: there's no delete); run on a fresh stack.
//   node caseload.mjs shots
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const SHOTS = process.argv[2];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const DOC = { email: "therapist.demo@example.com", password: "Demo-Therapist-2026" };
const DOC2 = { email: "therapist2.demo@example.com", password: "Demo-Therapist-2026" };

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
const shot = (page, name) => page.screenshot({ path: `${SHOTS}/${name}.png` });
async function signIn(page, who) {
  await page.goto(`${WEB}/login?portal=therapist`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', who.email);
  await fill(page, 'input[name="password"]', who.password);
  await page.click('button[type="submit"]');
  return waitUrl(page, (u) => u.endsWith("/therapist"));
}

// ---------- Patients ----------
const doc = await session();
check("therapist signs in", await signIn(doc, DOC));
check("menu has Patients and Calendar", await doc.waitForFunction(() => ["/therapist/patients", "/therapist/calendar"].every((h) => document.querySelector(`aside nav a[href="${h}"]`)), { timeout: 15000 }).then(() => true).catch(() => false));
await doc.goto(`${WEB}/therapist/patients`, { waitUntil: "networkidle2" });
check("patients: lists the seeded patient", await waitText(doc, "Jordan Meyer"));
check("patients: true numbers only, nothing invented", (await waitText(doc, "Sessions held")) && !(await hasText(doc, "Adherence")) && !(await hasText(doc, "Recovery")));
await axe(doc, "therapist patients");
await shot(doc, "caseload-patients");

await doc.evaluate(() => { const card = [...document.querySelectorAll("li")].find((li) => li.innerText.includes("Jordan Meyer")); [...card.querySelectorAll("button")].find((b) => b.textContent.includes("Open record"))?.click(); });
check("record: opens with the history", await waitText(doc, "Appointments with you"));
check("record: shows the reasons the patient gave", await waitText(doc, "Initial mobility check"));
check("record: contact details", await hasText(doc, "patient.demo@example.com"));

await clickText(doc, "Save note");
check("note: an empty one is refused", await waitText(doc, "Write the note first"));
const body = `Synthetic note ${Date.now()}: flexion improving, plan to progress step-downs.`;
await fill(doc, 'textarea[name="note"]', body);
const sessionValue = await doc.$eval('select[name="session"]', (s) => [...s.options].find((o) => o.value)?.value ?? "");
if (sessionValue) await doc.select('select[name="session"]', sessionValue);
await clickText(doc, "Save note");
check("note: saved", await waitText(doc, "Note saved"));
check("note: listed in the record", await waitText(doc, body));
check("note: tied to the session picked", !sessionValue || (await hasText(doc, "Session ")));
await axe(doc, "patient record with a note");
await shot(doc, "caseload-record");
await doc.evaluate((b) => { const li = [...document.querySelectorAll("li")].find((x) => x.innerText.includes(b)); [...li.querySelectorAll("button")].find((x) => x.textContent.trim() === "Edit")?.click(); }, body);
await fill(doc, 'textarea[name="edit-note"]', `${body} Reviewed.`);
await clickText(doc, "Save changes");
check("note: edited, and says so", (await waitText(doc, "Note updated")) && (await waitText(doc, `${body} Reviewed.`)) && (await waitText(doc, "Edited")));
// An unsaved note: Esc asks first, and saying no keeps it (QA F2).
await fill(doc, 'textarea[name="note"]', "Synthetic draft not saved yet");
let asked = "";
doc.once("dialog", (d) => {
  asked = d.message();
  void d.dismiss();
});
await doc.keyboard.press("Escape");
await sleep(400);
check(
  "note: an unsaved draft isn't lost to Esc",
  /without saving/.test(asked) && (await doc.evaluate(() => document.querySelector('textarea[name="note"]')?.value === "Synthetic draft not saved yet")),
);
await fill(doc, 'textarea[name="note"]', "");
await sleep(200);
await doc.keyboard.press("Escape");

// ---------- Privacy: another therapist ----------
const doc2 = await session();
await signIn(doc2, DOC2);
await doc2.goto(`${WEB}/therapist/patients`, { waitUntil: "networkidle2" });
await waitText(doc2, "Patients");
await sleep(1500);
check("privacy: another therapist doesn't see this patient", !(await hasText(doc2, "Jordan Meyer")));

// ---------- Calendar ----------
await doc.goto(`${WEB}/therapist/calendar`, { waitUntil: "networkidle2" });
check("calendar: live month view", await waitText(doc, "at a glance"));
check("calendar: weeks start on Sunday", await doc.evaluate(() => [...document.querySelectorAll("main .grid-cols-7")][0]?.innerText.trim().toLowerCase().startsWith("sun")));
// The seeded sessions are around today: this month, or the next if today is near its end.
let found = false;
for (let tries = 0; tries < 2 && !found; tries++) {
  await doc.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), { timeout: 15000 }).catch(() => undefined);
  found = await doc.evaluate(() => {
    const day = [...document.querySelectorAll('button[aria-pressed]')].find((b) => /, [1-9]\d* sessions?$/.test(b.getAttribute("aria-label") ?? ""));
    day?.click();
    return Boolean(day);
  });
  if (!found) await doc.click('button[aria-label="Next month"]');
}
// Any patient: other suites may have booked the first busy day by the time this runs.
check("calendar: a day with sessions lists who and when", found && (await waitText(doc, "Open in Appointments")) && (await doc.evaluate(() => /\d{1,2}:\d{2} [AP]M/.test(document.querySelector("main aside")?.innerText ?? ""))));
await axe(doc, "therapist calendar");
await shot(doc, "caseload-calendar");
await doc.click('button[aria-label="Next month"]');
await doc.click('button[aria-label="Previous month"]');
check("calendar: moves between months", await doc.waitForFunction(() => !document.querySelector('[aria-busy="true"]'), { timeout: 15000 }).then(() => true).catch(() => false));

// ---------- Phones ----------
const phone = await session(375);
await signIn(phone, DOC);
for (const path of ["/therapist/patients", "/therapist/calendar"]) {
  await phone.goto(`${WEB}${path}`, { waitUntil: "networkidle2" });
  await waitText(phone, path.endsWith("patients") ? "Jordan Meyer" : "at a glance");
  await overflow(phone, path);
  await axe(phone, `${path} on a phone`);
}
await shot(phone, "caseload-calendar-phone");

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
