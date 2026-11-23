# Browser checks

These drive the real site in Chrome with synthetic accounts only. They aren't a
workspace, so a normal `npm install` skips them. They use your installed Chrome
rather than downloading one; set `CHROME_PATH` if it isn't in the default
Windows location.

```bash
cd e2e && npm install
```

## Live mode

From the repo root, start a fresh stack and keep its log, because the journey
reads emailed codes from it. A fresh start also clears sign-in rate limits.

```bash
npm run dev > e2e/dev.log 2>&1
```

Then run these in `e2e/`, in this order, since the later ones change the data:

```bash
mkdir -p shots
node regressions.mjs shots            # dates in four time zones; nothing invented in live mode; phones
node journey.mjs dev.log shots        # sign-up → booking → therapist → admin, with accessibility scans
node followup.mjs shots               # reactivation, schedule changes, every width from 320 to 1440
node account.mjs dev.log shots        # profile, password, two-step sign-in, signed-in browsers, emails (puts the seeded patient back)
node caseload.mjs shots               # a therapist's patients, notes and calendar; another therapist can't see them
node messages.mjs dev.log shots       # patient and therapist write to each other; badge, notice email, "Seen", phones
node programs.mjs shots               # admin library, a therapist's home program, the patient's ticks and pain scores
node cms.mjs shots                    # blog, reviews, FAQs, podcast, videos, Resource Hub, providers, page text: each admin change shows on the site at once
node admin-ops.mjs dev.log shots      # appointments overview and cancelling; inviting an admin, resetting an authenticator, removing access
```

`cms.mjs` needs the API to reach the website's refresh endpoint. `npm run dev`
does this by itself. On other ports or with `next start`, start the API with
`WEB_REVALIDATE_URL=<web>/api/revalidate` and a `REVALIDATE_SECRET` of 32+
characters, and the web app with the same `REVALIDATE_SECRET`.

**Other ports:** if 3000, 3001 or 4000 are taken, run the stack elsewhere
and point the suites at it with `E2E_WEB`, `E2E_ADMIN` and `E2E_API`, for
example `E2E_WEB=http://localhost:3100 E2E_API=http://localhost:4100`. The
API must allow those origins (`WEB_ORIGINS`, `ADMIN_ORIGINS`).

## Site crawl (QA)

Every page signed out and as each role, at 1440, 1280, 1024, 768, 375 and 320 px:
status, one `<h1>`, canonical or noindex, sideways scroll, axe (WCAG 2.2 AA),
broken images, console errors, failed requests and third-party requests. Run it
after the suites, so the pages have data. Chrome also saves full-page screenshots
at 1440 and 375 for a visual review. Pages that fail are listed, and
`report.json` is written to the output folder.

```bash
node crawl.mjs chrome shots/crawl
BROWSER_PATH=<firefox.exe> node crawl.mjs firefox shots/crawl
CRAWL_ONLY=public node crawl.mjs chrome shots/crawl   # one area: public, patient, therapist, admin
```

For Firefox, install a test copy with
`npx @puppeteer/browsers install firefox@stable --path <folder>`.

## Analytics

Build the web app with a test GA4 ID and serve it, then run the check. It loads
Google's real gtag.js but records and aborts every hit, so nothing reaches Google.

```bash
NEXT_PUBLIC_GA_ID=G-TEST12345 npm run build -w @owalter/web && npm start -w @owalter/web
cd e2e && node analytics.mjs          # public pages only; nothing sent from sign-in or the portals
```

## Demo mode

Stop the dev stack, then from the repo root:

```bash
npm run build && npm start
```

```bash
cd e2e && node demo-mode.mjs shots    # the client-approved demo is unchanged
```
