"""
Content migration from orlandowalters.com (plan §5.3, Agreement §5.2).

Reads a public snapshot of the old site (one HTML file per sitemap URL, saved
by snapshot.sh) and writes, for the new web app:

  apps/frontend/web/content/blog/<slug>.json      one per article (43)
  apps/frontend/web/content/blog/index.json       metadata for listings
  apps/frontend/web/content/services/<area>.json  the five condition pages
  apps/frontend/web/public/images/blog|services/  images, as WebP from the CDN

The old site is a Next.js app: each page embeds its content as JSON in
__NEXT_DATA__, so nothing is scraped from rendered HTML. Article text is
copied as written; only the editor's markup is turned into simple blocks.

Usage:  python tools/migrate-old-site/extract.py <snapshot-dir> [--no-images]
        (needs Pillow: python -m pip install --user pillow)
"""

import html
import json
import os
import re
import sys
import time
import urllib.request
from html.parser import HTMLParser

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", ".."))
WEB = os.path.join(ROOT, "apps", "frontend", "web")
SITE = "https://www.orlandowalters.com"
AUTHOR = "Dr. Orlando Walters"

# Our listing categories (lib/data/blog.ts), chosen from the title.
CATEGORY_RULES = [
    ("Back & Sciatica", r"\b(back|sciatica|spine|disc|disk)\b"),
    ("Knee", r"\bknee"),
    ("Neck", r"\bneck\b"),
    ("Healthy Aging", r"\b(senior|seniors|fall|falls|balance|medicare|aging|older)\b"),
    ("Core & Exercise", r"\b(core|exercise|exercises|stretch|stretches|workout|strength|mobility|movement)\b"),
    ("Concierge Care", r"\b(concierge|home|at-home|in-home|one-on-one|visit)\b"),
]

SERVICES = {
    "back-pain": "/services/back-pain",
    "neck-pain": "/services/neck-pain",
    "knee-pain": "/services/knee-pain",
    "hip-pain": "/services/hip-pain",
    "shoulder-pain": "/services/shoulder-pain",
}


# --------------------------------------------------------------------------
# HTML (Quill editor output) to blocks
# --------------------------------------------------------------------------

class Blocks(HTMLParser):
    """p / headings / lists / figures / links, the only markup the old editor used."""

    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.blocks = []
        self.buf = []
        self.kind = None          # "p", "h2", "h3", "quote", "li"
        self.list = None          # current {"type": "ul"|"ol", "items": [...]}
        self.href = None
        self.link_text = []

    # Text inside a link becomes [label](url); everything else is plain.
    def handle_data(self, data):
        if self.href is not None:
            self.link_text.append(data)
        else:
            self.buf.append(data)

    def handle_starttag(self, tag, attrs):
        a = dict(attrs)
        style = a.get("style", "")
        if tag in ("p", "div"):
            self.flush()
            self.kind = "p"
        elif tag in ("h1", "h2"):
            self.flush()
            self.kind = "h2"
        elif tag in ("h3", "h4", "h5", "h6"):
            self.flush()
            self.kind = "h3"
        elif tag == "blockquote":
            self.flush()
            self.kind = "quote"
        elif tag == "span" and "--ql-h2" in style:
            self.kind = "h2"
        elif tag == "span" and "--ql-h3" in style:
            self.kind = "h3"
        elif tag in ("ul", "ol"):
            self.flush()
            self.list = {"type": tag, "items": []}
        elif tag == "li":
            self.flush()
            self.kind = "li"
        elif tag == "a":
            href = a.get("href", "")
            self.href = href if href.startswith(("http://", "https://", "/", "mailto:", "tel:")) else None
            self.link_text = []
        elif tag == "br":
            self.buf.append("\n")
        elif tag == "img":
            self.flush()
            self.end_list()
            if a.get("src"):
                self.blocks.append({"type": "img", "src": a["src"], "alt": (a.get("alt") or "").strip()})

    def handle_endtag(self, tag):
        if tag == "a":
            label = "".join(self.link_text).strip()
            if label and self.href:
                self.buf.append(f"[{label}]({self.href})")
            elif label:
                self.buf.append(label)
            self.href = None
            self.link_text = []
        elif tag in ("p", "div", "h1", "h2", "h3", "h4", "h5", "h6", "blockquote", "li"):
            self.flush()
        elif tag in ("ul", "ol"):
            self.flush()
            self.end_list()

    def flush(self):
        text = clean("".join(self.buf))
        self.buf = []
        kind, self.kind = self.kind or "p", None
        if not text:
            return
        if kind == "li":
            if self.list is None:
                self.list = {"type": "ul", "items": []}
            self.list["items"].append(text)
            return
        self.end_list()
        # A short bold-looking line on its own is still a paragraph; headings come only from markup.
        self.blocks.append({"type": kind, "text": text})

    def end_list(self):
        if self.list and self.list["items"]:
            self.blocks.append(self.list)
        self.list = None

    def close(self):
        super().close()
        self.flush()
        self.end_list()


def clean(text):
    text = html.unescape(text).replace("﻿", "").replace(" ", " ").replace("�", "'").replace("‑", "-")
    text = re.sub(r"[ \t]*\n[ \t]*", "\n", text)
    text = re.sub(r"\n{2,}", "\n", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    return text.strip()


def to_blocks(fragment):
    if not fragment:
        return []
    parser = Blocks()
    parser.feed(fragment)
    parser.close()
    # Line breaks inside a paragraph split it into paragraphs.
    out = []
    for b in parser.blocks:
        if b["type"] == "p" and "\n" in b["text"]:
            out.extend({"type": "p", "text": t.strip()} for t in b["text"].split("\n") if t.strip())
        else:
            out.append(b)
    return out


def norm(title):
    """Titles compared loosely: case, punctuation and spacing differ between pages."""
    return re.sub(r"[^a-z0-9]+", "", (title or "").lower())


def text_of(fragment):
    return clean(re.sub(r"<[^>]+>", " ", fragment or ""))


# --------------------------------------------------------------------------
# Snapshot reading
# --------------------------------------------------------------------------

def page_data(snapshot, url_path):
    name = url_path.strip("/").replace("/", "__") or "index"
    with open(os.path.join(snapshot, "pages", f"{name}.html"), encoding="utf-8") as f:
        s = f.read()
    m = re.search(r'<script id="__NEXT_DATA__" type="application/json">(.*?)</script>', s, re.S)
    if not m:
        raise SystemExit(f"{name}.html has no page data (rate-limited when saved?). Re-run snapshot.sh.")
    return json.loads(m.group(1))["props"]["pageProps"]


def find_page(pages, url_path):
    for p in pages:
        if p.get("urlPath") == url_path:
            return p
        hit = find_page(p.get("children") or [], url_path)
        if hit:
            return hit
    return None


def youtube_id(value):
    """Video posts keep a YouTube URL where an image would be."""
    m = re.search(r"(?:youtube\.com/(?:embed/|watch\?v=)|youtu\.be/)([A-Za-z0-9_-]{11})", value or "") if isinstance(value, str) else None
    return m.group(1) if m else None


def asset_url(asset):
    """An image is either {webpSrc, bucketObjectId} or, on some posts, just its URL."""
    if isinstance(asset, str):
        return asset if re.search(r"\.(png|jpe?g|webp|gif)(\?|$)", asset, re.I) else None
    if not isinstance(asset, dict):
        return None
    return asset.get("webpSrc") or asset.get("bucketObjectId")


# --------------------------------------------------------------------------
# Images: WebP copies, saved next to the content that uses them
# --------------------------------------------------------------------------

class Images:
    def __init__(self, enabled):
        self.enabled = enabled
        self.saved = 0
        self.bytes = 0

    def fetch(self, url, folder, name):
        """Returns the public path. The CDN keeps a .webp beside every upload."""
        if not url:
            return None
        url = html.unescape(url)
        webp = re.sub(r"\.(png|jpe?g)(\?.*)?$", ".webp", url, flags=re.I)
        rel = f"/images/{folder}/{name}.webp"
        dest = os.path.join(WEB, "public", rel.lstrip("/").replace("/", os.sep))
        if not self.enabled or os.path.exists(dest):
            return rel
        os.makedirs(os.path.dirname(dest), exist_ok=True)
        for candidate in (webp, url):
            try:
                with urllib.request.urlopen(urllib.request.Request(candidate, headers={"User-Agent": "Mozilla/5.0"}), timeout=60) as r:
                    data = r.read()
                    kind = r.headers.get("Content-Type", "")
                if "webp" not in kind and candidate == webp:
                    continue
                if "webp" not in kind:
                    data = to_webp(data)
                with open(dest, "wb") as f:
                    f.write(data)
                self.saved += 1
                self.bytes += len(data)
                time.sleep(0.4)
                return rel
            except Exception as e:  # noqa: BLE001 — try the original next
                last = e
        print(f"  ! image failed: {url} ({last})")
        return None


def to_webp(data, max_width=1200, quality=72):
    """Images with no WebP copy on the CDN (inline PNGs, ~1.5 MB each) are converted here."""
    import io
    from PIL import Image  # pip install --user pillow; run this script without -I
    im = Image.open(io.BytesIO(data))
    im = im.convert("RGBA" if im.mode in ("RGBA", "LA", "P") else "RGB")
    if im.width > max_width:
        im = im.resize((max_width, round(im.height * max_width / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def localize_images(blocks, images, folder, slug):
    n = 0
    for b in blocks:
        if b["type"] == "img":
            n += 1
            local = images.fetch(b["src"], folder, f"{slug}-{n}")
            if local:
                b["src"] = local
    return [b for b in blocks if b["type"] != "img" or b["src"].startswith("/images/")]


# --------------------------------------------------------------------------
# Articles
# --------------------------------------------------------------------------

def category_for(title):
    t = title.lower()
    for name, pattern in CATEGORY_RULES:
        if re.search(pattern, t):
            return name
    return "Wellness"


def excerpt_for(seo_description, blocks):
    """The older pages share one site-wide SEO description; use the opening paragraph instead."""
    text = clean(seo_description or "")
    if text and not text.lower().startswith("i am a doctor of physical therapy"):
        return text
    first = next((b["text"] for b in blocks if b["type"] == "p" and len(b["text"]) > 60), "")
    first = re.sub(r"\[([^\]]+)\]\([^)]*\)", lambda m: m.group(1), first)
    if len(first) <= 180:
        return first
    cut = first[:180].rsplit(" ", 1)[0].rstrip(",;:")
    return cut + "…"


def reading_minutes(blocks):
    words = sum(len(re.sub(r"\]\([^)]*\)", "]", b.get("text", "")).split()) for b in blocks if "text" in b)
    words += sum(len(i.split()) for b in blocks if "items" in b for i in b["items"])
    return max(1, round(words / 220))


def iso_from_display(s):
    """'May 15, 2024' -> '2024-05-15'."""
    try:
        return time.strftime("%Y-%m-%d", time.strptime(s.strip(), "%B %d, %Y"))
    except ValueError:
        return None


def display_date(iso):
    t = time.strptime(iso, "%Y-%m-%d")
    return f"{time.strftime('%B', t)} {t.tm_mday}, {t.tm_year}"


def newer_post(snapshot, url_path, images):
    pp = page_data(snapshot, url_path)
    page = find_page(pp["config"]["pages"], url_path)
    sec = page["sections"][0]
    slug = url_path.rsplit("/", 1)[1]
    title = clean(sec.get("title") or page.get("nameInNav") or "")
    blocks = localize_images(to_blocks(sec.get("content")), images, "blog", slug)
    iso = (page.get("publishedDate") or page.get("updatedAt"))[:10]
    return {
        "slug": slug,
        "title": title,
        "subtitle": clean(sec.get("subtitle") or "") or None,
        "excerpt": excerpt_for((page.get("seo") or {}).get("description"), blocks),
        "isoDate": iso,
        "date": display_date(iso),
        "category": category_for(title),
        "author": clean(sec.get("author") or "") or AUTHOR,
        "image": images.fetch(asset_url(sec.get("featuredAsset")), "blog", f"{slug}-cover"),
        "sourceUrl": SITE + url_path,
        "readingMinutes": reading_minutes(blocks),
        "body": blocks,
    }


def section_blocks(sec, images, folder, slug, skip_titles):
    out = []
    title = text_of(sec.get("title"))
    if title and title not in skip_titles:
        out.append({"type": "h2", "text": title})
    if sec.get("subtitle"):
        out += to_blocks(sec["subtitle"])
    if sec.get("body"):
        out += to_blocks(sec["body"])
    for it in sec.get("items") or []:
        if not isinstance(it, dict):
            continue
        t = text_of(it.get("title"))
        if t and not re.fullmatch(r"\d{1,2}", t) and t not in skip_titles:
            out.append({"type": "h3", "text": t})
        video = youtube_id(it.get("asset"))
        if video:
            out.append({"type": "video", "id": video, "title": t or text_of(sec.get("title")) or ""})
        out += to_blocks(it.get("body"))
        src = asset_url(it.get("asset"))
        if src and not video:
            out.append({"type": "img", "src": src, "alt": t or ""})
    if sec.get("rightBoxBody"):
        out += to_blocks(sec["rightBoxBody"])
    return localize_images(out, images, folder, slug) if out else out


def root_page(snapshot, url_path, images, folder, known_titles):
    """Older articles and condition pages: a hero, then content sections."""
    pp = page_data(snapshot, url_path)
    page = find_page(pp["config"]["pages"], url_path)
    slug = url_path.rsplit("/", 1)[1]
    sections = page.get("sections") or []
    hero = next((s for s in sections if s.get("type") == "Hero"), None)
    hero_item = ((hero or {}).get("items") or [{}])[0]
    title = text_of(hero_item.get("title")) or clean(page.get("nameInNav") or "")
    hero_text = text_of(hero_item.get("body"))
    iso = iso_from_display(hero_text) if hero_text else None
    blocks = []
    if not iso and hero_text:
        blocks += to_blocks(hero_item.get("body"))
    image = images.fetch(asset_url(hero_item.get("asset")) or asset_url((page.get("seo") or {}).get("image")), folder, f"{slug}-cover")
    for sec in sections:
        if sec is hero or sec.get("type") in ("Call to Action", "Locations") or sec.get("formData"):
            continue
        items = [i for i in sec.get("items") or [] if isinstance(i, dict)]
        # The "more articles" carousel: items titled like other articles.
        if sum(1 for i in items if norm(text_of(i.get("title"))) in known_titles) >= 2:
            continue
        blocks += section_blocks(sec, images, folder, slug, {title})
    seo = page.get("seo") or {}
    return {
        "slug": slug,
        "title": title,
        "isoDate": iso,
        "image": image,
        "seoTitle": clean(seo.get("title") or ""),
        "excerpt": clean(seo.get("description") or ""),
        "sourceUrl": SITE + url_path,
        "body": blocks,
    }


# --------------------------------------------------------------------------

def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    snapshot = sys.argv[1]
    images = Images("--no-images" not in sys.argv)
    with open(os.path.join(snapshot, "urls.txt"), encoding="utf-8") as f:
        paths = [u.strip().replace(SITE, "") or "/" for u in f if u.strip()]

    blog_dir = os.path.join(WEB, "content", "blog")
    svc_dir = os.path.join(WEB, "content", "services")
    os.makedirs(blog_dir, exist_ok=True)
    os.makedirs(svc_dir, exist_ok=True)

    newer = [p for p in paths if p.startswith("/blogs/")]
    utility = {"/", "/about", "/blog", "/podcasts", "/videos", "/reviews", "/contact", "/book-now", "/blogs"}
    older = [p for p in paths if p.count("/") == 1 and p not in utility and not p.startswith("/es")]

    posts = []
    for p in newer:
        posts.append(newer_post(snapshot, p, images))
        print(f"  newer  {p}  {len(posts[-1]['body'])} blocks")

    # Every article title, for spotting the "more articles" carousel on each page.
    known = {norm(x["title"]) for x in posts}
    for p in older:
        pg = find_page(page_data(snapshot, p)["config"]["pages"], p)
        hero = next((sec for sec in pg.get("sections") or [] if sec.get("type") == "Hero"), {})
        known.add(norm(text_of(((hero.get("items") or [{}])[0]).get("title"))))
        known.add(norm(pg.get("nameInNav")))
    known.discard("")
    for p in older:
        r = root_page(snapshot, p, images, "blog", known)
        iso = r["isoDate"] or "2024-05-15"
        posts.append({
            "slug": r["slug"],
            "title": r["title"],
            "subtitle": None,
            "excerpt": excerpt_for(r["excerpt"], r["body"]),
            "isoDate": iso,
            "date": display_date(iso),
            "category": category_for(r["title"]),
            "author": AUTHOR,
            "image": r["image"],
            "sourceUrl": r["sourceUrl"],
            "readingMinutes": reading_minutes(r["body"]),
            "body": r["body"],
        })
        print(f"  older  {p}  {len(r['body'])} blocks  {iso}")

    posts.sort(key=lambda x: x["isoDate"], reverse=True)
    for post in posts:
        with open(os.path.join(blog_dir, f"{post['slug']}.json"), "w", encoding="utf-8") as f:
            json.dump(post, f, ensure_ascii=False, indent=1)
    index = [{k: v for k, v in post.items() if k != "body"} for post in posts]
    with open(os.path.join(blog_dir, "index.json"), "w", encoding="utf-8") as f:
        json.dump(index, f, ensure_ascii=False, indent=1)

    for area, p in SERVICES.items():
        r = root_page(snapshot, p, images, "services", known)
        with open(os.path.join(svc_dir, f"{area}.json"), "w", encoding="utf-8") as f:
            json.dump({**r, "slug": area}, f, ensure_ascii=False, indent=1)
        print(f"  service {p}  {len(r['body'])} blocks")

    empty = [p["slug"] for p in posts if len(p["body"]) < 3]
    print(f"\n{len(posts)} articles, {len(SERVICES)} service pages, {images.saved} images ({images.bytes // 1024} KB)")
    if empty:
        print("Articles with almost no body (check by hand):", ", ".join(empty))


if __name__ == "__main__":
    main()
