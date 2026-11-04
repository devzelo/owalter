# URL map: orlandowalters.com → new site

Agreement §5.3 requires important URLs to be kept or permanently (301) redirected, using a URL map shared with the client **before launch**, and an updated XML sitemap submitted after launch.

**Status (2026-11-04):** every URL in the old site's sitemap (64) lands on a working page, either at the same URL or after one 301. Checked against the dev server with each URL fetched. The rules are in [`apps/frontend/web/redirects.mjs`](../../apps/frontend/web/redirects.mjs). Article redirects come from the migrated content, so a re-import keeps them complete.

**Needs a client decision:** the Spanish pages. They currently redirect to their English equivalents, as plan decision 3 recommends. The old Spanish section was partial: body text in Spanish, navigation and forms in English. A Spanish version would be quoted separately.

## Main pages (14)

| Old URL | New URL |
|---|---|
| `/` | same URL |
| `/about` | same URL |
| `/services/back-pain` | same URL |
| `/services/neck-pain` | same URL |
| `/services/knee-pain` | same URL |
| `/services/hip-pain` | same URL |
| `/services/shoulder-pain` | same URL |
| `/blog` | same URL |
| `/podcasts` | same URL |
| `/book-now` | `/#book` (301) |
| `/videos` | same URL |
| `/reviews` | same URL |
| `/contact` | same URL |
| `/blogs` | `/blog` (301) |

## Older articles at the site root (11)

Moved under `/blog/` with their slugs unchanged.

| Old URL | New URL |
|---|---|
| `/the-benefits-of-concierge-physical-therapy-for-busy-professionals` | `/blog/the-benefits-of-concierge-physical-therapy-for-busy-professionals` (301) |
| `/how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions` | `/blog/how-to-maintain-optimal-health-and-wellness-between-physical-therapy-sessions` (301) |
| `/the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it` | `/blog/the-importance-of-investing-in-your-health-why-concierge-physical-therapy-is-worth-it` (301) |
| `/4-ways-to-avoid-core-muscle-injury` | `/blog/4-ways-to-avoid-core-muscle-injury` (301) |
| `/causes-of-lower-back-pain-and-sciatica-part-1` | `/blog/causes-of-lower-back-pain-and-sciatica-part-1` (301) |
| `/know-your-pain-4-common-causes-of-knee-pain-part-2` | `/blog/know-your-pain-4-common-causes-of-knee-pain-part-2` (301) |
| `/know-your-pain-4-common-causes-of-knee-pain-part-1` | `/blog/know-your-pain-4-common-causes-of-knee-pain-part-1` (301) |
| `/why-is-physical-therapy-good-for-neck-pain` | `/blog/why-is-physical-therapy-good-for-neck-pain` (301) |
| `/what-happens-when-you-have-a-weak-core` | `/blog/what-happens-when-you-have-a-weak-core` (301) |
| `/strengthen-a-weak-core-at-home-5-simple-exercises` | `/blog/strengthen-a-weak-core-at-home-5-simple-exercises` (301) |
| `/how-to-handle-lower-back-pain-sciatica` | `/blog/how-to-handle-lower-back-pain-sciatica` (301) |

## Posts under `/blogs/` (32)

One rule, `/blogs/:slug` → `/blog/:slug`, covers them all, plus the old site's own rename of `smart-home-health-pt-visits-what-to-prepare`.

| Old URL | New URL |
|---|---|
| `/blogs/5-evidence-based-exercises-to-reduce-sciatica-pain-safely` | `/blog/5-evidence-based-exercises-to-reduce-sciatica-pain-safely` (301) |
| `/blogs/prp-vs-hyaluronic-acid-for-knee-pain-expert-comparison` | `/blog/prp-vs-hyaluronic-acid-for-knee-pain-expert-comparison` (301) |
| `/blogs/regenerative-injection-prep-rehab-maximize-prp-results-safely` | `/blog/regenerative-injection-prep-rehab-maximize-prp-results-safely` (301) |
| `/blogs/how-regenerative-injections-fit-into-a-long-term-pt-plan` | `/blog/how-regenerative-injections-fit-into-a-long-term-pt-plan` (301) |
| `/blogs/home-based-balance-programs-to-reduce-senior-falls` | `/blog/home-based-balance-programs-to-reduce-senior-falls` (301) |
| `/blogs/when-pain-signals-nerve-involvement-signs-you-need-advanced-evaluation` | `/blog/when-pain-signals-nerve-involvement-signs-you-need-advanced-evaluation` (301) |
| `/blogs/smart-home-health-pt-visits-what-to-expect-and-how-to-prepare` | `/blog/smart-home-health-pt-visits-what-to-expect-and-how-to-prepare` (301) |
| `/blogs/medicare-and-home-health-pt-what-seniors-need-to-know` | `/blog/medicare-and-home-health-pt-what-seniors-need-to-know` (301) |
| `/blogs/how-to-tell-if-your-back-pain-needs-physical-therapy-now` | `/blog/how-to-tell-if-your-back-pain-needs-physical-therapy-now` (301) |
| `/blogs/hip-strength-routines-that-reduce-knee-pain-in-runners` | `/blog/hip-strength-routines-that-reduce-knee-pain-in-runners` (301) |
| `/blogs/chronic-pain-why-movement-based-pain-care-often-beats-medication` | `/blog/chronic-pain-why-movement-based-pain-care-often-beats-medication` (301) |
| `/blogs/when-to-choose-home-health-physical-therapy-vs-clinic-visits` | `/blog/when-to-choose-home-health-physical-therapy-vs-clinic-visits` (301) |
| `/blogs/chronic-pain-without-scans-when-movement-tests-matter-most` | `/blog/chronic-pain-without-scans-when-movement-tests-matter-most` (301) |
| `/blogs/how-to-build-a-home-strength-routine-after-knee-surgery` | `/blog/how-to-build-a-home-strength-routine-after-knee-surgery` (301) |
| `/blogs/why-biomechanical-movement-analysis-beats-imaging-alone` | `/blog/why-biomechanical-movement-analysis-beats-imaging-alone` (301) |
| `/blogs/biomechanical-running-gait-analysis-for-injury-prevention` | `/blog/biomechanical-running-gait-analysis-for-injury-prevention` (301) |
| `/blogs/10-evidence-based-strategies-for-non-surgical-back-pain-relief` | `/blog/10-evidence-based-strategies-for-non-surgical-back-pain-relief` (301) |
| `/blogs/concierge-physical-therapy-is-at-home-one-on-one-worth-it` | `/blog/concierge-physical-therapy-is-at-home-one-on-one-worth-it` (301) |
| `/blogs/non-invasive-strategies-to-break-the-pain-movement-avoidance-cycle` | `/blog/non-invasive-strategies-to-break-the-pain-movement-avoidance-cycle` (301) |
| `/blogs/concierge-home-therapy-what-to-expect-in-your-first-visit` | `/blog/concierge-home-therapy-what-to-expect-in-your-first-visit` (301) |
| `/blogs/medicare-q-a-home-physical-therapy-for-mobility-and-independence` | `/blog/medicare-q-a-home-physical-therapy-for-mobility-and-independence` (301) |
| `/blogs/designing-a-home-exercise-program-seniors-will-actually-do` | `/blog/designing-a-home-exercise-program-seniors-will-actually-do` (301) |
| `/blogs/concierge-one-on-one-pt-what-to-expect-and-who-benefits` | `/blog/concierge-one-on-one-pt-what-to-expect-and-who-benefits` (301) |
| `/blogs/medicare-certified-home-pt-what-seniors-must-ask-before-hiring` | `/blog/medicare-certified-home-pt-what-seniors-must-ask-before-hiring` (301) |
| `/blogs/concierge-pt-at-home-what-elite-movement-analysis-looks-like` | `/blog/concierge-pt-at-home-what-elite-movement-analysis-looks-like` (301) |
| `/blogs/5-morning-stretches-to-improve-daily-mobility` | `/blog/5-morning-stretches-to-improve-daily-mobility` (301) |
| `/blogs/why-physical-therapy-needs-to-be-personalized` | `/blog/why-physical-therapy-needs-to-be-personalized` (301) |
| `/blogs/physical-therapy-vs-painkillers-what-lasts-longer` | `/blog/physical-therapy-vs-painkillers-what-lasts-longer` (301) |
| `/blogs/living-room-fall-prevention-checklist-for-safer-steps` | `/blog/living-room-fall-prevention-checklist-for-safer-steps` (301) |
| `/blogs/when-to-see-a-physical-therapist-for-pain` | `/blog/when-to-see-a-physical-therapist-for-pain` (301) |
| `/blogs/how-biomechanical-realignment-reduces-joint-wear` | `/blog/how-biomechanical-realignment-reduces-joint-wear` (301) |
| `/blogs/prehab-for-orthopedic-surgery-recover-better` | `/blog/prehab-for-orthopedic-surgery-recover-better` (301) |

## Spanish pages (7), pending the decision above

| Old URL | New URL |
|---|---|
| `/es` | `/` (301) |
| `/es/abouts` | `/about` (301) |
| `/es/contact` | `/contact` (301) |
| `/es/blog` | `/blog` (301) |
| `/es/podcasts` | `/podcasts` (301) |
| `/es/services` | `/physical-therapy` (301) |
| `/es/book-now` | `/#book` (301) |

## Also redirected (not in the old sitemap)

| Old URL | New URL |
|---|---|
| `/blogs` | `/blog` (301) |
| `/services` | `/physical-therapy` (301) |
