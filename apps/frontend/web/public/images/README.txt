Owalter — image assets
======================

CURRENT STATE
-------------
orlando-walters.jpg          INTERIM. A genuine photo of Dr. Walters pulled
                             from his own live site (orlandowalters.com). It
                             shows him treating a patient in the clinic.

clinic-core-training.jpg     Authentic clinic photography from the original
                             site, kept as supporting imagery (not used yet).

(clinic-balance-training.jpg was a byte-for-byte copy of orlando-walters.jpg
 and was removed on 2026-11-03.)

Before launch, confirm in writing that the patient shown in these photos
agreed to their use in marketing.

TO USE THE STUDIO PORTRAIT
--------------------------
Save the branded studio portrait over the interim file:

    public/images/orlando-walters.jpg

Any of these extensions also work — the component tries them in order,
so you can drop the file in without converting it:

    orlando-walters.jpg
    orlando-walters.jpeg
    orlando-walters.png
    orlando-walters.webp

No code change. In dev it appears on refresh; for the static export run
`npm run dist` again afterwards.

WHERE IT APPEARS
  · Home              hero card, full-width 4:3 portrait
  · About             profile card, full-width 4:5 portrait
  · Physical Therapy  "Who you'll see" band
  · Blog articles     author byline
  · Podcasts          host artwork (listing + episode pages)
  · Videos            poster on all 6 series cards + series player
  · Therapist portal  profile banner

FALLBACK
If no candidate file exists, every slot falls back to the initials monogram
on a brand gradient. The image is revealed only after it decodes, so a
missing file never shows alt text or a broken-image icon.

RECOMMENDED
  ≥1000 x 1000 px, square-ish crop centred on the face, under 400 KB.
