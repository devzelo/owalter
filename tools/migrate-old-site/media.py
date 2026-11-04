"""
Podcast and video migration (plan §5.6). Companion to extract.py.

  content/podcast.json  every episode from the rss.com feed, with show notes,
                        duration and the rss.com episode id for the player
  content/videos.json   the old /videos page's 68 YouTube videos by series,
                        with titles from YouTube's public oEmbed endpoint
  public/images/videos  one thumbnail per video, WebP, saved locally so the
                        site makes no request to Google until someone plays

Existing episode slugs (lib/data/media.ts) are kept so links don't change.

Usage:  python tools/migrate-old-site/media.py <snapshot-dir>
"""

import io
import json
import os
import re
import sys
import time
import urllib.parse
import urllib.request
from defusedxml import ElementTree as ET  # the feed is remote input: no entity expansion  (pip install --user defusedxml)

sys.path.insert(0, os.path.dirname(__file__))
from extract import WEB, clean, page_data, find_page, text_of, to_blocks, youtube_id  # noqa: E402

FEED = "https://media.rss.com/theowpodcast/feed.xml"
ITUNES = "{http://www.itunes.com/dtds/podcast-1.0.dtd}"
UA = {"User-Agent": "Mozilla/5.0 (Owalter content migration)"}

# Old page heading -> the slug the new site uses for that series.
SERIES = {
    "the ow podcast": "the-ow-podcast",
    "stretches": "stretches",
    "ow clips": "ow-clips",
    "health is wealth": "health-is-wealth",
    "pilates with dorothy": "pilates-with-dorothy",
    "general information": "general-information",
    "life style interviews": "lifestyle-interviews",
}


def get(url, timeout=60):
    with urllib.request.urlopen(urllib.request.Request(url, headers=UA), timeout=timeout) as r:
        return r.read()


def slugify(text, words=5):
    parts = re.findall(r"[a-z0-9]+", text.lower())
    return "-".join(parts[:words])


def seconds(duration):
    """itunes:duration is seconds or HH:MM:SS."""
    if not duration:
        return None
    if duration.isdigit():
        return int(duration)
    total = 0
    for part in duration.split(":"):
        total = total * 60 + int(part or 0)
    return total


# ---------------------------------------------------------------- podcast

def existing_slugs():
    """season/episode -> slug from the current lib/data/media.ts, so URLs stay put."""
    src = open(os.path.join(WEB, "lib", "data", "media.ts"), encoding="utf-8").read()
    return {
        (int(m.group(2)), int(m.group(3))): m.group(1)
        for m in re.finditer(r'slug: "([^"]+)", season: (\d+), episode: (\d+)', src)
    }


def podcast():
    root = ET.fromstring(get(FEED))
    channel = root.find("channel")
    known = existing_slugs()
    episodes = []
    for item in channel.findall("item"):
        title = clean(item.findtext("title") or "")
        link = item.findtext("link") or ""
        rss_id = link.rstrip("/").rsplit("/", 1)[-1]
        season = int(item.findtext(f"{ITUNES}season") or 1)
        number = int(item.findtext(f"{ITUNES}episode") or 0)
        when = time.strptime(item.findtext("pubDate")[:16], "%a, %d %b %Y")
        iso = time.strftime("%Y-%m-%d", when)
        notes = to_blocks(item.findtext("description") or item.findtext(f"{ITUNES}summary") or "")
        episodes.append({
            "slug": known.get((season, number)) or f"s{season}e{number}-{slugify(title)}",
            "season": season,
            "episode": number,
            "title": title,
            "date": f"{time.strftime('%B', when)} {when.tm_mday}, {when.tm_year}",
            "isoDate": iso,
            "listenUrl": f"https://rss.com/podcasts/theowpodcast/{rss_id}/",
            "rssId": rss_id,
            "durationSeconds": seconds(item.findtext(f"{ITUNES}duration")),
            "notes": notes,
        })
    episodes.sort(key=lambda e: (e["season"], e["episode"]), reverse=True)
    return {
        "title": clean(channel.findtext("title") or ""),
        "feedUrl": FEED,
        "episodes": episodes,
    }


# ----------------------------------------------------------------- videos

def to_webp(data, width=480, quality=70):
    from PIL import Image
    im = Image.open(io.BytesIO(data)).convert("RGB")
    if im.width > width:
        im = im.resize((width, round(im.height * width / im.width)), Image.LANCZOS)
    out = io.BytesIO()
    im.save(out, "WEBP", quality=quality, method=6)
    return out.getvalue()


def videos(snapshot):
    pp = page_data(snapshot, "/videos")
    page = find_page(pp["config"]["pages"], "/videos")
    thumbs = os.path.join(WEB, "public", "images", "videos")
    os.makedirs(thumbs, exist_ok=True)
    series = []
    for sec in page.get("sections") or []:
        name = text_of(sec.get("title"))
        slug = SERIES.get(name.lower())
        if not slug:
            continue
        items = []
        for it in sec.get("items") or []:
            vid = youtube_id(it.get("asset")) if isinstance(it, dict) else None
            if not vid or any(v["id"] == vid for v in items):
                continue
            meta = {}
            try:
                meta = json.loads(get("https://www.youtube.com/oembed?format=json&url=" + urllib.parse.quote(f"https://www.youtube.com/watch?v={vid}")))
            except Exception as e:  # noqa: BLE001 — private or removed videos have no oEmbed
                print(f"  ! no oEmbed for {vid}: {e}")
            dest = os.path.join(thumbs, f"{vid}.webp")
            if not os.path.exists(dest):
                try:
                    with open(dest, "wb") as f:
                        f.write(to_webp(get(f"https://i.ytimg.com/vi/{vid}/hqdefault.jpg")))
                except Exception as e:  # noqa: BLE001
                    print(f"  ! no thumbnail for {vid}: {e}")
            items.append({
                "id": vid,
                "title": clean(meta.get("title") or text_of(it.get("title")) or ""),
                "thumbnail": f"/images/videos/{vid}.webp" if os.path.exists(dest) else None,
            })
            time.sleep(0.3)
        series.append({"slug": slug, "name": name, "videos": items})
        print(f"  {name}: {len(items)} videos")
    return series


def main():
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    out = os.path.join(WEB, "content")
    pod = podcast()
    with open(os.path.join(out, "podcast.json"), "w", encoding="utf-8") as f:
        json.dump(pod, f, ensure_ascii=False, indent=1)
    print(f"podcast: {len(pod['episodes'])} episodes")
    vids = videos(sys.argv[1])
    with open(os.path.join(out, "videos.json"), "w", encoding="utf-8") as f:
        json.dump(vids, f, ensure_ascii=False, indent=1)
    print(f"videos: {sum(len(s['videos']) for s in vids)} in {len(vids)} series")


if __name__ == "__main__":
    main()
