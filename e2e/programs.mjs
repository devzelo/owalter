// Home programs (plan §6.5), live: the admin's library, a therapist's program, the patient's ticks.
// Uses the seeded accounts and the seeded sample library; adds to them (records stay). Run on a fresh stack.
//   node programs.mjs shots
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const SHOTS = process.argv[2];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
const ADMIN_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const PATIENT = { email: "patient.demo@example.com", password: "Demo-Patient-2026", portal: "patient" };
const DOC = { email: "therapist.demo@example.com", password: "Demo-Therapist-2026", portal: "therapist" };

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
const waitUrl = async (page, pred, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { if (pred(page.url())) return true; await sleep(120); } return false; };
const hasText = (page, text) => page.evaluate((t) => document.body.innerText.includes(t), text);
async function fill(page, sel, value) {
  await page.waitForSelector(sel, { timeout: 15000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  if (value) await page.type(sel, value);
}
const clickText = (page, text) =>
  page.evaluate((t) => { const el = [...document.querySelectorAll("button,a")].filter((b) => b.textContent.trim() === t && !b.disabled && b.offsetParent !== null).at(-1); if (!el) return false; el.click(); return true; }, text);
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
  await page.goto(`${WEB}/login?portal=${who.portal}`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', who.email);
  await fill(page, 'input[name="password"]', who.password);
  await page.click('button[type="submit"]');
  return waitUrl(page, (u) => u.endsWith(`/${who.portal}`));
}

const stamp = Date.now();
const newExercise = `Synthetic step-down ${stamp}`;
const title = `Synthetic knee program ${stamp}`;

// ---------- Admin: the library ----------
const admin = await session();
await admin.goto(`${ADMIN}/login`, { waitUntil: "networkidle2" });
await fill(admin, 'input[name="email"]', "admin.demo@example.com");
await fill(admin, 'input[name="password"]', "Demo-Admin-2026");
await fill(admin, 'input[name="code"]', totp(ADMIN_SECRET));
await admin.click('button[type="submit"]');
check("admin signs in", await waitText(admin, "Welcome,"));
await admin.goto(`${ADMIN}/exercises`, { waitUntil: "networkidle2" });
check("admin: the library lists the sample exercises", (await waitText(admin, "Sit-to-stand")) && (await hasText(admin, "Glute bridge hold")));
await axe(admin, "admin exercise library");
await clickText(admin, "Add exercise");
await admin.waitForSelector('input[name="name"]', { timeout: 15000 });
await fill(admin, 'input[name="name"]', newExercise);
await admin.select('select[name="category"]', "Strength");
await admin.select('select[name="difficulty"]', "Moderate");
await fill(admin, 'input[name="bodyArea"]', "Knee");
await fill(admin, 'textarea[name="instructions"]', "Synthetic: step down slowly from a low step, keeping the knee over the toes.");
await fill(admin, 'input[name="reps"]', "8");
await fill(admin, 'input[name="videoUrl"]', "https://example.com/not-youtube");
await clickText(admin, "Save exercise");
check("admin: a link that isn't YouTube is refused", await waitText(admin, "Use a YouTube link"));
await fill(admin, 'input[name="videoUrl"]', "");
await axe(admin, "admin add-exercise dialog");
await clickText(admin, "Save exercise");
check("admin: exercise added", (await waitText(admin, "Exercise added")) && (await waitText(admin, newExercise)));
// The toast names it at once; wait for the reloaded list's row, then retire it there.
const retire = await admin
  .waitForFunction((n) => [...document.querySelectorAll("main li")].find((x) => x.innerText.includes(n))?.querySelector("button:not([disabled])"), { timeout: 15000 }, newExercise)
  .then(() => admin.evaluate((n) => { const li = [...document.querySelectorAll("main li")].find((x) => x.innerText.includes(n)); const b = [...li.querySelectorAll("button")].find((x) => x.textContent.trim() === "Retire"); b?.click(); return Boolean(b); }, newExercise), () => false);
check("admin: the new exercise is in the list", retire);
check("admin: retired, not deleted", await waitText(admin, "stays in the programs that use it"));
await shot(admin, "programs-admin-library");

// ---------- Therapist: library and a program ----------
const doc = await session();
check("therapist signs in", await signIn(doc, DOC));
await doc.goto(`${WEB}/therapist/exercises`, { waitUntil: "networkidle2" });
check("therapist: sees the library", await waitText(doc, "Sit-to-stand"));
check("therapist: a retired exercise isn't offered", !(await hasText(doc, newExercise)));
await axe(doc, "therapist exercise library");

await doc.goto(`${WEB}/therapist/programs`, { waitUntil: "networkidle2" });
await waitText(doc, "Active programs");
await clickText(doc, "New program");
await doc.waitForSelector('select[name="patient"]', { timeout: 15000 });
await clickText(doc, "Give program");
// The alert, not the page: "Pick a patient" is also the dropdown's placeholder.
check("builder: needs a patient and exercises", await doc.waitForFunction(() => [...document.querySelectorAll('[role="alert"]')].some((a) => a.innerText.includes("Pick a patient")), { timeout: 10000 }).then(() => true).catch(() => false));
const jordan = await doc.$eval('select[name="patient"]', (s) => [...s.options].find((o) => o.textContent.includes("Jordan Meyer"))?.value ?? "");
check("builder: offers the patient in this therapist's care", Boolean(jordan));
await doc.select('select[name="patient"]', jordan);
await fill(doc, 'input[name="title"]', title);
await fill(doc, 'textarea[name="note"]', "Synthetic: stop if the pain goes above 5.");
for (const name of ["Sit-to-stand", "Glute bridge hold"]) {
  const value = await doc.$eval('select[name="add-exercise"]', (s, n) => [...s.options].find((o) => o.textContent.startsWith(n))?.value ?? "", name);
  await doc.select('select[name="add-exercise"]', value);
  await clickText(doc, "Add");
}
check("builder: the library's usual dose is filled in", (await doc.$eval('input[name="reps-0"]', (i) => i.value)) === "10");
await axe(doc, "program builder");
await shot(doc, "programs-builder");
await clickText(doc, "Give program");
check("therapist: program given", (await waitText(doc, "Program given")) && (await waitText(doc, title)));

// ---------- Patient: told, then ticks ----------
const patient = await session();
check("patient signs in", await signIn(patient, PATIENT));
await patient.goto(`${WEB}/patient/notifications`, { waitUntil: "networkidle2" });
check("patient: told there's a new home program", await waitText(patient, "You have a new home program"));
await patient.goto(`${WEB}/patient/exercises`, { waitUntil: "networkidle2" });
check("patient: today's exercises from the program", (await waitText(patient, title)) && (await waitText(patient, "Stop if the pain goes above 5")));
const tick = 'button[aria-label="Sit-to-stand: not done yet"]';
await patient.waitForSelector(tick, { timeout: 15000 });
await patient.click(tick);
check("patient: ticked", await patient.waitForSelector('button[aria-label="Sit-to-stand: done today"]', { timeout: 10000 }).then(() => true).catch(() => false));
await patient.waitForSelector("li select", { timeout: 10000 });
await patient.select("li select", "3");
await sleep(800);
await axe(patient, "patient today's exercises");
await shot(patient, "programs-patient-today");
await patient.reload({ waitUntil: "networkidle2" });
await waitText(patient, title);
check("patient: the tick and the pain score are kept", (await patient.$('button[aria-label="Sit-to-stand: done today"]')) !== null && (await patient.$eval("li select", (s) => s.value)) === "3");
check("patient: this week's count is true", await waitText(patient, "1 of 6"));
await patient.goto(`${WEB}/patient/programs`, { waitUntil: "networkidle2" });
check("patient: the program, with the last pain noted", (await waitText(patient, title)) && (await waitText(patient, "Last pain you noted: 3 out of 10")));
await axe(patient, "patient programs");

// ---------- Therapist: sees it, ends it ----------
await doc.reload({ waitUntil: "networkidle2" });
await waitText(doc, title);
await doc.evaluate((t) => { const li = [...document.querySelectorAll("li")].find((x) => x.innerText.includes(t)); [...li.querySelectorAll("button")].find((b) => b.textContent.trim() === "Open")?.click(); }, title);
check("therapist: the grid shows the patient's tick and pain", (await waitText(doc, "Last two weeks")) && (await doc.evaluate(() => [...document.querySelectorAll("td")].some((td) => td.innerText.trim().startsWith("3")))));
await axe(doc, "program detail");
await shot(doc, "programs-detail");
await clickText(doc, "Mark finished");
check("therapist: marked finished", await waitText(doc, "Marked finished"));
await patient.goto(`${WEB}/patient/exercises`, { waitUntil: "networkidle2" });
await sleep(1200);
check("patient: a finished program leaves today's list", !(await hasText(patient, title)));

// ---------- Phones ----------
const phone = await session(375);
await signIn(phone, PATIENT);
for (const path of ["/patient/programs", "/patient/exercises"]) {
  await phone.goto(`${WEB}${path}`, { waitUntil: "networkidle2" });
  await sleep(1200);
  await overflow(phone, path);
}
const phoneDoc = await session(375);
await signIn(phoneDoc, DOC);
await phoneDoc.goto(`${WEB}/therapist/programs`, { waitUntil: "networkidle2" });
await waitText(phoneDoc, title);
await overflow(phoneDoc, "/therapist/programs");

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
