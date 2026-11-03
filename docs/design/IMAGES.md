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
| `portrait` | Studio portrait of Dr. Walters (homepage hero, About) | **Real:** `walters-portrait.webp` |
| `hero`, `session-core` | Core exercise coaching in the clinic | **Real:** `clinic-core-training.jpg` |
| `session-assessment` | Balance exercise coaching in the clinic | **Real:** `orlando-walters.jpg` |
| `session-treatment` | Hands-on neck treatment | **Real:** `session-neck-treatment.webp` |
| `condition-*` (neck, shoulder, back, knee, hip) | Where it hurts | **Stock**, supplied by the practice |
| `condition-foot-ankle` | Hands working on a foot and ankle | **Stock:** Unsplash, Toralf Thomassen |
| `service-realignment` | Hands on a patient's upper back | **Stock:** Unsplash, Edward Muntinga. A real session would be better |
| `home-visits` | A bright living room, no people | **Stock:** Unsplash, Jon Stebbe. A real home visit would be better |

**Stock photos** come from Unsplash under the
[Unsplash License](https://unsplash.com/license): free for commercial use, no
attribution required (we record it in `credit` anyway), and no implied
endorsement. Never use an Unsplash+ photo: those need a paid licence.

**Still most useful from the practice, in order:**
1. A real home visit (replaces the stock living room).
2. A hands-on realignment or posture session (replaces the stock back photo).
3. A foot or ankle treatment.
