import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import mongoose from "mongoose";
import { Appointment, AuditLog, UNVERIFIED_SIGNUP_DAYS, User, connectDb, disconnectDb, missingIndexes } from "@owalter/db";
import { MIGRATIONS } from "../src/db/migrations.js";
import { runMigrations, type Migration } from "../src/db/migrate.js";
import { startMemoryDb } from "../src/dev/memory-db.js";

let memory: Awaited<ReturnType<typeof startMemoryDb>>;
const quiet = () => undefined;
const db = () => mongoose.connection.db!;
const indexNames = async (collection: string) =>
  (await db().collection(collection).indexes()).map((i) => i.name);

beforeAll(async () => {
  memory = await startMemoryDb("test-database");
  // As in production: no automatic index builds.
  await connectDb(memory.uri("owalter-test-db"), { production: true });
});

afterAll(async () => {
  await disconnectDb();
  await memory?.stop();
});

beforeEach(async () => {
  await db().dropDatabase();
});

describe("connection", () => {
  it("keeps a small pool, so new instances can't swamp the cluster", () => {
    expect(mongoose.connection.getClient().options.maxPoolSize).toBe(10);
  });
});

describe("release step", () => {
  it("won't let the API start on a database without its indexes", async () => {
    const missing = await missingIndexes();
    expect(missing.some((m) => m.startsWith("appointments:") && m.includes("slotKeys"))).toBe(true);
    expect(missing.some((m) => m.startsWith("users:") && m.includes("email"))).toBe(true);
  });

  it("builds every index, applies each migration once, and records it", async () => {
    expect(await runMigrations(MIGRATIONS, quiet)).toEqual(MIGRATIONS.map((m) => m.id));
    expect(await missingIndexes()).toEqual([]);
    expect(await runMigrations(MIGRATIONS, quiet)).toEqual([]);
    expect(await db().collection("migrations").countDocuments({ appliedAt: { $exists: true } })).toBe(MIGRATIONS.length);
  });

  it("drops the single-field indexes the compound ones replaced", async () => {
    await db().collection("appointments").createIndex({ patientId: 1 });
    await db().collection("users").createIndex({ status: 1 });
    await db().collection("audit_logs").createIndex({ action: 1 });
    await runMigrations(MIGRATIONS, quiet);
    expect(await indexNames("appointments")).not.toContain("patientId_1");
    expect(await indexNames("appointments")).toContain("patientId_1_startsAt_1__id_1");
    expect(await indexNames("users")).not.toContain("status_1");
    expect(await indexNames("audit_logs")).not.toContain("action_1");
  });

  it("stops, and leaves the API's indexes unbuilt, when a migration fails", async () => {
    const broken: Migration = { id: "test-broken", description: "fails", up: async () => { throw new Error("boom"); } };
    await expect(runMigrations([broken], quiet)).rejects.toThrow("boom");
    expect(await db().collection("migrations").countDocuments({ _id: "test-broken" as never })).toBe(0);
    // The lock is released, so the fixed release can run.
    expect(await runMigrations(MIGRATIONS, quiet)).toHaveLength(MIGRATIONS.length);
  });

  it("refuses to run alongside another release", async () => {
    await db().collection("migrations").insertOne({ _id: "lock" as never, lockedUntil: new Date(Date.now() + 60_000) });
    await expect(runMigrations(MIGRATIONS, quiet)).rejects.toThrow(/holds the lock/);
  });

  it("fails loudly when an index can't be built, instead of starting without it", async () => {
    // Two live appointments in the same cell: the double-booking index can't be built.
    const row = { patientId: new mongoose.Types.ObjectId(), therapistId: new mongoose.Types.ObjectId(), slotKeys: [1], active: true };
    await db().collection("appointments").insertMany([{ ...row }, { ...row, patientId: new mongoose.Types.ObjectId() }]);
    await expect(runMigrations(MIGRATIONS, quiet)).rejects.toThrow();
  });
});

describe("data lifecycle", () => {
  it(`deletes sign-ups left unconfirmed for ${UNVERIFIED_SIGNUP_DAYS} days, and nothing else`, async () => {
    await runMigrations(MIGRATIONS, quiet);
    const ttl = (await db().collection("users").indexes()).find((i) => i.key.unverifiedSince === 1);
    expect(ttl?.expireAfterSeconds).toBe(UNVERIFIED_SIGNUP_DAYS * 86_400);
    // Only documents carrying the field can expire: confirmed accounts never do.
    expect(await User.countDocuments({ unverifiedSince: { $exists: true } })).toBe(0);
  });

  it("keeps the audit log 400 days, with indexes for the questions a review asks", async () => {
    await runMigrations(MIGRATIONS, quiet);
    const names = await indexNames("audit_logs");
    expect(names).toEqual(expect.arrayContaining(["actorId_1_at_-1", "targetType_1_targetId_1_at_-1", "action_1_at_-1"]));
    const ttl = (await AuditLog.collection.indexes()).find((i) => i.key.at === 1);
    expect(ttl?.expireAfterSeconds).toBe(400 * 86_400);
  });

  it("guards each patient's calendar as well as each therapist's", async () => {
    await runMigrations(MIGRATIONS, quiet);
    const unique = (await Appointment.collection.indexes()).filter((i) => i.unique && i.key.slotKeys === 1);
    expect(unique.map((i) => Object.keys(i.key)[0]).sort()).toEqual(["patientId", "therapistId"]);
  });
});
