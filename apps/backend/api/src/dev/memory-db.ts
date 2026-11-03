import { mkdir, rm } from "node:fs/promises";
import path from "node:path";

/**
 * In-memory MongoDB for development and tests — synthetic data only.
 *
 * mongodb-memory-server's default is a fresh temp folder per start, and a
 * process killed mid-run (every `tsx watch` restart) never deletes it: with
 * ~300 MB of pre-allocated journal each, that filled a disk. So:
 *  - each use gets one fixed, named folder under `.data/`, wiped on start —
 *    restarts reuse the same space instead of adding to it;
 *  - journal pre-allocation is off and files are capped (≈10 MB, not 300 MB);
 *  - the WiredTiger cache is capped at 256 MB of RAM.
 *
 * It runs as a one-member replica set, like Atlas, so multi-document
 * transactions (account deletion) work here too.
 */
export async function startMemoryDb(name: string) {
  const { MongoMemoryReplSet } = await import("mongodb-memory-server");
  const dbPath = path.resolve(process.cwd(), ".data", name);
  await rm(dbPath, { recursive: true, force: true });
  await mkdir(dbPath, { recursive: true });

  const server = await MongoMemoryReplSet.create({
    replSet: { count: 1, storageEngine: "wiredTiger" },
    instanceOpts: [
      {
        dbPath,
        args: [
          "--wiredTigerCacheSizeGB",
          "0.25",
          "--wiredTigerEngineConfigString",
          "log=(file_max=10MB,prealloc=false)",
        ],
      },
    ],
  });

  return {
    uri: (dbName: string) => server.getUri(dbName),
    async stop() {
      await server.stop({ doCleanup: true, force: true });
      await rm(dbPath, { recursive: true, force: true }).catch(() => {});
    },
  };
}
