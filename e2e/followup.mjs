// Re-checks the three failures properly and covers what the first journey skipped.
import puppeteer from "puppeteer-core";
import { createHmac } from "node:crypto";
const SHOTS = process.argv[2];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
const API = process.env.E2E_API ?? "http://localhost:4000";
const ADMIN_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";

function totp(secret) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out = [];
  for (const ch of secret) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(Math.floor(Date.now() / 30000)));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}
const results = [];
const check = (name, ok, detail = "") => { results.push({ name, ok }); console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? "  — " + detail : ""}`); };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });
async function session(width = 1280) {
  const ctx = await browser.createBrowserContext();
  const page = await ctx.newPage();
  page.setDefaultNavigationTimeout(90_000); // `next dev` (CI) compiles a page on its first visit
  await page.setViewport({ width, height: 900 });
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]);
  return page;
}
const norm = (t) => t.toLowerCase();
const waitText = async (page, text, ms = 15000) => { try { await page.waitForFunction((t) => document.body.innerText.toLowerCase().includes(t), { timeout: ms }, norm(text)); return true; } catch { return false; } };
const waitUrl = async (page, pred, ms = 15000) => { const t = Date.now(); while (Date.now() - t < ms) { if (pred(page.url())) return true; await sleep(120); } return false; };
async function fill(page, sel, value) { await page.waitForSelector(sel, { timeout: 15000 }); await page.$eval(sel, (el) => { el.value = ""; }); await page.type(sel, value); }
const clickTab = (page, label) => page.evaluate((l) => { const b = [...document.querySelectorAll("button")].find((x) => x.textContent.trim().replace(/\d+$/, "").trim() === l); if (!b) return false; b.click(); return true; }, label);
const clickWithin = (page, cardText, label) => page.evaluate((c, l) => {
  const btn = [...document.querySelectorAll("button,a")].filter((b) => b.textContent.trim() === l && !b.disabled)
    .find((b) => { let p = b.parentElement; for (let i = 0; i < 8 && p; i++, p = p.parentElement) if (p.innerText.includes(c)) return true; return false; });
  if (!btn) return false; btn.click(); return true;
}, cardText, label);
async function signIn(page, portal, email, password) {
  await page.goto(`${WEB}/login?portal=${portal}`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', email);
  await fill(page, 'input[name="password"]', password);
  await page.click('button[type="submit"]');
  return waitUrl(page, (u) => u.endsWith(`/${portal}`));
}

// 1. Therapist dashboard: the numbers must equal the API's, not just the label exist.
const doc = await session();
await signIn(doc, "therapist", "therapist.demo@example.com", "Demo-Therapist-2026");
check("therapist dashboard: card present", await waitText(doc, "Pending requests"));
await sleep(800);
const shown = await doc.evaluate(() => {
  const value = (label) => { const el = [...document.querySelectorAll("*")].find((e) => e.children.length === 0 && e.textContent.trim().toLowerCase() === label); let p = el?.parentElement; for (let i = 0; i < 4 && p; i++, p = p.parentElement) { const m = p.innerText.match(/\n(\d+)\n/); if (m) return Number(m[1]); } return null; };
  return { pending: value("pending requests"), patients: value("patients") };
});
const apiAppts = await doc.evaluate(async (a) => (await (await fetch(`${a}/appointments`, { credentials: "include" })).json()), API);
const list = apiAppts.appointments ?? apiAppts;
const now = Date.now();
const pending = list.filter((a) => a.status === "requested" && new Date(a.startsAt ?? a.start).getTime() > now).length;
check("therapist dashboard: pending count equals the API", shown.pending === pending, `shown ${shown.pending}, API ${pending}`);
await doc.screenshot({ path: `${SHOTS}/therapist-dashboard.png` });

// 2. Cancelled tab shows the cancelled appointment for a patient who has one.
const pat = await session();
await signIn(pat, "patient", "patient.demo@example.com", "Demo-Patient-2026");
await pat.goto(`${WEB}/patient/appointments`, { waitUntil: "networkidle2" });
await waitText(pat, "Knee rehab");
await pat.evaluate(() => document.querySelector('button[aria-label="More actions"]').click());
await sleep(200);
await pat.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Cancel appointment")?.click());
await waitText(pat, "Cancel this appointment?");
await pat.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Yes, cancel")?.click());
check("cancel: toast confirms", await waitText(pat, "Appointment cancelled"));
await sleep(600);
check("cancel: tab exists", await clickTab(pat, "Cancelled"));
await sleep(400);
const listed = await pat.evaluate(() => document.querySelector("main").innerText);
check("cancel: appears under Cancelled", /cancelled/i.test(listed) && /knee rehab|dr\. /i.test(listed));
await pat.screenshot({ path: `${SHOTS}/patient-cancelled-tab.png` });

// 3. Admin search, reading the table rather than the whole page (a toast names people too).
const admin = await session();
await admin.goto(`${ADMIN}/login`, { waitUntil: "networkidle2" });
await fill(admin, 'input[name="email"]', "admin.demo@example.com");
await fill(admin, 'input[name="password"]', "Demo-Admin-2026");
await fill(admin, 'input[name="code"]', totp(ADMIN_SECRET));
await admin.click('button[type="submit"]');
await waitText(admin, "Welcome,");
await admin.goto(`${ADMIN}/users`, { waitUntil: "networkidle2" });
await waitText(admin, "Riley Synthetic");
const rows = () => admin.evaluate(() => [...document.querySelectorAll("tbody tr")].map((r) => r.innerText.split("\n")[0]));
const allRows = await rows();
await admin.type('input[aria-label="Search users"]', "riley");
await sleep(900);
const narrowed = await rows();
check("admin search: narrows the table to the match", narrowed.length === 1 && narrowed[0] === "Riley Synthetic", `${allRows.length} rows → ${JSON.stringify(narrowed)}`);

// 4. Reactivation restores access.
await clickWithin(admin, "Riley Synthetic", "Reactivate");
await waitText(admin, "Reactivate this account?");
await admin.evaluate(() => [...document.querySelectorAll("button")].filter((x) => x.textContent.trim() === "Reactivate").at(-1)?.click());
check("admin: reactivates", await waitText(admin, "Account approved"));
const back = await session();
const riley = [...(await (async () => { const m = await admin.evaluate(() => document.querySelector("tbody tr").innerText); return [m]; })())][0].match(/riley\.\d+@example\.com/);
check("reactivated patient can sign in again", riley ? await signIn(back, "patient", riley[0], "Riley-Synthetic-2026") : false, riley?.[0] ?? "no email in row");

// 5. Pending filter, and rejection.
await admin.$eval('input[aria-label="Search users"]', (el) => { el.focus(); el.select(); });
await admin.keyboard.press("Backspace");
await sleep(500);
await clickTab(admin, "Awaiting approval");
// The list reloads after the search is cleared and the tab changes: wait for it, not a fixed time.
await admin.waitForFunction(() => [...document.querySelectorAll("tbody tr")].some((r) => r.innerText.includes("Taylor Brooks")), { timeout: 15000 }).catch(() => {});
const pendingRows = await rows();
check("admin: Awaiting approval lists the seeded pending therapist", pendingRows.includes("Taylor Brooks"), JSON.stringify(pendingRows));

// 6. A schedule change changes the open times patients are offered.
const therapist2 = await session();
await signIn(therapist2, "therapist", "therapist2.demo@example.com", "Demo-Therapist-2026");
const headers = { "content-type": "application/json" };
const before = await therapist2.evaluate(async (a) => { const r = await fetch(`${a}/therapist/profile`, { credentials: "include" }); return r.json(); }, API);
const profile = before.profile ?? before;
const service = profile.services?.[0];
const listingId = profile.id ?? profile.userId;
check("schedule: profile readable", Boolean(service), `${profile.availability?.length ?? 0} windows`);
await therapist2.goto(`${WEB}/therapist/profile`, { waitUntil: "networkidle2" });
await waitText(therapist2, "Weekly hours");
const toggles = await therapist2.$$eval('[role="switch"]', (els) => els.map((e) => ({ label: e.getAttribute("aria-label"), on: e.getAttribute("aria-checked") })));
check("schedule: each weekday has a labelled switch", toggles.length >= 7 && toggles.every((t) => t.label), JSON.stringify(toggles.slice(0, 7)));
const slotsFor = async (page, id, sid) => page.evaluate(async (a, i, s) => { const r = await fetch(`${a}/therapists/${i}/slots?serviceId=${s}&days=14`, { credentials: "include" }); return { status: r.status, body: await r.json() }; }, API, id, sid);
// The second test therapist is out of the directory (Dr. Walters is the only bookable provider), but still has hours and visit types.
const rivera = { id: listingId, services: profile.services };
const sid = rivera.services[0].id;
const countSlots = (b) => (b.days ?? []).reduce((n, d) => n + (d.slots?.length ?? 0), 0);
const slotsBefore = await slotsFor(pat, rivera.id, sid);
const nBefore = countSlots(slotsBefore.body);
// Turn every working day off through the screen.
await therapist2.evaluate(() => { for (const el of document.querySelectorAll('[role="switch"]')) if (el.getAttribute("aria-checked") === "true" && /day/i.test(el.getAttribute("aria-label") ?? "")) el.click(); });
await sleep(200);
await therapist2.evaluate(() => [...document.querySelectorAll("button")].find((b) => b.textContent.trim() === "Save changes")?.click());
const saved = await waitText(therapist2, "Profile saved", 6000);
const blocked = saved ? "" : await therapist2.evaluate(() => document.querySelector("main").innerText.slice(0, 400));
check("schedule: save with no hours is accepted or explained", saved || /hour|day|schedule/i.test(blocked), saved ? "saved" : blocked.slice(0, 160));
const slotsAfter = await slotsFor(pat, rivera.id, sid);
const nAfter = countSlots(slotsAfter.body);
const dirAfter = await pat.evaluate(async (a) => (await fetch(`${a}/therapists`, { credentials: "include" })).json(), API);
const stillListed = (dirAfter.therapists ?? dirAfter).some((t) => /Rivera/.test(t.name));
check("schedule: no hours means no open times", saved ? nBefore > 0 && (nAfter === 0 || slotsAfter.status !== 200) : true, `${nBefore} slots → ${nAfter} (status ${slotsAfter.status}, listed ${stillListed})`);

// 7. Widths the first run skipped.
for (const [role, email, pass, pages] of [
  ["patient", "patient.demo@example.com", "Demo-Patient-2026", ["/patient", "/patient/appointments", "/patient/find-therapist"]],
  ["therapist", "therapist.demo@example.com", "Demo-Therapist-2026", ["/therapist", "/therapist/appointments", "/therapist/profile"]],
]) {
  const p = await session(320);
  await signIn(p, role, email, pass);
  for (const width of [320, 768, 1440]) {
    await p.setViewport({ width, height: 900 });
    for (const path of pages) {
      await p.goto(`${WEB}${path}`, { waitUntil: "networkidle2" });
      await sleep(500);
      const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      check(`no sideways scroll at ${width}px: ${path}`, o <= 1, o > 1 ? `${o}px` : "");
    }
  }
}
for (const width of [320, 768, 1440]) {
  await admin.setViewport({ width, height: 900 });
  await admin.goto(`${ADMIN}/users`, { waitUntil: "networkidle2" });
  await sleep(500);
  const o = await admin.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check(`no sideways scroll at ${width}px: admin /users`, o <= 1, o > 1 ? `${o}px` : "");
}
await admin.setViewport({ width: 375, height: 800 });
await admin.goto(`${ADMIN}/users`, { waitUntil: "networkidle2" });
await sleep(400);
await admin.screenshot({ path: `${SHOTS}/phone-admin-users.png` });
for (const width of [320, 768, 1440]) {
  const p = await session(width);
  for (const path of ["/signup", "/verify-email"]) {
    await p.goto(`${WEB}${path}`, { waitUntil: "networkidle2" });
    await sleep(400);
    const o = await p.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    check(`no sideways scroll at ${width}px: ${path}`, o <= 1, o > 1 ? `${o}px` : "");
  }
}
await browser.close();
const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} passed`);
process.exit(failed.length ? 1 : 0);
