import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

/**
 * 301s from orlandowalters.com's old URLs (plan §5.4, Agreement §5.3,
 * docs/migration/URL_MAP_DRAFT.md). Article redirects come from the migrated
 * content itself, so a re-import keeps them complete.
 *
 * Spanish pages: 301 to the English equivalent at launch (plan decision 3,
 * the recommendation; change SPANISH if the client chooses otherwise).
 */
const here = path.dirname(fileURLToPath(import.meta.url));

const permanent = (source, destination) => ({ source, destination, statusCode: 301 });

const SPANISH = [
  ["/es", "/"],
  ["/es/abouts", "/about"],
  ["/es/contact", "/contact"],
  ["/es/blog", "/blog"],
  ["/es/podcasts", "/podcasts"],
  ["/es/services", "/physical-therapy"],
  ["/es/book-now", "/#book"],
];

export function legacyRedirects() {
  const index = JSON.parse(fs.readFileSync(path.join(here, "content", "blog", "index.json"), "utf8"));
  // Articles that lived at the site root move under /blog.
  const rootArticles = index
    .map((p) => new URL(p.sourceUrl).pathname)
    .filter((p) => p.split("/").length === 2)
    .map((p) => permanent(p, `/blog${p}`));

  return [
    permanent("/blogs", "/blog"),
    // The old site's own rename, then every /blogs/<slug> to /blog/<slug>.
    permanent("/blogs/smart-home-health-pt-visits-what-to-prepare", "/blog/smart-home-health-pt-visits-what-to-expect-and-how-to-prepare"),
    permanent("/blogs/:slug", "/blog/:slug"),
    ...rootArticles,
    permanent("/book-now", "/#book"),
    permanent("/services", "/physical-therapy"),
    ...SPANISH.map(([from, to]) => permanent(from, to)),
  ];
}
