# Implementation plan, from the 2026-11-03 review

Each task links to a finding ID in [`../review/2026-11-03-review-and-qa.md`](../review/2026-11-03-review-and-qa.md):
- **G:** contract and governance
- **W:** frontend
- **P:** public site and content
- **B:** backend
- **D:** database

Effort is in **developer-days** for one experienced developer. These are my estimates, not quotes. "Client" marks inputs only Therapeutic Presence can provide.

## Order and why

```
§0 Foundations ──► §1 Live-mode honesty ──► §2 Backend hardening ──► §3 Database
                         │                                              │
                         ├──► §4 Design system ──► §5 Public site ──────┤
                         │                                              ▼
                         └──────────────► §6 Portal features ──► §7 Admin/CMS ──► §8 Deploy ──► §9 QA & handover
                                                                                              §10 Mobile (deferred)
```

- §0 and §1 come first because they're live risks today: no repository history, and false statements on live screens.
- §2 and §3 must land before anything is deployed.
- §4 (the design system) comes before §5 and §6, so pages are rebuilt once, not twice.
- The design, frontend and backend tracks can run in parallel after §1.

| § | Section | Effort (dev-days) | Track |
|---|---|---|---|
| 0 | Foundations and contract | 2 + client actions | You and the client |
| 1 | Live-mode honesty and safety | 2–3 | Frontend |
| 2 | Backend hardening | 4–5 | Backend |
| 3 | Database and data lifecycle | 4–5 | Backend |
| 4 | Design system and UI modernization | 7–9 | Design + frontend |
| 5 | Public site, content, SEO, migration | 7–9 | Frontend + content |
| 6 | Portal features on real data | 25–30 | Full stack |
| 7 | Admin portal and CMS | 12–15 | Full stack |
| 8 | Deployment and operations | 4–5 | Backend/DevOps |
| 9 | QA, acceptance, training, handover | 5–6 | QA + you |
| | **Total** | **≈ 72–89** | |
| 10 | Mobile integration | Not sized | Needs a client decision |

**Reality check.** The Agreement estimates 5–8 weeks in total from kickoff. About 75–90 developer-days remain, so finishing near that window needs 3–4 people working in parallel, which matches the design, frontend, backend and QA team named in Agr §2.3. Otherwise, agree a revised timeline with the client in writing (Agr §6.1 allows for dependencies and approvals). Raise this in the §0 letter, not at acceptance.

---

## §0 Foundations and contract

**Status (2026-11-03):** engineering items done on branch `section-0/foundations`. The rest needs you or the client.

Done:
- **0.1** Private repository `devzelo/owalter`; §1 merged as PR #1. Still to do: transfer it to the client's GitHub organisation, and turn on branch protection that requires the CI checks.
- **0.2** `.github/workflows/ci.yml` runs type checks, tests, builds, the dependency audit and the browser suites on every pull request. Not yet validated on GitHub.
- **0.9** Dependency security:
    - Before: 1 high, 2 moderate and 2 critical advisories (the critical ones in dev tooling). After: 0 vulnerabilities.
    - PostCSS patched inside Next.js (scoped override).
    - `@hono/node-server` moved to 2.1.6.
    - Vitest moved to 4.1.12.
    - React moved to 19.3.1.
    - Node 22 now required.
    - The move to Next 16 is left for a later, separate change.

Drafts ready for you to review and send (in `docs/contract/drafts/`, local only):
- **0.3** technical assessment, which covers 0.4's Schedule A request
- **0.6** security notice
- **0.8** weekly progress update

Still open: 0.5 (countersigned contracts and the deposit date), 0.7 (governance pack), and the client's replies.

**Goal:** stop the running contract risks and get the decisions that everything else depends on.

| Task | Fixes | Done when |
|---|---|---|
| 0.1 Create a private GitHub repository **in the client's GitHub organisation** (Agr §8.1), push this code, protect `main`, and require pull-request review. Until the org exists, `git init` locally and commit, so history starts now | G1 | History exists; client owns the org |
| 0.2 CI on every pull request: `check-types`, `test`, `build`, `npm audit --omit=dev` (fail on high), and the e2e suites against a temporary stack | G1, BAA 8.5 | Pull requests are blocked on red |
| 0.3 Send the **§4.4 technical assessment**. It confirms the stack in writing (Agr §2.3): standalone phase (ADR 0002), MongoDB Atlas, a Cloud Run service, server-side sessions, audit logs in the database, and the revised timeline | G2, G3, G5 | Client acknowledges in writing |
| 0.4 Ask the client to **amend Schedule A** (BAA §10.5, §18.2, and the Agreement's Schedule A): add Atlas (M10, US region, client-owned), Cloud Run service, Secret Manager, SES. Confirm RPO 24 h / RTO 48 h, approve the cost ceiling, fill in personnel names and approval dates, sign | G5, G9 | Signed Schedule A |
| 0.5 Confirm **countersigned contracts** and the deposit date, and record them in `docs/contract/OWALTER_PROJECT_SCOPE.md` | G4 | Copies on file |
| 0.6 Send the written **security notice** about the old mobile backend (open endpoints, committed secrets) and recommend rotating its credentials | G7 | Sent |
| 0.7 Governance pack: risk analysis, privacy and security policies, incident response and contingency plan, access list (quarterly review), confidentiality agreements for every team member, training records | G6 | Documents exist and are signed |
| 0.8 Weekly progress note to the client, every week, specific enough to value phases (Agr §16.2) | G8 | Weekly cadence |
| 0.9 Upgrade dependencies: Next 15.5 → 16 (clears the high PostCSS advisory), React 19.3, `@hono/node-server`; set `engines` to Node 22 LTS | audit | `npm audit` clean |

**Client inputs:** GitHub org, signatures, Schedule A approval, and decisions on the Spanish pages, the marketplace framing and design sign-off (list at the end).

## §1 Live-mode honesty and safety (frontend), 2–3 days

**Status: done 2026-11-03** on branch `section-1/live-mode-honesty`. Verified by 115 regression checks (including every unbuilt screen and every auth page), the 62-step journey, 40 follow-up checks, 86 API tests and 61 demo-mode checks.

**Deviations from the tasks below:**
- 1.7 keeps `orlando-walters.jpg`. It's a genuine interim photo, and only the unreferenced duplicate was removed.
- The contact form now hands the message to the visitor's own email app until §5.2 builds the real endpoint.
- W3, the Terms and Privacy links, waits for the client's legal text (§5.1).

**Goal:** a real user never sees an invented record or a fake confirmation.

| Task | Fixes |
|---|---|
| 1.1 In live mode, replace the 17 unbuilt portal screens with one designed "Coming soon" screen, and hide their nav items, profile-menu entries and bell. They come back one by one as §6 builds them | W1 |
| 1.2 Gate `AuthShell`'s "no data stored" line and every invented statistic, quote, star rating and offer on login and sign-up behind demo mode. Replace them with true practice facts: phone, hours, a real review | W2 |
| 1.3 Remove demo copy from Contact, For Patients and For Therapists; the 404 page gets the site header plus Home and Call | W4, W5 |
| 1.4 Sign-out shows an error if the API call fails; idle timer clears portal state at the session limit even while the tab is visible | W6 |
| 1.5 Loading and error states instead of zeros; controlled `Toggle` and `Checkbox`; session expiry keeps the portal role | W7, W8, W9, W10 |
| 1.6 `noindex` on portal, auth and admin layouts; `error.tsx` and `global-error.tsx` | P3, W12 |
| 1.7 Remove the hard-coded "Verified" badge (or back it with a real field); remove South African leftovers; drop the duplicate "portrait" file | W15, W17, P6 |
| 1.8 Extend `e2e/regressions.mjs` to ban demo strings on **every** live route, including auth pages | W1, W2 |

**Done when:** a crawl of every live route finds no sample record, no fake confirmation and no "demonstration" copy, and the regression suite enforces it.

## §2 Backend hardening, 4–5 days

**Goal:** safe to deploy.

**Status (2026-11-03):** done, on branch `section-2/backend-hardening` (based on `section-0/foundations`). Verified by:
- 147 API tests (61 new)
- 120 regression checks
- the 73-step journey (run before the last batch of re-check fixes, which changed only API code)
- 40 follow-up checks
- 61 demo-mode checks
- clean type checks and builds, and 0 audit findings

Done:
- **2.1, 2.2, 2.7, 2.8** Startup refusals, `TRUST_PROXY_HOPS`, router-level default deny, separate `ADMIN_ORIGINS`, host-only cookies.
- **2.3** An unconfirmed login gets the same 401 as a wrong password, and counts against the limits like one. The login page links to email confirmation after every refusal. Confirming takes the code and the password. Sign-up only replaces an unconfirmed, unblocked account, guarded by the unique index. Suspended or rejected accounts are never revived.
- **2.4** Every limit counts the attempt before the work it guards, atomically. Login adds an account-wide counter (20 per 15 minutes). Admin login adds a per-account limit on wrong authenticator codes (10 per hour), which can't be used to test passwords. Up to 3 live codes are kept per person. Each flood writes one denial row.
- **2.5** The list returns every upcoming appointment plus history in pages of 50, with "Load older appointments" on both screens. A patient can have at most 5 open requests. Bookings and moves are limited to 20 per hour. Confirming checks the time the therapist was shown.
- **2.6** Suspending or rejecting an account cancels its future appointments (`cancelledBy: "practice"`) and sends notice emails. Reschedule checks the therapist is still approved. Overdue confirmed sessions are no longer auto-completed; they show "awaiting close-out" until the therapist marks them.
- **2.9** `PATIENT_DATA_ENABLED` closes patient sign-up, booking and moves with `patient_data_disabled`. Off by default in production; therapists can still apply.
- **2.10** Optional two-step sign-in for therapists, on a live Settings screen:
    - The QR code is drawn in the browser, so the secret never goes to a QR service.
    - Setup does nothing until a code confirms it.
    - Turning it on or off takes the password and a current code, and each change is emailed as a notice.
    - At sign-in the code is asked for only after the right password. Wrong codes are limited to 10 per account per hour, from any IP.
    - Admins can send a password reset (they never see or set a password) and remove a lost authenticator, which signs the person out everywhere.
    - `npm run mfa:rotate` re-seals admin and therapist secrets during a key rotation.
- **2.11** Real calendar dates only; no slots for retired services (an existing booking can still move); a code can be used once, even in parallel; HMAC (`HMAC_KEY`) for codes and email handles; new passwords capped at 72 bytes; logs carry the error name, code and location only; graceful shutdown.

- **2.12** An independent security re-check of B1–B21 found 14 closed, 2 partly closed and 5 open, plus 7 new issues. All the new issues are fixed except N2:
    - **N1:** a refused attempt no longer counts against the other limits, so one address can't lock an account out from everywhere.
    - **N3:** the admin code limit answers with the same 401 as a wrong password, so it can't be used to confirm a password.
    - **N4 / B11:** the open-request cap is enforced again after the insert.
    - **B12:** a unique index stops a patient being booked into two sessions at once, including by rescheduling.
    - **N5:** sign-up, resend and "forgot password" do their account-dependent work after responding, and reset checks an unknown address against a dummy id, so timing doesn't reveal accounts.
    - **N6:** the TLS check parses the connection options and rejects `tls=false` and the insecure TLS options.
    - **N7:** request ids are always made by the server.
    - **B16:** an admin-sent reset has its own allowance.
    - **B21:** resend is audited.

Open on purpose:
- **B6** (index builds) and **B8** (export and delete): §3.2 and §3.8.
- **B15** at the database: §3.1.
- **B17** (email on Cloud Run): §8.1.
- **N2 / B16 residual:** someone who knows an address can use up its 3 resets an hour, and 6 wrong codes burn its live codes. The person can still get help from the practice (admin reset). A link token instead of a 6-digit code would remove this; it's a product decision for later.
- **B21 residual:** every failed sign-in still writes an audit row, capped at 30 per IP per 15 minutes. Kept deliberately as security evidence.

New production secret: `HMAC_KEY` (32 random bytes, base64, different from `MFA_ENCRYPTION_KEY`). It's listed in the README and refused if missing in production.

| Task | Fixes |
|---|---|
| 2.1 `NODE_ENV` required. Refuse to start in non-production when `K_SERVICE` (Cloud Run) is set, or when `MONGODB_URI` is set with `NODE_ENV` unset | B1 |
| 2.2 `TRUST_PROXY_HOPS` (number) required in production; select that hop from the right | B2 |
| 2.3 Unverified logins get the generic 401 plus "resend code" in the UI. Require the password at `/auth/signup/verify`. Filter the sign-up upsert on `isVerified: false`. Never revive rejected or suspended accounts | B3, B10, B18 |
| 2.4 Atomic rate limiting before bcrypt; add an account-wide counter beside account+IP; keep live codes rather than replacing them; aggregate denial audit rows | B4, B16, B21 |
| 2.5 Appointments: split upcoming and past with cursor pagination (no 500 cap); cap open requests per patient; rate-limit booking and reschedule; send the time the therapist saw on confirm | B5, B11, D-F7 |
| 2.6 Suspension or rejection of a therapist cancels future appointments and notifies patients; reschedule checks therapist status; overdue confirmed sessions close as "unconfirmed", not "completed" | B9 |
| 2.7 Router-level default deny, with an explicit public allowlist | B19 |
| 2.8 Separate `ADMIN_ORIGINS` for `/admin/*` and `/auth/admin/*`; cookies host-only on the API host (fix the README advice) | B13, B14 |
| 2.9 **Patient-data activation gate:** a `PATIENT_DATA_ENABLED` flag, off by default, that closes sign-up and booking with a clear message until the client authorises in writing (BAA §9.4) | B7 |
| 2.10 Therapist MFA (optional TOTP, reusing the admin code); admin tools to reset a user's password or authenticator and to rotate the encryption key | B20 |
| 2.11 Low items: log the route pattern not the path; `z.iso.date()`; hide retired services; atomic code consumption; HMAC for codes and email handles; log error name and code only; cap passwords at 72 bytes; graceful shutdown | B21 |
| 2.12 Tests for every item above, plus the gaps listed in the review (§7) | — |

**Done when:** all items have tests and the security reviewer's findings re-check as closed.

## §3 Database and data lifecycle, 4–5 days

**Status (2026-11-03):** the code is done, on branch `section-3/database`. The go-live steps are written in [the database runbook](../runbooks/database.md) and wait for the client's accounts. Verified by 166 API tests.

Done:
- **3.2** Release step `npm run db:migrate`. It runs before each deploy and fails it if any index is missing. In production the API refuses to start without its indexes and never builds indexes or creates collections itself.
- **3.3** Missing indexes added; replaced ones dropped by a migration.
- **3.4** Migration runner: each migration runs once, recorded in `migrations`, with one run at a time.
- **3.6** Connection pool capped at 10 per API instance.
- **3.7** Appointment reasons sealed with `DATA_ENCRYPTION_KEY`; a migration seals old rows.
- **3.8** Admin export and delete. Deletion takes two deliberate steps and runs as one transaction. It stays closed in production until the client's retention rule is set in `DELETED_ACCOUNT_APPOINTMENTS`.
- **3.9** Unconfirmed sign-ups expire after 7 days. Admins get an audit-log viewer and CSV export.
- **Also:**
    - Development can use a shared database through `.env.local` (DEVZELO's free Atlas cluster), with `db:seed` for its synthetic accounts.
    - `db:check` gives read-only counts and lists missing indexes.
    - Dev and test databases run as a one-member replica set, like Atlas.

Waiting for go-live (needs the client's accounts):
- **3.1** Provision the M10 cluster, backups and network. Terraform will come with §8's deployment work; the runbook covers it until then.
- **3.5** Create the least-privilege users. Roles are defined in the runbook, and the code already needs nothing more.
- **3.10** Run the restore test and record it. The procedure and record are in the runbook.

Known gap: the tests run MongoDB 7.0 while Atlas runs 8.0. D: is too full to download 8.0 safely.

| Task | Fixes |
|---|---|
| 3.1 Provision **MongoDB Atlas M10** (Google Cloud, US region, client-owned org) with a script or Terraform: Cloud Backup on, TLS required, network peering or private endpoint to Cloud Run, Atlas major version pinned | D1, B15 |
| 3.2 Release step: `autoIndex: false` in production; `createIndexes()` for every model must succeed or the deploy fails; assert the double-booking index at startup | B6, D2 |
| 3.3 Add the missing indexes and drop redundant ones (list in review D3) | D3, D8 |
| 3.4 Small migration runner (`migrations` collection) used for schema changes and TTL changes (`collMod`) | D4 |
| 3.5 Least-privilege database users: the API user is insert-only on `audit_logs`; a separate migration user | D6 |
| 3.6 Pool settings (`maxPoolSize: 10`, `maxIdleTimeMS`); Cloud Run max instances | D5 |
| 3.7 Seal `appointments.reason` (and later clinical notes) with AES-256-GCM | D7 |
| 3.8 **Export and delete** (Agr §11.1, BAA §2.5, §15): admin-only, audited, transactional deletion order (suspend → cancel → anonymise or remove per the client's retention rule → delete) with a `MongoMemoryReplSet` test | B8 |
| 3.9 Purge unverified sign-ups after 7 days (partial TTL); audit read and export route for the client | D9, D6 |
| 3.10 **Restore test** recorded before the client authorises patient data (BAA §13.2) | D1 |

**Client inputs:** retention rule for deleted patients' appointment history, and backup retention.

## §4 Design system and UI modernization, 7–9 days

**Status (2026-11-03):** done on branch `section-4/public-site`, apart from the two acceptance measures below. Verified by 120 regression checks, the 87-step journey (now including booking from the website before sign-up), 40 follow-up checks, 61 demo-mode checks and 172 API tests. Axe finds 0 violations at 1440 and 375 px, and nothing scrolls sideways at 1440, 375 or 320 px, on all 21 public and auth pages and all 23 portal pages.

**Acceptance measures, not yet met:**
- **Visual re-review:** an independent review scored the public site 7.5/10 and the portals 7/10. Its blockers are fixed (square avatar rings, sidebar card over the nav, stale dev error, glowing buttons). The rest needs client input: real treatment, home-visit and media artwork; sign-off on retiring violet, green and amber; and a demo dataset sized to one practice.
- **Lighthouse:** desktop scores 96–100 on the nine key pages; mobile scores 72–91. The hero headline and photo now paint with the first frame. What's left is script and hydration cost on a throttled phone.

**Deviations from the tasks below:**
- 4.8 closing CTA: a brand-dark card on a white band, so it never meets the dark footer. MASTER.md §4.11 records this.
- 4.8 auth panel: a real review and the phone number, no photo yet.
- Beyond the tasks: a hero booking widget with real open times. The time is held through sign-up and booked when the email is confirmed. It needed a public read-only API (`/public/booking`, `/public/therapists/:id/slots`).

**Goal:** modern and premium **inside the approved identity**. The approved demo stays the design source (Agr §2.2); these are within "minor UI adjustments" (Agr §5.5).

**Keep:**
- Logo blue `#2b5ba9` and vermilion `#e8511f`.
- Outfit + Plus Jakarta Sans.
- Warm surfaces.
- Magenta for the clinician side.

| Task | Effort |
|---|---|
| 4.1 **Type scale:** display 64/56/44/36/28/22/18, body 18 (lead) / 16 (base), 14 for metadata only, line-height 1.6. Tight letter-spacing only at 22 px and up | S |
| 4.2 **Accent tokens** (`--accent`, `--accent-soft`, `--accent-ink`): flame for public and patient, magenta for therapist and admin. Replace raw flame in tabs, links, icons and toggles | S |
| 4.3 **Radius and elevation:** 8 chips · 12 inputs/buttons · 16 cards · 24 media; cards get a border only, with a shadow on hover; at most 2 levels of nesting; one glowing button per page | S |
| 4.4 **Spacing and surfaces:** 4/8/12/16/24/32/48/64/96/128 scale; alternate section rhythm (96/128 desktop, 56/72 mobile); warm `cream-50` portal background | S |
| 4.5 **Headlines and eyebrows:** drop gradient half-headlines (or one word in solid `flame-550`); eyebrows become plain caps text, at most 2 per page | S |
| 4.6 **Components:** media frame (fixed ratio, fills its frame, branded duotone fallback); round avatars; toggle fix; stat strip instead of KPI cards with fake sparklines; one filled button per view (ghost buttons per card); designed empty, skeleton and error states; US date/time formatter (12-hour, "Sep 3, 2024", Sunday-first) | M |
| 4.7 **Mobile:** sticky Call/Book bar on public pages; 4–5-item bottom tab bar in portals; call button always visible in the header | M |
| 4.8 **Templates:** two public hero variants (photo-led split; compact utility); one closing-CTA component on cream (never dark against the dark footer); article template (680 px column, 18 px body, figures, table of contents); auth panel with real photo, real review and phone number; button colour `flame-550` on white text | M |
| 4.9 **Visible bugs:** Earnings table overflow; calendar date alignment; video preview overlap on phones; breadcrumb contrast on coloured heroes; image framing on video and podcast pages | S |
| 4.10 Persist the design system as `docs/design/MASTER.md` (ui-ux-pro-max format), so new screens follow it | S |

**Needs client sign-off (changes the approved look):**
- Retiring violet, green and amber as surface colours.
- Dropping gradient headline text entirely.
- English-first reviews with the Spanish original on a toggle.

**Content blockers (client):**
- A professional portrait of Dr. Walters.
- 6–10 treatment and home-visit photos.
- Exercise media.
- Video and podcast artwork, or permission to pull it.
- Written consent for the patient in the current photo.

**Done when:** the visual re-review scores at least 8/10 for public and portal; axe stays at 0; Lighthouse performance is at least 85 on every key page.

## §5 Public site, content, SEO and migration, 7–9 days

**Status (2026-11-04):** the engineering is done on branch `section-5/public-content`. Five client inputs are still open (below). Verified by 182 API tests, 132 regression checks, the 96-step journey, 40 follow-up checks, 61 demo-mode checks and 12 analytics checks. All 64 URLs of the current site resolve after at most one 301.

- **5.1** The pages, footer and sign-up links are in. Each page says the document is being finalized, and stays noindex and out of the sitemap until the practice's text is added to `content/legal/`. The current site has no legal pages to migrate.
- **5.2** Done. Messages are stored sealed and read in the admin portal under Website messages; the practice gets a notice-only email. Production won't start with patient data on and no `PRACTICE_INBOX`.
- **5.3** Done: all 43 articles with full text and covers, and five `/services/<area>` pages, taken from the live site. They live in JSON files until §7's CMS imports them.
- **5.4** Done. Spanish pages 301 to their English equivalents, per decision 3's recommendation, until the client decides. Share `docs/migration/URL_MAP_DRAFT.md` with the client before launch.
- **5.5** Done.
- **5.6** Done: 18 episodes with the rss.com player and show notes; 68 videos in 7 series. Players load on click, so no third-party request happens before play.
- **5.7** Done as listed: `next/image` for photos, unused images deleted, off-screen sections skip layout, and the blog shows 12 articles at a time. Hero reveals were already CSS-only (§4), and condition detail moved to `/services` pages (5.3). Mobile Lighthouse measured locally is 68–88, varying by about ±8 between runs, so the ≥ 85 target isn't shown yet. Local runs are pessimistic: localhost runs every script before first paint, and Next.js's font preload doesn't work in Windows builds (a path-separator bug; Linux builds, such as Vercel's, have it). **Measure on the Vercel preview with PageSpeed Insights** before calling it.
- **5.8** Built and off: it needs the client's GA4 ID (`NEXT_PUBLIC_GA_ID`) and Search Console (`GOOGLE_SITE_VERIFICATION`, or DNS). GA4 never runs on sign-in, sign-up or portal pages, including after an in-app move there. TikTok is linked, from the current site's footer.
- **5.9** A public snapshot is taken (`tools/migrate-old-site/snapshot.sh`, kept git-ignored in `backups/`). The full backup needs hosting access.

**Client inputs still open:** the legal text (Privacy Policy, Terms of Service, Notice of Privacy Practices); the Spanish-pages decision; GA4 and Search Console access; the inbox for website messages; hosting access for the backup. Also ask whether to keep the newer blog covers: they came from the current site, and several look AI-generated.

| Task | Fixes |
|---|---|
| 5.1 Legal pages: Privacy Policy, Terms, Notice of Privacy Practices (client's text), linked in the footer and at sign-up | W3 |
| 5.2 Working contact form: an API endpoint, notice-only SES email to the practice, stored request, spam protection, no clinical free text required | W4 |
| 5.3 **Migrate all 43 articles** into the CMS (§7), with full text and featured images; five `/services/<area>` condition pages; `/book-now` → contact or booking | P1, P5 |
| 5.4 **Redirects** per `docs/migration/URL_MAP_DRAFT.md` (`/blogs/*` → `/blog/*`, root articles → `/blog/*`, `/es/*` per decision); share the map with the client before launch | P2, Agr 5.3 |
| 5.5 `sitemap.ts`, `robots.ts`, `metadataBase`, canonical, OG images, per-page titles for client pages, Article, FAQ and Breadcrumb JSON-LD | P2, P3, P8 |
| 5.6 Embedded rss.com player per episode; YouTube playlist and video embeds with real related videos; show notes | P4 |
| 5.7 Performance: `next/image` everywhere; no `Reveal` above the fold; delete unused images; split `/physical-therapy` | P7 |
| 5.8 GA4 and Search Console on **public pages only** (client accounts); TikTok link | P9 |
| 5.9 Backup of the current site, delivered to the client **before** replacement (Agr §5.1) | Agr 5.1 |

**Client inputs:** legal text, the Spanish-pages decision, GA and Search Console access, hosting access for the backup.

## §6 Portal features on real data, 25–30 days

**Status (2026-11-04):** done and merged (PR #9), except 6.6 and 6.7 (below).

- **Design:** every portal and admin page now uses the public site's design: the navy band with the light/bold headline on every page, dashboards laid out like the homepage hero, pill buttons, image-card quick actions (docs/design/MASTER.md, Portals).
- **6.1 done for patients:** `/patient/profile` (name, phone, gender) and `/patient/settings` are live. Settings, for patients and therapists, covers the password change (signs other browsers out, emails a notice), optional two-step sign-in (now open to patients), the browsers signed in (sign one out, or all the others), and appointment emails on or off (security notices always go out). Verified by 193 API tests, 136 regression checks, the 96-step journey, 40 follow-up checks and the new 45-check `e2e/account.mjs`.
- **Left from 6.1:** changing the sign-in email (needs a code sent to the new address; the profile says to contact the practice meanwhile), and a therapist's own name and phone (their practice details are in Profile).
- **6.2 done:** every appointment change (requested, moved, confirmed, declined, cancelled, by whom, held) and account change (password, two-step sign-in, approval) puts a line in the other person's feed, alongside the notice-only email they may have turned off. A line stores only the event and the appointment's id, kept 90 days; names and times are read when the feed is, so they're always current and nothing clinical is copied. The bell polls a bare count (not audited, nothing about anyone); opening the feed is audited. `/patient/notifications` and `/therapist/notifications` are live. Deleting an account deletes its notifications. Verified by 203 API tests, 140 regression checks, the 102-step journey and the follow-up and account suites.
- **6.3 done:** `/therapist/patients` lists only people with a session confirmed or held with that therapist (true numbers: since, next, last visit, sessions held; no invented scores). A record shows contact details, every appointment with them (reasons opened) and the therapist's clinical notes: sealed at rest with the data key, read and edited only by their author, never deleted, audited by id. A patient's export now includes the notes about them; deleting the account follows the practice's retention rule for notes as for appointments. `/therapist/calendar` is a Sunday-first month of the therapist's sessions in their own time zone (`GET /appointments/range`, at most 45 days). Verified by 211 API tests, 144 regression checks, the journey, and the new 25-check `e2e/caseload.mjs` (another therapist can't see the patient; axe 0; no sideways scroll at 375).
- **6.4 done:** `/patient/messages` and `/therapist/messages` are live. A patient and a therapist can write to each other once a session between them is confirmed or held, and while both accounts are usable; anyone else's thread isn't found. Messages are sealed at rest; the other side gets one notice-only email when a thread goes from read to unread (a "New messages" choice in Settings turns it off). An open thread checks for new messages every 8 s; the menu shows a real unread count; "Seen" uses the other side's read time. Reading is audited at most once per person per thread every 5 minutes, so polling doesn't flood the log. A patient's export includes their messages; deleting a patient deletes their threads (nothing they wrote stays), a therapist's threads stay in their patients' records, anonymised. Verified by 219 API tests, 148 regression checks, the journey, follow-up, account and caseload suites, and the new 21-check `e2e/messages.mjs`.
- **6.5 done:** admins keep the practice's exercise library in the admin portal (Exercises: add, edit, retire; never deleted, so programs that use one still read; an optional YouTube demonstration). A therapist builds a home program for one of their patients (same care rule as messaging) from the library, with that patient's own dose and how often a week; its title and note are sealed. The patient is notified, ticks each exercise off day by day on Today's exercises, with a pain score 0–10 if they like, and sees the program's progress on Programs. The therapist sees a two-week grid of ticks and pain, and can edit, finish, stop or reopen it. Counts are only what the patient ticked. A patient's export includes their programs and logs; deleting a patient removes what they logged and follows the retention rule for the program. Development seeds a five-exercise sample library, marked as such; production starts empty. Verified by 227 API tests and the new 33-check `e2e/programs.mjs`, with every other suite rerun.
- **6.6 and 6.7 deferred (2026-11-04):** DEVZELO is asking the client for the Stripe account and payment policy, and the video vendor and its BAA. Built after 6.4 and 6.5 once those arrive.

Build in this order, re-enabling each screen hidden in §1 as it lands:

| # | Feature | Backend | Frontend | Effort |
|---|---|---|---|---|
| 6.1 | **Patient profile and settings** (contact details, password change, sessions list, sign out everywhere, optional MFA, notification preferences) | `PUT /me`, sessions, MFA | profile, settings | 3 |
| 6.2 | **Notifications** (in-app, notice-only email) | model + feed + read state | bell, pages | 2–3 |
| 6.3 | **Therapist calendar and patients** (only their own patients; history; notes sealed at rest) | queries, notes model | calendar, patients | 4 |
| 6.4 | **Messaging** between a patient and their therapist (in the web database, per ADR 0002), with notice-only email | model, polling or SSE | chat | 4–5 |
| 6.5 | **Programs and exercises** (admin library → therapist assigns → patient logs progress) | models, assignment, progress | 4 screens | 5–6 |
| 6.6 | **Payments** with the client's Stripe: pay at booking or after the session, history, receipts, refunds on cancellation rules, therapist earnings; no clinical data in metadata | Stripe Checkout/PaymentIntents, webhooks | payment step, history, earnings | 5–6 |
| 6.7 | **Video consultation**, once the vendor is settled (ZEGOCLOUD with a BAA, or Amazon Chime SDK); session links tied to appointments; true copy (no "end-to-end encrypted" unless it is) | token service | room | 4–5 (+ vendor) |

**Client inputs:** Stripe account access, the payment policy (when to charge, refunds), and the video vendor decision (the client requests the ZEGOCLOUD BAA).

## §7 Admin portal and CMS, 12–15 days

**Status (2026-11-11):** in progress. The blog (PR #10), reviews and FAQs (PR #11) and the podcast and videos (PR #12) are merged; the Resource Hub and providers are on `section-7/providers-hub`, and the appointment overview and admin team on `section-7/admin-ops`, which builds on it.

- **7.1 and 7.3 done for the blog:**
  - **Admin portal.** The Blog screen lists published, scheduled and draft articles. Admins write an article as plain text with a few marks and a preview, then save a draft, publish now, schedule a date, edit a live article or take it off the website.
  - **Web addresses.** An article's web address follows its title until it's published or scheduled, then stays fixed so links keep working.
  - **Audit and import.** Every change is audited by id. The 43 articles migrated from orlandowalters.com were imported in their original order and round-trip unchanged.
  - **Runtime publishing.** The public blog, the home page, the resource and service pages, and the sitemap read articles from the API (`GET /public/articles`, published only). Pages are cached 5 minutes, and the API asks the website to refresh the affected ones the moment anything changes (`POST /api/revalidate`, shared secret; development uses a public dev value that production refuses).
  - **Fallbacks.** The demo export and a build that can't reach the API use the JSON snapshot.
  - **Verification.** 237 API tests and the new 27-check `e2e/cms.mjs`: published, edited and taken-down articles show on the live site within seconds, a draft or scheduled article never does, axe finds nothing and there's no sideways scroll at 375. The suite passes under both `next start` and `next dev`, the mode CI uses. The other seven live suites and demo-mode were rerun and pass.
- **Accessibility fix:** the shared tabs now tell screen readers which one is selected (`aria-pressed`).
- **7.1 and 7.3 done for reviews and FAQs:**
  - **Admin portal.** A new Website tab gathers everything the public site shows: Blog, Reviews and FAQs, plus the planned modules. Reviews and FAQs are each an ordered list: add, edit, show or hide, move up or down, delete. A review not written in English needs an English translation, which the site shows under the original.
  - **Website.** The home page (reviews and FAQs, with the FAQ structured data), For patients, Reviews and the sign-in panel read them from the API (`GET /public/testimonials`, `/public/faqs`: the shown ones, in order). A section with nothing to show is left out rather than failing.
  - **Import.** The three published reviews and the home page's six questions are in `apps/frontend/web/content/`. `content:import` and the dev seed fill each list only while it's empty, so a deleted item never comes back.
  - **Audit and refresh.** Every change is audited by id (a reorder by count), and refreshes the website only when what it shows changes.
  - **Verification.** 243 API tests; `e2e/cms.mjs` grows to 52 checks: a new question shows on the home page, moves to first place there, disappears when hidden; a review shows on the Reviews page with its translation; hiding the first review changes the one beside sign-in. Every other suite passes, and demo-mode and the static export use the snapshot.
- **Fix:** the shared on/off switch drew its knob outside the track (it had no left position, so a button's centring put it off the end). It's pinned now, everywhere the switch is used, and `e2e/cms.mjs` checks it.
- **7.1 and 7.3 done for the podcast and videos:**
  - **Admin portal.** Website › Podcast lists every episode, newest first. An episode is added once it's out on rss.com: its link (the player's id comes from it), season and number, release date, length and show notes, written like an article, with a preview. It can be shown or hidden and deleted. Website › Videos keeps the series in order (name, web address, blurb, colour, shown or hidden); each series' own screen adds videos by YouTube link, renames, reorders and removes them. The videos stay on YouTube. The admin portal loads nothing from YouTube.
  - **Website.** The podcast and video pages, the home page, About, the Resource Hub, Exercises, Programs and the sitemap read them from the API (`GET /public/podcast`, `/public/videos`). Counts are live ("18 episodes across 2 seasons"). A new episode or series gets its own page at once; a hidden one's page is gone.
  - **Import.** The 18 episodes and the seven series (68 videos) come from the migrated snapshots; the series' names and blurbs moved from code to `content/video-series.json`.
  - **Verification.** 251 API tests; `e2e/cms.mjs` grows to 82 checks: a new episode shows with its notes and leads the list, hiding it removes its page; a new series' videos play in the order set, and hiding it removes its page. Every other suite passes; demo-mode and the static export use the snapshots.
- **Fixes:** the shared button dropped a link's accessible name (`aria-label`): links now keep it. Rows in the admin's ordered lists wrap on a phone instead of scrolling sideways.
- **7.1 and 7.3 done for the Resource Hub and providers:**
  - **Resource Hub.** Website › Resource Hub picks, for each of the five areas the practice treats, the articles and podcast episodes the Programs page suggests, and the video series the Exercises page offers, in order. Picks come from what's in the admin portal; one that's hidden keeps its place but stays off the pages. Saved whole, audited, and the two pages refresh at once (`GET /public/resource-hub`). The hub's front page already lists the newest of everything by itself. The picks that were in code moved to `content/resource-hub.json`.
  - **Providers.** Website › Providers lists every therapist with whether patients can find and book them, and why not (not approved, out of the directory, no hours, no services, not taking patients). An admin can correct a public profile and take a therapist out of the directory or put them back; hours, services and prices stay the therapist's. The listing rule behind the directory, the website's booking widget and new bookings honours it; the therapist's own saves can't undo it. The therapist is told in their notifications, and their Profile says when the practice has taken them out.
  - **Verification.** 257 API tests; `e2e/cms.mjs` grows to 101 checks (a pick appears on Programs, a removed series leaves Exercises; an unlisted therapist leaves the booking widget, sees why in Profile and in a notification, and comes back). Every other suite passes; demo-mode and the static export use the snapshots.
- **7.1 and 7.3 done for page text:** Website › Pages edits, for the home page and the twelve pages with the standard heading, the heading (both parts), the label above it, the introduction, and the title and description search engines show. The wording the site was built with is the original (`SITE_PAGES` in the contracts); only changes are stored, and "Put back" returns a field to it. Placeholders (`{practitioner}`, `{areas}`, `{articles}` and others) are filled in on the website, so details and counts stay current; an unknown one is refused. Pages refresh at once (`GET /public/pages`). The rest of each page's copy is still in code: the client can say which other parts they want editable. Verified by 270 API tests (including that every original fits its field) and 10 more checks in `e2e/cms.mjs` (111).
- **7.4 appointment overview done:** Appointments in the admin portal shows every booking across the practice for up to four weeks at a time, by day, in the admin's time zone, filtered by therapist and status (with counts). Patients' reasons are never shown. Fetching a range is audited. An upcoming requested or confirmed appointment can be cancelled for the practice; both sides are notified, by notice.
- **7.5 admin user management done:** Team lists the admins and invitations waiting. An admin invites someone by name and email; the email carries a single-use link (72 hours, token in the URL fragment, stored only as a keyed hash) to a setup page with a QR code, where they choose a password and confirm the first authenticator code, and are signed in. Resetting another admin's authenticator stops the old one at once, signs them out and emails them a link; they need their password to finish. Access can be removed (signed out at once) and given back. Nobody can reset or remove their own access, or remove the last admin. Every step is audited; a link stops after five wrong tries. `npm run admin:create` is now only for the first admin.
- **Verification:** 265 API tests; the new 35-check `e2e/admin-ops.mjs` (book, see and cancel an appointment with the patient told; invite, set up, reset, remove, give back access; axe; phones); every other suite passes.
- **Already done elsewhere in §7:** user export and delete (Users screen, built in §3), the audit log viewer, and the exercise library (6.5).
- **Left in §7:** 7.2, the media library, once the client's AWS account exists. Everything else in §7 is built, with two limits: page text covers each page's heading, introduction and search text (the rest of the copy is still in code, until the client says which parts they want editable), and 7.6 shares the exercise library with the portal only: sharing it with the mobile app waits on §10.
- **7.2 needs the client's AWS account** (S3 in us-east-1). Until then, cover images are paths under `/images/` only: a remote image would need its host added to the CSP and to `next/image` (QA F13).

| Task | Agr |
|---|---|
| 7.1 Content model and API: pages, blog (draft, schedule, publish, unpublish), videos and categories, podcasts and episodes, testimonials, FAQs, Resource Hub, providers | §3.5.1 |
| 7.2 Media library: uploads to **S3 in us-east-1** (client account), with image resizing | §3.5.1 |
| 7.3 **Runtime publishing:** public pages read content from the API, with on-demand revalidation instead of `lib/data/*.ts`, so changes go live without a redeploy | §3.5.2 |
| 7.4 Admin screens for each module, plus the appointment overview, user export and delete (§3.8), and an audit log viewer | §3.5.1, §11.1 |
| 7.5 Admin user management (invite, reset authenticator, remove) so no developer is needed | BAA 8.2, 14.2 |
| 7.6 Programs and exercises library shared with the portal (and later the mobile app) | §3.5.1 |

## §8 Deployment and operations, 4–5 days

| Task |
|---|
| 8.1 API Dockerfile (`turbo prune @owalter/api --docker`), Cloud Run service in a US region, client project, `--no-cpu-throttling` or a queue for email |
| 8.2 Two Vercel projects (web, admin) in the client's account; security headers (CSP, frame-ancestors, HSTS) |
| 8.3 Secrets in Google Secret Manager; nothing in the repo (BAA §8.6) |
| 8.4 Staging environment with synthetic data only; production with the activation gate off until written authorisation |
| 8.5 Monitoring and alerting: uptime, error rate, failed-login spikes (BAA §7.4), backup status |
| 8.6 `.env.example` for every app; deployment runbook in `docs/` |

## §9 QA, acceptance, training, handover, 5–6 days

| Task | Agr |
|---|---|
| 9.1 Cross-browser (Chrome, Safari iOS, Firefox, Edge), responsive, regression in CI, payment and booking end-to-end on staging | §12.1 |
| 9.2 Re-run all four reviews and the visual review; all blockers and highs closed | §12.1 |
| 9.3 Test checklist plus written completion notice; start the 15-business-day review | §12.2 |
| 9.4 Two recorded training sessions (≤ 3 h total) and a written Admin User Guide covering every §3.5.1 function | §3.5.3 |
| 9.5 Handover: repository with history, accounts confirmed in client ownership, credentials and secrets rotated, access reduced, documentation | §7.4, §8; BAA §15 |

## §10 Mobile integration (deferred, needs a client decision)

ADR 0002 defers it, but the Agreement still requires it (§4, §7.4). After launch it means merging accounts by email, mapping `appointments` ↔ `bookings`, and shared programs, messaging and notifications. It isn't sized. Before starting, send a §4.5 notice with a size and cost, or get a written amendment that changes §4 and §7.4.

---

## Decisions needed from you or the client

| # | Decision | My recommendation |
|---|---|---|
| 1 | Approve this order; start §0 and §1 now | Yes. §1 removes the false statements users can see today |
| 2 | Database | MongoDB Atlas M10, client-owned (`docs/architecture/OVERVIEW.md`) |
| 3 | Spanish pages (7 on the current site) | 301 to English at launch; quote a Spanish version separately |
| 4 | Marketplace framing (therapist sign-up, directory, "860 therapists", commission) vs a solo concierge practice | Client decision; it changes sign-up, the directory and copy |
| 5 | Design items needing sign-off (§4) | Ask the client with before/after screenshots |
| 6 | Timeline vs remaining effort | Parallel team, or a written revised timeline in the §0.3 letter |
