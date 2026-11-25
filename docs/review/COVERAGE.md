# Audit coverage matrix

One cell = module × role × platform. Status as of the 2026-11-23 pre-deployment QA ([report](2026-11-23-qa.md)); the 2026-11-03 review is [here](2026-11-03-review-and-qa.md).

`✅ pass` · `🟡 works on real data, with findings` · `❌ blocking finding` · `⬜ not built (waits on the client)` · `— not applicable`

"Pass" means every browser check and crawl check passes and no finding above ⚪ is open.

## Web: public site (visitor)

| Module | Status | Main findings |
|---|---|---|
| Home | 🟡 | JSON-LD injection (F1); GA4 on a page with a form (C4) |
| About, Physical therapy, For patients, For therapists, Programs, Exercises, Reviews | ✅ | Page text editable in admin (headings and introductions) |
| Contact | 🟡 | Email fallback until patient data is authorised (C5); GA4 (C4) |
| Blog, Podcasts, Videos, Resources | 🟡 | From the CMS with on-demand refresh; `https://` covers break articles (F13); JSON-LD (F1) |
| Legal pages | ❌ | Pages exist, text is empty: waits on the client (W3) |
| Sitemap, robots, redirects, 404 | ✅ | |

## Web: auth (visitor)

| Module | Status | Main findings |
|---|---|---|
| Sign up and verify email | 🟡 | Consent to legal pages that are still empty (W3); allowance can be used up by a stranger (B16) |
| Log in, two-step sign-in | 🟡 | Targeted lockout possible (S7) |
| Forgot / reset password | 🟡 | B16 |

## Web: patient portal

| Module | Status | Main findings |
|---|---|---|
| Dashboard | 🟡 | "Find a therapist" shown while loading (F7) |
| Appointments (book, reschedule, cancel) | ✅ | |
| Find therapist | 🟡 | "Waitlist only" with no waitlist; Book enabled when not accepting (F8) |
| Messages, Programs, Exercises, Notifications, Settings | 🟡 | Shared dialog and toast accessibility (F3, F15); idle tab signs out all tabs (F5); stale filter (F11, notifications) |
| Profile | 🟡 | Email change and own name/phone (therapist) not built yet (6.1) |
| Payments, Video | ⬜ | Waits on Stripe (6.6) and the video provider (6.7) |

## Web: therapist portal

| Module | Status | Main findings |
|---|---|---|
| Dashboard | 🟡 | "0 sessions · 0 minutes" while loading (F7) |
| Appointments | 🟡 | "Mark as completed" has no confirmation (F14) |
| Calendar | 🟡 | States differ by colour only (F18) |
| Patients and clinical notes | 🟡 | Unsaved note lost on a stray click (F2); note edits overwrite (DB8) |
| Programs | 🟡 | Builder lost on a stray click (F2); "library empty" while loading (F7) |
| Exercises, Messages, Notifications, Settings | 🟡 | F3, F5, F15 |
| Profile, hours and services | 🟡 | Deleting a service breaks its bookings' rescheduling (W11); admin edits overwrite (F10) |
| Earnings, Reports, Video | ⬜ | Wait on payments (6.6) and video (6.7) |

## Admin portal

| Module | Status | Main findings |
|---|---|---|
| Sign-in (password + authenticator) | 🟡 | No security headers, so frameable (S5, W14) |
| Overview | 🟡 | "Nothing right now" while loading or down (F6) |
| Users (approve, suspend, export, delete) | 🟡 | Stale results, empty page after last approval (W16); export includes patients' reasons (S3) |
| Appointments overview | 🟡 | Stale range (F11); no date index (DB2) |
| Messages (contact requests) | 🟡 | Stale tab (F11) |
| Website: blog, podcast, videos, reviews, FAQs, Resource Hub, providers, pages | 🟡 | Edits lost after 15 quiet minutes (F4); failed load saves over the record (F9); reorder race (F12); page-text race (DB12) |
| Exercises | 🟡 | Buttons don't name the exercise (F16) |
| Team | 🟡 | Invitations outlive their sender (S1); setup-link audit (S4); last-admin race (S9); no self password change (S2); long emails overflow (X1) |
| Audit log | 🟡 | No supporting indexes (DB5) |
| Media library | ⬜ | Waits on the client's AWS account (7.2) |

## API and database

| Area | Status | Main findings |
|---|---|---|
| Auth and sessions | 🟡 | B16, S6–S8, S10, S13 |
| Appointments and slots | 🟡 | DB2 |
| Admin | 🟡 | S1–S4, S9, S11, S12 |
| Content and revalidation | 🟡 | DB12 |
| Data layer | 🟡 | DB3–DB13 |
| Production readiness | ❌ | Runbook role (DB1); hono and next advisories; email on Cloud Run (B17); deployment (§8) not started |
