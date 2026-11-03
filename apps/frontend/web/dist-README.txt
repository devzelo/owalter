Owalter — static distribution
=============================

A fully self-contained build of the Owalter frontend demo. Plain HTML, CSS
and JS: no Node, no server code, no database, no build step required.

HOW TO VIEW
-----------
This needs to be served over HTTP — opening index.html straight off the disk
(file://) will not work, because the pages load their assets from absolute
paths like /_next/...

Pick any one of these from inside this folder:

  python3 -m http.server 5000
  npx serve . -l 5000
  php -S localhost:5000

Then open http://localhost:5000

DEPLOYING
---------
Upload the whole folder to any static host. It works as-is on Netlify,
Vercel, Cloudflare Pages, GitHub Pages, S3 + CloudFront, nginx, Apache.
No rewrite rules needed: every route has its own index.html.

WHAT'S INSIDE
-------------
  index.html          landing page
  login/  signup/  forgot-password/
  patient/            patient portal (10 pages)
  therapist/          therapist portal (13 pages)
  features/ pricing/ about/ contact/ for-patients/ for-therapists/
  404.html            not-found page
  _next/              hashed CSS and JS bundles

RESPONSIVE
----------
Verified with no horizontal overflow at 320px, 390px and desktop widths.
Wide data tables scroll horizontally inside their own container rather than
pushing the page sideways.

NOTE
----
This is a clickable prototype. There is no backend and no authentication.
Forms validate visually then navigate; all data is fictional sample content.
Uploads, exports and payments are UI-only.

The one external request is the Google Fonts stylesheet (Outfit + Plus
Jakarta Sans). Offline, it falls back to the system font stack and still
renders correctly.
