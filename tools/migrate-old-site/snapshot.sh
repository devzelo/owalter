#!/usr/bin/env bash
# Public snapshot of orlandowalters.com: every sitemap URL saved as HTML, for
# extract.py. Slow on purpose: the site answers 429 when hurried.
# Usage: tools/migrate-old-site/snapshot.sh <out-dir>   (keep it under backups/, git-ignored)
set -euo pipefail
out="${1:?usage: snapshot.sh <out-dir>}"
mkdir -p "$out/pages"
curl -sSL --max-time 60 -o "$out/sitemap.xml" https://www.orlandowalters.com/sitemap.xml
grep -oE "<loc>[^<]+</loc>" "$out/sitemap.xml" | sed 's/<\/\?loc>//g' > "$out/urls.txt"
while read -r url; do
  name=$(echo "$url" | sed 's|https://www.orlandowalters.com||; s|^/||; s|/|__|g'); name=${name:-index}
  for attempt in 1 2 3 4; do
    curl -sSL --max-time 45 -o "$out/pages/$name.html" "$url" || true
    grep -q "__NEXT_DATA__" "$out/pages/$name.html" && break
    sleep $((attempt * 10))
  done
  grep -q "__NEXT_DATA__" "$out/pages/$name.html" || echo "failed: $url"
  sleep 2
done < "$out/urls.txt"
echo "saved $(ls "$out/pages" | wc -l) pages to $out"
