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
```

## Demo mode

Stop the dev stack, then from the repo root:

```bash
npm run build && npm start
```

```bash
cd e2e && node demo-mode.mjs shots    # the client-approved demo is unchanged
```
