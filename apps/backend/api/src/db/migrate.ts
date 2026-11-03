import mongoose from "mongoose";
import { missingIndexes } from "@owalter/db";
import type { SecretBox } from "../lib/secret-box.js";

type Db = mongoose.mongo.Db;

/**
 * A one-off change to stored data or indexes that the models alone can't make:
 * dropping an index, changing a TTL (`collMod`), rewriting old documents.
 * Mongoose defaults don't reach documents read with `.lean()`, so data that
 * must change shape is changed here. Each runs once, in order, recorded in the
 * `migrations` collection. Never edit one that has shipped; add a new one.
 */
export type Migration = {
  id: string;
  description: string;
  up: (db: Db, ctx: MigrationContext) => Promise<void>;
};

/** What migrations may need besides the database: the keys data is sealed with. */
export type MigrationContext = { dataBox: SecretBox };

type MigrationRow = { _id: string; appliedAt?: Date; lockedUntil?: Date };

const LOCK_MINUTES = 15;

/** Drops an index by name, if it's there. */
export async function dropIndexIfPresent(db: Db, collection: string, name: string) {
  try {
    await db.collection(collection).dropIndex(name);
  } catch (err) {
    const codeName = (err as { codeName?: string }).codeName;
    if (codeName !== "IndexNotFound" && codeName !== "NamespaceNotFound") throw err;
  }
}

/**
 * The release step: applies pending migrations, then builds every index the
 * models declare and checks none is missing. Throws on any failure, so the
 * deploy stops before the new API starts. Returns the migrations applied.
 */
export async function runMigrations(
  migrations: Migration[],
  ctx: MigrationContext,
  log: (line: string) => void = console.log,
) {
  const db = mongoose.connection.db;
  if (!db) throw new Error("Not connected to the database");
  const rows = db.collection<MigrationRow>("migrations");

  // One run at a time: a second deploy waits for the first to finish (or for
  // its lock to lapse, if it crashed).
  const now = new Date();
  try {
    await rows.updateOne(
      { _id: "lock", $or: [{ lockedUntil: { $lt: now } }, { lockedUntil: { $exists: false } }] },
      { $set: { lockedUntil: new Date(now.getTime() + LOCK_MINUTES * 60_000) } },
      { upsert: true },
    );
  } catch (err) {
    if ((err as { code?: number }).code === 11000) {
      throw new Error("Another migration run holds the lock. Wait for it to finish, then run this again.");
    }
    throw err;
  }

  try {
    const applied = new Set((await rows.find({ appliedAt: { $exists: true } }).toArray()).map((r) => r._id));
    const ran: string[] = [];
    for (const migration of migrations) {
      if (applied.has(migration.id)) continue;
      log(`[migrate] ${migration.id}: ${migration.description}`);
      await migration.up(db, ctx);
      await rows.insertOne({ _id: migration.id, appliedAt: new Date() });
      ran.push(migration.id);
    }

    // Builds what's missing and fails loudly on a conflict (say, duplicates
    // under a new unique index, or a changed TTL that needs a collMod
    // migration), instead of the API carrying on without the index.
    for (const model of Object.values(mongoose.models)) await model.createIndexes();
    const missing = await missingIndexes();
    if (missing.length > 0) throw new Error(`Indexes still missing: ${missing.join("; ")}`);

    log(`[migrate] done: ${ran.length} migration(s) applied, all indexes present`);
    return ran;
  } finally {
    await rows.deleteOne({ _id: "lock" });
  }
}
