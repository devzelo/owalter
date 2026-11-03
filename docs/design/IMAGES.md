# Images the public site needs

For the practice and DEVZELO. Each photo on the site sits in a named slot.
Each slot's subject, alt text and generation prompt live in
[`apps/frontend/web/lib/data/images.ts`](../../apps/frontend/web/lib/data/images.ts).
Until a photo is supplied, visitors see a branded placeholder; in development
the slot also shows its brief.

**To add a photo:**
1. Save it in `apps/frontend/web/public/images/`, at least 1600 px on the long
   side and under 500 KB (WebP or a well-compressed JPEG).
2. Set `src` on its slot in `images.ts`.

## Rules (docs/design/MASTER.md §5)

- **Real photos only:** Dr. Walters, his clinic, his sessions and his
  patients. A patient who can be recognised must give written consent first.
- **No AI images of Dr. Walters, his patients or his clinic.** On a
  healthcare site they would present invented care as real. Advertising rules
  also apply: the FTC's 2024 rule bans fake or AI-generated testimonials.
- **AI or stock images** are fine for the generic slots marked "prompt"
  below:
  - no recognisable faces;
  - no text;
  - nothing that suggests a result.

## Slots

| Slot | Shows | Source |
|---|---|---|
| `hero` | Dr. Walters at work with a patient (tall crop) | **Real.** Using `orlando-walters.jpg` for now |
| `about-main` | A session in the clinic | **Real.** Using `clinic-core-training.jpg` |
| `about-portrait` | Studio portrait of Dr. Walters | **Real**, still needed |
| `step-evaluation` | First conversation and assessment | **Real** session preferred, still needed |
| `step-plan` | Treatment and a personal plan | **Real** session preferred, still needed |
| `step-maintenance` | Exercising at home | Prompt |
| `service-evaluation` | Hands measuring a knee's range of motion | Prompt |
| `service-treatment` | Manual therapy on a shoulder | Prompt, or a real session |
| `service-movement-analysis` | A slow squat, side view | Prompt |
| `service-biomechanical-realignment` | Hands guiding posture | Prompt, or a real session |
| `service-home-health` | Supported exercise in a living room | Prompt, or a real home visit |
| `service-chronic-pain` | A gentle stretch at home | Prompt |
| `home-visits` | A calm living room, no people | Prompt |
| `cta` | Walking outdoors, seen from behind | Prompt |

**Most useful from the practice, in order:**
1. A studio portrait.
2. Two or three photos of real sessions: an assessment, hands-on treatment
   and exercise coaching.
3. One photo of a real home visit.

Those six would replace every placeholder that matters most.
