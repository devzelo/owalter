# Client feedback of 2026-12-03: analysis and implementation specs

**Source:** Dr. Orlando Walters' letter on the test build (Sections 1–12 and a P.S.). Item numbers below are **his** numbers, so the written reply (his 12.1) can answer them one by one.

**Checked against:** the code on `main` at `9752826`, the [implementation plan](../plan/IMPLEMENTATION_PLAN.md) and our contract summary (`docs/contract/OWALTER_PROJECT_SCOPE.md`, local only). File references are relative to the repository root.

**Effort** is in developer-days for one experienced developer. These are estimates, not quotes.

---

## 1. Summary

### 1.1 What the letter says, in one paragraph

The practice is now **concierge, in-home physical therapy plus video visits and remote programs**, with one provider (Dr. Walters) at launch. The build still describes the old practice: a clinic in Pembroke Pines, weekday hours, "15+ years", "one-to-one", several therapists and demo prices. He wants:
- the content corrected first;
- visit types and prices he can edit himself;
- a booking flow that tells both sides what's happening;
- the bugs fixed, and two-step sign-in required for staff;
- phone-layout polish;
- the warmer dashboard from the approved demo, on real data;
- clear answers on video, payments and the mobile app.

### 1.2 Key findings from the code

| # | Finding | Where |
|---|---|---|
| F1 | **Bug 4.1 is real.** The appointment's display title is `a.reason \|\| SERVICE_LABELS[type]`, so the patient's note replaces the visit type on 13 screens | `apps/frontend/web/lib/appointments.ts:92` |
| F2 | **Bugs 4.3/4.4 have a real cause, not just seed data.** Lists and dashboards turn a past requested/confirmed appointment into "completed" from the clock ("awaiting close-out"). The calendar and Patients use the stored status. Unanswered requests are cancelled only when someone loads a list, and nobody is told. The preview seed is written once, so its dates freeze and drift into the past | `lib/appointments.ts:79-101`; `apps/backend/api/src/appointments/routes.ts:220-230`; `apps/backend/api/src/dev/seed.ts:141` |
| F3 | **Bug 4.5 is a real race.** After Sign out, any request still in flight or polling (messages every 8 s, notifications) gets a 401 and does a hard redirect to `?expired=1`, overriding the soft redirect to `?signedout=1`. Other open tabs show the same message | `apps/frontend/web/lib/use-api.ts:11-19`; `components/portal/PortalGate.tsx:105-121` |
| F4 | **4.6:** Enter sends and Shift+Enter adds a line on desktop. On phones the return key sends, and there's no way to add a new line | `components/portal/LiveMessages.tsx:355-372` |
| F5 | **No street address anywhere** in code or content. "Pembroke Pines" appears as a city in 16 files and 33 blog posts. "Clinic"/"office" appears in ~12 code files and 30 blog posts | sweep of `apps/`, `packages/` |
| F6 | **Practice facts are code only.** Hours, phone, service areas, experience and payment wording live in `PRACTICE`/`PAYMENT`, which 32 web files import. The admin can't edit any of them | `apps/frontend/web/lib/data/site.ts:11-85` |
| F7 | **Visit types and prices belong to each therapist**, not the practice. Fields: type (in_person/video/home_visit/assessment), length, price. The therapist edits them; the admin can't | `packages/backend/db/src/models/therapist-profile.ts:38-50`; `components/portal/LiveTherapistProfile.tsx:309-386` |
| F8 | **Booking start times step every 30 minutes** (`min(duration, 30)`). There's no buffer between visits and no address field at booking | `apps/backend/api/src/appointments/slots.ts:54,71`; `packages/shared/contracts/src/index.ts:440-445` |
| F9 | **The screens he liked already exist in the approved demo:** quick actions, Today's exercises with difficulty tags, a program progress bar, an adherence ring and streak, and an activity timeline. Live mode hides them because they showed invented data. The live data to fill most of them now exists (programs, ticks, pain scores, notifications) | `apps/frontend/web/app/patient/page.tsx:204-479`; `app/patient/programs/page.tsx:136,323,331` |
| F10 | **Two-step sign-in** is mandatory for admins and optional for patients and therapists. A pending therapist sees the full menu and isn't restricted by the API (`requireRole` checks only the role) | `apps/backend/api/src/auth/routes.ts:127-138`; `apps/backend/api/src/auth/middleware.ts:76-90`; `components/portal/TherapistShell.tsx:24-86` |
| F11 | **Video and payments:** no code yet (no Stripe, no video vendor). Both screens are demo-only and hidden in live mode | `components/portal/AppShell.tsx:77-97` |
| F12 | **"On the way" on For Patients is out of date.** Programs, Exercises and Messages are now live. He asked us not to edit it yet (1.11) | `app/(marketing)/for-patients/page.tsx:55,132,177` |

### 1.3 Triage of every item

**Status** is what we'd put in the reply: **Done**, **Will do**, **Needs your input** (we're waiting on the client) or **Discuss**.

**Type:**
- **C:** content correction;
- **B:** bug;
- **R:** in the contract already;
- **N:** new request. You decide whether to absorb it or quote it (Agr §9.2, §13.1).

| Item | Summary | Type | Status | Module | Effort |
|---|---|---|---|---|---|
| 1.1 | Concierge in-home wording; remove clinic/office; remove office location on cards | C | Will do | M1 | 2 |
| 1.2 | No street address anywhere | C | Done (verified); add a check | M1 | 0.25 |
| 1.3 | Service area Pinecrest → Parkland, editable in admin | C + R | Will do | M1, M8 | in M8 |
| 1.4 | Hours Mon–Sat 7 AM–7 PM; working-hours defaults | C | Will do | M1, M8 | 0.5 |
| 1.5 | Medicare Part B, Aetna, private pay on 4 pages | C | Will do | M1, M8 | 0.5 |
| 1.6 | Experience wording (3 options) | C | Needs your input (his pick) | M1 | 0.25 |
| 1.7 | Remove "one-to-one"/"1:1"; send proposed text first | C | Needs your input (we send a wording table) | M1 | 0.5 + table |
| 1.8 | "Se habla español" | C | Will do | M1, M8 | 0.25 |
| 1.9 | Dr. Walters the only bookable provider; remove demo therapists; keep adding providers later | C + N | Will do | M2 | 1.5 |
| 1.10 | Remove Occupational Therapy, switchable later | C + N | Will do | M2, M8 | 0.75 |
| 1.11 | For Patients "on the way" | — | **No change** until his walkthrough; we send the facts | M1 | 0 |
| 1.12 | Sample exercises marked as samples, hidden from patients | C | Will do | M6 | 0.75 |
| P.S. | Rename to "Owalters" for now | C | Will do (display name only) | M1 | 1 |
| 2.1–2.2 | In-home 60+ min $200; video from $70; visit types, lengths and prices editable by him | N | Will do | M2 | 3 |
| 2.3 | Remove sample prices, the price filter and the comparison | C | Will do | M2 | 0.75 |
| 2.4 | In-home slot length; travel buffer he can change | N | Will do | M3 | 1.5 |
| 2.5 | Collect the visit address at booking; only the patient and he see it | N | Will do | M3 | 2 |
| 3.1 | Requests wait for approval | — | Done (works today) | — | 0 |
| 3.2a | Patient told "request received" | N | Will do | M3 | 0.5 |
| 3.2b | Decline with optional reason and "suggest another time" | N | Will do | M3 | 2 |
| 3.2c | Unanswered requests: tell him how long; notify both | B + N | Will do (answer + fix) | M3 | 1.5 |
| 3.2d | Cards show the visit type and the note clearly | B | Will do (= 4.1) | M3 | — |
| 3.2e | Visible Cancel / Reschedule buttons | N | Will do | M3 | 0.75 |
| 3.2f | Per visit type: approval or auto-confirm | N | Will do | M2, M3 | 1 |
| 4.1 | Note replaces the session type | B | Will do | M3 | 0.5 |
| 4.2 | "Session confirmed" message | — | Done (the toast exists); align the wording | M3 | 0.1 |
| 4.3 | One status source on every screen; re-seed | B | Will do | M3 | 1.5 |
| 4.4 | Confirmed vs cancelled mismatch; regression test | B | Will do | M3 | 0.5 |
| 4.5 | "Signed out for inactivity" after a normal logout | B | Will do (cause found) | M4 | 0.5 |
| 4.6 | Enter sends; Shift+Enter new line; phones | B | Will do | M5 | 0.25 |
| 5.1 | Two-step required for therapists and admins; optional for patients | N (Agr §11.1 asks only "available") | Will do | M4 | 2 |
| 5.2 | Pending therapists see limited screens | B/N | Will do | M4 | 1.5 |
| 5.3 | No data in page source, URLs or errors | — | Done (verified); add an automated check | M4 | 0.5 |
| 6.1–6.7 | Seven phone-layout fixes | B | Will do | M5 | 2.5 |
| 7.1–7.2 | One account across web and app; sync table | R (Agr §4) | Discuss | M10 | not sized |
| 7.3 | One-page web vs app comparison | R | Will do (document) | M10 | 1 |
| 7.4 | Technical assessment status; scope fit | R (Agr §4.4–4.5) | Discuss | M10 | — |
| 8.1 | Confirm the prescribing flow; how he adds his own exercises, photos, videos; edit from the therapist portal | R + N | Will do (answer + therapist editing) | M6 | 1.5 (+2 for photos after S3) |
| 8.2 | Programs vs Exercises confusing | N | Will do | M6 | 1 |
| 8.3 | Patient progress visible to him | R | Partly done; will do adherence and streak | M6, M7 | in M7 |
| 9 | Warmer dashboard and Programs (approved demo look) on real data | R (Agr §2.2: the demo is the design source); recovery measures N | Will do | M7 | 6.5 (+2 recovery measures) |
| 10 | What he can edit today; training and guide | R (Agr §3.5) | Answer + M8 | M8 | 3.5 |
| 11 | Video and payments: what's built, HIPAA, quote if outside scope | R (Agr §3.2–3.3) | Needs your input (Stripe, video vendor) | M9 | 9–11 once unblocked |
| 12 | Written reply, revised date, call, walkthrough | — | Will do | M11 | 1 |

**Effort excluding video, payments and the app:** about 44 developer-days. With 2–3 developers in parallel, that's roughly 3½–4 weeks (see §5).

---

## 2. Specs by module

Each feature lists:
- the client item;
- **Today** (what the code does);
- **Change** (what to build);
- **By role:** the visitor (V), patient (P), therapist (T, Dr. Walters), pending therapist (PT) and admin (A);
- **Done when** (acceptance criteria).

### M1. Practice content and brand (public site and sign-in pages)

**Principle.** Practice facts move out of code into one editable source (M8). Until M8 lands, change `PRACTICE` in `apps/frontend/web/lib/data/site.ts` and keep it as the fallback snapshot. Copy changes in the page-text originals (`SITE_PAGES` in `packages/shared/contracts/src/index.ts:1320-1495`) also update the stored defaults, so pages without saved edits change too.

#### 1.1 Concierge in-home wording; no clinic or office
- **Today:**
  - "clinic"/"office" appears in:
    - `for-patients/page.tsx:61`;
    - `resources/page.tsx:78`;
    - `videos/page.tsx:27`;
    - `components/marketing/HeroBooking.tsx:53,290`;
    - `HeroBookingForm.tsx:11,62` ("In the clinic");
    - `ContactForm.tsx:285` and `Footer.tsx:106` ("Office hours");
    - the `SITE_PAGES` video copy (`contracts:1474-1476`);
    - 30 imported blog posts.
  - Live cards show the profile `location` ("Pembroke Pines, FL" from the seed). The demo data shows "Pembroke Pines office · Room 3":
    - `lib/data/clinical.ts:33,63,93,125,369,491,498`;
    - `app/therapist/appointments/page.tsx:733-734`.
  - The `in_person` visit type exists and is labelled "At the clinic".
- **Change:**
  1. **Positioning line** everywhere the practice is described (home hero, About, Physical Therapy, For Patients, metadata `app/layout.tsx:24`): "Concierge, in-home physical therapy, with video visits and remote programs through the Owalter app."
  2. **Visit options:** the public booking widget and the patient booking modal offer **At your home** and **Video** only. Retire `in_person` and `assessment` for launch (see M2; they stay in the enum so the data stays readable).
  3. **Wording:** "Office hours" becomes "Hours". "Clinic clips" becomes "Practice clips", or another wording he approves.
  4. **Cards:** the location on appointment cards comes from the visit type: "Your home" (patient) or the patient's area (therapist, see 2.5), and "Video visit". Never the profile `location`.
  5. **Demo data:** replace "Pembroke Pines office" lines in `clinical.ts` and `therapist/appointments/page.tsx` with "Patient's home" or "Video visit", so the demo build agrees.
  6. **Blog:** produce a list of the sentences in the 30 posts that mention a clinic, an office or Pembroke Pines as a location. With his OK (they're his articles), edit them through the admin's Blog screen or one audited import. Do not rewrite articles beyond those sentences (Agr §5.5).
- **By role:**
  - **V:** sees in-home + video only.
  - **P:** sees "Your home" or "Video visit" on cards.
  - **T:** sees "Home visit" with the patient's area.
- **Done when:** a crawl of every public page, the portals and the demo build finds no "clinic", "office" (as a place) or "Room 3"; the booking widget offers home and video only.

#### 1.2 No street address anywhere
- **Today:** none in code, content, structured data or emails (sweep; `apps/backend/api/src/lib/notices.ts` has no address). JSON-LD carries only `addressLocality: "Pembroke Pines"` (`app/layout.tsx:81-82`).
- **Change:** in JSON-LD, replace the `address` block with `areaServed` (the service-area cities, from M8). Add an e2e crawl check that fails on a street-address pattern in any page's HTML, metadata or JSON-LD.
- **Done when:** the check passes on every public page and the notice emails.

#### 1.3 Service area
- **Today:** `serviceAreas: ["Pembroke Pines, FL", "Fort Lauderdale, FL"]` in code, used on Home, About, the FAQs and the services pages.
- **Change:** use his wording verbatim, with the city list from **Practice details** (M8):
  > Concierge in-home physical therapy from Pinecrest to Parkland, including {cities} and nearby communities. Travel outside this area is available for an added fee.
- **Placement:**
  - the Home "home visits" block (`(marketing)/page.tsx:397`);
  - Contact;
  - the footer;
  - About;
  - Physical Therapy;
  - the FAQ answer (`content/faqs.json:10`, through the admin);
  - JSON-LD `areaServed`.
- **Done when:** editing the list in the admin changes every placement within a minute.

#### 1.4 Hours
- **Today:**
  - "Mon–Fri 8–7" in:
    - `(marketing)/page.tsx:56,143,350`;
    - `components/auth/AuthShell.tsx:24`;
    - `site.ts:45-46`;
    - `content/faqs.json:26`;
    - JSON-LD `openingHours` (`app/layout.tsx:92-98`).
  - The therapist hours editor pre-fills closed days with 09:00–17:00 (`LiveTherapistProfile.tsx:60`). The seed uses Mon–Fri 9–5 (`seed.ts:19`).
- **Change:**
  - Show "Monday to Saturday, 7:00 AM – 7:00 PM" from Practice details everywhere.
  - Change the editor's pre-fill to 07:00–19:00, and the seed and Dr. Walters' preview profile to Mon–Sat 07:00–19:00.
  - The FAQ answer is edited through the admin.
- **Done when:** the login page, home, Contact, the footer and JSON-LD all say Mon–Sat 7–7.

#### 1.5 Insurance and payment
- **Today:** `PAYMENT` says "Self-pay and insurance", with no insurers named (`site.ts:81-85`).
- **Change:** use the statement from Practice details: "In-home visits accept Medicare Part B, Aetna and private pay." Place it on Home, Physical Therapy, For Patients and Contact.
- **Open question for the client:** how an insured patient books, since the visit type shows the $200 private-pay price. Proposed line under the price: "Using Medicare Part B or Aetna? We'll confirm your coverage before your first visit."
- **Done when:** the four pages show it, and it's editable.

#### 1.6 Experience wording
- **Today:** "15+" / "more than 15 years" appears in:
  - `about/page.tsx:36`;
  - `(marketing)/page.tsx:53,226`;
  - `AuthShell.tsx:22`;
  - `BlendedPortrait.tsx:56`;
  - `lib/data/people.ts:44,277`;
  - `site.ts:27`;
  - `therapist/profile/page.tsx:48`;
  - `contracts:1345`;
  - 7 blog posts.
- **Change:**
  - Practice details gets three fields: badge, short and story.
  - Placements: the badge on the login page and home stats; the short version on Home and the About intro; the story on About.
  - Until he picks: use the short badge "20+ years hands-on · Licensed PT since 2009".
- **Done when:** no "15" claim remains, and his chosen texts show.

#### 1.7 No "one-to-one" or "1:1"
- **Today:** appears in:
  - `about/page.tsx:39,102`;
  - `(marketing)/page.tsx:54,235,277,397`;
  - `physical-therapy/page.tsx:25,62,188`;
  - `app/layout.tsx:24`;
  - `AuthShell.tsx:23`;
  - `TeamSection.tsx:46`;
  - `faqs.json:10`;
  - 21 blog posts.
- **Change:** **first send him a wording table** (location, current text, proposed text). He asked to choose. After his reply, apply it. Starting proposals:

  | Where | Current | Proposed |
  |---|---|---|
  | Login and About stat | "1:1 · Every session" | "Private · In your home" |
  | Home stat | "One-to-one · Every session, start to finish" | "Your own therapist · Every visit, start to finish" |
  | Home, Physical Therapy | "all delivered one-to-one" | "all personalized to you" |
  | Metadata description | "One-to-one physical therapy led by…" | "Concierge in-home physical therapy led by…" |
  | Home visits block | "the same one-to-one care" | "the same dedicated care" |

- **Done when:** he has approved the table and no "1:1"/"one-to-one" remains, blog included (with his OK).

#### 1.8 Spanish
- **Change:**
  - Add a "Languages" field to Practice details (default "English · Se habla español").
  - Show it on Home (stats or trust row), Contact, the footer and About, and in Dr. Walters' provider profile `languages`.
  - This is a statement only. Spanish pages stay a separate decision (plan decision #3).

#### 1.11 For Patients "on the way"
- **No change** (his instruction).
- **For his walkthrough, we send the facts:** today's live portal screens are Appointments, Find a Therapist, Messages, Programs, Exercises, Notifications, Profile and Settings. Video and Payments aren't live. The page's live list is the `LIVE_PORTAL` set at `for-patients/page.tsx:55`; the same applies to For Therapists, `for-therapists/page.tsx:50,127,148`.

#### P.S. Display name "Owalters"
- **Today:**
  - The brand is spelled out in ~112 lines across 53 files, not read from `PRACTICE.brand`.
  - The logo wordmark is HTML text "Ow"+"alter" (`packages/frontend/ui/src/brand/Logo.tsx:124-126`), and the mark has `aria-label` (`:42`).
  - Other places: metadata (`apps/frontend/web/app/layout.tsx`, `apps/frontend/admin/app/layout.tsx:20-22`), ~20 email subjects (`apps/backend/api/src/lib/notices.ts`) and the TOTP issuer (`auth/totp.ts`).
- **Change:**
  1. One `BRAND` constant in `packages/shared/contracts`, read by the web, the admin, the API emails and the logo. The rename, and any later one, is then a one-line change.
  2. Set it to "Owalters".
  3. Leave the `@owalter/*` package names, repository, hosting names and URLs unchanged.
  4. Existing authenticator entries keep their old label, which is harmless.
- **Ask the client:** display name only (yes), and whether "the Owalter app" in copy also becomes "the Owalters app".
- **Done when:** a crawl finds "Owalter" only inside "Owalters" in visible text, titles and emails.

### M2. Providers and visit types (Sections 1.9, 1.10, 2.1–2.3)

#### 2.1–2.2 Practice-level visit types, editable by the admin
- **Today:** each therapist keeps `services[]` (type enum, `durationMinutes` from 15–120, `priceCents`, `active`). There's no name and no admin control (F7). Allowed lengths: `SESSION_LENGTHS` (`contracts:276`).
- **Change: a new `visit_types` collection, owned by the practice.**

  | Field | Notes |
  |---|---|
  | `name` | e.g. "In-home visit", "Video assessment". Shown to patients |
  | `mode` | `home` \| `video` (later `in_person` if a location opens) |
  | `durationMinutes` | 15–180; in-home ≥ 60 |
  | `priceCents`, `priceLabel` | Shown as "$200" or "from $70" (`priceFrom: boolean`) |
  | `paymentNote` | e.g. "Private pay · Medicare Part B and Aetna accepted" |
  | `confirmation` | `approval` \| `automatic` (3.2f) |
  | `startEveryMinutes` | Start-time step (2.4). Default = duration for home, 30 for video |
  | `bufferMinutes` | Home only: travel time kept free before and after (2.4) |
  | `description` | Optional, one or two lines |
  | `active`, `order` | Order of display |
  | `providers` | Ids of the providers who offer it (default: all approved) |

- **Admin:** a new **Visit types** screen under Practice (list, add, edit, order, turn off; never deleted, so past appointments keep their type). Each change is audited and refreshes the public pages.
- **Therapist Profile:** "Services and prices" becomes **Visit types I offer**: check or uncheck from the practice's list, with prices read-only. Weekly hours stay the therapist's.
- **Appointments:** store `visitTypeId` plus a snapshot (name, mode, duration, price) at booking, so later edits don't rewrite history. Keep `serviceType` for older records (map: home_visit → home, video → video).
- **Initial data:**
  - **In-home visit:** 60 min, $200, private pay, approval, step 60, buffer 30 (buffer to confirm).
  - **Video assessment:** 30 min (length to confirm), "from $70", approval or automatic (his choice).
- **By role:**
  - **A:** edits visit types.
  - **T:** chooses which ones they offer.
  - **P and V:** see names, lengths and prices in booking.
- **Done when:**
  - He can add "Video follow-up, 20 min, $50" in the admin, and it's bookable within a minute.
  - Editing a price doesn't change existing appointments.
  - API tests cover validation, ownership and audit.
- **Effort:** 3.

#### 1.9 One bookable provider at launch
- **Today:**
  - Dr. Walters has no therapist account. His public profile is code (`PRACTICE.practitioner`; demo `THERAPISTS[0]`).
  - The preview's bookable therapists are the seeded demo accounts (Alex Morgan, Sam Rivera, Taylor Brooks). The public Team section and the booking widget list whoever is approved and listed.
- **Change:**
  1. **Dr. Walters' account.** Create his therapist account in each environment. In the preview it uses a synthetic email, his public name and his public profile text. Production uses his real login, which he sets up himself.
  2. **Demo therapists.** Remove them from the preview: unlist them and stop seeding them. The patient test account stays.
  3. **Sample reviews.** Remove demo-therapist reviews from anything public or patient-facing. The live testimonials are already real (`content/testimonials`); the sample ones are demo-only.
  4. **Single-provider mode (automatic when exactly one provider is listed):**
     - "Find a Therapist" becomes **Book a visit**: visit type, then day, then time.
     - The menu label, dashboard button and public widget skip the therapist step.
     - The directory, price filter and sort are hidden.
     - Adding and approving providers stays as it is; a second listed provider brings the directory back.
- **By role:**
  - **V:** the widget books with Dr. Walters directly.
  - **P:** "Book a visit".
  - **T:** Dr. Walters gets the real therapist portal.
  - **A:** Providers screen unchanged.
- **Done when:** with one listed provider, no screen shows a therapist list, comparison or price filter; listing a second brings them back.
- **Effort:** 1.5.

#### 1.10 Occupational Therapy off, switchable later
- **Today:**
  - `DISCIPLINES` (5, with OT) is defined at `contracts:114-120`.
  - It's used by signup (`app/signup/page.tsx:21,434`) and the demo chips (`find-therapist/page.tsx:58-65`).
  - Demo data: `clinical.ts:148,397`; seed: `seed.ts:96-104`.
- **Change:**
  - Practice details gets "Services offered", a check list over `DISCIPLINES`. OT is off.
  - Signup, the filters and any specialty list show only the enabled ones. The API refuses a disabled discipline at signup.
  - Remove OT from the demo data and the seed.
- **Done when:** OT appears nowhere until switched on, and switching it on brings it back without code.

#### 2.3 Sample prices and filters
- **Today:**
  - **Live:**
    - the $60–150 slider on Find a Therapist (`find-therapist/page.tsx:89,105,152,222-235`);
    - "from $X" (`:473,569`);
    - the seed prices $95/$70/$130/$80/$140 (`seed.ts:84-86,109-110`).
  - **Demo:**
    - `therapist/profile/page.tsx:347-350`;
    - `therapist/appointments/page.tsx:83-94`;
    - `clinical.ts:34-158,557-568`;
    - `patient/appointments/page.tsx:532,585-593` (with "+$45 travel" and an insurance estimate);
    - `people.ts:259`.
- **Change:**
  - Remove the slider and the price sort; single-provider mode hides the directory anyway.
  - The seed uses the real visit types.
  - The demo data uses $200 / from $70, has no insurance estimate and no travel line, and keeps a "Sample" label.
- **Done when:** no price other than the visit types' appears in live or demo.

### M3. Booking and appointments (Sections 2.4, 2.5, 3, 4.1–4.4)

#### 2.4 Slot length and travel buffer
- **Today:**
  - Start times step every `min(duration, 30)` minutes (`slots.ts:54`). Each slot is as long as the service.
  - There's no buffer, and the overlap check is a plain overlap test (`:71`).
- **Change:**
  1. **Start times.** Step by the visit type's `startEveryMinutes`, on the 15-minute grid.
  2. **Travel buffer.** For home visits, a slot is free only if `bufferMinutes` before and after are also free of other home visits.
     - Buffered time must not overlap other appointments either.
     - The buffer is checked at booking time, inside the same transaction as the double-booking guard.
  3. **Show the range.** Booking screens show each slot as a range ("9:00 – 10:00 AM"), so the length is visible.
- **Done when:**
  - A 60-minute home visit with a 30-minute buffer at 9:00 removes 8:30–10:30 for other home visits.
  - Tests cover the edges: back to back, a video visit between two home visits, time zones.
- **Effort:** 1.5.

#### 2.5 Visit address
- **Today:** no address field. The location is "Patient's home" for home visits (`routes.ts:74-75`).
- **Change:**
  1. **At booking.** A home-visit booking requires a visit address: street, unit, city, ZIP and access notes (gate code, parking).
     - It's pre-filled from a "Home address" the patient can save in Profile.
     - If the city isn't in the service-area list, show: "This address is outside the usual area; a travel fee may apply."
     - This is a notice only, with no geocoding service (no new vendor).
  2. **Storage.** Store it **sealed at rest** with the data key, as messages are. It's personal information.
  3. **Who sees it.** Only the patient and the assigned provider. The admin appointment overview shows "Home visit · {city}" only. Notifications and emails never include it.
  4. **Export and delete.** The patient's export includes it; deleting the account removes it.
- **By role:**
  - **P:** enters, sees and edits it until the visit is confirmed; after that, changes go through Reschedule or Message.
  - **T:** sees the full address on the appointment and in the calendar's detail.
  - **A:** sees the city only.
- **Done when:**
  - API tests prove another therapist and the admin can't read it.
  - The audit log records reads by id.
  - The e2e flow books, sees and cancels.
- **Effort:** 2.

#### 3.2a The patient is told their request was received
- **Change:**
  - On create, add an `appointment.requested` line to the **patient's** feed: "Request sent: awaiting confirmation".
  - Send a notice-only email ("We've received your request. We'll confirm it soon."), which their email preference can turn off.
  - Auto-confirmed visit types send "confirmed" instead (3.2f).
- **Effort:** 0.5.

#### 3.2b Decline with a reason and a suggested time
- **Today:** the decline route takes no input (`routes.ts:372-374`); the UI sends no body (`therapist/appointments/page.tsx:469`).
- **Change:**
  1. **The decline dialog** has:
     - an optional reason, from presets ("Not available then", "Outside the service area", "Please call the practice") or free text up to 300 characters;
     - up to 3 suggested start times, from his open slots for the same visit type.
     - Stored on the appointment; the free text is sealed.
  2. **The patient's card** shows "Declined", the reason and the suggested times, each with **Request this time**.
     - Choosing one creates the appointment **confirmed**, since he proposed it, provided the slot is still free. Otherwise the slot list refreshes.
  3. **Notices.** The feed and email say "Your request was declined; see suggested times". They never include the reason text (BAA notice-only rule).
- **Done when:** e2e covers decline → suggestion → patient accepts → both see confirmed.
- **Effort:** 2.

#### 3.2c Unanswered requests
- **Answer for the reply:** "Today, an unanswered request is cancelled only once its start time has passed, and nobody is told. We'll change that as below."
- **Change:**
  1. **Expiry rule.** A request expires `requestExpiryHours` after it's made (default 24, editable in Practice details), or `minNoticeHours` (default 12) before its start, whichever comes first.
  2. **Reminder.** At half the window, remind him through the feed and a notice email.
  3. **On expiry.** The status becomes `expired` (new; shown as "Not confirmed in time"), the slot frees, and both are told through the feed and a notice email.
  4. **Runs on a schedule.** A job runs every 5 minutes: on the preview a Render cron or an internal endpoint called by a scheduler; in production Cloud Scheduler calling Cloud Run. Lists don't do it on load any more (remove `lapseUnanswered` on read, `routes.ts:220-230`).
- **Done when:** tests with a fake clock prove the expiry, the reminder and both notices, and that an expired slot can be booked again.
- **Effort:** 1.5.

#### 3.2e Visible Cancel and Reschedule
- **Today:** these are only in the three-dot menu (`patient/appointments/page.tsx:342-431`; therapist `rowActions` `:204-266`).
- **Change:**
  - Upcoming cards show **Reschedule** and **Cancel** buttons (outline and ghost), patient and therapist.
  - The menu keeps rarer actions ("Mark as held", "Add to calendar").
  - The detail dialog gets the same buttons.
  - On phones, the buttons wrap under the card's text.
- **Effort:** 0.75.

#### 3.2f Approval or auto-confirm per visit type
- **Change:** `visit_types.confirmation`:
  - `automatic`: booking creates a `confirmed` appointment. The patient gets "confirmed"; he gets "New booking".
  - `approval`: today's behaviour.
  - The double-booking guard is unchanged.
- **Effort:** 1, with M2.

#### 4.1 The note replaces the session type (bug)
- **Cause:** `lib/appointments.ts:92`.
- **Change:**
  - Keep `reason` as the note. Add `title` = the visit type name (snapshot).
  - Every card and list uses `title`, and shows the note on its own line as "Note: …" (patient) or "Patient's note: …" (therapist).
  - Screens to fix:
    - `patient/appointments/page.tsx:296,604`;
    - `patient/page.tsx:173,434`;
    - `therapist/appointments/page.tsx:367,407,454,762`;
    - `therapist/page.tsx:86,164,301`.
  - The calendar is already correct (`LiveTherapistCalendar.tsx:233-235`).
- **Done when:** a regression check books with a note and finds the visit type as the heading on all 13 screens.

#### 4.2 Accept confirmation
- **Today:** a toast "Appointment confirmed · name · day · time" (`therapist/appointments/page.tsx:479`). The patient is notified (`routes.ts:369`).
- **Change:** change the wording to "Session confirmed", and show the same toast when accepting from the dashboard's request list. **Reply: done.**

#### 4.3 One source of status
- **Cause (F2):**
  - The web derives "completed / awaiting close-out" from the clock (`lib/appointments.ts:79-101`).
  - The calendar and Patients ("sessions held", `apps/backend/api/src/therapists/patients.ts:76`) use the stored status.
  - The preview seed's dates froze.
- **Change:**
  1. **One shared function.** A single `displayStatus()` in `packages/shared/contracts`, used by **every** screen: requested, confirmed, awaiting close-out, held, cancelled, declined, expired.
  2. **States.**
     - "Awaiting close-out" (past and confirmed) is its own label, never "Done".
     - "Held" only when he marks it (no auto-complete, per the §2 decision).
     - "Sessions held" counts held only; the label says so.
  3. **Re-seeding the preview.** A `db:reseed-preview` command resets the synthetic appointments to dates relative to today. Run it before each client test round. It refuses to run in production.
- **Done when:**
  - A test renders the same appointment in the dashboard, list, calendar and Patients and gets the same label.
  - Re-seeding gives consistent statuses.

#### 4.4 Confirmed vs cancelled
- **Cause:** the same as 4.3, plus the lazy lapse (3.2c).
- **Change:** the fixes in 3.2c and 4.3, plus a regression case in `e2e/journey.mjs`:
  - a new booking goes through request → confirm → cancel by either side, then decline, then expire;
  - both portals must show the same status at each step.
- **Effort:** 0.5.

### M4. Security and access (Sections 4.5, 5)

#### 5.1 Two-step sign-in required for therapists and admins, offered to patients
- **Today:**
  - Admins: required.
  - Patients and therapists: optional; the therapist page "strongly recommends" it (`LiveSettings.tsx:326-478`).
  - At login, a code is asked only if the account has it on (`auth/routes.ts:127-138`).
- **Change:**
  1. **API.**
     - The session user gets `mfaSetupRequired` (therapist with no `mfaEnabledAt`), set in `loadPortalUser` (`auth/middleware.ts:19-33`).
     - A gate after sign-in returns `mfa_setup_required` for every route except `/auth/me`, `/auth/logout` and `/auth/mfa/*`.
     - `/auth/mfa/disable` is refused for therapists.
  2. **Web.** When the flag is set, the therapist portal shows a full-screen **Set up two-step sign-in** step (reusing `TwoStepCard`) and no portal. After it's done, `refresh()`. "Turn off" is hidden for therapists.
  3. **Applies to everyone.**
     - New therapists right after email confirmation.
     - Existing ones at their next sign-in.
     - An admin "remove authenticator" (`admin/users.ts:255`) forces re-enrolment.
  4. **Patients.** Unchanged: offered in Settings, off by default.
- **Done when:** API tests prove a therapist without two-step can reach only those three routes. e2e enrols with a computed TOTP.
- **Effort:** 2.

#### 5.2 Pending therapists
- **Today:**
  - A banner only (`TherapistShell.tsx:75-86`). The menu and the API ignore approval (`requireRole`, `middleware.ts:76-90`).
  - `careCounterparts` checks the other person, not the viewer (`apps/backend/api/src/lib/care.ts:28-33`).
- **Change:**
  1. **API.** A `requireApproved` middleware on therapist routes (patients, programs, messages, appointments actions, calendar) returns `403 not_approved`. Profile, Settings, Notifications and `/auth/*` stay open.
  2. **Care rule.** The care rule also checks the viewer's status.
  3. **Menu.** While pending, the menu shows Dashboard (with the "awaiting approval" card and next steps), Profile, Settings and Notifications only.
- **Done when:** API tests cover a pending therapist on each closed route; e2e checks the pending menu.
- **Effort:** 1.5.

#### 5.3 No data in page source, URLs or errors
- **Verified today:**
  - **Page source:** portal pages are a static export and render nothing until the session is confirmed in the browser.
  - **URLs:** they carry only opaque ids (`?with=<id>`) and `next=` paths.
  - **API errors and logs:** they carry no names or emails; logs strip ids and query strings (`app.ts:77-81,111-119,236-239`).
- **Change:** add an e2e check that crawls signed-in pages and fails if a seeded patient's name or email appears in the HTML source, a URL, the document title, the console or an error response.
- **Reply:** done, plus the check.

#### 4.5 "Signed out for inactivity" after a normal logout
- **Cause:** F3.
- **Change:**
  - Set a "signing out" flag before `logout()`. `redirectIfSessionEnded` and `check()` ignore 401s while it's set.
  - Stop pollers on sign-out.
  - Announce sign-out to other tabs with a `BroadcastChannel` (falling back to a `storage` event), so they go to `?signedout=1`, not `?expired=1`.
- **Done when:** e2e signs out from an open message thread, and from one of two tabs, and sees "You've signed out" in both. Manual check on iOS Safari and Android Chrome.
- **Effort:** 0.5.

### M5. Messaging and phone-size screens (Sections 4.6, 6)

Root cause shared by several items: a fixed bottom tab bar (`AppShell.tsx:630-668`), a tall heading band on phones (`packages/frontend/ui/src/components/Bits.tsx:484`), and `main` padding that ignores the safe area (`AppShell.tsx:608`). **Shared fix:**
- a compact heading band below `sm`;
- `pb-[calc(7rem+env(safe-area-inset-bottom))]` on `main`;
- `scroll-padding-bottom` of the same amount on phones, so focused fields clear the bar.

| Item | Cause | Change |
|---|---|---|
| 4.6 Enter on phones | `LiveMessages.tsx:355-372` sends on Enter for every input type; the demo uses a one-line input (`Chat.tsx:349-357`) | Enter sends only when `(pointer: fine)` matches and not while composing (`isComposing`). On phones, the return key adds a new line and the Send button sends. Make the demo composer a textarea too |
| 6.1 Thread doesn't open at the newest message; composer under the tab bar | Fixed `h-[38rem]` box (`LiveMessages.tsx:75`); `scrollIntoView` scrolls the page (:227-230); no re-scroll when re-opened | Set the log's `scrollTop = scrollHeight` on load, on open and on new messages (not on "Show older"). On phones, size the thread to `100dvh` minus the bars, and hide the tab bar while a thread is open |
| 6.2 "Cancelled" cut off | Pill tabs in one sideways-scrolling row (`Bits.tsx:137-163`) | On phones the tabs fill the width in three equal columns (`grid-cols-3`), with the count under the label if needed |
| 6.3 Chips and search cut mid-word | Chip row cut at the edge (`find-therapist/page.tsx:273-293`); search shares a row (:311-316); exercise category tabs (`LiveExerciseLibrary.tsx:48-65`) | Chips wrap on phones. Search takes a full row (`basis-full sm:flex-1`) with shorter hints ("Search exercises"). Find a Therapist mostly goes away in single-provider mode (1.9) |
| 6.4 Call/Book bar covers the booking card | `MobileActionBar.tsx:12` fixed; `#book` has only `scroll-mt-28` | Hide the bar while `#book` is on screen (IntersectionObserver); add bottom margin to the card |
| 6.5 Calendar's last week under the bar | Always 6 rows (`LiveTherapistCalendar.tsx:38-41`); controls wrap (:124-149) | Draw only the weeks the month needs; keep the controls on one row on phones; compact heading |
| 6.6 "Focus areas" clips | One-line input for a comma list (`LiveTherapistProfile.tsx:291-297`) | A growing textarea, or chips with add and remove |
| 6.7 "Change password" under the tab bar | Heading + tabs + 3 fields (`LiveSettings.tsx:63-171`) | The shared fix above, plus a compact heading |

- **Done when:** the e2e suites run at 390×844 and 375×667: every primary button is visible above the tab bar after scrolling it into view, no text is cut mid-word, and there's no sideways scroll. Screenshots go in the reply.
- **Effort:** 2.5 (4.6 included).

### M6. Exercises and programs (Sections 1.12, 8)

#### 8.1 How prescribing works (answer) and adding his own exercises
- **Answer for the reply (confirmed in code, `LiveTherapistPrograms.tsx:397-479`):**
  - "Yes, that's the flow. Choose the patient, name the program, set a start date and a length (1–26 weeks), add a note, then add exercises from the library, each with sets, reps or hold, and times a week."
  - "The patient ticks each one off on Today's exercises, with an optional pain score."
  - "You see this week's progress, the last pain score and a two-week grid."
  - "Today, exercises are added in the admin portal (Exercises: name, category, body area, difficulty, equipment, instructions, dose, and a YouTube video link)."
  - "Photo and video uploads come with the media library, once your AWS account is set up."
- **Change: therapists can add and edit exercises** (not only admins):
  - Approved therapists create exercises in the shared library from the therapist portal: an "Add exercise" button on the library, with the same form as the admin.
  - Each therapist edits their own entries; admins edit and retire all of them.
  - Every change is audited.
  - API: open `POST/PUT /exercises` to approved therapists with an ownership check (`apps/backend/api/src/programs/routes.ts:105-121`). Add a `createdBy` field.
- **Photos and uploads:** an `imageKey` per exercise and an upload, after the media library (plan 7.2, S3 us-east-1 in the client's account). Until then, YouTube links only.
- **Effort:** 1.5 now; +2 with the media library.

#### 1.12 Sample exercises
- **Today:** the five seeded samples are marked only in their instructions text (`seed.ts:122-131`). Patients never browse the library; they see only assigned exercises.
- **Change:**
  - A `sample: boolean` field on exercises, with a "Sample" badge in the admin and therapist library.
  - Production starts empty, as today.
  - The API never returns a sample exercise to a patient when `PATIENT_DATA_ENABLED` is on.
  - The launch checklist includes "retire or replace all samples".
- **Done when:** in the preview, samples carry the badge. With the gate on, a program that uses one doesn't show it to the patient, and the therapist sees a warning on that program.
- **Effort:** 0.75.

#### 8.2 Programs vs Exercises
- **Change:**
  - **Therapist:** one menu item, **Programs**, with two tabs: *Patients' programs* (what you assign) and *Exercise library* (what you build them from). The old `/therapist/exercises` address redirects.
  - **Patient:**
    - The patient's "Exercises" menu item becomes **Today's exercises**.
    - Programs gets one line: "Your programs from Dr. Walters. Tick off each day's exercises on Today's exercises."
- **Effort:** 1.

#### 8.3 Progress visible to him
- **Today:** the program list shows "This week X of Y" and the last pain score; the detail view has a 14-day grid (`LiveTherapistPrograms.tsx:134-145,249-296`).
- **Change:** add **adherence %** and **streak**, defined once in `contracts` and shown to both sides (M7):
  - **Adherence %** = ticks done ÷ ticks planned this week.
  - **Streak** = consecutive days with every planned exercise done.
- The patient's record (Patients) also gets a "Programs" card with those figures.

### M7. Patient dashboard and Programs design (Section 9)

**Reference screens** (sent 2026-12-06, saved in [`2026-12-03-reference/`](2026-12-03-reference/)):

| File | What it is | His comment |
|---|---|---|
| `1-demo-programs-cards.png` | Demo patient Programs: coloured program cards, This week ring, Recovery trend | "The sample was similar but more appealing" |
| `2-demo-todays-exercises-timeline.png` | Demo dashboard: Today's exercises checklist, activity timeline | Same |
| `3-demo-patient-dashboard.png` | Demo patient dashboard: navy appointment card, quick actions, Active programme | "The sample you sent me earlier in the summer that really grabbed my attention" |
| `4-demo-patient-programs.png` | Demo Programs: stat cards, tabs, chips, cards, ring | Same |
| `5-live-therapist-patients.png` | The **live** therapist Patients page today (plain stat cards, zeros) | "This is what it looks like currently" |

**Finding: screens 1–4 are all our own approved demo.** It's the Agr §2.2 design source of truth, in:
- `apps/frontend/web/app/patient/page.tsx`;
- `app/patient/programs/page.tsx`;
- the sample data in `lib/data/clinical.ts:195-585`.

The live build hid these panels in §1 because they showed invented figures (F9). The data behind most of them now exists: programs, daily ticks, pain scores, notifications, appointments, messages. So this item is **the demo's design on real data**, with one honesty rule: **no element shows a figure that isn't the patient's own**. Where the data doesn't exist, the element is left out, never filled.

#### Patient dashboard (screens 2, 3)

| Element in the reference | Keep? | Live data source | Notes |
|---|---|---|---|
| Navy "Upcoming appointment · in 45 minutes" card: title, time block, therapist, length, location, price | Keep | Next appointment | Title = visit type (4.1). Location "Your home" / "Video visit" (1.1). Price from the visit type (2.1). **Not** "Pembroke Pines office · Room 3" or "$95 · medical aid" |
| Card buttons: Join session · Message therapist · Reschedule | Keep | Appointment + care rule | **Join** only for a video visit once video is live (M9), from 10 min before. Message once confirmed (the existing messaging rule). Reschedule as 3.2e |
| Quick actions: Book Appointment · Find Therapist · Join Video Call · Message Therapist | Keep, adapted | — | "Book a visit" · "Message Dr. Walters" · "Today's exercises" · "Join video call" (only once video is live). No "Find Therapist" in single-provider mode (1.9). **Style:** he likes the demo's coloured icon tiles; our design rules since §4 say "not multi-coloured solid squares" (`docs/design/MASTER.md`, Portals). **His preference wins: go back to the demo tiles and update MASTER** |
| Active programme card: 68 %, "11 of 16 sessions", weeks / per week / exercises, Open programme | Keep | Active program + ticks | % = ticks done ÷ planned since the start (to date). Weeks, times a week and exercises come from the program |
| Today's exercises: checklist, sets × reps · minutes · body area, Easy / Moderate / Hard, "3 of 6 complete · program" | Keep | Today's planned exercises; `difficulty` and `bodyArea` are already on the exercise (`packages/backend/db/src/models/exercise.ts:11-29`) | Ticking here is the same action as on Today's exercises. Minutes need an optional `minutes` field on the exercise; leave it out when empty |
| Recent activity timeline | Keep, real events only | The patient's ticks + notification feed (appointment confirmed, message from Dr. Walters, program finished) | "Dr. Walters sent you a message", **never** the message text. **Drop** "Assessment report added · limb symmetry 71%" and "score 62 → 81": there are no assessment reports or scores in the product |
| Recovery trend: strength and mobility as % of the uninjured side | **Only with new data** | None today | Needs Dr. Walters to record measurements (see "Recovery measures" below). Until then, show **Pain trend** from the patient's own pain scores (≥ 3 scores) |
| Also coming up | Keep (exists live) | Upcoming appointments | Visit type as title |
| "Invite your therapist · Send invite" promo in the sidebar | **Drop** | — | An offer we removed in §1 (C13); no other therapists at launch |
| Header search "Search therapists, exercises, messages…" | Drop for now | — | Not built; demo only |

#### Patient Programs (screens 1, 4)

| Element | Keep? | Live data source | Notes |
|---|---|---|---|
| Stat cards: Active programmes · Completed · Exercises available · Weekly adherence (with a small trend line) | Keep | Programs, statuses, ticks | "Exercises available" becomes "Exercises in your programs". "+4 this week" = the change from last week's adherence |
| Tabs: All · In progress · Completed · Favourites (with counts) | Keep | Program status; **new** per-patient `favourite` flag | Favourites is new and small: a heart on the card, saved per patient |
| Category chips (Rehabilitation, Wellness Plan, Mental Wellness) and coloured card headers by category | Keep, with his categories | **New** program `category` field, chosen by the therapist from a practice list (admin-editable) | Suggested default list: Rehabilitation · Strength · Mobility · Wellness. **Ask before using "Mental Wellness":** it isn't a PT service he offers |
| Program card: title, description, weeks · exercises · times a week, "Assigned by Dr. …", progress % bar, Details · Continue | Keep | Program + ticks | "Continue" opens today's exercises for that program. The description is the program note (sealed at rest, shown only to the patient and author) |
| Search programmes | Keep | Client-side filter | |
| This week: adherence ring, "completed 23 of 25 assigned exercises this week", Day streak, Total sessions | Keep | 8.3 definitions; total = all ticks to date | |
| Recovery trend | As on the dashboard | — | |
| Exercise Library button | Change | — | Patients don't browse the library (only assigned exercises), so it becomes **Today's exercises** |

#### Therapist side (screen 5 and item 8.3)

Today's Patients page is the plain version he showed. It shows "Sessions held 0" for a patient who was "confirmed or seen", which is the status mismatch fixed in 4.3. Change:
- **Patient cards:** the patient's active program, adherence ring, streak, last tick and last pain score, beside next visit and last visit.
- **Dashboard:** a "Patients' progress" card listing active programs, lowest adherence this week first, each linking to the 14-day grid.
- **Style:** the same warmer treatment as the patient side (coloured category headers, rings), in the therapist accent.

#### Recovery measures (new, optional)

The demo's "Recovery trend" needs data the product doesn't collect. If he wants it:
- Dr. Walters records measurements on a patient's record: date, measure (e.g. "Strength, % of uninjured side", "Mobility, %", or his own list) and a value.
- They're sealed at rest, shown to the patient as the trend chart, included in the export, and audited.
- **Effort:** 2 days. **Ask him first** (question 13). It's new functionality, not in the demo's data model.

#### Common rules
- **Colours:** the demo's orange (flame) and navy, plus per-category header colours from one small palette. These are category colours that mean something, which MASTER allows (Portals: accent tokens).
- **Empty states:** with no program, no ring, no zeros, no chart. One card instead: "Dr. Walters will add your home program after your first visit."
- **Phones:** the right rail stacks under the main column. Rings and cards keep the 44 px targets. No sideways scroll.

- **Done when:**
  - Side-by-side screenshots: each reference screen next to the live page with synthetic data, at 1440 and 390 wide.
  - A patient with no program sees none of the progress elements.
  - Every figure on the page can be traced to that patient's own records in a test.
  - axe 0, and no sideways scroll.
- **Effort:**
  - Dashboard: 2.5.
  - Programs page with categories and favourites: 2.5.
  - Therapist side: 1.5.
  - Recovery measures, if he wants them: +2.
  - **Total: 6.5 (+2).**

### M8. Admin: Practice details and "what can I edit" (Sections 1.3–1.10, 10)

#### New module: Practice details
- **Storage:** a `site_settings` key `practice` (the model already exists: `packages/backend/db/src/models/site-setting.ts`).
- **API:** read through `GET /public/practice`, with on-demand refresh like page text. `PRACTICE` in code becomes the fallback snapshot.

| Group | Fields |
|---|---|
| Contact | Phone, email, hours (per day: open, from, to), languages line ("Se habla español") |
| Service area | Lead sentence, city list (ordered), outside-area note |
| Payment | Insurance and payment statement (1.5) |
| About Dr. Walters | Experience badge, short and story texts (1.6) |
| Services offered | Disciplines on or off (1.10) |
| Booking rules | Request expiry hours, minimum notice (3.2c) |
| Brand | Display name (P.S.); admin only, with a warning |

- **Where it's read:**
  - every public page that uses `PRACTICE`, including the footer and the login page (`AuthShell`);
  - JSON-LD;
  - notice emails (phone, display name).
- **Audited**, with "Put back" per field as on Pages.
- **Effort:** 3.5.

#### Answer for 10, what he can edit today

| He wants to edit | Today | After these specs |
|---|---|---|
| Pages and wording | Each page's heading, introduction and search text (Website › Pages); the rest of the copy is code | Same, plus Practice details. Tell us which other blocks he wants editable |
| Prices and visit types | No (therapist profile only) | Yes, Visit types (M2) |
| Hours | No | Yes, Practice details |
| Service areas | No | Yes, Practice details |
| Blog | Yes: write, schedule, publish, unpublish | Same |
| Reviews, FAQs | Yes | Same |
| Podcasts | Yes | Same |
| Videos | Yes (series and YouTube links) | Same |
| Exercises | Yes, in the admin (YouTube links; no photo upload) | Also from the therapist portal; photos after the media library |
| His profile | Not yet (he has no therapist account; About is code) | Yes, through his therapist Profile and admin Providers, once his account exists (1.9) |
| Images | No upload yet (paths only) | Media library after the AWS account (plan 7.2) |

**Training and guide:** in the contract (Agr §3.5.3): two recorded sessions (≤ 3 h total) and a written Admin User Guide at handover. Confirm in the reply.

### M9. Video visits and payments (Section 11)

**Answer for the reply:**
- **Built today:** booking a video visit type (request and confirm). No video room, no payment and no reminders yet. The video and payment screens are hidden in the live build.
- **Planned (in the Agreement, plan 6.6 and 6.7):**
  - payment before the visit (Stripe, his account), with history and receipts;
  - the video room linked to the appointment;
  - notice-only reminders (email, 24 h and 1 h before).
- **HIPAA:** we'll only use a video service that signs a BAA with his practice. Two options:
  - ZEGOCLOUD, the service the app uses today, **if it signs a BAA** (he has to request it);
  - otherwise **Amazon Chime SDK** under his AWS BAA (us-east-1).
- **What we need from him:**
  - his Stripe account access;
  - the payment policy: pay at booking or before the visit, refunds on cancellation, how Medicare/Aetna visits are handled;
  - the ZEGOCLOUD BAA answer;
  - his AWS account.
- **Scope:** video and payments are in the Agreement. A change of video vendor that requires app changes would come with a written note and quote first (Agr §4.5).
- **Effort once unblocked:**
  - payments 5–6;
  - video 4–5 + vendor setup;
  - reminders 0.5–1, which needs a scheduler (shared with 3.2c).

### M10. Web and app as one (Section 7)

**Facts to state carefully** (you decide the wording):
- The Agreement requires one account and one data set across web and app (§4.1–4.3).
- We built the web first on its own backend and database (ADR 0002, 2026-11-01). That's our order of work, not a contract change, and it hasn't been agreed with him in writing yet (scope summary §14 item 11).
- His "I cannot see the app side" is the right moment to say so plainly.

| Item | Proposed answer / action |
|---|---|
| 7.1 One account across web and app | In plan §10, which isn't sized yet. Needs the merge of accounts by email, appointments ↔ bookings, and shared programs, messages and notifications |
| 7.2 Sync table (Agr §4.2) | Confirm each row is in the plan: accounts, appointments, messaging, video, payments, programs and exercises, provider profiles, notifications |
| 7.3 One-page web vs app comparison | **Deliverable** (1 day): per function, Web today / App today / Planned / Missing. Built from our 2026-10-26 app inventory and this build |
| 7.4 Technical assessment | The draft is in `docs/contract/drafts/` (plan 0.3). **You confirm whether it was sent.** Known items that may not fit the scope and need a written §4.5 note before any work: the app's React Native 0.71 upgrade (Play Store), the old backend's security fixes, a video vendor change |

### M11. Next steps (Section 12)

- **12.1 Written reply:** use the **Status** column in §1.3, item by item, with dates from §5.
- **12.2 Revised test-build date:** his suggested order matches ours:
  - Phase A: Sections 1–2;
  - Phase B: 3–6;
  - Phase C: 8–10;
  - Phase D: 7 and 11, gated on his inputs.
- **12.3 This week:** a video call on the letter and the reply. A guided walkthrough after Phase B.
- **12.4:** noted. The preview is not a submission for acceptance (Agr §12).

---

## 3. By role: what changes for each user

| Role | Changes |
|---|---|
| **Visitor** (public site) | Concierge in-home + video wording (1.1); no clinic, office or address (1.1–1.2); Pinecrest → Parkland area (1.3); Mon–Sat 7–7 (1.4); Medicare Part B, Aetna, private pay (1.5); experience wording (1.6); no "1:1" (1.7); "Se habla español" (1.8); booking widget books Dr. Walters directly, home or video (1.9); no OT (1.10); "Owalters" (P.S.); real visit types and prices (2.1–2.3); Call/Book bar fix (6.4) |
| **Patient** | "Book a visit" instead of Find a Therapist (1.9); visit types with real prices and length ranges (2.1–2.4); visit address at booking, saved in Profile (2.5); "request received" notice (3.2a); decline reason and suggested times (3.2b); expiry notice (3.2c); visible Cancel and Reschedule (3.2e); auto-confirmed video visits where set (3.2f); visit type as the card title, note separate (4.1); consistent status (4.3–4.4); sign-out message fix (4.5); messages and phone fixes (4.6, 6.x); "Today's exercises" naming (8.2); new dashboard and Programs on real data, with categories, favourites, adherence ring and streak (M7); two-step stays optional (5.1) |
| **Therapist** (Dr. Walters) | His own account and profile (1.9); picks the visit types he offers (2.1); sees the patient's address on home visits (2.5); decline dialog (3.2b); reminder before a request expires (3.2c); visible actions (3.2e); "Session confirmed" (4.2); consistent status and "held" counts (4.3); **two-step sign-in required** (5.1); adds and edits exercises (8.1); Programs with a library tab (8.2); adherence and streak per patient on Patients and the dashboard (8.3, M7); records recovery measures if he wants them (M7); phone fixes (6.x) |
| **Pending therapist** | Sees only Dashboard, Profile, Settings and Notifications until approved; the API refuses the rest (5.2); two-step required (5.1) |
| **Admin** | New **Practice details** (hours, area, payment, languages, experience, services offered, booking rules, brand) (M8); new **Visit types** (M2); sees the city only for home visits (2.5); exercises can be marked as samples (1.12); Providers unchanged, single-provider mode automatic (1.9); sidebar already live (PR #20) |

---

## 4. Questions for the client

To send with the reply, grouped so he can answer in one go.

1. **Experience (1.6):** which of the three texts, and where.
2. **"1:1" replacements (1.7):** approve or edit the wording table we send.
3. **Name (P.S.):** "Owalters" as the display name only? Does "the Owalter app" become "the Owalters app" too?
4. **Video visit (2.2):** the length of the $70 video assessment, and whether it confirms automatically.
5. **In-home visits (2.4):** the travel buffer (we suggest 30 min) and the start-time step (we suggest on the hour).
6. **Unanswered requests (3.2c):** how long before a request expires (we suggest 24 h, and at least 12 h before the visit).
7. **Decline reasons (3.2b):** are our three presets right?
8. **Insurance (1.5):** how a Medicare Part B or Aetna patient books, given the $200 private-pay price shown.
9. **Blog (1.1, 1.6, 1.7):** may we edit the sentences in 30 imported articles that mention a clinic, an office, "15 years" or "one-to-one"? We'll send the list first.
10. **Reference screens (9):** received 2026-12-06. They're our own approved demo, and M7 maps each element.
11. **Pending therapists (5.2):** OK that they see only Dashboard, Profile, Settings and Notifications?
12. **Payments and video (11):** Stripe access, the payment policy, the ZEGOCLOUD BAA answer, and AWS account access.
13. **Recovery trend (9):** the demo's "strength and mobility as % of the uninjured side" needs measurements nobody records today. Do you want to record them on a patient's record (+2 days), or is a pain trend from the patients' own scores enough for launch?
14. **Program categories (9):** which categories should colour the program cards? We suggest Rehabilitation, Strength, Mobility and Wellness. The demo's "Mental Wellness" isn't a service you offer.

---

## 5. Order of work and estimate

| Phase | Items | Effort (dev-days) | Blocked by |
|---|---|---|---|
| **A. Content, pricing, providers** | M1 (1.1–1.10, P.S.), M2 (visit types, single provider, OT, sample prices), M8 (Practice details) | ≈ 15 | Client answers 1–3, 8, 9 (the build can start with defaults) |
| **B. Booking, bugs, security, phones** | M3 (2.4, 2.5, 3.2a–f, 4.1–4.4), M4 (4.5, 5.1–5.3), M5 (4.6, 6.x) | ≈ 19 | Client answers 4–7, 11 |
| **C. Programs and design** | M6 (1.12, 8.1–8.3), M7 (dashboard, Programs, therapist progress) | ≈ 10 (+2 recovery measures) | Answers 13–14 |
| **D. Video, payments, app** | M9, M10 (7.3 document first) | 9–11 + app (not sized) | Stripe, video BAA, AWS, the app decision |

- **Total for A–C:** ≈ 44 developer-days (46 with recovery measures), including re-testing and the reply.
- **With 2–3 developers in parallel** (A and B can overlap; the frontend and backend split cleanly): about **3½–4 weeks** to a revised test build covering A–C.
- **Each phase ends with:**
  - the full e2e suites green;
  - a preview re-seed (4.3);
  - a short "what changed" note to the client.
