// Production build with no API: the client-approved demo must look and behave as it did.
import puppeteer from "puppeteer-core";
const SHOTS = process.argv[2];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
const results = [];
const check = (name, ok, detail = "") => { results.push({ ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });
const errors = [];
const page = await browser.newPage();
page.setDefaultNavigationTimeout(90_000); // `next dev` (CI) compiles a page on its first visit
await page.setViewport({ width: 1280, height: 900 });
await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
page.on("pageerror", (e) => errors.push(e.message));
page.on("console", (m) => { if (m.type() === "error") errors.push(m.text()); });
const external = [];
page.on("request", (r) => { if (!/^(http:\/\/localhost|data:|blob:)/.test(r.url())) external.push(r.url()); });
const has = (t) => page.evaluate((x) => document.body.innerText.toLowerCase().includes(x), t.toLowerCase());
const go = async (path, base = WEB) => { await page.goto(`${base}${path}`, { waitUntil: "networkidle2" }); await sleep(500); };

await go("/patient");
for (const t of ["Demonstration data", "Good morning, Jordan", "Recovery score", "Pain level", "Recovery trend", "Today's exercises", "Active program", "Recent activity", "Quick actions", "Join session", "Message therapist"]) check(`demo patient dashboard keeps: ${t}`, await has(t));
// The invite card offered something that doesn't exist; the sidebar now gives the practice's phone instead.
check("patient sidebar: no invite offer, the practice's phone instead", !(await has("Invite your therapist")) && (await has("Questions about your care?")) && (await page.$('aside a[href="tel:+19546483977"]')) !== null);
check("demo keeps the header search", (await page.$('input[type="search"]')) !== null);
await page.screenshot({ path: `${SHOTS}/demo-patient-dashboard.png` });

await go("/patient/appointments");
check("demo appointments keeps the banner", await has("Demonstration data"));
check("demo appointments keeps Export", await has("Export"));
await page.evaluate(() => [...document.querySelectorAll('button[aria-label="More actions"]')].find((x) => x.offsetParent !== null)?.click());
await sleep(250);
check("demo appointment menu keeps messaging and invoice", (await has("Message therapist")) && (await has("Download invoice")));

await go("/patient/find-therapist");
const sorts = await page.$$eval('select[aria-label="Sort therapists"] option', (o) => o.map((x) => x.textContent));
check("demo directory keeps rating sorts", sorts.includes("Highest rated") && sorts.includes("Most reviewed"), sorts.join(" | "));
check("demo directory keeps saved tab and hearts", (await has("All therapists")) && (await page.$('button[aria-label="Save therapist"], button[aria-label="Remove from saved"]')) !== null);
check("demo directory keeps its marketing line", await has("860 verified clinicians"));
const nowrap = await page.evaluate(() => [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Book Appointment" && b.offsetParent).every((b) => b.offsetHeight < 50));
check("demo directory buttons stay on one line", nowrap);
await page.screenshot({ path: `${SHOTS}/demo-find-therapist.png` });

await go("/therapist");
for (const t of ["Demonstration data", "Revenue this month", "Average rating", "Needs attention", "Caseload by condition", "Next payout", "Quick actions", "New appointment", "Full calendar"]) check(`demo therapist dashboard keeps: ${t}`, await has(t));

await go("/therapist/appointments");
for (const t of ["Calendar view", "New appointment", "Booking requests", "Priya Naidoo", "Availability", "Monday – Thursday"]) check(`demo therapist appointments keeps: ${t}`, await has(t));
for (const width of [1280, 1366, 1440, 1536, 1600, 1695, 1696, 1920, 2560]) {
  await page.setViewport({ width, height: 900 });
  await sleep(300);
  const over = await page.evaluate(() => { const r = document.querySelector('[role="region"][aria-label="Sessions"]'); return r ? r.scrollWidth - r.clientWidth : -1; });
  check(`demo session table fits at ${width}px`, over >= 0 && over <= 1, `${over}px over`);
}
await page.setViewport({ width: 1280, height: 900 });
await sleep(300);
await page.screenshot({ path: `${SHOTS}/demo-therapist-appointments.png` });
await page.evaluate(() => [...document.querySelectorAll('button[aria-label="Session actions"]')].find((x) => x.offsetParent !== null)?.click());
await sleep(250);
check("demo session menu keeps messaging", await has("Message patient"));

await go("/therapist/profile");
check("demo therapist profile still renders the demo editor", await has("Demonstration data"));

await page.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
for (const path of ["/patient", "/patient/appointments", "/patient/find-therapist", "/therapist", "/therapist/appointments", "/therapist/profile", "/signup", "/login", "/verify-email", "/"]) {
  await go(path);
  const o = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`demo no sideways scroll at 375px: ${path}`, o <= 1, o > 1 ? `${o}px` : "");
}
await page.setViewport({ width: 1280, height: 900 });

await go("/", ADMIN);
check("admin without an API explains itself", await has("isn't connected to the Owalter API"));
await go("/users", ADMIN);
check("admin users without an API explains itself", await has("isn't connected to the Owalter API"));

check("no third-party requests on portal pages", external.length === 0, [...new Set(external)].slice(0, 3).join(" | "));
check("no browser errors", errors.length === 0, [...new Set(errors)].slice(0, 3).join(" | "));
await browser.close();
const failed = results.filter((r) => !r.ok).length;
console.log(`\n${results.length - failed}/${results.length} passed`);
process.exit(failed ? 1 : 0);
