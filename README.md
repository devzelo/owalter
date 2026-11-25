# Owalter web platform

Turborepo monorepo for the Owalter web platform: the public website, the
patient and therapist portals, the admin portal, the API and database behind
them, and the design system they share. **Web only, and standalone for now**:
the native OW mobile app and its old backend live elsewhere, and nothing here
reads or writes their data. Connecting the two is later, separate work
([ADR 0002](docs/adr/0002-standalone-web-platform.md)).

Scope, deadlines and HIPAA rules for this project are summarized in
[`docs/contract/OWALTER_PROJECT_SCOPE.md`](docs/contract/OWALTER_PROJECT_SCOPE.md) (local only, git-ignored) (from the
signed Development Agreement and BAA, which remain the binding documents).

## Layout

```
apps/
  frontend/
    web/                  @owalter/web   — public site + patient & therapist portals   :3000
    admin/                @owalter/admin — admin portal: sign-in and Users (CMS modules to come) :3001
  backend/
    api/                  @owalter/api   — REST API (Hono on Node, for Cloud Run)      :4000
packages/
  frontend/
    ui/                   @owalter/ui    — design tokens, base CSS, UI components, charts, logo
    api-client/           @owalter/api-client — typed browser client for the API (web + admin)
  backend/
    db/                   @owalter/db    — Mongoose models for the platform's own MongoDB, server-only
  shared/
    contracts/            @owalter/contracts — Zod request/response schemas (API ⇄ web ⇄ admin)
    typescript-config/    @owalter/typescript-config — shared tsconfig presets
e2e/                      browser checks against a running stack (own install; see e2e/README.md)
docs/                     architecture, ADRs, review, plan, migration (see docs/README.md)
turbo.json                task pipeline (build, dev, start, check-types, test)
```

| Package | What belongs there |
|---|---|
| `apps/frontend/web` | Pages, app-specific components (marketing, portal shells, auth layout), demo content in `lib/data` |
| `apps/frontend/admin` | Admin screens. Separate app so admin code never ships in the public bundle and can be deployed and locked down on its own (MFA, `noindex`) |
| `apps/backend/api` | Every server-side read/write of platform data. Runs on Google Cloud Run (US), never on Vercel: Vercel must not process patient data (BAA Schedule A) |
| `packages/frontend/ui` | Anything both apps render: tokens, `Button`/`Card`/`Field`/…, charts, the OW logo, `cn()` and friends |
| `packages/shared/contracts` | Zod schemas and types for every API request/response. Import them in forms too, so validation matches the server |
| `packages/frontend/api-client` | The only way the browser apps call the API: cookies included, responses parsed against the contracts, errors as `ApiError` |
| `packages/backend/db` | Mongoose models. **Server-only**: never import it from `apps/web` or `apps/admin` |
| `packages/shared/typescript-config` | `base.json`, `nextjs.json`, `react-library.json` |

Why the backend looks like this, and what the client must approve before real
patient data flows (adding MongoDB Atlas to BAA Schedule A), is in
[`docs/adr/0001-backend-and-data.md`](docs/adr/0001-backend-and-data.md) and
[`docs/adr/0002-standalone-web-platform.md`](docs/adr/0002-standalone-web-platform.md).

## Getting started

Requires **Node 22+** (Node 18 is end-of-life). Install with `npm ci`, which works with the npm
that ships with Node 22. **To add or upgrade packages, use npm 11** (`npx npm@11 install …`):
npm 10.9.2 crashes resolving Vitest 4's optional peers. No global tools needed; `turbo`
is a dev dependency.

```bash
npm install            # installs and links every workspace
npm run dev            # everything: web :3000, admin :3001 (Turbopack), api :4000
npm run dev:web        # just the web app
npm run dev:admin      # just the admin app
npm run dev:api        # just the API
```

```bash
npm run build          # production build of every app (Turborepo-cached)
npm start              # serve the production builds
npm run check-types    # tsc across all workspaces
npm test               # API tests (in-memory MongoDB)
```

The first `npm install` downloads a MongoDB binary for `mongodb-memory-server`
(several hundred MB on Windows, once).

### Live mode and demo mode

The web and admin apps read `NEXT_PUBLIC_API_URL`:

- **Set → live mode.** Portals require sign-in through the API; nothing renders
  until the session is confirmed, and patient data is fetched in the browser
  straight from the API (never rendered by the Next.js server, BAA Schedule A).
  `apps/frontend/*/.env.development` sets it to `http://localhost:4000`, so `npm run dev`
  is live.
- **Unset → demo mode.** The client-approved clickable prototype: sample data,
  no sign-in, the "Continue with demo account" shortcut. A plain `npm run build`
  (and `npm run dist` in `apps/frontend/web`) produces this.
- **A path (`/backend`) → live, through this app.** For hosting where the apps
  and the API are on different domains (a preview on `*.vercel.app` and
  `*.onrender.com`): the browser calls the app's own `/backend/...`, which
  passes it to `API_ORIGIN`, so the sign-in cookie belongs to the app's
  address. Set `API_ORIGIN` to the API's address; the build stops without it.
  See `docs/runbooks/preview-deploy.md`.

**Analytics and Search Console** (web, both optional, off when unset):

- `NEXT_PUBLIC_GA_ID`: a GA4 measurement ID (`G-…`) from the client's account.
  It loads on public pages only: sign-in, sign-up and the portals never load it,
  and nothing is sent from them after an in-app move there either
  (`components/marketing/Analytics.tsx`, checked by `e2e/analytics.mjs`). A new
  public route is tracked only once it's added to that file's allowlist.
- `GOOGLE_SITE_VERIFICATION`: the token from Search Console's HTML-tag method.
  Verifying by DNS instead needs nothing here.

**A preview for feedback** (web): `SITE_NOINDEX=true` keeps every page out of
search engines (a `noindex` header on every response, and a robots file that
disallows everything). Set it on any deployment that isn't the real site.
`docs/runbooks/vercel-preview.md` walks through sharing the demo on Vercel.

**What's live.** Sign-up, sign-in and password reset; every patient screen
except video (dashboard, appointments, find-a-therapist, home programs,
exercises, messages, notifications, profile, settings); every therapist screen
except video, earnings and reports (dashboard, appointments, calendar, patients,
programs, exercise library, messages, notifications, profile, settings); the
admin portal (Users, Appointments, Messages, Website: Blog, Reviews, FAQs,
Videos, Podcast, Resource Hub, Providers and Pages; Exercises, Team, Audit log). These screens show only real records.

**What isn't yet.** Payments (Stripe, plan 6.6), video visits (6.7), earnings
and reports wait on the client's accounts: in live mode they show "coming soon"
and are left out of the menus, while their sample versions still run in demo
mode. When one is wired up, add its path to `LIVE_SCREENS` in
`apps/frontend/web/components/portal/AppShell.tsx`. The media library (7.2)
waits on the client's AWS account; until then cover images are paths under
`/images/`. Changing the sign-in email, and a therapist editing their own name
and phone (6.1), are still to come.

**The blog, reviews, FAQs, podcast, videos and the Resource Hub's picks** (web)
come from the API (`GET /public/articles`, `/public/testimonials`,
`/public/faqs`, `/public/podcast`, `/public/videos`, `/public/resource-hub`), so
the admin portal (Website) can change them without a redeploy:

- Pages are cached for 5 minutes, and the API asks the website to refresh the
  affected ones the moment anything they show is published, edited, hidden,
  reordered or taken down
  (`POST /api/revalidate` on the web app, sent with `REVALIDATE_SECRET`). In
  production, set `REVALIDATE_SECRET` on the web app to the same value as the
  API's; without it the endpoint refuses every request and pages refresh on the
  5-minute cycle. `npm run dev` needs nothing: both sides share a public dev
  value (`apps/frontend/web/.env.development`), which production refuses.
- `apps/frontend/web/content/` holds the snapshot used by the demo build and
  by a live build that can't reach the API: `blog/*.json` (the 43 articles
  migrated from orlandowalters.com), `testimonials.json` (the site's three
  published reviews), `faqs.json` (the home page's questions), `podcast.json`
  (the 18 episodes), `video-series.json` with `videos.json` (the seven
  series and their 68 YouTube videos) and `resource-hub.json` (what the
  Programs and Exercises pages link to).
  `npm run content:import -w @owalter/api` loads it into a database (the dev
  seed does this on start). It adds missing articles and never overwrites one
  that exists; it fills the reviews, questions, episodes and video series
  only while each is empty, so it never brings back one an admin deleted.
- Either list may be empty: the pages then leave their section out.

**Rule for live mode: never show an invented record, claim or confirmation.**
Sample figures, offers, reviews and actions that can't really happen yet are
demo-only: gate them with `!api`. Sign-in pages take a `livePanel` built from
real practice facts. `e2e/regressions.mjs` fails the build if demo copy appears
on any live or account page.

### API and data in development

With no `MONGODB_URI`, `npm run dev:api` starts an **in-memory MongoDB seeded
with synthetic accounts** and prints their credentials:

| Where | Email | Password | Second factor |
|---|---|---|---|
| Web: patient, with appointments | `patient.demo@example.com` | `Demo-Patient-2026` | |
| Web: therapist (Dr. Alex Morgan) | `therapist.demo@example.com` | `Demo-Therapist-2026` | |
| Web: second therapist (Dr. Sam Rivera) | `therapist2.demo@example.com` | `Demo-Therapist-2026` | |
| Web: therapist awaiting approval | `pending.demo@example.com` | `Demo-Therapist-2026` | |
| Admin (`:3001`) | `admin.demo@example.com` | `Demo-Admin-2026` | Authenticator secret `JBSWY3DPEHPK3PXPJBSWY3DPEHPK3PXP`, or `npm run dev:totp -w @owalter/api` for the current code |

These are fake and public. Never point a development machine at the
production cluster; real patient data stays out of non-production
environments (BAA §9.1). All email (sign-up codes, password reset, appointment
notices) prints to the API's console in development.

The dev database (a real `mongod`, despite the "in-memory" package name) lives in `apps/backend/api/.data/<name>` (git-ignored), is
wiped on every start, and has journal pre-allocation off, so `tsx watch`
restarts can't fill the disk.

**Using a shared development database instead** (for example DEVZELO's
free MongoDB Atlas cluster): copy `apps/backend/api/.env.example` to
`.env.local` in the same folder, fill in a database user that can only
read and write the `owalter` database, then run `npm run db:migrate -w
@owalter/api` and `npm run db:seed -w @owalter/api` once. `npm run dev`
then uses it. `.env.local` is git-ignored; delete it to go back to the
in-memory database. Synthetic data only, and never the production cluster.

| API env var | Default | Notes |
|---|---|---|
| `NODE_ENV` | `development` | Must be set explicitly whenever `MONGODB_URI` is set, and must be `production` on Cloud Run (`K_SERVICE`); otherwise the API refuses to start |
| `MONGODB_URI` | in-memory (dev only) | Required in production, over TLS (`mongodb+srv://` or `tls=true`). The API's own database user (runbook §4) |
| `MONGODB_MIGRATE_URI` | unset | The migration user, for `npm run db:migrate` only (it builds indexes; the API's user can't). Over TLS in production |
| `PORT` | `4000` | |
| `WEB_ORIGINS` | `http://localhost:3000` | Comma-separated origins of the public site, allowed to call the portal routes with credentials |
| `ADMIN_ORIGINS` | `http://localhost:3001` | Origins of the admin site; the only ones allowed to call `/admin/*` and `/auth/admin/*` |
| `TRUST_PROXY_HOPS` | `0` | How many proxies append to `X-Forwarded-For`; the client IP is that many hops from the right. **Required in production** (`1` for Cloud Run on its own URL) |
| `SESSION_IDLE_MINUTES` / `SESSION_MAX_HOURS` | `30` / `12` | Portal sessions (BAA §8.2) |
| `ADMIN_SESSION_IDLE_MINUTES` / `ADMIN_SESSION_MAX_HOURS` | `15` / `8` | Admin sessions |
| `MFA_ENCRYPTION_KEY` | public dev key | 32 random bytes, base64; encrypts admin TOTP secrets. **Production refuses the default** |
| `MFA_ENCRYPTION_KEY_PREVIOUS` | unset | Only while rotating the key: see "Rotating the MFA key" below |
| `DATA_ENCRYPTION_KEY` | public dev key | 32 random bytes, base64, different from the other keys; seals what people write in free text (appointment reasons, clinical notes, messages, website messages) with AES-256-GCM. **Production refuses the default.** It can't be rotated yet (QA S10): keep it in the secret manager and never lose it |
| `HMAC_KEY` | public dev key | 32 random bytes, base64, different from `MFA_ENCRYPTION_KEY`; keys the hashes of emailed codes and of email handles in rate limits and audit rows. **Production refuses the default** |
| `MAIL_TRANSPORT` / `MAIL_FROM` / `AWS_REGION` | `console` / unset / `us-east-1` | Production requires `ses` + `MAIL_FROM` (Amazon SES, BAA Schedule A). A synthetic-data preview may use `smtp` instead |
| `SMTP_HOST` / `SMTP_PORT` / `SMTP_USER` / `SMTP_PASS` | `smtp.gmail.com` / `465` / unset / unset | With `MAIL_TRANSPORT=smtp`: an SMTP account, such as a Gmail address with an app password. **For a preview with synthetic data only** (not under the BAA); the API warns at startup |
| `PRACTICE_INBOX` | `practice.inbox@example.com` in development, otherwise unset | Where "a website message is waiting" notices go (notice only; the message is read in the admin portal). **Required in production** once `PATIENT_DATA_ENABLED=true` |
| `WEB_REVALIDATE_URL` / `REVALIDATE_SECRET` | the first `WEB_ORIGINS` + `/api/revalidate` and a public dev secret in development, otherwise unset | Both or neither. The website's `/api/revalidate` URL and a secret it shares (32+ characters, the same value on the web app) so a published article shows at once. Unset, the blog refreshes within 5 minutes. **Production refuses the dev secret** |
| `PATIENT_DATA_ENABLED` | `true`, except `false` in production | Patient sign-up, booking and the website contact form. Stays off in production until the client authorizes it in writing (BAA §9.4) |
| `DELETED_ACCOUNT_APPOINTMENTS` | unset | `anonymise` or `delete`: what happens to a deleted patient's appointment history, from the client's retention rule. Until it's set in production, accounts can't be deleted |

Session cookies are host-only: they belong to the API's own host and are never
set for a parent domain (the old `COOKIE_DOMAIN` and `TRUST_PROXY` variables
were removed, and the API refuses to start if either is set).

**Endpoints:**

| Area | Routes |
|---|---|
| Health | `GET /health` |
| Sign-in | `POST /auth/login` (with `code` when two-step sign-in is on) · `POST /auth/logout` · `GET /auth/me` |
| Two-step sign-in (patients and therapists) | `GET /auth/mfa` · `POST /auth/mfa/setup` · `POST /auth/mfa/enable` · `POST /auth/mfa/disable` |
| Sign-up | `POST /auth/signup` · `POST /auth/signup/verify` · `POST /auth/signup/resend` |
| Password | `POST /auth/password/forgot` · `POST /auth/password/reset` |
| Your account | `GET /account` · `PUT /account` (name, phone, gender, email choices) · `POST /account/password` (signs other browsers out) · `GET /account/sessions` · `POST /account/sessions/:id/revoke` · `POST /account/sessions/revoke-others` |
| Notifications | `GET /notifications?before&unread` (audited) · `GET /notifications/unread` (a count, for the bell) · `POST /notifications/:id/read` · `POST /notifications/read-all` |
| Messages | `GET /messages/threads` · `GET /messages/threads/:withId?before&after` (opening reads it; audited at most every 5 min per thread) · `POST /messages/threads/:withId` (sealed; notice email when the thread goes unread) · `GET /messages/unread` (a count, for the menu badge) |
| Home programs | `GET /exercises` (the library, therapists) · `GET /therapist/programs` · `POST /therapist/programs` · `PUT /therapist/programs/:id` (only for the therapist's own patients; title and note sealed) · `GET /programs` · `POST /programs/:id/progress` (a patient's tick for a day, with optional pain 0–10) |
| Blog | `GET /public/articles` · `GET /public/articles/:slug` (published only, signed out) |
| Reviews and FAQs | `GET /public/testimonials` · `GET /public/faqs` (the shown ones, in order, signed out) |
| Admin reviews and FAQs | `GET /admin/testimonials` · `POST /admin/testimonials` · `PUT /admin/testimonials/:id` (show or hide with `published`) · `PUT /admin/testimonials/order` (every id, in the new order) · `DELETE /admin/testimonials/:id`; the same under `/admin/faqs` |
| Podcast and videos | `GET /public/podcast` · `GET /public/podcast/:slug` (shown episodes, newest first) · `GET /public/videos` (shown series, in order, with their videos) |
| Admin podcast | `GET /admin/podcast` · `GET /admin/podcast/:id` · `POST /admin/podcast` · `PUT /admin/podcast/:id` (the player id comes from the rss.com link; web address fixed while shown) · `DELETE /admin/podcast/:id` |
| Admin videos | `GET /admin/video-categories` · `POST /admin/video-categories` · `PUT /admin/video-categories/:id` (web address fixed while shown) · `PUT /admin/video-categories/order` · `PUT /admin/video-categories/:id/videos` (the whole list, in order) · `DELETE /admin/video-categories/:id` |
| Page text | `GET /public/pages` (only what admins changed; every other field shows its original from `SITE_PAGES` in the contracts) |
| Admin page text | `GET /admin/pages` · `PUT /admin/pages/:page` (a text per field, or null for the original; placeholders like `{practitioner}` are filled in on the site) |
| Resource Hub | `GET /public/resource-hub` (each treated area's articles and episodes, and the Exercises page's series) |
| Admin Resource Hub | `GET /admin/resource-hub` · `PUT /admin/resource-hub` (the whole set; everything named must exist) |
| Admin providers | `GET /admin/providers` (every therapist, with why patients can or can't book them) · `GET /admin/providers/:id` · `PUT /admin/providers/:id` (public profile, taking new patients, in the directory; the therapist is notified) |
| Admin blog | `GET /admin/articles` · `GET /admin/articles/:id` · `POST /admin/articles` · `PUT /admin/articles/:id` (web address fixed while published or scheduled) · `POST /admin/articles/:id/publish` (now, or `publishAt` later) · `POST /admin/articles/:id/unpublish` |
| Admin exercise library | `GET /admin/exercises` · `POST /admin/exercises` · `PUT /admin/exercises/:id` (retire, never delete) |
| Admin sign-in | `POST /auth/admin/login` · `POST /auth/admin/logout` · `GET /auth/admin/me` · `POST /auth/admin/setup/start` · `POST /auth/admin/setup/finish` (from an emailed single-use link: the authenticator to scan, then a password and the first code; signs in) |
| Admin team | `GET /admin/team` · `POST /admin/team/invites` · `DELETE /admin/team/invites/:id` · `POST /admin/team/:id/authenticator` (the old one stops at once; a link goes to them) · `POST /admin/team/:id/remove` · `POST /admin/team/:id/restore` (never your own account) |
| Admin appointments | `GET /admin/appointments?from&to&therapistId&status` (up to 45 days; no reasons; audited) · `POST /admin/appointments/:id/cancel` (upcoming only; both sides notified) |
| Directory | `GET /therapists` · `GET /therapists/:id/slots?serviceId&from&days&excludeAppointment` |
| Therapist profile | `GET /therapist/profile` · `PUT /therapist/profile` |
| Therapist's patients | `GET /therapist/patients` · `GET /therapist/patients/:id` (record: contact, appointments, notes; audited) · `POST /therapist/patients/:id/notes` · `PUT /therapist/notes/:id` (notes sealed at rest, author only) |
| Appointments | `GET /appointments?before` (upcoming plus history, paged) · `GET /appointments/range?from&to` (calendar, at most 45 days) · `POST /appointments` · `POST /appointments/:id/confirm` (with the `startsAt` shown) · `/decline` · `/cancel` · `/complete` · `/reschedule` |
| Admin users | `GET /admin/users` · `POST /admin/users/:id/status` · `/password-reset` · `/mfa-reset` |
| Website contact form | `POST /contact` (signed out; closes with `PATIENT_DATA_ENABLED`) |
| Admin website messages | `GET /admin/contact-requests?status&before` · `POST /admin/contact-requests/:id/handled` |

Portal and admin sessions use separate cookies (`ow_session`,
`ow_admin_session`) and can't stand in for each other.

**Booking.** A unique partial index on `(therapistId, slotKeys)` makes double
booking impossible at the database, however many requests arrive at once.
`/therapists/:id/slots` groups open times by the therapist's calendar; the
booking dialog regroups them by the viewer's, so a time always sits under the
date it falls on for that person.

**Therapist sign-up.** A new therapist confirms their email, then waits for an
admin to approve them in Users. They can sign in and fill in their profile
meanwhile, but patients can't see or book them until they're approved and have
hours and a service set.

**Creating a real admin** (password + authenticator, no public sign-up):

```bash
MONGODB_URI=... NODE_ENV=production MFA_ENCRYPTION_KEY=... \
  npm run admin:create -w @owalter/api -- --name "Full Name" --email you@example.com
```

It prints the authenticator secret and `otpauth://` URI once. Add them to the
admin's authenticator app straight away. That's only for the first admin: after
that, admins invite each other from the admin portal (Team), by email.

**Rotating the MFA key.** Deploy with the new key as `MFA_ENCRYPTION_KEY` and
the old one as `MFA_ENCRYPTION_KEY_PREVIOUS` (both open, only the new one
seals), run `npm run mfa:rotate -w @owalter/api` with the same two keys, then
deploy without `MFA_ENCRYPTION_KEY_PREVIOUS` and destroy the old key. Admins
keep signing in throughout.

A second `npm run build` with no changes is a full cache hit (`>>> FULL TURBO`).

### Antivirus or a proxy intercepting HTTPS?

`next/font` downloads Outfit and Plus Jakarta Sans at build and dev time. If
your machine inspects HTTPS (AVG, Avast, Kaspersky, a corporate proxy), set
these in your **user environment**. Turborepo passes them through to every
task:

- `NODE_EXTRA_CA_CERTS`: path to the interception root certificate (used by
  `next build`). Antivirus suites usually set this for you.
- `NEXT_TURBOPACK_EXPERIMENTAL_USE_SYSTEM_TLS_CERTS=1` makes Turbopack (`next
  dev`) trust the Windows certificate store. Without it, dev falls back to
  system fonts and logs `Failed to download ... from Google Fonts`.

## How the pieces connect

- **Internal packages ship TypeScript source.** Each app lists
  `transpilePackages: ["@owalter/ui"]` in `next.config.mjs`; there's no build
  step for packages.
- **Imports** use the package's `exports` map:
  ```ts
  import { Button } from "@owalter/ui/components/Button";
  import { AreaChart } from "@owalter/ui/charts";
  import { Logo } from "@owalter/ui/brand/Logo";
  import { cn } from "@owalter/ui/lib/utils";
  ```
  Inside an app, `@/…` still points at that app's own root.
- **Styles.** Each app's `app/globals.css` is:
  ```css
  @import "tailwindcss";
  @import "@owalter/ui/styles.css";
  ```
  The shared stylesheet declares `@source ".."`, so Tailwind scans
  `packages/frontend/ui/src` (workspace packages are outside the app folder and behind
  a `node_modules` symlink, so automatic detection would miss them).
- **Fonts** are set up per app with `next/font` in `app/layout.tsx`. The
  CSS variables `--font-outfit` / `--font-jakarta` feed the shared
  `--font-display` / `--font-sans` tokens.

## Adding things

- **A shared component:** add it to `packages/frontend/ui/src/components/Name.tsx`; it's
  importable at once as `@owalter/ui/components/Name`. Keep it free of app
  data (anything importing `@/lib/data` stays in the app).
- **A new app:** copy `apps/frontend/admin` (package.json, next.config.mjs,
  tsconfig.json, postcss.config.mjs, app/globals.css), rename the package, pick
  a port, run `npm install`.
- **A new package:** create `packages/<frontend|backend|shared>/<name>/package.json` with a scoped name
  and an `exports` map, then add it as `"@owalter/<name>": "*"` to the apps
  that need it.

## Planned

- Video visits, earnings and reports from the API; payments through Stripe; the
  media library; the legal pages' text (from the practice); Cloud Run image via
  `turbo prune @owalter/api --docker` and the rest of plan §8.
- Purging sign-ups that never confirm their email.
- Shared ESLint config (`packages/eslint-config`); `next lint` is deprecated
  in Next 15.5, so this will use the ESLint CLI.

## Rules that apply to every workspace

- **Synthetic data only.** Never connect a dev or test environment to
  production data, and never paste patient data into tools, tickets or AI
  assistants (BAA §3.4, §9).
- **No secrets in the repo**: `.env*` is git-ignored; use the client's
  secrets manager (BAA §8.6).
- **No analytics on logged-in pages**; push and email carry notices only.
