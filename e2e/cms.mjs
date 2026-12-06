// The website's content in the admin portal (blog, reviews, FAQs), published to the live site
// without a redeploy (plan §7.1, §7.3).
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
  // An editor with unsaved text asks before the page is left; these checks leave on purpose.
  page.on("dialog", (d) => { if (d.type() === "beforeunload") void d.accept(); });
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
/** Sets a controlled input's value as typing would (date inputs can't be typed into reliably). */
const setValue = (page, sel, value) =>
  page.evaluate((s, v) => {
    const el = document.querySelector(s);
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value").set.call(el, v);
    el.dispatchEvent(new Event("input", { bubbles: true }));
  }, sel, value);
/** Flips the on/off switch without aiming the mouse: a toast can sit over it for a moment. */
const flipSwitch = (page) => page.$eval('[role="switch"]', (el) => el.click());
const clickLabel = (page, labelText) =>
  page.evaluate((l) => { const el = [...document.querySelectorAll("a[aria-label],button[aria-label]")].find((b) => b.getAttribute("aria-label") === l); if (!el) return false; el.click(); return true; }, labelText);
const hasAll = (page, texts) => page.evaluate((ts) => ts.every((t) => document.body.innerText.includes(t)), texts);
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
    if (await test(res.status(), text, page)) return true;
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
// The list re-renders after the article page, and slower on a busy dev server: a longer wait.
check("website: and listed on the blog", await untilSite(visitor, "/blog", (s, t) => t.includes(title) && t.includes("44 articles written by"), 45000));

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

// ---------- Reviews and FAQs ----------
const byLabel = (page, labelText) =>
  page.evaluate((l) => { const el = [...document.querySelectorAll("button[aria-label]")].find((b) => b.getAttribute("aria-label") === l && !b.disabled); if (!el) return false; el.click(); return true; }, labelText);
// The home page's later sections use content-visibility: auto, so off-screen text isn't in innerText: read the FAQ's own text.
const faqText = (page) => page.evaluate(() => document.querySelector("#faq")?.textContent ?? "");
const firstRow = (page) => page.evaluate(() => document.querySelector("main :is(ul, ol) li h2")?.textContent ?? "");
// The page's own text, sections off screen included (innerText leaves out content-visibility: auto ones).
const mainText = (page) => page.evaluate(() => document.querySelector("main")?.textContent ?? "");
await admin.goto(`${ADMIN}/website`, { waitUntil: "networkidle2" });
check(
  "admin: Website gathers the blog, reviews and FAQs",
  (await waitText(admin, "Reviews")) && (await hasAll(admin, ["Blog", "FAQs", "Videos", "Planned"])) &&
    (await admin.evaluate(() => document.querySelector('nav[aria-label="Admin"] a[aria-current="page"]')?.textContent === "All content")),
);
await axe(admin, "admin Website");

const question = `Synthetic question ${stamp}?`;
await admin.goto(`${ADMIN}/faqs`, { waitUntil: "networkidle2" });
check("admin FAQs: the home page's six questions, in order", (await waitText(admin, "6 of 6 on the website")) && (await firstRow(admin)) === "What happens at a first appointment?");
check("admin FAQs: current in the menu", await admin.evaluate(() => document.querySelector('nav[aria-label="Admin"] a[aria-current="page"]')?.textContent === "FAQs"));
await clickText(admin, "Add question");
await fill(admin, 'input[name="question"]', question);
// The answer tries to close the structured-data script tag: it must stay text.
const hostileAnswer = "Synthetic answer for the CMS check. </script><script>window.__cmsInjected = 1</script>";
await fill(admin, 'textarea[name="answer"]', hostileAnswer);
check(
  "editor: the show-on-website switch's knob sits inside its track",
  await admin.evaluate(() => {
    const track = document.querySelector('[role="switch"]').getBoundingClientRect();
    const knob = document.querySelector('[role="switch"] span').getBoundingClientRect();
    return knob.left >= track.left && knob.right <= track.right;
  }),
);
await axe(admin, "FAQ editor");
await clickText(admin, "Save");
check("admin FAQs: added at the end", (await waitText(admin, "Question added")) && (await waitText(admin, "7 of 7 on the website")));
check("website: the new question is on the home page", await untilSite(visitor, "/", async (s, t, page) => (await faqText(page)).includes(question)));
check(
  "website: an answer with </script> stays text in the search data and runs nothing",
  await visitor.evaluate((answer) => {
    if (window.__cmsInjected) return false;
    const blocks = [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => JSON.parse(s.textContent));
    const faq = blocks.find((b) => b["@type"] === "FAQPage");
    return Boolean(faq?.mainEntity?.some((q) => q.acceptedAnswer?.text === answer));
  }, hostileAnswer),
);
for (let i = 0; i < 6; i++) {
  await byLabel(admin, `Move "${question}" up`);
  await sleep(700);
}
check("admin FAQs: moved to the top", (await firstRow(admin)) === question);
check(
  "website: and it's the first question there",
  await untilSite(visitor, "/", (s, t, page) => page.evaluate((q) => document.querySelector("#faq button")?.textContent.includes(q) ?? false, question)),
);
await byLabel(admin, `Edit "${question}"`);
await admin.waitForSelector('[role="switch"]');
await flipSwitch(admin);
await clickText(admin, "Save");
check("admin FAQs: hidden", (await waitText(admin, "Hidden: only admins see it")) && (await waitText(admin, "6 of 7 on the website")));
check(
  "website: a hidden question is off the home page",
  await untilSite(visitor, "/", async (s, t, page) => {
    const faq = await faqText(page);
    return s === 200 && !faq.includes(question) && faq.includes("What happens at a first appointment?");
  }),
);
await byLabel(admin, `Edit "${question}"`);
await clickText(admin, "Delete");
await clickText(admin, "Yes, delete it");
check("admin FAQs: deleted, the old order back", (await waitText(admin, "6 of 6 on the website")) && (await firstRow(admin)) === "What happens at a first appointment?");

const reviewer = `Synthetic Reviewer ${stamp}`;
await admin.goto(`${ADMIN}/reviews`, { waitUntil: "networkidle2" });
check("admin reviews: the three published reviews", (await waitText(admin, "3 of 3 on the website")) && (await firstRow(admin)) === "Shanni P.");
await clickText(admin, "Add review");
await fill(admin, 'input[name="name"]', reviewer);
await admin.select('select[name="language"]', "es");
await fill(admin, 'textarea[name="quote"]', "Reseña sintética para la prueba del CMS.");
await clickText(admin, "Save");
check("admin reviews: one not in English needs its translation", await waitText(admin, "Add an English translation"));
await fill(admin, 'textarea[name="translation"]', "Synthetic review for the CMS check.");
await axe(admin, "review editor");
await clickText(admin, "Save");
check("admin reviews: added", (await waitText(admin, "Review added")) && (await waitText(admin, "4 of 4 on the website")));
check("website: the Reviews page shows it, with its translation", await untilSite(visitor, "/reviews", (s, t) => t.includes(reviewer) && t.includes("Synthetic review for the CMS check.")));
check("website: sign-in shows the first review", await untilSite(visitor, "/login", (s, t, page) => page.waitForFunction(() => document.body.innerText.includes("Shanni P."), { timeout: 8000 }).then(() => true, () => false)));
await byLabel(admin, "Edit the review by Shanni P.");
await admin.waitForSelector('[role="switch"]');
await flipSwitch(admin);
await clickText(admin, "Save");
await waitText(admin, "3 of 4 on the website");
check(
  "website: hide the first review, and sign-in shows the next",
  await untilSite(visitor, "/login", (s, t, page) => page.waitForFunction(() => document.body.innerText.includes("Esa O.") && !document.body.innerText.includes("Shanni P."), { timeout: 8000 }).then(() => true, () => false)),
);
await byLabel(admin, "Edit the review by Shanni P.");
await admin.waitForSelector('[role="switch"]');
await flipSwitch(admin);
await clickText(admin, "Save");
await waitText(admin, "4 of 4 on the website");
await byLabel(admin, `Edit the review by ${reviewer}`);
await clickText(admin, "Delete");
await clickText(admin, "Yes, delete it");
check("admin reviews: shown again, the synthetic one deleted", (await waitText(admin, "3 of 3 on the website")) && (await firstRow(admin)) === "Shanni P.");
check("website: the Reviews page is back to the published three", await untilSite(visitor, "/reviews", (s, t) => !t.includes(reviewer) && t.includes("Shanni P.") && t.includes("Judy N.")));
await axe(admin, "admin reviews");

// ---------- Podcast ----------
const episodeTitle = `Synthetic episode ${stamp}`;
await admin.goto(`${ADMIN}/podcast`, { waitUntil: "networkidle2" });
check("admin podcast: the 18 migrated episodes, all on the website", await waitText(admin, "18 of 18 on the website"));
await axe(admin, "admin podcast");
await clickText(admin, "Add episode");
await admin.waitForSelector('input[name="title"]', { timeout: 15000 });
await fill(admin, 'input[name="title"]', episodeTitle);
await fill(admin, 'input[name="season"]', "3");
await fill(admin, 'input[name="episode"]', "1");
await fill(admin, 'input[name="minutes"]', "7");
await setValue(admin, 'input[name="isoDate"]', new Date().toISOString().slice(0, 10));
await fill(admin, 'input[name="listenUrl"]', "https://example.com/not-rss");
await fill(admin, 'textarea[name="notes"]', `Synthetic show notes ${stamp}.`);
const episodeSlug = await admin.$eval('input[name="slug"]', (i) => i.value);
check("episode editor: the web address follows season, episode and title", episodeSlug === `s3e1-synthetic-episode-${stamp}`, episodeSlug);
await clickText(admin, "Save");
check("episode editor: only an rss.com link will do", await waitText(admin, "Paste the episode's rss.com link"));
await fill(admin, 'input[name="listenUrl"]', "https://rss.com/podcasts/theowpodcast/9990001/");
await axe(admin, "episode editor");
await clickText(admin, "Save");
check("episode editor: saved, and on the website", await waitText(admin, "Saved, and on the website"));
check("website: the episode's page, with its notes", await untilSite(visitor, `/podcasts/${episodeSlug}`, async (s, t, page) => s === 200 && (await mainText(page)).includes(episodeTitle) && (await mainText(page)).includes(`Synthetic show notes ${stamp}.`)));
check("website: and first in the podcast list", await untilSite(visitor, "/podcasts", async (s, t, page) => {
    const text = await mainText(page);
    return text.includes(episodeTitle) && text.indexOf(episodeTitle) < text.indexOf("The Real Reason Your Shoulder Hurts When You Sleep");
  }));
check("episode editor: its web address is fixed now", await admin.$eval('input[name="slug"]', (i) => i.readOnly));
await flipSwitch(admin);
await clickText(admin, "Save");
check("episode editor: hidden", await waitText(admin, "Saved, hidden"));
check("website: a hidden episode's page is gone", await untilSite(visitor, `/podcasts/${episodeSlug}`, (s) => s === 404));
await clickText(admin, "Delete episode");
await clickText(admin, "Yes, delete the episode");
check("admin podcast: deleted, back to the 18", (await waitText(admin, "18 of 18 on the website")) && !(await admin.evaluate((t) => document.body.innerText.includes(t), episodeTitle)));

// ---------- Videos ----------
const seriesName = `Synthetic series ${stamp}`;
const seriesSlug = `synthetic-series-${stamp}`;
await admin.goto(`${ADMIN}/videos`, { waitUntil: "networkidle2" });
check("admin videos: the seven series, in the old site's order", (await waitText(admin, "7 of 7 on the website")) && (await firstRow(admin)) === "The OW Podcast");
await clickText(admin, "Add series");
await fill(admin, 'input[name="name"]', seriesName);
check("series editor: the web address follows the name", (await admin.$eval('input[name="slug"]', (i) => i.value)) === seriesSlug);
await fill(admin, 'textarea[name="blurb"]', "Synthetic series for the CMS check.");
await admin.select('select[name="accent"]', "mint");
await clickText(admin, "Save");
check("admin videos: series added at the end", (await waitText(admin, "Series added")) && (await waitText(admin, "8 of 8 on the website")));
await clickLabel(admin, `Videos in the ${seriesName} series`);
check(
  "series screen: opens, still under Videos",
  (await waitText(admin, "No videos yet")) && (await admin.evaluate(() => document.querySelector('nav[aria-label="Admin"] a[aria-current="page"]')?.textContent === "Videos")),
);
const addVideo = async (link, videoTitle) => {
  await clickText(admin, "Add video");
  await admin.waitForSelector('input[name="link"]');
  await fill(admin, 'input[name="link"]', link);
  await fill(admin, 'input[name="title"]', videoTitle);
  await clickText(admin, "Save");
};
await addVideo("https://www.youtube.com/watch?v=SynthVid001", "Synthetic video one");
check("series screen: a video added from its YouTube link", (await waitText(admin, "Video added")) && (await waitText(admin, "youtu.be/SynthVid001")));
await addVideo("https://youtu.be/SynthVid002?si=x", "Synthetic video two");
await waitText(admin, "youtu.be/SynthVid002");
await addVideo("https://youtu.be/SynthVid001", "Synthetic duplicate");
check("series screen: the same video twice is refused", await waitText(admin, "already in this series"));
await axe(admin, "add-video dialog");
await clickText(admin, "Cancel");
await clickLabel(admin, "Move Synthetic video two up");
await sleep(800);
check("series screen: reordered", (await firstRow(admin)) === "Synthetic video two");
check(
  "website: the series page plays them in that order",
  await untilSite(visitor, `/videos/${seriesSlug}`, async (s, t, page) => {
    const text = await mainText(page);
    return s === 200 && text.includes(seriesName) && text.includes("Synthetic video one") && text.indexOf("Synthetic video two") < text.indexOf("Synthetic video one");
  }),
);
check("website: and /videos lists the series", await untilSite(visitor, "/videos", async (s, t, page) => (await mainText(page)).includes(seriesName)));
await axe(admin, "series screen");
await admin.goto(`${ADMIN}/videos`, { waitUntil: "networkidle2" });
await waitText(admin, "8 of 8 on the website");
await clickLabel(admin, `Edit the ${seriesName} series`);
await admin.waitForSelector('[role="switch"]');
check("series editor: a shown series' web address is fixed", await admin.$eval('input[name="slug"]', (i) => i.readOnly));
await flipSwitch(admin);
await clickText(admin, "Save");
check("admin videos: hidden", await waitText(admin, "7 of 8 on the website"));
check("website: a hidden series' page is gone", await untilSite(visitor, `/videos/${seriesSlug}`, (s) => s === 404));
await clickLabel(admin, `Edit the ${seriesName} series`);
await clickText(admin, "Delete");
await clickText(admin, "Yes, delete it");
check("admin videos: deleted, back to the seven", await waitText(admin, "7 of 7 on the website"));

// ---------- Resource Hub ----------
/** Picks an option in a labelled select, as a person choosing from it would. */
const choose = (page, labelText, optionText) =>
  page.evaluate((l, o) => {
    const el = document.querySelector(`select[aria-label="${l}"]`);
    const opt = el && [...el.options].find((x) => x.textContent === o);
    if (!opt) return false;
    Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, "value").set.call(el, opt.value);
    el.dispatchEvent(new Event("change", { bubbles: true }));
    return true;
  }, labelText, optionText);
const coreArticle = "4 Ways to Avoid Core Muscle Injury";
check("website: Programs doesn't suggest that article yet", await untilSite(visitor, "/programs", async (s, t, page) => s === 200 && !(await mainText(page)).includes(coreArticle), 5000));
await admin.goto(`${ADMIN}/resource-hub`, { waitUntil: "networkidle2" });
check("admin Resource Hub: the five areas and the Exercises page", (await waitText(admin, "Back pain & sciatica")) && (await hasAll(admin, ["Foot & ankle", "Follow-along video series", "Pilates with Dorothy"])));
await axe(admin, "admin Resource Hub");
check("Resource Hub: add an article to Foot & ankle", await choose(admin, "Add an article for Foot & ankle", coreArticle));
check("Resource Hub: take Pilates off the Exercises page", await clickLabel(admin, "Remove Pilates with Dorothy for the Exercises page"));
await clickText(admin, "Save changes");
check("Resource Hub: saved", await waitText(admin, "The Programs and Exercises pages show it"));
check("website: Programs suggests it now", await untilSite(visitor, "/programs", async (s, t, page) => (await mainText(page)).includes(coreArticle)));
check("website: Exercises no longer offers the Pilates series", await untilSite(visitor, "/exercises", async (s, t, page) => s === 200 && !(await mainText(page)).includes("Pilates with Dorothy")));
// Put them back as they were.
await clickLabel(admin, `Remove ${coreArticle} for Foot & ankle`);
await choose(admin, "Add a series for the Exercises page", "Pilates with Dorothy");
await clickText(admin, "Save changes");
await waitText(admin, "Saved");
check("website: and both back as they were", await untilSite(visitor, "/exercises", async (s, t, page) => (await mainText(page)).includes("Pilates with Dorothy")));

// ---------- Providers ----------
const widget = async () => (await (await fetch(`${API}/public/booking`)).json()).therapists.map((t) => t.name);
// Whichever demo therapist is bookable now: earlier suites change their hours.
const DEMO_THERAPISTS = [
  { name: "Dr. Orlando Walters", email: "therapist.demo@example.com" },
  { name: "Dr. Sam Rivera", email: "therapist2.demo@example.com" },
];
const bookableNow = await widget();
const doc = DEMO_THERAPISTS.find((t) => bookableNow.includes(t.name)) ?? DEMO_THERAPISTS[0];
check("booking widget: a demo therapist can be booked", bookableNow.includes(doc.name), bookableNow.join(", "));
await admin.goto(`${ADMIN}/providers`, { waitUntil: "networkidle2" });
check("admin providers: each therapist, bookable or why not", (await waitText(admin, doc.name)) && (await hasAll(admin, ["Bookable", "Account not approved"])));
await axe(admin, "admin providers");
await admin.evaluate((n) => [...document.querySelectorAll("main li a")].find((a) => a.textContent.includes(n))?.click(), doc.name);
await admin.waitForSelector('input[name="bio"], textarea[name="bio"]', { timeout: 15000 });
await axe(admin, "provider editor");
// The switch is named by its label.
const listedSwitch = () => clickLabel(admin, "In the directory");
check("provider editor: take them out of the directory", await listedSwitch());
await clickText(admin, "Save");
check("provider editor: saved, and the therapist is told", await waitText(admin, "is told in their notifications"));
check("booking widget: no longer offers them", !(await widget()).includes(doc.name));
const therapist = await session();
await therapist.goto(`${WEB}/login?portal=therapist`, { waitUntil: "networkidle2" });
await fill(therapist, 'input[name="email"]', doc.email);
await fill(therapist, 'input[name="password"]', "Demo-Therapist-2026");
await therapist.click('button[type="submit"]');
await therapist.waitForFunction(() => location.pathname.endsWith("/therapist"), { timeout: 20000 }).catch(() => {});
await therapist.goto(`${WEB}/therapist/profile`, { waitUntil: "networkidle2" });
check("therapist: their Profile says the practice took them out", await waitText(therapist, "The practice has taken you out of the directory"));
await therapist.goto(`${WEB}/therapist/notifications`, { waitUntil: "networkidle2" });
check("therapist: and a notification says so", await waitText(therapist, "You're out of the directory for now"));
await listedSwitch();
await clickText(admin, "Save");
await admin.waitForFunction(() => !document.body.innerText.includes("Taken out of the directory by the practice"), { timeout: 15000 }).catch(() => {});
check("booking widget: back in the directory", (await widget()).includes(doc.name));

// ---------- Pages ----------
/** The editor's save button reads "Save 2 changes" and so on. */
const saveChanges = (page) =>
  page.evaluate(() => { const b = [...document.querySelectorAll("button")].find((x) => /^Save \d+ changes?$/.test(x.textContent.trim()) && !x.disabled); b?.click(); return Boolean(b); });
const highlight = `Synthetic highlight ${stamp}`;
await admin.goto(`${ADMIN}/pages`, { waitUntil: "networkidle2" });
check("admin Pages: every page, as built", (await waitText(admin, "For therapists")) && (await hasAll(admin, ["Home", "About", "As built"])));
await axe(admin, "admin Pages");
await admin.evaluate(() => [...document.querySelectorAll("main li a")].find((a) => a.textContent.includes("About"))?.click());
await admin.waitForSelector('input[name="hero.highlight"]', { timeout: 15000 });
await fill(admin, 'input[name="hero.highlight"]', highlight);
await fill(admin, 'input[name="seo.title"]', `Synthetic About ${stamp}`);
check("page editor: shows the original beside a change", await waitText(admin, "Original: Doctor of Physical Therapy"));
await axe(admin, "page editor");
await saveChanges(admin);
check("page editor: saved", await waitText(admin, "The website shows it within moments"));
check(
  "website: About shows the new heading and search title",
  await untilSite(visitor, "/about", async (s, t, page) => (await mainText(page)).includes(highlight) && (await page.title()).startsWith(`Synthetic About ${stamp}`)),
);
await clickLabel(admin, "Put back the original heading, second part");
await clickLabel(admin, "Put back the original title in search results and browser tabs");
await saveChanges(admin);
await waitText(admin, "The website shows it within moments");
check("website: and back as built", await untilSite(visitor, "/about", async (s, t, page) => (await mainText(page)).includes("Doctor of Physical Therapy") && !(await mainText(page)).includes(highlight)));

await admin.goto(`${ADMIN}/pages/edit?id=home`, { waitUntil: "networkidle2" });
await admin.waitForSelector('textarea[name="hero.body"]', { timeout: 15000 });
await fill(admin, 'textarea[name="hero.body"]', `Synthetic intro ${stamp} by {nope}.`);
await saveChanges(admin);
check("page editor: an unknown placeholder is refused", await waitText(admin, "Unknown placeholder: {nope}"));
await fill(admin, 'textarea[name="hero.body"]', `Synthetic intro ${stamp} by {practitioner}.`);
await saveChanges(admin);
await waitText(admin, "The website shows it within moments");
check("website: placeholders are filled in", await untilSite(visitor, "/", async (s, t, page) => (await mainText(page)).includes(`Synthetic intro ${stamp} by Dr. Orlando Walters.`)));
await clickLabel(admin, "Put back the original introduction");
await saveChanges(admin);
await waitText(admin, "The website shows it within moments");
check("website: home back as built", await untilSite(visitor, "/", async (s, t, page) => !(await mainText(page)).includes(`Synthetic intro ${stamp}`)));

// ---------- Phones ----------
const phone = await session(375);
check("admin signs in on a phone", await adminSignIn(phone));
await phone.goto(`${ADMIN}/blog/edit`, { waitUntil: "networkidle2" });
await phone.waitForSelector('input[name="title"]', { timeout: 15000 });
await overflow(phone, "article editor");
await axe(phone, "article editor on a phone");
await phone.goto(`${ADMIN}/reviews`, { waitUntil: "networkidle2" });
await waitText(phone, "Shanni P.");
await overflow(phone, "admin reviews");
await axe(phone, "admin reviews on a phone");
await phone.goto(`${ADMIN}/podcast/edit`, { waitUntil: "networkidle2" });
await phone.waitForSelector('input[name="title"]', { timeout: 15000 });
await overflow(phone, "episode editor");
await axe(phone, "episode editor on a phone");
await phone.goto(`${ADMIN}/videos`, { waitUntil: "networkidle2" });
await waitText(phone, "The OW Podcast");
await overflow(phone, "admin videos");

check("no browser errors", browserErrors.length === 0, browserErrors.slice(0, 3).join(" | "));
await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
