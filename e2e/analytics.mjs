// GA4 runs on public pages only (plan §5.8). Needs a web build with a test ID:
//   NEXT_PUBLIC_GA_ID=G-TEST12345 npm run build -w @owalter/web, then npm start.
// Loads Google's real gtag.js, but every hit is recorded and aborted: nothing reaches Google.
import puppeteer from "puppeteer-core";

const WEB = process.env.E2E_WEB ?? "http://localhost:3000";
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const results = [];
const check = (name, ok, detail = "") => {
  results.push(ok);
  console.log(`${ok ? "PASS" : "FAIL"}  ${name}${detail ? `  — ${detail}` : ""}`);
};

const browser = await puppeteer.launch({ executablePath: process.env.CHROME_PATH ?? "C:/Program Files (x86)/Google/Chrome/Application/chrome.exe", headless: true });

async function session() {
  const page = await (await browser.createBrowserContext()).newPage();
  page.setDefaultNavigationTimeout(90_000); // `next dev` (CI) compiles a page on its first visit
  await page.setViewport({ width: 1280, height: 900 });
  const hits = [];
  const tags = [];
  await page.setRequestInterception(true);
  page.on("request", (req) => {
    const url = req.url();
    if (/googletagmanager\.com\/gtag\/js/.test(url)) {
      tags.push(url);
      return req.continue();
    }
    if (/google-analytics\.com|analytics\.google\.com|doubleclick\.net|google\.com\/(ccm|pagead)/.test(url)) {
      const params = new URL(url).searchParams;
      // GA4 batches: the event name is in the URL for one event, in the body for several.
      const events = [params.get("en"), ...[...(req.postData() ?? "").matchAll(/(?:^|&)en=([^&\s]+)/gm)].map((m) => m[1])].filter(Boolean);
      hits.push({ path: new URL(params.get("dl") ?? "http://x/").pathname, events });
      return req.abort();
    }
    req.continue();
  });
  return { page, hits, tags };
}

const sent = (hits, event) => hits.some((h) => h.events.includes(event));
const waitFor = async (hits, event, ms = 20000) => {
  for (let t = 0; t < ms && !sent(hits, event); t += 250) await sleep(250);
  return sent(hits, event);
};
const describe = (hits) => hits.map((h) => `${h.events.join("+") || "?"}@${h.path}`).join(", ");
const clickLink = (page, href) => page.evaluate((h) => [...document.querySelectorAll("a")].find((a) => a.getAttribute("href") === h)?.click(), href);

// A public page: gtag loads and a page view goes out.
const { page, hits, tags } = await session();
await page.goto(`${WEB}/`, { waitUntil: "networkidle2" });
check("public page loads gtag", tags.length === 1, tags[0]);
check("public page sends a page view", await waitFor(hits, "page_view"), describe(hits));

// An event from a public page, then an in-app move to sign-in before the batch is sent,
// and an event fired there: gtag is still in memory, but only the first may go out.
await page.evaluate(() => window.gtag("event", "probe_public"));
await clickLink(page, "/login");
for (let i = 0; i < 40 && !page.url().includes("/login"); i++) await sleep(150);
check("moved to /login in the app", page.url().includes("/login"), page.url());
await page.evaluate(() => window.gtag("event", "probe_login"));
await sleep(1000);
await page.goBack();
check("an event from the public page still goes out", await waitFor(hits, "probe_public"));
await page.evaluate(() => window.gtag("event", "probe_back"));
check("public again: events go out", await waitFor(hits, "probe_back"));
check("nothing fired on /login is ever sent", !sent(hits, "probe_login") && hits.every((h) => h.path !== "/login"), describe(hits));

// Private pages loaded directly never load gtag at all.
for (const path of ["/login", "/signup", "/patient", "/therapist", "/verify-email", "/forgot-password"]) {
  const s = await session();
  await s.page.goto(`${WEB}${path}`, { waitUntil: "networkidle2" });
  await sleep(2500);
  check(`${path} loaded directly: no gtag, no hits`, s.tags.length === 0 && s.hits.length === 0, `${s.tags.length} tags, ${s.hits.length} hits`);
}

await browser.close();
console.log(`\n${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
