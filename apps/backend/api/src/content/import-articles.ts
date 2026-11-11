import fs from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { articleInputSchema, readingMinutesOf } from "@owalter/contracts";
import { Article } from "@owalter/db";

/** The 43 articles migrated from the old site (plan §5.3), as the web app holds them. */
export const MIGRATED_ARTICLES_DIR = fileURLToPath(new URL("../../../../frontend/web/content/blog/", import.meta.url));

/**
 * Copies the migrated articles into the database, published on their
 * original dates. Safe to run again: an article whose web address is already
 * there is left alone, so nothing an admin has edited is overwritten. Each
 * file is checked against the same contract the admin portal saves with.
 */
export async function importArticles(dir = MIGRATED_ARTICLES_DIR) {
  const files = fs.readdirSync(dir).filter((f) => f.endsWith(".json") && f !== "index.json");
  // The old site's order, newest first: articles sharing a day keep it.
  const order = new Map(
    (JSON.parse(fs.readFileSync(path.join(dir, "index.json"), "utf8")) as { slug: string }[]).map((a, i) => [a.slug, i]),
  );
  let added = 0;
  let skipped = 0;
  const invalid: string[] = [];
  for (const file of files) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, file), "utf8")) as Record<string, unknown>;
    const parsed = articleInputSchema.safeParse({ ...raw, image: raw.image ?? null, subtitle: raw.subtitle ?? null });
    if (!parsed.success) {
      invalid.push(file);
      continue;
    }
    if (await Article.exists({ slug: parsed.data.slug })) {
      skipped += 1;
      continue;
    }
    // Noon UTC on the original day, a minute earlier for each article after
    // it in the old site's list: the same date in every US time zone, and
    // same-day articles stay in their order.
    const publishAt = new Date(Date.parse(`${String(raw.isoDate)}T12:00:00Z`) - (order.get(parsed.data.slug) ?? 0) * 60_000);
    await Article.create({
      ...parsed.data,
      readingMinutes: readingMinutesOf(parsed.data.body),
      publishAt: Number.isNaN(publishAt.getTime()) ? new Date() : publishAt,
      sourceUrl: typeof raw.sourceUrl === "string" ? raw.sourceUrl : null,
    });
    added += 1;
  }
  return { added, skipped, invalid };
}
