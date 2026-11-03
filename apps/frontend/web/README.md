# Owalter — Dr. Orlando Walters, DPT

The website for **Owalter — the physical therapy practice of Dr. Orlando
Walters, DPT** (Pembroke Pines / Fort Lauderdale, FL).

Built on the client-approved demo design, with the real practice content
migrated from [orlandowalters.com](https://www.orlandowalters.com/).

**Design source of truth:** the approved demo.
**Content source of truth:** orlandowalters.com.

> **This app runs in two modes.** With `NEXT_PUBLIC_API_URL` set (as in
> `npm run dev`) it's the real product, talking to `apps/api`; the root
> `README.md` lists which screens are live. With it unset (a plain production
> build) it's the client-approved clickable prototype: no backend, no sign-in,
> and static dummy data from `lib/data/`. The sections below on what's
> interactive and what's fake describe the prototype.

---

## Running it

This app lives in the Owalter Turborepo (`apps/frontend/web`). Run commands from the
**repository root** — see the root `README.md`:

```bash
npm install
npm run dev:web    # http://localhost:3000 (Turbopack)
```

```bash
npm run build      # production build of every app (cached by Turborepo)
npm start          # serve the production builds
```

Requires Node 22+. All 74 pages are statically prerendered. Shared design
system code (tokens, UI components, charts, logo) comes from
[`@owalter/ui`](../../../packages/frontend/ui).

---

## Design system

Derived directly from the mobile screenshots.

| Token | Value | Where it comes from |
|---|---|---|
| `blue-500` | `#2b5ba9` | the royal-blue **O** in the OW mark |
| `flame-500` | `#e8511f` | the vermilion **W** in the OW mark |
| `coral-400` | `#ef9078` | the Sign Up button fill |
| `magenta-500` | `#ce1e86` | the Therapist role card |
| `cream-100` | `#fdf4ea` | the warm "Continue as?" sheet |
| `ink-*` | neutral ramp | body text, borders, surfaces |

- **Type** — `Outfit` for display/headings, `Plus Jakarta Sans` for body,
  self-hosted with `next/font` in [app/layout.tsx](app/layout.tsx) (no browser
  request to Google, size-adjusted fallbacks, no layout shift).
- **Shape** — 16–28px radii, soft warm-tinted shadows (`--shadow-soft`,
  `--shadow-lift`), generous spacing.
- **Motion** — scroll reveals, card lift on hover, marquee testimonials, blob
  gradients. All of it collapses under `prefers-reduced-motion`.

Tokens live in [packages/frontend/ui/src/styles/globals.css](../../../packages/frontend/ui/src/styles/globals.css)
as a Tailwind v4 `@theme` block — there is no `tailwind.config.js`. This app's
[app/globals.css](app/globals.css) imports Tailwind and then that file. Text
tokens (`ink-400/500`, `mint-600`, `amber-600`) and the `flame-550` fill clear
WCAG AA 4.5:1 on every surface they are used on.

### Responsive

Verified with **no horizontal page overflow at 320px, 390px and desktop** on
every route (measured in headless Chrome: `document.scrollWidth ===
clientWidth`).

The thing that breaks mobile layouts here is `min-width: auto` — the default
for grid and flex **items**. Any child wider than the track (a chart sized
before measurement, a `min-w-[46rem]` table) raises the track's minimum and
pushes the whole page sideways. Guards in place:

- `Card` and `Reveal` carry `min-w-0`; so do the `space-y-*` column wrappers.
- Charts start at width `0` and take their width from a `ResizeObserver`
  (first callback lands after layout, before paint) — never a guessed fallback
  that could exceed the container, and no forced reflow per chart.
- Wide tables scroll inside their own `overflow-x-auto`, which only works
  once the ancestors can shrink. Where a row's actions matter (therapist
  appointments, admin users), narrower screens get a card list instead, so
  they're never a sideways scroll away.
- `Button` has no `whitespace-nowrap`, so long CTA labels wrap instead of
  forcing the viewport wider.

Layout patterns that were squeezing text to an ellipsis on phones — trailing
action groups next to a flexible label — now take `w-full sm:w-auto` so they
wrap to their own line. The calendar month grid shows event **dots** below
`sm` (a 51px cell can only render "09…") with the day panel carrying detail.

### The logo

[packages/frontend/ui/src/brand/Logo.tsx](../../../packages/frontend/ui/src/brand/Logo.tsx) reconstructs the OW
monogram as scalable SVG: a heavy blue ring, a vermilion **W that is noticeably
wider than the O** and sits at the same cap height, then the ring redrawn
through a mask of the W so the overlap lightens to periwinkle — the translucent
lens in the master artwork.

- viewBox is `480 × 260` (**≈1.85:1**) — set a height, let width follow.
- Tones: `brand`, `white`, `ink`.
- `Logo` pairs the mark with the wordmark, split **Ow**|*alter* so the two-tone
  echoes the monogram letters.

Because the mark is wide, the collapsed 76px sidebar rail caps it at `h-7`;
everywhere else it runs `h-7`–`h-20`.

### Charts

Hand-rolled SVG in [packages/frontend/ui/src/charts/](../../../packages/frontend/ui/src/charts/) — no charting
dependency. The categorical palette is fixed and **validated**:

```
#2b5ba9 → #e8511f → #7355d6 → #16a86a → #ce1e86 → #e0930a
```

Lightness band, chroma floor, colour-vision-deficiency separation (worst
adjacent pair ΔE 9.1 deutan) and normal-vision separation all pass. Mint and
amber sit slightly under 3:1 against white, which is why every chart ships a
legend plus direct value labels rather than relying on colour alone. Rationale
is documented in [packages/frontend/ui/src/charts/palette.ts](../../../packages/frontend/ui/src/charts/palette.ts).

Line and area charts carry a crosshair + tooltip; bar charts have per-mark hover
with hit targets larger than the marks; the donut direct-labels every segment.
Sparklines inside stat tiles are deliberately bare — the tile states the number.

---

## Structure

```
app/
  (marketing)/          Home / About / Physical Therapy / For Patients /
                        For Therapists / Reviews / Contact / Resources /
                        blog / podcasts / videos / exercises / programs
  login/                Patient ⇄ Therapist tabs, remember me, demo login
  signup/               "Continue as?" role select → role-specific form
  verify-email/         Enter the emailed code and the password (live mode)
  forgot-password/      Request + sent states
  patient/              Portal shell + 10 pages
  therapist/            Portal shell + 13 pages
  not-found.tsx         Branded 404

components/
  resources/            BlogList, PodcastList (client-side filtering)
  brand/                PractitionerPhoto (the practice portrait + fallbacks)
  auth/                 AuthShell (split-screen auth layout)
  marketing/            Navbar, Footer, Hero shells, Reveal, FAQ
  portal/               AppShell (sidebar + topbar + notifications + profile
                        menu), PatientShell, TherapistShell, Chat, StatCard,
                        NotificationCenter, SettingsPage, and for live mode
                        PortalGate, BookingModal, LiveTherapistProfile, DataState

lib/
  data/site.ts          REAL: practice, services, conditions, reviews
  data/blog.ts          REAL: 11 articles from orlandowalters.com
  data/media.ts         REAL: 16 podcast episodes, 6 video series
  data/people.ts        DEMO: portal sample patients + practitioner
  data/clinical.ts      DEMO: appointments, programs, messages, revenue
```

From `@owalter/ui` (`packages/frontend/ui/src`), imported as `@owalter/ui/...`:

```
components/             Button, Card, Badge, Field, Avatar, Modal, Toast,
                        Table, Bits (tabs, dropdown, pagination, breadcrumbs,
                        search, rating, progress, empty state, page heading)
charts/                 AreaChart, BarChart, DonutChart, Sparkline,
                        ProgressRing + the validated palette
brand/                  The OW logo mark
lib/utils.ts            cn(), initials(), currency(), deterministic avatar tints
styles/globals.css      Tokens, base layer, composed utilities
```

### Why the portal shells exist

Icon components can't cross the server→client boundary as props. The nav config
therefore lives in `PatientShell` / `TherapistShell` (both `"use client"`), and
`app/patient/layout.tsx` / `app/therapist/layout.tsx` stay server components so
they can still export `metadata`.

---

## Routes

**Public** — `/` · `/about` · `/physical-therapy` · `/for-patients` ·
`/for-therapists` · `/reviews` · `/contact`

**Resources** — `/resources` · `/blog` (+ 11 articles) · `/podcasts` (+ 16
episodes) · `/videos` (+ 6 series) · `/exercises` · `/programs`

**Auth** — `/login` · `/signup` · `/forgot-password`

**Patient portal** — `/patient` and 9 sub-pages

**Therapist portal** — `/therapist` and 12 sub-pages

Every nav item, CTA and card links to a real route. Verified: 46 routes 200,
`/nope` → 404.

---

## Client photo

Drop the portrait at exactly:

```
public/images/orlando-walters.jpg
```

No code change needed — it appears automatically on the home hero card,
About profile, Physical Therapy presenter band, blog bylines, podcast host
artwork, every video-series poster, and the therapist portal profile.

**Until the file exists**, every one of those places falls back to the
initials monogram or a brand gradient. The image is only revealed once it has
decoded, so a missing file never flashes alt text or a broken-image glyph.

Recommended: ≥1000 × 1000 px, square-ish crop centred on the face, under
400 KB. Using `.webp` instead? Update `PHOTO_SRC` in
[components/brand/PractitionerPhoto.tsx](components/brand/PractitionerPhoto.tsx).

---

## Content provenance

Real content lives in `lib/data/` and is traceable to the original site:

| File | Contains |
|---|---|
| `site.ts` | Practice details, 6 services, 5 treated areas, back-pain detail, 3 patient reviews, approach |
| `blog.ts` | 11 articles — real titles, dates, slugs; 2 with full body text |
| `media.ts` | 16 podcast episodes with rss.com links; 6 video series |

**Nothing is invented.** Where the original site does not state something —
pricing, star ratings, patient counts, degree-awarding institutions, per-episode
durations — it is deliberately absent rather than filled in.

In the prototype, the portals run on **clearly-labelled sample data** (a banner
says so on every screen). In live mode, a screen either shows only real records
or carries that banner until it's connected.

---

## What's interactive

Real client-side state, no server round-trips:

- Search, filter, sort, tabs and pagination on every list
- Booking, profile, programme-assignment and confirmation modals
- Toast notifications on every action
- Chat with optimistic send, typing indicator and a simulated reply
- Video consultation: waiting room → device check → in-call, with working
  camera/mic/share/hand toggles and a live session timer
- Exercise tick-off that recomputes progress and streak
- Collapsible sidebar, notification panel with mark-as-read, profile menu
- Password strength meter and match validation on sign-up

## What's intentionally fake

Attachments, uploads, exports, downloads, payouts and "send" actions all fire a
toast that says so. No file pickers, no network calls.

---

## Notes

- All clinicians, patients and records are fictional.
- Pricing is indicative placeholder content.
- Dates are fixed strings (7 Feb 2026 is "today") so the demo renders
  identically on every visit.
- Light mode only — the source screenshots are light, and the brief didn't ask
  for a dark theme. The chart palette would need re-validating against a dark
  surface before adding one.
