// Checks each fix made after the first journey, in both a US and a far-east browser.
import puppeteer from "puppeteer-core";
const SHOTS = process.argv[2];
const WEB = "http://localhost:3000";

const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });
async function session(width = 1280, tz) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  await page.setViewport({ width, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  if (tz) await page.emulateTimezone(tz);
  return page;
}
const waitText = async (page, text, ms = 15000) => { try { await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t), { timeout: ms }, text.toLowerCase()); return true; } catch { return false; } };
const waitUrl = async (page, pred, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (pred(page.url())) return true; await sleep(120); } return false; };
const hasText = (page, text) => page.evaluate((t) => document.body.innerText.toLowerCase().includes(t), text.toLowerCase());
async function fill(page, sel, value) { await page.waitForSelector(sel, { timeout: 15000 }); await page.$eval(sel, (el) => { el.value = ""; }); await page.type(sel, value); }
async function signIn(page, portal, email, password) {
  await page.goto(`${WEB}/login?portal=${portal}`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', email);
  await fill(page, 'input[name="password"]', password);
  await page.click('button[type="submit"]');
  return waitUrl(page, (u) => u.endsWith(`/${portal}`));
}
const openBooking = async (page) => {
  await page.goto(`${WEB}/patient/find-therapist`, { waitUntil: "networkidle2" });
  await waitText(page, "Dr. Alex Morgan");
  await page.evaluate(() => {
    const btn = [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Book Appointment")
      .find((b) => { let p = b.parentElement; for (let i = 0; i < 8 && p; i++, p = p.parentElement) if (p.innerText.includes("Dr. Alex Morgan")) return true; return false; });
    btn.click();
  });
  await page.waitForSelector('input[name="booking-slot"]', { timeout: 15000 });
};

// ---- Slots sit under the viewer's own date, whatever zone they're in ----
for (const [label, tz] of [["Florida", "America/New_York"], ["Karachi", "Asia/Karachi"], ["Sydney", "Australia/Sydney"], ["Hawaii", "Pacific/Honolulu"]]) {
  const p = await session(1280, tz);
  await signIn(p, "patient", "patient.demo@example.com", "Demo-Patient-2026");
  await openBooking(p);
  const seen = [];
  const tileCount = await p.$$eval("fieldset button[aria-pressed]", (els) => els.length);
  for (let i = 0; i < tileCount; i++) {
    const clicked = await p.evaluate((n) => { const b = document.querySelectorAll("fieldset button[aria-pressed]")[n]; if (b.disabled) return null; b.click(); return b.innerText.replace(/\n/g, " "); }, i);
    if (!clicked) continue;
    await sleep(120);
    seen.push(clicked);
  }
  // Ask the API for the same slots and work out, independently, which date each belongs to in this zone.
  const report = await p.evaluate(async () => {
    const dir = await (await fetch("http://localhost:4000/therapists", { credentials: "include" })).json();
    const t = dir.therapists.find((x) => /Morgan/.test(x.name));
    const from = new Date(Date.now() - 86400000).toISOString().slice(0, 10);
    const res = await (await fetch(`http://localhost:4000/therapists/${t.id}/slots?serviceId=${t.services[0].id}&from=${from}&days=9`, { credentials: "include" })).json();
    const fmt = (d) => d.toLocaleDateString("en-US", { weekday: "short", day: "numeric", month: "short" });
    const expected = {};
    for (const iso of res.days.flatMap((d) => d.slots)) (expected[fmt(new Date(iso))] ??= []).push(new Date(iso).toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit" }));
    // Now read what the modal actually offers, tile by tile.
    const offered = {};
    for (const b of document.querySelectorAll("fieldset button[aria-pressed]")) {
      if (b.disabled) continue;
      b.click();
      await new Promise((r) => setTimeout(r, 80));
      const [wd, day, mon] = b.innerText.split("\n");
      offered[`${wd}, ${mon} ${day}`] = [...document.querySelectorAll('input[name="booking-slot"]')].map((r) => r.parentElement.textContent.trim());
    }
    return { expected, offered };
  });
  let bad = 0, compared = 0;
  for (const [day, times] of Object.entries(report.offered)) {
    const want = report.expected[day];
    compared += times.length;
    if (!want || want.join() !== times.join()) bad++;
  }
  const hours = Object.values(report.offered).flat().filter((t) => /^1[0-2]?:|^[1-5]:/.test(t) && /AM/.test(t)).length;
  check(`booking dates correct in ${label}`, compared > 0 && bad === 0, `${compared} times across ${Object.keys(report.offered).length} days, ${bad} days wrong, ${hours} early-morning times`);

  // Paging forward and back keeps today as the floor and doesn't lose or repeat a day.
  const firstTile = await p.$eval("fieldset button[aria-pressed]", (b) => b.innerText.replace(/\n/g, " "));
  const earlierDisabled = await p.$eval('button[aria-label="Earlier dates"]', (b) => b.disabled);
  check(`can't page before today in ${label}`, earlierDisabled);
  await p.click('button[aria-label="Later dates"]');
  await sleep(900);
  const nextFirst = await p.$eval("fieldset button[aria-pressed]", (b) => b.innerText.replace(/\n/g, " "));
  check(`later dates move a full week in ${label}`, nextFirst !== firstTile, `${firstTile} → ${nextFirst}`);
  await p.click('button[aria-label="Earlier dates"]');
  await sleep(900);
  const backFirst = await p.$eval("fieldset button[aria-pressed]", (b) => b.innerText.replace(/\n/g, " "));
  check(`earlier dates return to the same week in ${label}`, backFirst === firstTile);
  if (tz === "Asia/Karachi") await p.screenshot({ path: `${SHOTS}/after-booking-karachi.png` });
  await p.close();
}

// ---- Far-future arrow stops at the booking window ----
const far = await session(1280, "America/New_York");
await signIn(far, "patient", "patient.demo@example.com", "Demo-Patient-2026");
await openBooking(far);
let steps = 0;
while (steps < 20 && !(await far.$eval('button[aria-label="Later dates"]', (b) => b.disabled))) { await far.click('button[aria-label="Later dates"]'); await sleep(450); steps++; }
check("later arrow stops at the 90-day window", steps >= 12 && steps <= 14, `${steps} weeks`);
await far.close();

// ---- Patient: nothing invented, nothing misleading ----
const pat = await session();
await signIn(pat, "patient", "patient.demo@example.com", "Demo-Patient-2026");
await waitText(pat, "upcoming appointment");
await sleep(600);
const banned = ["Recovery score", "Pain level", "Exercise adherence", "Ahead of plan", "Recovery trend", "Today's exercises", "Active program", "Recent activity", "Invite your therapist", "Send invite", "Sample content", "Join session", "Message therapist", "Quick actions"];
const foundPatient = [];
for (const b of banned) if (await hasText(pat, b)) foundPatient.push(b);
check("patient dashboard shows no sample data or dead actions", foundPatient.length === 0, foundPatient.join(", "));
check("patient dashboard keeps the real appointment", (await hasText(pat, "Manage appointment")) && (await hasText(pat, "Find a Therapist")));
check("patient header has no dead search box", (await pat.$('input[type="search"]')) === null);
await pat.screenshot({ path: `${SHOTS}/after-patient-dashboard.png`, fullPage: true });

await pat.goto(`${WEB}/patient/appointments`, { waitUntil: "networkidle2" });
await waitText(pat, "Knee rehab");
const appts = [];
for (const b of ["Sample content", "Refer", "Invite your therapist"]) if (await hasText(pat, b)) appts.push(b);
check("patient appointments carries no sample banner", appts.length === 0, appts.join(", "));
await pat.evaluate(() => [...document.querySelectorAll('button[aria-label="More actions"]')].find((x) => x.offsetParent !== null).click());
await sleep(250);
check("appointment menu opens and has no fake messaging", (await hasText(pat, "View details")) && !(await hasText(pat, "Message therapist")));
await pat.keyboard.press("Escape");
await sleep(200);
await pat.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Details")?.click());
await waitText(pat, "Reference");
check("details dialog shows real fields only", (await hasText(pat, "Pembroke Pines")) && !(await hasText(pat, "Message therapist")) && !(await hasText(pat, "insurance")));
await pat.screenshot({ path: `${SHOTS}/after-details.png` });
await pat.keyboard.press("Escape");

// The "Book Appointment" button has no therapist chosen yet, a path the journey didn't take.
await pat.goto(`${WEB}/patient/appointments`, { waitUntil: "networkidle2" });
await waitText(pat, "Knee rehab");
await pat.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Book Appointment")?.click());
check("general booking asks which therapist", await waitText(pat, "Pick a therapist"));
await pat.waitForSelector('input[name="booking-slot"]', { timeout: 15000 }).then(() => check("general booking loads times for the first therapist", true)).catch(() => check("general booking loads times for the first therapist", false));
const names = await pat.evaluate(() => [...document.querySelectorAll('[role="dialog"] select')][0] ? [...[...document.querySelectorAll('[role="dialog"] select')][0].options].map((o) => o.textContent) : []);
check("general booking lists only approved therapists", names.length >= 1 && !names.some((n) => /Taylor/.test(n)), names.join(" | "));
await pat.screenshot({ path: `${SHOTS}/after-general-booking.png` });
await pat.keyboard.press("Escape");

await pat.goto(`${WEB}/patient/find-therapist`, { waitUntil: "networkidle2" });
await waitText(pat, "Dr. Alex Morgan");
const sorts = await pat.$$eval('select[aria-label="Sort therapists"] option', (o) => o.map((x) => x.textContent));
check("directory doesn't offer sorting by reviews", !sorts.some((s) => /rated|reviewed/i.test(s)), sorts.join(" | "));
check("directory has no save button that forgets", (await pat.$('button[aria-label="Save therapist"]')) === null && !(await hasText(pat, "All therapists")));
await pat.evaluate(() => {
  const btn = [...document.querySelectorAll("button")].filter((b) => b.textContent.trim() === "Profile")
    .find((b) => { let p = b.parentElement; for (let i = 0; i < 8 && p; i++, p = p.parentElement) if (p.innerText.includes("Dr. Alex Morgan")) return true; return false; });
  btn?.click();
});
await sleep(500);
const profileDialog = await pat.evaluate(() => document.querySelector('[role="dialog"]')?.innerText ?? "");
check("therapist profile opens with real details", /Dr\. Alex Morgan/.test(profileDialog) && !/Recent reviews/.test(profileDialog) && !/\bMessage\b/.test(profileDialog), profileDialog.slice(0, 80).replace(/\n/g, " "));
await pat.screenshot({ path: `${SHOTS}/after-find-therapist-profile.png` });
await pat.keyboard.press("Escape");
await sleep(200);
await pat.screenshot({ path: `${SHOTS}/after-find-therapist.png` });

// Screens not built yet must still warn.
await pat.goto(`${WEB}/patient/messages`, { waitUntil: "networkidle2" });
check("unbuilt screens still say they're sample", await waitText(pat, "Sample content"));

// ---- Therapist: same rules ----
const doc = await session();
await signIn(doc, "therapist", "therapist.demo@example.com", "Demo-Therapist-2026");
await waitText(doc, "Pending requests");
await sleep(600);
const bannedDoc = ["Revenue", "Needs attention", "Caseload", "Next payout", "Refer a colleague", "Sample content", "Quick actions", "Sessions this week", "Average rating"];
const foundDoc = [];
for (const b of bannedDoc) if (await hasText(doc, b)) foundDoc.push(b);
check("therapist dashboard shows no sample data", foundDoc.length === 0, foundDoc.join(", "));
check("therapist dashboard shows live booking requests", await hasText(doc, "Booking requests"));
await doc.screenshot({ path: `${SHOTS}/after-therapist-dashboard.png`, fullPage: true });

await doc.goto(`${WEB}/therapist/appointments`, { waitUntil: "networkidle2" });
await waitText(doc, "Booking requests");
await sleep(500);
check("therapist appointments carries no sample banner", !(await hasText(doc, "Sample content")));
check("therapist appointments has no sample calendar link", !(await hasText(doc, "Calendar view")));
const menuOpened = await doc.evaluate(() => { const b = [...document.querySelectorAll('button[aria-label="Session actions"]')].find((x) => x.offsetParent !== null); b?.click(); return Boolean(b); });
await sleep(250);
check("session menu opens and has no fake messaging", menuOpened && (await hasText(doc, "Session details")) && !(await hasText(doc, "Message patient")));
await doc.keyboard.press("Escape");
const timeWraps = await doc.evaluate(() => [...document.querySelectorAll("table tbody td:first-child p:first-child")].filter((p) => p.getClientRects().length > 1 || p.offsetHeight > 26).length);
check("session times stay on one line", timeWraps === 0);
await doc.screenshot({ path: `${SHOTS}/after-therapist-appointments.png` });

// The full table must fit, status and actions included, from where it appears upward.
for (const width of [1280, 1366, 1440, 1536, 1600, 1920]) {
  await doc.setViewport({ width, height: 900 });
  await sleep(350);
  const m = await doc.evaluate(() => { const r = document.querySelector('[role="region"][aria-label="Sessions"]'); return r ? { over: r.scrollWidth - r.clientWidth, w: r.clientWidth } : null; });
  check(`session table fits without sideways scroll at ${width}px`, !!m && m.over <= 1, m ? `${m.over}px over, ${m.w}px wide` : "no table");
}

// ---- Phones ----
const phone = await session(375);
await phone.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
await signIn(phone, "therapist", "therapist.demo@example.com", "Demo-Therapist-2026");
await phone.goto(`${WEB}/therapist/appointments`, { waitUntil: "networkidle2" });
await waitText(phone, "Booking requests");
await sleep(500);
const visibleOpen = await phone.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim() === "Open" && x.offsetParent !== null); if (!b) return null; const r = b.getBoundingClientRect(); return r.right <= window.innerWidth && r.left >= 0; });
check("phone: a session's actions are on screen without scrolling sideways", visibleOpen === true);
await phone.screenshot({ path: `${SHOTS}/after-phone-therapist-appointments.png`, fullPage: true });
const phonePatient = await session(375);
await phonePatient.setViewport({ width: 375, height: 800, isMobile: true, hasTouch: true });
await signIn(phonePatient, "patient", "patient.demo@example.com", "Demo-Patient-2026");
await waitText(phonePatient, "upcoming appointment");
await sleep(500);
const wrapped = await phonePatient.evaluate(() => [...document.querySelectorAll("a")].filter((a) => /^(My Appointments|Find a Therapist)$/.test(a.textContent.trim()) && a.offsetParent).map((a) => a.offsetHeight));
check("phone: dashboard buttons don't wrap", wrapped.length >= 2 && wrapped.every((h) => h <= 56), wrapped.join(","));
await phonePatient.screenshot({ path: `${SHOTS}/after-phone-dashboard.png`, fullPage: true });

await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
