# Owalter web platform: full review and QA, 2026-11-03

**Scope:** the whole repo (frontend, UI/UX, backend, database, docs), checked against the signed contracts and the current website.
**Method:**
- Automated checks: type checks, unit tests, production builds, a crawl of all 79 pages, Lighthouse, dependency audit, and 146 browser end-to-end checks.
- Four independent code reviews (security, database, frontend, contract compliance) plus an independent visual review of 158 screenshots. I verified their most serious claims against the code before including them.

**Path key:** `web/` = `apps/frontend/web/`, `admin/` = `apps/frontend/admin/`, `api/` = `apps/backend/api/src/`, `db/` = `packages/backend/db/src/`.

**Severity:** 🔴 blocker or critical · 🟠 high · 🟡 medium · ⚪ low.

---

## 1. Status at a glance

| Area | State | One-line verdict |
|---|---|---|
| Build health | 🟢 | All type checks, 86 API tests, 3 production builds and 146 browser checks pass; 0 server errors |
| Accessibility and layout | 🟢 | 0 WCAG violations and no sideways scroll on all 79 pages at 6 widths |
| Contract coverage | 🔴 | About 25% of the contracted scope works on real data. Admin has 1 of 11 modules; payments, video, messaging and programs have no backend; mobile integration is deferred |
| Live-mode honesty | 🔴 | 17 portal screens behave like working features but save nothing, including a chat where an invented "doctor" replies. The sign-in pages say "no real accounts, no data stored" |
| Backend security | 🟠 | No critical hole and no unguarded route. Real gaps before production: `NODE_ENV` default, rate limits, an account-existence oracle, a 500-row cutoff |
| Database | 🟠 | Booking design is sound. No production cluster, backups, migrations, or export/delete |
| UI/UX "modern and premium" | 🟡 | Public site 5/10, content pages 3.5/10, auth 4.5/10, patient portal 6/10, therapist portal 6.5/10, admin 6.5/10 |
| SEO and migration | 🔴 | No sitemap, robots, canonical or redirects. 11 of 43 articles migrated (2 with text). Portals are indexable |
| Performance (mobile Lighthouse) | 🟡 | 56–90. `/physical-therapy` is worst: 56, with 1.6 s of blocking time |
| Delivery and process | 🔴 | No git repository, CI, Dockerfile or deployment. BAA §13.2 requires repository history now |

---

## 2. QA performed (this review)

| Check | Result |
|---|---|
| Type checks (8 workspaces) | ✅ 8/8 |
| API unit tests | ✅ 86/86 |
| Production builds (web, admin, api) | ✅ 3/3 |
| Demo mode on production build | ✅ 61/61: client-approved demo unchanged |
| Live browser suites (`e2e/`) | ✅ regressions 44/44, journey 62/62, follow-up 40/40 |
| Site crawl (79 pages: 53 public, 10 patient, 13 therapist, 3 admin) | ✅ axe 0 violations; overflow 0 at 320/375/768/1024/1280/1440; 0 console errors; 0 third-party requests; 0 broken images |
| Access gating | ✅ Signed-out visitors go to sign-in; a patient sent to `/therapist` lands on `/patient`; API returns 403 |
| `/privacy`, `/terms`, `/sitemap.xml`, `/robots.txt` | ❌ all 404 |
| SEO tags | ❌ 0/79 canonical, 0/79 OG image, 23 portal pages indexable, 32 pages share 3 generic titles |
| Lighthouse (mobile, production) | `/` 85 · `/about` 75 · `/physical-therapy` 56 · `/blog` 66 · `/contact` 88 · `/login` 84 · `/patient` 88 · `/therapist` 90 (performance); 100 for accessibility, best practices and SEO on all |
| `npm audit` | 3 issues: 1 high (PostCSS inside Next.js, build-time), 2 moderate (`@hono/node-server` `serveStatic`, unused) |
| Outdated majors | `next` 15.5 → 16.4, `react` 19.0 → 19.3, `mongoose` 8 → 9, `lucide-react` 0.454 → 1.x; `engines` still allows Node 18 (end of life) |

The first live run failed because another session's dev stack was holding the ports and sharing the dev database folder. On a clean stack every suite passed.

---

## 3. Contract and governance

| # | Gap | Clauses | Sev |
|---|---|---|---|
| G1 | **No git repository anywhere.** BAA §13.2 requires recoverable code history in client-controlled repositories *during* development, and Agr §8.4 / §7.4 require commit history at handover | BAA 13.2; Agr 8.1, 8.4 | 🔴 |
| G2 | **Standalone database contradicts Agr §4.1–4.3 and Phase 2**, with no written client approval. The final $500 depends on integration | Agr 4, 6, 7.4, 9.2 | 🔴 |
| G3 | **§4.4 technical assessment not on file.** If access was given by Oct 26, it was due **Nov 2** | Agr 4.4, 2.3 | 🔴 |
| G4 | **Client signatures and dates are blank** in the workspace copies of both contracts and Schedule A. Effective date, deposit and every clock depend on them | Agr 19; BAA 9.4(a) | 🔴 |
| G5 | **Schedule A doesn't match the architecture:** Atlas isn't listed, sessions replace Identity Platform, audit logs sit in Mongo rather than CloudTrail/Logging, and there are two Schedule As | BAA 10.1–10.5; Agr 10.2, 11.2 | 🟠 |
| G6 | **Governance set absent:** risk analysis, policies, training, confidentiality agreements, access list, incident plan, team names in Schedule A | BAA 6, 7, 14, 16; Agr 11.4 | 🟠 |
| G7 | **Security notice about the old mobile backend not sent** (as far as the workspace shows). Credentials remain committed in its repository | BAA 7.1 (if a suspected incident), 8.5, 8.6 | 🟠 |
| G8 | Weekly progress updates not evidenced. Termination valuation uses "the latest progress update" | Agr 9.2, 16.2 | 🟡 |
| G9 | $200/month ceiling: Schedule A's stated top ($190) plus Atlas (~$57) exceeds $200, so get written approval with the amendment. Realistic launch use is about $80–143 | Agr 10.4 | 🟡 |

**Credential handling in this project (for the record).** During the Oct 26 inventory, the old backend's `.env` and Firebase key file were opened only by scripts that printed key names, lengths and short prefixes. A scan of the session shows no secret values in it, and there is no record of any connection to production. Rotation of the old backend's committed secrets is still the client's call (BAA §8.6).

### Deliverables scorecard (Agreement §3)

| Section | Real data | Static content | Partial | Sample-data UI only | Not started |
|---|---|---|---|---|---|
| 3.1 Public website (12 items) | 0 | 7 | 5 | 0 | 0 |
| 3.2 Patient portal (13) | 3 | 0 | 2 | 8 | 0 |
| 3.3 Therapist portal (11) | 2 | 0 | 2 | 7 | 0 |
| 3.4 Content sections (19 sub-items) | 0 | 10 | 6 | 0 | 3 |
| 3.5.1 Admin modules (11) | 1 | 0 | 0 | 0 | 10 |

Not started at all: payments, video, messaging backend, programs and exercises backend, notifications backend, admin CMS and runtime publishing (§3.5.2), export/delete, backups, deployment, migration and redirects, GA/GSC, legal pages, training and Admin User Guide.

---

## 4. Frontend: live-mode honesty and correctness

| # | Finding | Evidence | Sev |
|---|---|---|---|
| W1 | **17 portal screens act as if they work, but nothing is saved.** A patient messages "Dr. Orlando Walters" and an invented reply arrives 2.6 s later. "My profile" shows a sample person's DOB, allergies, medications and insurance as yours, and editing an allergy says "Profile updated" but discards it. Settings shows fake 2FA, devices, card and payout account. Video says the doctor is "already in the room". Therapist notes say "saved to the record". The banner scrolls away and doesn't cover dialogs or toasts | `web/components/portal/Chat.tsx:73-88`; `web/app/patient/profile/page.tsx:43-52`; `web/components/portal/SettingsPage.tsx`; `web/app/*/video/page.tsx` | 🔴 |
| W2 | **Sign-in pages state falsehoods in live mode:** "Frontend demonstration · no real accounts, no data stored", plus "12,400+ patients in care", "860 verified therapists", "94% adherence", invented quotes and five stars, and "Free forever", "30-day trial", "0% commission" | `web/components/auth/AuthShell.tsx:94`; `web/app/login/page.tsx:108-117`; `web/app/signup/page.tsx:172-176,227-231,265-277` | 🟠 |
| W3 | Terms and Privacy consent is mandatory at sign-up, but there are no pages (404) and no links | `web/app/signup/page.tsx:467-469`; footer | 🟠 |
| W4 | The contact form sends nothing and prints "Frontend demonstration" publicly. 25+ "Book an Appointment" links lead to it | `web/app/(marketing)/contact/page.tsx:31-57,190-197` | 🟠 |
| W5 | "For Patients" and "For Therapists" say "sample data, no sign-in required" | `web/app/(marketing)/for-patients/page.tsx:125-132`; `for-therapists/page.tsx` | 🟠 |
| W6 | Sign-out failure is swallowed and the page shows "signed out" while the session stays valid. There's no idle timer while the tab stays visible | `web/components/portal/PortalGate.tsx:84-100`; `admin/components/AdminGate.tsx` | 🟠 |
| W7 | During loading or an API outage, therapists see "0 sessions today" and "All requests handled" | `web/app/therapist/page.tsx:104-106,124-127`; `web/app/therapist/appointments/page.tsx` | 🟠 |
| W8 | The "Accepting new bookings" toggle is uncontrolled, so it can show ON for a paused therapist | `packages/frontend/ui/src/components/Field.tsx:307`; `web/components/portal/LiveTherapistProfile.tsx:359-364` | 🟠 |
| W9 | Sign-up consent can submit after the box visibly unticks (role change) | `web/app/signup/page.tsx:64,281-284,472` | 🟡 |
| W10 | Session expiry sends a therapist to the patient tab | `web/lib/use-api.ts:13-14` | 🟡 |
| W11 | Deleting a service breaks rescheduling of its bookings; new services default to bookable at $0 | `LiveTherapistProfile.tsx:129,333` | 🟡 |
| W12 | No `error.tsx` or `global-error.tsx`, so a render error shows Next's bare crash page | `web/app` | 🟡 |
| W13 | Live and demo code are tangled (12–16 `api` branches per page), so every new control risks leaking a fake into live mode | e.g. `web/app/patient/appointments/page.tsx` | 🟡 |
| W14 | No CSP, frame protection or HSTS headers on the Next apps (the API has them) | both `next.config.mjs` | 🟡 |
| W15 | "Verified" badge is hard-coded for every approved therapist | `web/lib/appointments.ts:126` | 🟡 |
| W16 | Admin Users: stale results can show under a newly selected tab; approving the last row on page 2 empties the list | `admin/app/(portal)/users/page.tsx:73-92` | 🟡 |
| W17 | South African sample leftovers ("Parkhurst, 2193", "Cape Town", "A Mokoena") | `SettingsPage.tsx:31-33,450-456`; `web/app/patient/profile/page.tsx:174-175` | ⚪ |
| W18 | Minor: home visits shown as "In-person"; Book stays enabled when not accepting; pending email left in sessionStorage; unused exports; duplicated gate and video code; 10 page files over 490 lines | various | ⚪ |

## 5. Public site, content, SEO and performance

| # | Finding | Sev |
|---|---|---|
| P1 | **Content migration is about 25% done:** 11 of 43 articles, only 2 with full text (the other 9 link back to the site being replaced). No `/services/*` condition pages, no `/book-now`. The 7 Spanish pages need a decision. See `docs/migration/URL_MAP_DRAFT.md` | 🔴 |
| P2 | No redirects, `sitemap.xml` or `robots.txt` (Agr §5.3). No canonical or OG image on any page | 🟠 |
| P3 | Portals and auth pages are indexable (`web/app/layout.tsx:54` `index: true`). Client-rendered pages inherit 3 generic titles | 🟠 |
| P4 | Podcasts have no player (the waveform is decorative); videos have no embeds, only series cards; related videos are other series (Agr §3.4) | 🟠 |
| P5 | No blog featured images (gradients instead); no image field in the data | 🟡 |
| P6 | One real photo serves the whole site: `orlando-walters.jpg`, a genuine interim photo of Dr. Walters treating a patient, taken from his own site (see `public/images/README.txt`). There's no studio portrait yet. *(Corrected 2026-11-03: an earlier version of this row called it "no portrait"; the unreferenced byte-identical copy `clinic-balance-training.jpg` was removed in §1.)* The patient shown needs written marketing consent | 🟡 |
| P7 | Performance: no `next/image`; hero image hidden until load; `Reveal` hides the H1 until hydration; 595 KB of unreferenced images. `/physical-therapy` has 1.6 s blocking time | 🟡 |
| P8 | Only an organisation JSON-LD block; no Article, FAQ or Breadcrumb data; no `metadataBase` | ⚪ |
| P9 | GA4 and Search Console not connected (public pages only, Agr §5.4). TikTok link missing from footer | ⚪ |

## 6. UI/UX (visual review of 158 screenshots, ui-ux-pro-max rules)

**Scores for "modern and premium":** public 5, content 3.5, auth 4.5, patient 6, therapist 6.5, admin 6.5.

**Keep:**
- Restrained blue and vermilion on ink and white.
- The Outfit + Plus Jakarta Sans pairing.
- Specific, human copy.
- Safety notes ("not an emergency service").
- Two-pane Messages.
- The Admin Users and therapist appointments tables, both of which turn into cards on phones.
- Restrained charts.

**What reads as template or AI-generated:**
- Gradient half-headlines that pass through mauve.
- A pill eyebrow on every section.
- Icon-in-tinted-square cards in 3×2 grids.
- The same centred hero on 11 pages.
- Rainbow gradient placeholders instead of images.
- A glow under every button.
- The same KPI row with decorative sparklines on 9 screens.
- A purple sparkle card and a fake waveform.
- Developer voice in public copy ("isn't part of the demo").

**Visible bugs:**
- Earnings table clipped at 1440 px.
- Toggle thumbs cover the first letter of each day on the therapist profile.
- Square frames around round avatars.
- Calendar dates at uneven heights.
- Video preview overlapping its controls on phones.
- Breadcrumbs invisible on coloured heroes.
- Images not filling their frames on video and podcast pages.
- Mixed US and UK/24-hour date and time formats.

**System issues:**
- Flat type hierarchy (H1 ≈ H2); 14 px light-grey body text, which is small for older readers.
- Identical section spacing.
- Mobile pages up to 12,880 px long (home).
- Nearly everything is a bordered, shadowed card, nested up to 3 deep.
- Flame accent leaks into the therapist portal (the accent isn't tokenised).
- Several filled buttons per screen.
- No designed empty states; bare spinners.
- No call button in the mobile header; no bottom tab bar in the portals.

Full page-by-page table and plan: §4 of the implementation plan.

## 7. Backend security (apps/backend/api)

**Sound (verified):**
- Every route is gated.
- Appointment ownership is checked on every query.
- No mass assignment and no NoSQL injection: Zod strips unknown keys, and `strictQuery` is on.
- Prices come from the server.
- Sessions are 256-bit random, stored hashed, with idle and absolute expiry.
- TOTP has replay protection and AES-256-GCM secrets.
- Emails are notice-only.
- HSTS, nosniff, an exact-match CORS allowlist, an origin check, `no-store`, and generic 500 responses.

| # | Finding | Evidence | Sev |
|---|---|---|---|
| B1 | **`NODE_ENV` defaults to development**, and `npm start` doesn't set it. Production would run with the public MFA key, non-Secure cookies, codes in logs, and possibly the seeded dev database | `api/env.ts:14` | 🟠 |
| B2 | **`TRUST_PROXY` is optional and the code takes the last X-Forwarded-For hop.** Behind Cloud Run or a load balancer, all users share one IP, so 30 junk logins lock out everyone | `api/env.ts:30`; `api/lib/client-ip.ts:18` | 🟠 |
| B3 | **Sign-up + login reveals who has an account:** sign up with a target email and password P, then log in with P. A 403 `email_unverified` means "no account"; a 401 means "registered". I previously reported "no enumeration", which was wrong | `api/auth/signup.ts:78-101`; `api/auth/routes.ts:84-87` | 🟠 |
| B4 | **Rate limits check before they increment, and there's no per-account cap.** Parallel requests bypass the limit, and distributed guessing of admin TOTP is feasible with a stolen password | `api/lib/rate-limit.ts:23-27`; `api/auth/admin.ts:33-59` | 🟠 |
| B5 | **Appointment lists return the oldest 500.** After a few months a therapist's new requests silently disappear and auto-cancel | `api/appointments/routes.ts:155` | 🟠 |
| B6 | **Index build failures are swallowed** (Mongoose `autoIndex`, never awaited). A failed index silently removes double-booking protection, the unique email and the TTLs | `db/connection.ts:9`; `api/main.ts` | 🟠 |
| B7 | **No patient-data activation gate** (BAA §9.4): a deployed live build would accept real sign-ups and bookings immediately | repo-wide | 🔴 |
| B8 | **No data export or deletion** (Agr §11.1; BAA §2.5, §15) | `api/admin/users.ts` | 🔴 |
| B9 | Suspending a therapist leaves future appointments live, and they later auto-complete as if held, creating false records | `api/admin/users.ts:108-114`; `api/appointments/routes.ts:150-153,259` | 🟠 |
| B10 | Re-signing up with an unverified email replaces its password, so an attacker can end up holding a working login after the victim verifies | `api/auth/signup.ts:86-100,149-156` | 🟡 |
| B11 | Bookings have no cap or rate limit: one account can block every calendar | `api/appointments/routes.ts:164-224` | 🟡 |
| B12 | Patient clash check isn't backed by an index, and reschedule doesn't check it | `api/appointments/routes.ts:187-193` | 🟡 |
| B13 | Admin routes accept the public site's origin, so XSS there could drive admin calls | `api/app.ts:35,60,73` | 🟡 |
| B14 | README's parent-domain cookie advice would send session tokens to Vercel (no BAA) | `README.md` | 🟡 |
| B15 | Production accepts a plaintext `mongodb://` connection | `api/env.ts:17` | 🟡 |
| B16 | Anyone can exhaust a victim's password-reset or sign-up limits | `api/auth/password.ts:44-62` | 🟡 |
| B17 | Fire-and-forget emails may stall on Cloud Run after the response is sent | `api/lib/notices.ts:49-53` | 🟡 |
| B18 | Verifying or re-signing up undoes an admin's suspension | `api/auth/signup.ts:95,153-156` | 🟡 |
| B19 | Auth is opt-in per route, so a new route is public by default (BAA §8.3) | `api/auth/middleware.ts:43-44` | 🟡 |
| B20 | No therapist MFA (Agr §11.1); no admin tooling to reset passwords or authenticators; rotating `MFA_ENCRYPTION_KEY` breaks every admin login | `db/models/user.ts`; `api/auth/admin.ts:53` | 🟡 |
| B21 | Low: forged log lines via decoded paths; impossible dates cause a 500; slots offered for retired services; code consumption race; reset codes crackable from a DB dump (use HMAC); unsalted email hashes; some events unaudited; anonymous floods fill the audit log; `err.stack` may leak an email; bcrypt ignores bytes past 72; shutdown doesn't drain requests | various | ⚪ |

Test gaps: production env refusals, proxy IP handling, all rate limits and concurrency, absolute session expiry, cross-therapist actions, `/complete`, auto-complete, booking a pending or suspended therapist directly, HTTP headers.

## 8. Database (packages/backend/db)

The design is sound. Every appointment transition is a single-document atomic update. The partial unique index blocks double booking under concurrency (tested with 8 parallel requests). TTLs resolve correctly, money is stored as whole cents, and secrets are `select:false`.

| # | Finding | Sev |
|---|---|---|
| D1 | **No production cluster, backups or restore runbook.** A cluster launched without Cloud Backup plus one bad script makes data unrecoverable (BAA §13) | 🔴 |
| D2 | Index builds aren't verified at release (see B6). Fix: `autoIndex:false` in production, plus a release step that awaits `createIndexes()` and fails on error | 🟠 |
| D3 | Missing indexes: `{therapistId, startsAt}`, `{patientId, startsAt}`, unique partial `{patientId, slotKeys}`, `{userType, status, createdAt}`, audit `{targetType, targetId, at}` | 🟡 |
| D4 | No migration mechanism (Mongoose defaults don't apply to `.lean()` reads of old documents). A TTL change would be silently ignored | 🟡 |
| D5 | Connection pool default is 100, but M10 accepts only 15 new connections per second per node. Set `maxPoolSize: 10` and cap Cloud Run instances | 🟡 |
| D6 | Audit log isn't tamper-protected (one DB user has full access), has no read or export route, and record views log counts, not which records | 🟡 |
| D7 | `appointments.reason` free text is stored in plaintext. Seal it with the existing AES-256-GCM helper (minimum necessary) | 🟡 |
| D8 | Directory loads make up to 100 sequential queries, and `limit(100)` runs before sorting | 🟡 |
| D9 | Unverified sign-ups are kept forever; tests run `mongod` 7.0 while production's version is unpinned; dev "in-memory" is really an on-disk `mongod` wiped each start | ⚪ |

**Recommended database:** MongoDB Atlas M10 on Google Cloud, in a US region, in the client's own organisation, with Cloud Backup on. Rationale and alternatives: `docs/architecture/OVERVIEW.md`.

---

## 9. Corrections to earlier statements

1. **"Sign-up doesn't reveal who has an account"** was wrong. Combining sign-up with login reveals it (B3), and re-signing up can replace an unverified account's password (B10).
2. **"Live screens show only real records; everything else is sample data behind a banner"** was too weak. The auth pages make false statements (W2), and 17 screens behave as working features (W1). A banner isn't enough.
3. **"The production API refuses to start without real settings"** is true only when `NODE_ENV=production`, which nothing sets (B1).
4. **ADR 0001 said Atlas offers a BAA only on M10+.** MongoDB's HIPAA page names no tier. M10 is still recommended, for networking and backup reasons.
5. **The scope document's §9 status column** (S2, S4, S9–S14, S19, S22) described the old mobile backend, not this codebase. Corrected there.
6. **"The contracts are signed"**: the workspace copies show only DEVZELO's signature.
7. **The dev database is described as "in-memory".** It is a real `mongod` on disk, wiped on every start.
