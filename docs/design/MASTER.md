# Owalter design system: MASTER

The source of truth for every public page and, later, the portals. A page
may override a rule only in `docs/design/pages/<page>.md`, saying why.

**Direction: calm, clinical, editorial.** A modern practice site that feels
like a person, not a template. It's built from the client-approved identity
(Agreement §2.2) and laid out after the references the owner chose
(2026-11-03): photo-led heroes, big confident headlines, generous space,
image cards and numbered steps. Those references were the "Mindy" therapy
theme and four practice and therapy homepages.

## 1. Identity (fixed, approved by the client)

| Token | Value | Use |
|---|---|---|
| Brand blue | `blue-500 #2b5ba9` | Links, secondary buttons, icons, focus |
| Brand dark | `blue-950 #08132a` | Dark bands, footer, fact strip. Replaces neutral `ink-900` on public pages |
| Vermilion | `flame-500 #e8511f` | Accent words, icons, small marks. Never body text on white |
| Vermilion fill | `flame-550 #d14415` | Primary buttons and badges with white text (4.6:1) |
| Cream | `cream-50 / 100` | Page and section backgrounds, warm by default |
| Magenta | `magenta-500` | Clinician side only (therapist and admin portals) |
| Display font | Outfit | Headlines, numbers, the wordmark |
| Text font | Plus Jakarta Sans | Everything else |

**Needs client sign-off before changing:** retiring violet, green and amber
as surface colours; dropping the gradient headline text; English-first
reviews. Until then, new public sections simply don't use them.

**Not used:** a serif or script accent font (the references use one; it would
change the approved identity), purple or pink gradients, glassmorphism, neon,
emoji as icons.

## 2. Type

| Role | Size (desktop / mobile) | Weight | Notes |
|---|---|---|---|
| Display XL (home hero) | 64 / 44 px | 300 + 700 | Line-height 1.02, tracking -0.035em |
| Display L (page hero) | 56 / 40 | 300 + 700 | |
| H2 (section) | 44 / 32 | 300 + 700 | Line-height 1.08 |
| H3 | 22–28 / 20–22 | 700 | |
| Lead | 20 / 18 | 400 | Line-height 1.6, `ink-600` |
| Body | 16–17 | 400 | Line-height 1.65, `ink-600`. Never below 16 for reading |
| Meta | 14 | 500–600 | Dates, captions, labels only |
| Eyebrow | 12, caps, tracking 0.14em | 700 | With a 24px rule before it. At most 2 per page |

**The headline voice is weight contrast, not gradients.** The quiet part is
light (300), the point is bold (700), and at most one word may be solid
vermilion: "Healing starts **from within**". Tight tracking only at 22px and
up.

## 3. Space, shape, depth

- **Spacing scale:** 4 · 8 · 12 · 16 · 24 · 32 · 48 · 64 · 96 · 128.
- **Section rhythm:** 96–128 px top and bottom on desktop, 64–72 on mobile.
  Backgrounds alternate white → cream → white, with one or two brand-dark
  bands per page for contrast.
- **Content width:** 84rem (1344 px), side padding 20 / 32 px. Reading
  columns 680 px.
- **Radius:**
  - 8 for chips and tags;
  - 12 for inputs and small buttons;
  - 16 for cards;
  - 24 for large cards;
  - 32 for media frames and hero photos;
  - buttons are pills.
- **Depth:** cards are a hairline border (`ink-100`) on white, and lift with
  a soft shadow on hover only. Don't nest more than two levels.
  - Only one glowing (vermilion-shadow) button per view.

## 4. Layout recipes (public site)

1. **Hero with booking.** Brand-dark, its depth from layers rather than a
   photo (`HeroDepth`): radial glows, a fading dot grid, concentric rings
   behind the card and two blurred orbs, each drifting at its own speed, plus
   a faint light that follows the pointer on desktop. All still under
   reduced motion.
   - **Left:** eyebrow, Display XL headline, lead, a round name plate (portrait
     and credential), the Google badge and phone, then areas and hours.
   - **Right:** the booking widget (`HeroBooking`), id `#book`; every "Book an
     evaluation" button on the site links there. It renders from the last
     answer this tab saw, retries quietly, and fetches open times ahead
     (`lib/public-booking.ts`).
   - Immediately below, a white **trust strip** of four true facts (2×2 on
     phones). Never invented statistics.
   - **About** uses `PageHero` with `portrait`: the studio portrait standing
     at the foot of the band, its backdrop blended into the navy
     (`BlendedPortrait`), with name and years chips.
2. **Statement.** One large (32–40 px, weight 300) paragraph that says what
   the practice is, with a small portrait and signature line beside it.
3. **Image cards.**
   - **Each card:** a 4:3 media frame (24 radius), a title, two lines of copy
     and a circular arrow chip.
   - **Grid:** 3 columns on desktop, 2 on tablet, a 1-column stack on phones.
4. **Marquee band.** Slow-scrolling condition names in Display L light,
   separated by a vermilion ✦ glyph drawn as SVG. It pauses under the
   pointer and stops when the user prefers reduced motion. The statement
   above it lights up word by word as it scrolls past (`ScrollHighlight`;
   unlit words stay at 3:1 or better).
5. **Collage + badge.** Two photos overlapped, with a brand-dark badge
   ("15+ years licensed"), next to the story, the four approach points as
   small cards, and a CTA. The mission isn't quoted here: the statement band
   below carries it.
6. **Step timeline.** Numbered step cards joined by a line that fills as the
   reader scrolls, each step lighting up as it passes 60% of the viewport
   (`StepTimeline`; all lit under reduced motion). Beside it, a sticky
   heading, one CTA and a "talk it through first?" call card. For "your first
   visit".
7. **Numbered rows.** A full-width list: big number, title, one line, arrow.
   Hairline dividers. For principles and approach.
8. **Spotlight review.** One review at a time:
   - Large quote in Display, the original language first, the translation
     under it.
   - Name, then previous/next buttons.
   - On desktop, a list of every reviewer beside it to jump between them. It
     never rotates on its own.
   - No photos of reviewers we don't have, no stars we weren't given.
9. **Split dark band.** A photo on one side and brand-dark text on the other.
   For home visits and service areas.
10. **FAQ.** A numbered accordion (01–06) beside a sticky intro and a "Have a
    different question? Call …" bar.
11. **Closing CTA card.** A brand-dark rounded card on a white band: the
    headline, Book and Call on the left, and a photo fading in from the right
    (on top on phones). The white band keeps it from merging with the dark
    footer.
12. **Footer.** Brand-dark:
    - columns, contact, hours and social links;
    - an oversized "Orlando Walters" wordmark at the bottom (Outfit, light,
      white at 8% opacity).

On phones, public pages get a **sticky bottom bar** with Call and Book, and
the header always shows a call button.

**Inner pages** use the same recipes: `PageHero` (photo, portrait or text-led),
then sections from the list above, and always `ClosingCta` last. Therapist
pages pass their own `actions` (log in, create an account) in place of Book
and Call. `PageHero` shows the DPT credential chip only beside a real photo
of the practice, never a stock image. `TeamSection` ("The practice's
therapists", on the homepage and About) renders only once a second therapist
is approved, so until then the site reads as Dr. Walters' practice; its "Book
with …" links preselect that therapist in the hero widget (`/?with=<id>#book`).

**Auth pages** (`AuthShell`): the brand panel is the hero's brand dark with
the same depth (glows, dot grid, rings), the light eyebrow, a bold title,
true practice facts and a published review; the form column is white, with
a pill "Back to Home". Patient actions are flame, therapist actions magenta.
**Dead ends** (404, errors) use `StatusScreen`: brand dark, a big light
number with one vermilion digit, plain words, pill buttons.

## Portals and admin

- **Accent tokens:** `bg-accent`, `bg-accent-soft`, `text-accent-ink` and
  `border-accent-line` follow `data-accent`. Flame is the default, for the
  public site and the patient portal. Magenta is for the therapist portal
  (set on its shell) and admin (set on `<html>`). Shared components (tabs,
  fields, checkboxes, toggles, cards, empty states) use only these tokens.
  Keep `flame-*` and `magenta-*` for category colours that mean something
  (calendar session types, program categories).
- **The band (`Band`, `@owalter/ui`):** every portal and admin page opens
  with the public hero's brand navy and its depth, still: a blue glow top
  right, the portal's accent bottom left, a fading dot grid and the rings.
  - Inner pages get it through `PageHeading`: light breadcrumbs, the
    headline voice (`lead` light, `title` bold) and the page's buttons.
    Secondary buttons on it are `glass`; one filled button.
  - Dashboards use it as a hero, laid out like the homepage: on the left
    the date as an eyebrow, "Good morning, **Name**", one line and glass
    buttons; on the right a white card where the homepage has its booking
    card (the patient's next appointment, the therapist's next session,
    the admin's "Waiting for you"). That card holds the page's one glowing
    button.
  - One navy block per view: a card directly under the band (a profile
    cover, say) is light instead.
- **Surfaces:** a warm `cream-50` page background; white cards with a
  hairline border and a soft shadow only on hover. Card titles are Outfit.
  Balance and payout cards further down may be navy. Text on dark uses the
  `glass` button variant.
- **Buttons and menus are pills**, as on the public site; icon buttons stay
  rounded squares. The sidebar's active item is an accent-soft pill; group
  titles are a quiet eyebrow.
- **Quick actions** are small image-card-style tiles: an accent icon in a
  soft circle, an arrow chip that fills on hover, the label in Outfit. Not
  multi-coloured solid squares.
- **The patient sidebar** ends with a navy card: the practice's phone and
  hours (true, and useful signed in). No invented offers ("invite",
  "refer").
- **Stats:** `StatCard` is a figure, a label and the change. No sparklines.
- **States:** `LoadingState` shows placeholder rows shaped like the list;
  `ErrorState` and `EmptyState` show a soft icon halo, one line and one
  action.
- **Dates:** US order everywhere ("Tue, Nov 3"; "Feb 3, 2026"). Date blocks
  read their pieces with `dayParts()`; never split the text yourself.
- **Phones:** a bottom tab bar with the first four sections and "More",
  which opens the full menu. Pages leave room for it at the bottom.

## 5. Images

- **Real first.** Dr. Walters, his clinic, and his sessions are shown only in
  real photos supplied by the practice, with written consent from any patient
  who can be recognised.
- **No AI images of Dr. Walters, his patients or his clinic.** On a healthcare
  site they would present invented care as real.
- **AI or stock imagery** is allowed for generic, illustrative scenes (a
  stretch at home, hands on a shoulder, a calm room). Faces stay unrecognisable
  or absent, and the image must never suggest an outcome.
- **Every image slot is a `MediaFrame`.** It has a fixed ratio and fills its
  frame (`object-cover`).
  - **No image yet:** it shows a branded duotone placeholder in production.
  - **In development:** it also shows "Image needed" and the brief (subject,
    ratio and a generation prompt), so missing photos are obvious.
  - Briefs live in `docs/design/IMAGES.md`.

## 6. Components

**Buttons:**
- Primary: a vermilion pill with white text.
- Secondary: an outline or blue pill.
- Tertiary: a text link with an arrow.
- One primary per view.

**Cards** follow §3. Icons are Lucide at 1.75 stroke, inside 44–48px rounded
squares or circles tinted with the accent's 50 shade.

**Interaction:**
- Hover: 150–300 ms, lift by 4px at most, never move the layout.
- Focus: a 3px brand-blue ring, always visible.
- Touch targets at least 44×44.

**Motion:** fade-up on reveal (once) and the marquee. Everything turns off
under `prefers-reduced-motion`.

## 7. Accessibility and quality bar

- Text contrast at least 4.5:1 (large text 3:1). `ink-400` and up on white;
  `ink-300` or white/alpha on dark.
- Semantic headings in order, alt text on every real photo, decorative images
  `alt=""`.
- No horizontal scroll at 375 px. Check at 375, 768, 1024 and 1440.
- axe: 0 violations. Lighthouse performance at least 85 on key pages.
- No invented content: no fake stats, ratings, logos or reviewer photos.
