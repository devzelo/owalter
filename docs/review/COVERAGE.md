# Audit coverage matrix

One cell = module × role × platform. Status as of the 2026-11-03 review ([report](2026-11-03-review-and-qa.md)).

`✅ pass` · `❌ has findings` · `🟡 works on real data, with findings` · `⬜ sample-data UI only (no backend)` · `— not applicable`

## Web: public site (visitor)

| Module | Status | Main findings |
|---|---|---|
| Home, About | 🟡 | Static content; template look (UI 5–6/10); no portrait |
| Physical therapy, For patients, For therapists, Programs, Exercises | ❌ | Demo copy (W5); no condition pages (P1); performance 56 on `/physical-therapy` |
| Reviews | 🟡 | 3 reviews, Spanish first |
| Contact | ❌ | Form sends nothing (W4) |
| Blog, Podcasts, Videos, Resources | ❌ | 11/43 articles; no players or embeds; placeholder imagery (P1, P4, P5) |
| Legal pages, sitemap, robots, redirects | ❌ | Missing (W3, P2) |
| 404 | ❌ | Demo copy, no header |

## Web: auth (visitor)

| Module | Status | Main findings |
|---|---|---|
| Sign up and verify email | 🟡 | Works; false claims (W2); account oracle (B3); password overwrite (B10) |
| Log in | 🟡 | Works; false claims (W2); rate-limit gaps (B2, B4) |
| Forgot / reset password | 🟡 | Works; recovery DoS (B16) |

## Web: patient portal

| Module | Status | Main findings |
|---|---|---|
| Dashboard | 🟡 | Real appointments; blank lower half; zeros while loading |
| Appointments (book, reschedule, cancel) | 🟡 | Works; 500-row cutoff (B5); no payment |
| Find therapist | 🟡 | Works; hard-coded "Verified" (W15) |
| Messages, Video, Programs, Exercises, Notifications, Profile, Settings | ⬜ | Fake behaviour in live mode (W1) |
| Payments and history | ⬜ | No backend, no page |

## Web: therapist portal

| Module | Status | Main findings |
|---|---|---|
| Dashboard | 🟡 | Zeros during load or outage (W7) |
| Appointments | 🟡 | Works; 500-row cutoff (B5); suspension cascade missing (B9) |
| Profile, hours and services | 🟡 | Works; toggle state (W8); toggle visual bug; service deletion (W11) |
| Calendar, Patients, Messages, Video, Programs, Exercises, Earnings, Reports, Notifications, Settings | ⬜ | Fake behaviour in live mode (W1); Earnings table clipped |

## Admin portal

| Module | Status | Main findings |
|---|---|---|
| Sign-in (password + authenticator) | 🟡 | Distributed TOTP guessing (B4); no admin self-service tools (B20) |
| Users (approve, reject, suspend, reactivate) | 🟡 | Stale-tab race (W16); suspension doesn't cancel appointments (B9) |
| Pages, Blog, Videos, Podcasts, Programs & exercises, Providers, Testimonials & FAQs, Resource Hub, Media, Appointments overview | ⬜ | Not built (Agr §3.5.1) |
| Export and delete a user | ⬜ | Not built (B8) |

## API and database

| Area | Status | Main findings |
|---|---|---|
| Auth and sessions | 🟡 | B1–B4, B10, B16, B18, B20 |
| Appointments and slots | 🟡 | B5, B9, B11, B12 |
| Admin | 🟡 | B13, B8 |
| Data layer | 🟡 | D1–D9 |
| Production readiness | ❌ | No deployment, activation gate, backups or CI (B7, D1, G1) |
