// QA crawl (plan §9.1): every page, signed out and as each role, in one browser at six widths.
// For each page: status, axe (WCAG 2.2 AA) at 1440 and 375, no sideways scroll at 1440/1280/1024/768/375/320,
// no console errors or failed requests, no requests to third parties, no broken images, and the right
// title, canonical and noindex. Screenshots at 1440 and 375 for the visual review (Chrome only).
//   node crawl.mjs chrome|edge|firefox <out dir>      (CRAWL_ONLY=public,patient,therapist,admin to limit it)
// Firefox: install a test copy with `npx @puppeteer/browsers install firefox@stable --path <dir>`
// and point BROWSER_PATH at its executable.
import puppeteer from "puppeteer-core";
import fs from "node:fs";
import { createHmac } from "node:crypto";
import { createRequire } from "node:module";

const AXE = fs.readFileSync(createRequire(import.meta.url).resolve("axe-core/axe.min.js"), "utf8");
const BROWSER = process.argv[2] ?? "chrome";
const OUT = process.argv[3] ?? "shots/crawl";
const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const ADMIN = process.env.E2E_ADMIN ?? "http://localhost:3001";
const API = process.env.E2E_API ?? "http://localhost:4000";
const ADMIN_SECRET = "JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP";
const WIDTHS = [1440, 1280, 1024, 768, 375, 320];
const AXE_WIDTHS = new Set([1440, 375]);
const SHOT_WIDTHS = BROWSER === "chrome" ? new Set([1440, 375]) : new Set();
const PATHS = {
  chrome: "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe",
  edge: "C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe",
};

function totp(secret, at = Math.floor(Date.now() / 30000)) {
  const A = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567"; let bits = 0, v = 0; const out = [];
  for (const ch of secret) { v = (v << 5) | A.indexOf(ch); bits += 5; if (bits >= 8) { out.push((v >>> (bits - 8)) & 255); bits -= 8; v &= (1 << bits) - 1; } }
  const msg = Buffer.alloc(8); msg.writeBigUInt64BE(BigInt(at));
  const h = createHmac("sha1", Buffer.from(out)).update(msg).digest(); const o = h[h.length - 1] & 15;
  return String((((h[o] & 127) << 24) | (h[o + 1] << 16) | (h[o + 2] << 8) | h[o + 3]) % 1e6).padStart(6, "0");
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const get = async (path) => (await fetch(`${API}${path}`)).json();

// Real addresses for the pages that take one.
const [{ articles }, { episodes }, { categories }] = await Promise.all([get("/public/articles"), get("/public/podcast"), get("/public/videos")]);
const PUBLIC = [
  "/", "/about", "/physical-therapy", "/for-patients", "/for-therapists", "/programs", "/exercises", "/resources",
  "/blog", `/blog/${articles[0].slug}`, "/podcasts", `/podcasts/${episodes[0].slug}`, "/videos", `/videos/${categories[0].slug}`,
  "/reviews", "/contact", "/services/back-pain", "/privacy", "/terms", "/notice-of-privacy-practices",
  "/login", "/signup", "/forgot-password", "/verify-email", "/no-such-page",
];
const PATIENT = ["", "/appointments", "/find-therapist", "/programs", "/exercises", "/messages", "/notifications", "/profile", "/settings", "/video"].map((p) => `/patient${p}`);
const THERAPIST = ["", "/appointments", "/calendar", "/patients", "/programs", "/exercises", "/messages", "/notifications", "/profile", "/settings", "/earnings", "/reports", "/video"].map((p) => `/therapist${p}`);
const ADMIN_PAGES = [
  "/", "/users", "/appointments", "/messages", "/website", "/blog", "/blog/edit", "/reviews", "/faqs", "/videos", "/podcast", "/podcast/edit",
  "/resource-hub", "/providers", "/pages", "/pages/edit?id=about", "/exercises", "/team", "/audit",
];

const browser = await puppeteer.launch({
  browser: BROWSER === "firefox" ? "firefox" : "chrome",
  executablePath: process.env.BROWSER_PATH ?? PATHS[BROWSER],
  headless: true,
});
fs.mkdirSync(`${OUT}/${BROWSER}`, { recursive: true });

const report = [];
const ownOrigins = new Set([WEB, ADMIN, API].map((u) => new URL(u).origin));

async function context() {
  const ctx = await browser.createBrowserContext();
  // Firefox, just started, can discard the first tab while creating it; one retry settles it.
  const page = await ctx.newPage().catch(async () => (await sleep(1500), ctx.newPage()));
  page.setDefaultNavigationTimeout(90_000);
  await page.setViewport({ width: 1440, height: 900 });
  // Reduced motion shows every scroll-reveal section at once, so axe and the screenshots see the whole page.
  await page.emulateMediaFeatures([{ name: "prefers-reduced-motion", value: "reduce" }]).catch(() => {});
  return page;
}

/**
 * Scrolls to the end and back, so lazy images load before a full-page screenshot. Sections use
 * `content-visibility: auto`, which a full-page capture doesn't paint off screen, so it's lifted
 * for the screenshot (after every check has run).
 */
async function scrollThrough(page) {
  await page.addStyleTag({ content: "*{content-visibility:visible!important}" }).catch(() => {});
  await page.evaluate(async () => {
    const step = Math.max(200, window.innerHeight * 0.8);
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo(0, y);
      await new Promise((r) => setTimeout(r, 120));
    }
    window.scrollTo(0, 0);
  });
  await page.waitForNetworkIdle({ idleTime: 400, timeout: 10000 }).catch(() => {});
}

async function fill(page, sel, value) {
  await page.waitForSelector(sel, { timeout: 15000 });
  await page.click(sel, { clickCount: 3 });
  await page.keyboard.press("Backspace");
  await page.type(sel, value);
}

async function signIn(page, portal, email, password) {
  await page.goto(`${WEB}/login?portal=${portal}`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', email);
  await fill(page, 'input[name="password"]', password);
  await page.click('button[type="submit"]');
  await page.waitForFunction((p) => location.pathname === `/${p}`, { timeout: 30000 }, portal);
}

async function adminSignIn(page) {
  const used = Math.floor(Date.now() / 30000);
  while (Math.floor(Date.now() / 30000) === used) await sleep(500); // a fresh code step, never one another suite used
  await page.goto(`${ADMIN}/login`, { waitUntil: "networkidle2" });
  await fill(page, 'input[name="email"]', "admin.demo@example.com");
  await fill(page, 'input[name="password"]', "Demo-Admin-2026");
  await fill(page, 'input[name="code"]', totp(ADMIN_SECRET));
  await page.click('button[type="submit"]');
  await page.waitForFunction(() => document.body.innerText.includes("Welcome,"), { timeout: 30000 });
}

/** One page, every width. `kind`: public, portal or admin (portal and admin must be noindex). */
async function check(page, base, path, kind) {
  const issues = [];
  const consoleErrors = [];
  const failed = [];
  const thirdParty = new Set();
  // Not errors: 401/403/404 the page expects, and Next falling back to a full load when the crawl
  // cuts a link prefetch short (Firefox logs that one).
  const onConsole = (m) => {
    if (m.type() === "error" && !/status of 40[134]|Falling back to browser navigation/.test(m.text())) consoleErrors.push(m.text().slice(0, 140));
  };
  // Requests the browser cancelled itself (lazy images and prefetches cut short by a resize or a new page).
  const onFailed = (r) => { if (!/net::ERR_ABORTED|NS_BINDING_ABORTED/.test(r.failure()?.errorText ?? "")) failed.push(`${r.failure()?.errorText} ${r.url().slice(0, 100)}`); };
  const onResponse = (r) => { if (r.status() >= 500) failed.push(`${r.status()} ${r.url().slice(0, 100)}`); };
  const onRequest = (r) => {
    const url = r.url();
    if (/^(data|blob):/.test(url)) return;
    const origin = new URL(url).origin;
    if (!ownOrigins.has(origin)) thirdParty.add(origin);
  };
  page.on("console", onConsole);
  page.on("requestfailed", onFailed);
  page.on("response", onResponse);
  page.on("request", onRequest);
  try {
    await page.setViewport({ width: 1440, height: 900 });
    const res = await page.goto(`${base}${path}`, { waitUntil: "networkidle2" });
    const status = res?.status() ?? 0;
    const expected = path === "/no-such-page" ? 404 : 200;
    if (status !== expected) issues.push(`status ${status}, expected ${expected}`);
    await sleep(800); // client-rendered portals finish their first fetch
    const meta = await page.evaluate(() => ({
      title: document.title,
      canonical: document.querySelector('link[rel="canonical"]')?.getAttribute("href") ?? null,
      robots: document.querySelector('meta[name="robots"]')?.getAttribute("content") ?? "",
      h1: document.querySelectorAll("h1").length,
    }));
    if (!meta.title) issues.push("no <title>");
    if (meta.h1 !== 1 && path !== "/no-such-page") issues.push(`${meta.h1} <h1> elements`);
    if (kind === "public" && expected === 200 && !/login|signup|forgot|verify|privacy|terms|notice/.test(path) && !meta.canonical) issues.push("no canonical");
    if (kind !== "public" && !/noindex/.test(meta.robots)) issues.push("not noindex");
    for (const width of WIDTHS) {
      await page.setViewport({ width, height: width < 600 ? 812 : 900, isMobile: false });
      await sleep(250);
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      if (overflow > 1) issues.push(`sideways scroll ${overflow}px at ${width}`);
      if (AXE_WIDTHS.has(width)) {
        await page.evaluate(AXE); // axe-core, injected into the page under test
        const violations = await page.evaluate(async () =>
          (await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"] } })).violations.map((v) => `${v.id}(${v.nodes.length})`),
        );
        if (violations.length) issues.push(`axe at ${width}: ${violations.join(", ")}`);
        const broken = await page.evaluate(() => [...document.images].filter((i) => i.complete && i.naturalWidth === 0 && i.getAttribute("src")).map((i) => i.getAttribute("src").slice(0, 80)));
        if (broken.length) issues.push(`broken images: ${broken.join(", ")}`);
      }
      if (SHOT_WIDTHS.has(width)) {
        await scrollThrough(page);
        const name = `${kind}${path.replace(/[/?=]/g, "_") || "_home"}-${width}`;
        await page.screenshot({ path: `${OUT}/${BROWSER}/${name}.png`, fullPage: true });
      }
    }
  } catch (err) {
    issues.push(`crashed: ${String(err.message).slice(0, 160)}`);
  } finally {
    page.off("console", onConsole);
    page.off("requestfailed", onFailed);
    page.off("response", onResponse);
    page.off("request", onRequest);
  }
  if (consoleErrors.length) issues.push(`console: ${[...new Set(consoleErrors)].slice(0, 2).join(" | ")}`);
  if (failed.length) issues.push(`failed requests: ${[...new Set(failed)].slice(0, 2).join(" | ")}`);
  if (thirdParty.size) issues.push(`third parties: ${[...thirdParty].join(", ")}`);
  report.push({ kind, path, issues });
  console.log(`${issues.length ? "ISSUE" : "OK   "}  ${kind.padEnd(9)} ${path}${issues.length ? "  — " + issues.join("; ") : ""}`);
}

// CRAWL_ONLY=public,admin limits the run to those areas.
const only = (kind) => !process.env.CRAWL_ONLY || process.env.CRAWL_ONLY.split(",").includes(kind);

if (only("public")) {
  const visitor = await context();
  for (const path of PUBLIC) await check(visitor, WEB, path, "public");
}
if (only("patient")) {
  const patient = await context();
  await signIn(patient, "patient", "patient.demo@example.com", "Demo-Patient-2026");
  for (const path of PATIENT) await check(patient, WEB, path, "patient");
}
if (only("therapist")) {
  const therapist = await context();
  await signIn(therapist, "therapist", "therapist.demo@example.com", "Demo-Therapist-2026");
  for (const path of THERAPIST) await check(therapist, WEB, path, "therapist");
}
if (only("admin")) {
  const admin = await context();
  await check(admin, ADMIN, "/login", "admin");
  await adminSignIn(admin);
  for (const path of ADMIN_PAGES) await check(admin, ADMIN, path, "admin");
}

await browser.close();
fs.writeFileSync(`${OUT}/${BROWSER}/report.json`, JSON.stringify(report, null, 2));
const bad = report.filter((r) => r.issues.length);
console.log(`\n${BROWSER}: ${report.length - bad.length}/${report.length} pages clean`);
process.exit(bad.length ? 1 : 0);
