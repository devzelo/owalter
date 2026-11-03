# URL map: orlandowalters.com → new site (draft)

Agreement §5.3 requires important URLs to be kept or 301-redirected, based on a URL map shared with the client **before launch**, and a new XML sitemap submitted after launch. This draft comes from the live sitemap (`https://www.orlandowalters.com/sitemap.xml`, 64 URLs, read 2026-11-03). Nothing here is implemented yet: `apps/frontend/web/next.config.mjs` has no redirects.

**Status key:** ✅ target exists · 🟡 target exists but content is missing · ❌ no target yet · ❓ needs a client decision

## Main pages (14)

| Old URL | New URL | Status | Note |
|---|---|---|---|
| `/` | `/` | ✅ | |
| `/about` | `/about` | ✅ | |
| `/services/back-pain` | `/physical-therapy#back-pain` or a new `/services/back-pain` | ❌ | Five condition pages exist on the old site. Recommended: keep `/services/<area>` as real pages (better SEO than anchors) |
| `/services/neck-pain` | as above | ❌ | |
| `/services/knee-pain` | as above | ❌ | |
| `/services/hip-pain` | as above | ❌ | |
| `/services/shoulder-pain` | as above | ❌ | |
| `/blog` | `/blog` | ✅ | |
| `/podcasts` | `/podcasts` | ✅ | |
| `/es` | ❓ | ❓ | Spanish home page; see "Spanish pages" |
| `/book-now` | `/contact` (or a new `/book`) | ❌ | Old page has no scheduler: phone + contact form |
| `/the-benefits-of-concierge-physical-therapy-for-busy-professionals` | `/blog/the-benefits-of-concierge-physical-therapy-for-busy-professionals` | 🟡 | Article body not migrated |
| `/how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions` | `/blog/how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions` | 🟡 | |
| `/the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it` | `/blog/the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it` | ✅ | One of the 2 with full text |

## Spanish pages (6), plus `/es` above

| Old URL | New URL | Status |
|---|---|---|
| `/es/abouts` | ❓ | ❓ |
| `/es/contact` | ❓ | ❓ |
| `/es/blog` | ❓ | ❓ |
| `/es/podcasts` | ❓ | ❓ |
| `/es/services` | ❓ | ❓ |
| `/es/book-now` | ❓ | ❓ |

The old Spanish section is partial (body text in Spanish, navigation and forms in English). Agreement §5.2 lists "website text" but doesn't mention a second language. **Decision needed:** (a) 301 each `/es/*` URL to its English equivalent at launch (recommended, no extra cost), or (b) build a Spanish version, quoted separately under §5.5 / §13.1.

## Older articles at the site root (8) and utility pages (4)

| Old URL | New URL | Status |
|---|---|---|
| `/4-ways-to-avoid-core-muscle-injury` | `/blog/4-ways-to-avoid-core-muscle-injury` | 🟡 |
| `/causes-of-lower-back-pain-and-sciatica-part-1` | `/blog/causes-of-lower-back-pain-and-sciatica-part-1` | 🟡 |
| `/know-your-pain-4-common-causes-of-knee-pain-part-2` | `/blog/know-your-pain-4-common-causes-of-knee-pain-part-2` | 🟡 |
| `/know-your-pain-4-common-causes-of-knee-pain-part-1` | `/blog/know-your-pain-4-common-causes-of-knee-pain-part-1` | 🟡 |
| `/why-is-physical-therapy-good-for-neck-pain` | `/blog/why-is-physical-therapy-good-for-neck-pain` | 🟡 |
| `/what-happens-when-you-have-a-weak-core` | `/blog/what-happens-when-you-have-a-weak-core` | 🟡 |
| `/strengthen-a-weak-core-at-home-5-simple-exercises` | `/blog/strengthen-a-weak-core-at-home-5-simple-exercises` | ✅ |
| `/how-to-handle-lower-back-pain-sciatica` | `/blog/how-to-handle-lower-back-pain-sciatica` | 🟡 |
| `/videos` | `/videos` | ✅ |
| `/reviews` | `/reviews` | ✅ |
| `/contact` | `/contact` | ✅ (form sends nothing yet) |
| `/blogs` | `/blog` | ✅ |

The repo holds 11 of these 11 legacy articles as titles; only 2 have their full text.

## Newer posts under `/blogs/` (32): none migrated

All 32 need migrating into the CMS, then `/blogs/<slug>` → `/blog/<slug>` (one redirect rule covers them all if slugs are kept).

`5-evidence-based-exercises-to-reduce-sciatica-pain-safely` · `prp-vs-hyaluronic-acid-for-knee-pain-expert-comparison` · `regenerative-injection-prep-rehab-maximize-prp-results-safely` · `how-regenerative-injections-fit-into-a-long-term-pt-plan` · `home-based-balance-programs-to-reduce-senior-falls` · `when-pain-signals-nerve-involvement-signs-you-need-advanced-evaluation` · `smart-home-health-pt-visits-what-to-expect-and-how-to-prepare` · `medicare-and-home-health-pt-what-seniors-need-to-know` · `how-to-tell-if-your-back-pain-needs-physical-therapy-now` · `hip-strength-routines-that-reduce-knee-pain-in-runners` · `chronic-pain-why-movement-based-pain-care-often-beats-medication` · `when-to-choose-home-health-physical-therapy-vs-clinic-visits` · `chronic-pain-without-scans-when-movement-tests-matter-most` · `how-to-build-a-home-strength-routine-after-knee-surgery` · `why-biomechanical-movement-analysis-beats-imaging-alone` · `biomechanical-running-gait-analysis-for-injury-prevention` · `10-evidence-based-strategies-for-non-surgical-back-pain-relief` · `concierge-physical-therapy-is-at-home-one-on-one-worth-it` · `non-invasive-strategies-to-break-the-pain-movement-avoidance-cycle` · `concierge-home-therapy-what-to-expect-in-your-first-visit` · `medicare-q-a-home-physical-therapy-for-mobility-and-independence` · `designing-a-home-exercise-program-seniors-will-actually-do` · `concierge-one-on-one-pt-what-to-expect-and-who-benefits` · `medicare-certified-home-pt-what-seniors-must-ask-before-hiring` · `concierge-pt-at-home-what-elite-movement-analysis-looks-like` · `5-morning-stretches-to-improve-daily-mobility` · `why-physical-therapy-needs-to-be-personalized` · `physical-therapy-vs-painkillers-what-lasts-longer` · `living-room-fall-prevention-checklist-for-safer-steps` · `when-to-see-a-physical-therapist-for-pain` · `how-biomechanical-realignment-reduces-joint-wear` · `prehab-for-orthopedic-surgery-recover-better`

## Content counts: old site vs repo

| | Old site | Repo |
|---|---|---|
| Articles | 43 (11 root + 32 `/blogs/`) | 11 titles, 2 full texts |
| Podcast episodes | 16 with links (rss.com) | 16 |
| Video series | 6 (links to YouTube playlists) | 6 |
| Reviews | 3 (Spanish) | 3 |
| Condition pages | 5 | 0 (one combined page) |
| Spanish pages | 7 | 0 |
