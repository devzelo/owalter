/*
 * Read-only health check of a database: document counts per collection and
 * any missing indexes. Used for the restore test (docs/runbooks/database.md)
 * and after a release.
 *
 *   MONGODB_URI=... NODE_ENV=production (and the API's other settings) \
 *     npm run db:check -w @owalter/api
 *
 * Changes nothing. Prints collection names and counts only, never data.
 * Exits 1 if an index is missing.
 */
import mongoose from "mongoose";
import { connectDb, disconnectDb, missingIndexes } from "@owalter/db";
import { loadEnv } from "../env.js";

const env = loadEnv();
if (!env.MONGODB_URI) {
  console.error("Set MONGODB_URI. (The dev API's in-memory database is rebuilt on every start.)");
  process.exit(1);
}

await connectDb(env.MONGODB_URI, { production: true });
try {
  for (const model of Object.values(mongoose.models).sort((a, b) => a.collection.collectionName.localeCompare(b.collection.collectionName))) {
    console.log(`[check] ${model.collection.collectionName}: ${await model.countDocuments()} document(s)`);
  }
  const missing = await missingIndexes();
  if (missing.length > 0) {
    console.error(`[check] ${missing.length} index(es) missing:\n  ${missing.join("\n  ")}`);
    process.exitCode = 1;
  } else {
    console.log("[check] all indexes present");
  }
} finally {
  await disconnectDb();
}
