# Content migration from orlandowalters.com

Plan §5.3, Agreement §5.2. The old site is a Next.js app that embeds each
page's content as JSON (`__NEXT_DATA__`), so nothing is scraped from the
rendered page.

```bash
# 1. Public snapshot of every sitemap URL (slow on purpose: the site rate-limits)
tools/migrate-old-site/snapshot.sh backups/orlandowalters-public-$(date +%F)

# 2. Articles, condition pages and images into the web app
python -m pip install --user pillow defusedxml   # once: image conversion, safe feed parsing
python tools/migrate-old-site/extract.py backups/orlandowalters-public-YYYY-MM-DD

# 3. Podcast (rss.com feed) and videos (old /videos page, titles via YouTube oEmbed)
python tools/migrate-old-site/media.py backups/orlandowalters-public-YYYY-MM-DD
```

Writes:

- `apps/frontend/web/content/blog/<slug>.json`: the 43 articles. There is
  one file per article, plus `index.json` with the listing metadata.
- `apps/frontend/web/content/services/<area>.json`: the five `/services/`
  pages.
- `apps/frontend/web/content/podcast.json`: every episode, with show notes,
  duration and the rss.com id the player needs.
- `apps/frontend/web/content/videos.json`: 68 videos in 7 series, with
  thumbnails in `public/images/videos/`.
- `apps/frontend/web/public/images/blog/` and `public/images/services/`:
  every image as WebP, at most 1200 px wide.

Text is copied as written. Only the editor's markup changes: it becomes
headings, paragraphs, lists, images, YouTube videos, and links written as
`[label](url)`. Re-run the script before launch to pick up new posts, and
don't hand-edit the generated files; until §7's CMS exists, the old site is
the source.

`backups/` is git-ignored. The snapshot is a copy of the public pages only,
not the full site backup that Agreement §5.1 requires (that needs hosting
access, plan §5.9).
