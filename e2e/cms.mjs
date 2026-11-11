// The blog in the admin portal, published to the live site without a redeploy (plan §7.1, §7.3).
// Needs the API to reach the website's revalidation endpoint: start the API with
// WEB_REVALIDATE_URL=<web>/api/revalidate and REVALIDATE_SECRET, and the web app with the same secret.
//   node cms.mjs shots
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";
const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const SHOTS = process.argv[2];
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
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
/** A tab's text includes its count ("Scheduled 1"), so match the label at the start; true once it's the selected one. */
const clickTab = (page, label) =>
  page.evaluate((l) => { const el = [...document.querySelectorAll("button[aria-pressed]")].find((b) => b.textContent.trim().startsWith(l)); if (!el) return false; el.click(); return true; }, label);
const tabSelected = (page, label) =>
  page.waitForFunction((l) => [...document.querySelectorAll('button[aria-pressed="true"]')].some((b) => b.textContent.trim().startsWith(l)), { timeout: 5000 }, label).then(() => true, () => false);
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

/** A code works once per 30-second step: never resend one, and if another suite just used it, try the next step. */
let lastStep = -1;
async function adminSignIn(page) {
  for (let attempt = 0; attempt < 2; attempt++) {
    while (Math.floor(Date.now() / 30000) === lastStep) await sleep(500);
    await page.goto(`${ADMIN}/login`, { waitUntil: "networkidle2" });
    await fill(page, 'input[name="email"]', "admin.demo@example.com");
    await fill(page, 'input[name="password"]', "Demo-Admin-2026");
    lastStep = Math.floor(Date.now() / 30000);
    await fill(page, 'input[name="code"]', totp(ADMIN_SECRET, lastStep));
    await page.click('button[type="submit"]');
    if (await waitText(page, "Welcome,", 10000)) return true;
  }
  return false;
}

/** Loads a public page until it says (or stops saying) something: the site refreshes within moments of a change. */
async function untilSite(page, path, test, ms = 20000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    const res = await page.goto(`${WEB}${path}`, { waitUntil: "domcontentloaded" });
    const text = await page.evaluate(() => document.body.innerText);
    if (test(res.status(), text)) return true;
    await sleep(1000);
  }
  return false;
}

const stamp = Date.now();
const title = `Synthetic CMS article ${stamp}`;
const slug = `synthetic-cms-article-${stamp}`;
const firstLine = `Synthetic opening line ${stamp}.`;
const edited = `Synthetic line added after publishing ${stamp}.`;

// ---------- The public blog reads from the API ----------
const visitor = await session();
check("public blog: the 43 migrated articles, read from the API", await untilSite(visitor, "/blog", (s, t) => s === 200 && t.includes("43 articles written by")));
check("public article: a migrated one opens", await untilSite(visitor, "/blog/4-ways-to-avoid-core-muscle-injury", (s, t) => s === 200 && t.includes("4 Ways to Avoid Core Muscle Injury")));

// ---------- Admin writes and publishes ----------
const admin = await session();
check("admin signs in", await adminSignIn(admin));
await admin.goto(`${ADMIN}/blog`, { waitUntil: "networkidle2" });
check("admin blog: lists the published articles", (await waitText(admin, "4 Ways to Avoid Core Muscle Injury")) && (await admin.evaluate(() => /Published\s*43/.test(document.body.innerText))));
await axe(admin, "admin blog list");
await clickText(admin, "New article");
await admin.waitForSelector('input[name="title"]', { timeout: 15000 });
await fill(admin, 'input[name="title"]', title);
check("editor: the web address follows the title", (await admin.$eval('input[name="slug"]', (i) => i.value)) === slug);
await clickText(admin, "Save draft");
check("editor: an empty article is refused", await waitText(admin, "Write the article first"));
await admin.select('select[name="category"]', "Knee");
await fill(admin, 'textarea[name="excerpt"]', "Synthetic summary for the CMS check: what a click in the knee usually means.");
await fill(admin, 'textarea[name="body"]', `${firstLine}\n\n## Synthetic heading\n\n- First point\n- Second point`);
await clickText(admin, "Preview");
check("editor: the preview shows the heading and list", (await waitText(admin, "Synthetic heading")) && (await admin.evaluate(() => document.querySelectorAll("main ul li").length >= 2)));
await axe(admin, "article editor, preview");
await clickText(admin, "Edit");
await clickText(admin, "Save draft");
check("editor: draft saved", await waitText(admin, "Draft saved"));
check("draft: not on the website", await untilSite(visitor, `/blog/${slug}`, (s) => s === 404, 8000));
await clickText(admin, "Publish now");
check("editor: published", await waitText(admin, "It's on the website now"));
await shot(admin, "cms-editor");
check("website: the new article is live", await untilSite(visitor, `/blog/${slug}`, (s, t) => s === 200 && t.includes(title) && t.includes(firstLine)));
check("website: and listed on the blog", await untilSite(visitor, "/blog", (s, t) => t.includes(title) && t.includes("44 articles written by")));

// ---------- Edit a live article: no redeploy ----------
check("editor: a live article's web address is fixed", await admin.$eval('input[name="slug"]', (i) => i.readOnly));
await admin.evaluate(() => document.querySelector('textarea[name="body"]').focus());
await admin.keyboard.down("Control"); await admin.keyboard.press("End"); await admin.keyboard.up("Control");
await admin.keyboard.type(`\n\n${edited}`);
await clickText(admin, "Save changes");
check("editor: saved and updated on the website", await waitText(admin, "Saved, and updated on the website"));
check("website: the change is live within moments", await untilSite(visitor, `/blog/${slug}`, (s, t) => t.includes(edited)));

// ---------- Take it down, then schedule it ----------
await clickText(admin, "Take off the website");
check("editor: taken off the website", await waitText(admin, "It's a draft again"));
check("website: the article is gone", await untilSite(visitor, `/blog/${slug}`, (s) => s === 404));
check("website: and off the blog list", await untilSite(visitor, "/blog", (s, t) => !t.includes(title) && t.includes("43 articles written by")));
await clickText(admin, "Schedule");
check("editor: scheduled for tomorrow", await waitText(admin, "Scheduled for"));
check("website: a scheduled article stays off until its time", await untilSite(visitor, `/blog/${slug}`, (s) => s === 404, 8000));
await admin.goto(`${ADMIN}/blog`, { waitUntil: "networkidle2" });
await waitText(admin, "4 Ways to Avoid Core Muscle Injury");
await clickTab(admin, "Scheduled");
check("admin blog: under Scheduled, and the tab says it's selected", (await tabSelected(admin, "Scheduled")) && (await waitText(admin, title)));

// ---------- Phones ----------
const phone = await session(375);
check("admin signs in on a phone", await adminSignIn(phone));
await phone.goto(`${ADMIN}/blog/edit`, { waitUntil: "networkidle2" });
await phone.waitForSelector('input[name="title"]', { timeout: 15000 });
await overflow(phone, "article editor");
await axe(phone, "article editor on a phone");

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
