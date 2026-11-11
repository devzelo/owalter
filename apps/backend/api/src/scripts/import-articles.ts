/*
 * One-off, before the public site reads its content from the API (plan §7.3):
 *
 *   MONGODB_URI=... NODE_ENV=production (and the API's other settings) \
 *     npm run content:import -w @owalter/api
 *
 * Copies the 43 articles migrated from the old site into the database,
 * published on their original dates, and fills the reviews, the home page's
 * questions, the podcast episodes and the video series where each is empty.
 * Safe to run again: articles already there, and collections that already
 * have anything, are left alone, so nothing edited in the admin portal is
 * overwritten. Prints counts and file names only.
 */
import { connectDb, disconnectDb } from "@owalter/db";
import { importArticles } from "../content/import-articles.js";
import { importSiteContent } from "../content/import-site-content.js";
import { loadEnv } from "../env.js";

const env = loadEnv();
if (!env.MONGODB_URI) {
  console.error("Set MONGODB_URI. The dev API's in-memory database imports the content itself.");
  process.exit(1);
}

await connectDb(env.MONGODB_URI, { production: env.NODE_ENV === "production" });
try {
  const { added, skipped, invalid } = await importArticles();
  console.log(`[content] ${added} articles added, ${skipped} already there`);
  if (invalid.length) {
    console.error(`[content] ${invalid.length} files didn't pass the article checks: ${invalid.join(", ")}`);
    process.exitCode = 1;
  }
  for (const [list, r] of Object.entries(await importSiteContent())) {
    console.log(r.skipped ? `[content] ${list}: already has items, left alone` : `[content] ${list}: ${r.added} added`);
    if (r.invalid) {
      console.error(`[content] ${list}: ${r.invalid} items didn't pass the checks`);
      process.exitCode = 1;
    }
  }
} finally {
  await disconnectDb();
}
