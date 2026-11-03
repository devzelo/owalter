/*
 * Release step, run before each deploy of the API:
 *
 *   MONGODB_URI=... NODE_ENV=production (and the API's other settings) \
 *     npm run db:migrate -w @owalter/api
 *
 * Applies pending migrations, then builds every index the models declare.
 * Exits 1 if anything fails, so the deploy stops and the running API is left
 * as it was. With MONGODB_MIGRATE_URI set, it connects as that database user
 * (the one allowed to build indexes) instead of the API's.
 *
 * Prints migration ids and counts only, never data.
 */
import { connectDb, disconnectDb } from "@owalter/db";
import { MIGRATIONS } from "../db/migrations.js";
import { runMigrations } from "../db/migrate.js";
import { loadEnv } from "../env.js";
import { createSecretBox } from "../lib/secret-box.js";

const env = loadEnv();
const uri = env.MONGODB_MIGRATE_URI ?? env.MONGODB_URI;
if (!uri) {
  console.error("Set MONGODB_URI (or MONGODB_MIGRATE_URI). The dev API's in-memory database builds its own indexes.");
  process.exit(1);
}

await connectDb(uri, { production: env.NODE_ENV === "production" });
try {
  await runMigrations(MIGRATIONS, { dataBox: createSecretBox(env.DATA_ENCRYPTION_KEY) });
} catch (err) {
  // A database error's message can quote the offending value (a duplicate
  // email, say), so only its type and code are printed. Permission errors
  // (13 Unauthorized, Atlas's 8000) name only an action and a collection, and
  // say exactly what to fix, so they're shown. Our own errors carry index
  // names and instructions only.
  const { name, code, codeName, message } = err as { name: string; code?: number; codeName?: string; message: string };
  const safe = code === undefined || code === 13 || code === 8000;
  console.error(`[migrate] failed: ${safe ? message : `${name} ${codeName ?? ""} (code ${code})`}`);
  process.exitCode = 1;
} finally {
  await disconnectDb();
}
