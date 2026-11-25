import { serve } from "@hono/node-server";
import { connectDb, disconnectDb, missingIndexes } from "@owalter/db";
import { createApp } from "./app.js";
import { loadEnv } from "./env.js";
import { backgroundSettled } from "./lib/background.js";

const env = loadEnv();

let stopMemoryDb: (() => Promise<unknown>) | undefined;

if (env.MONGODB_URI) {
  const production = env.NODE_ENV === "production";
  await connectDb(env.MONGODB_URI, { production });
  // The double-booking guards, unique emails and expiry rules are indexes.
  // Without them the API would run unsafely, so in production it doesn't
  // start: run `npm run db:migrate` (the release step) first. Elsewhere
  // Mongoose builds them itself, in the background.
  const missing = production ? await missingIndexes() : [];
  if (missing.length > 0) {
    console.error(`[api] refusing to start: ${missing.length} index(es) missing. Run npm run db:migrate.\n  ${missing.join("\n  ")}`);
    await disconnectDb();
    process.exit(1);
  }
  // Says which database, never where it is or who connects.
  console.log(`[api] using the database in MONGODB_URI (${env.NODE_ENV})`);
} else {
  // Development without a database: an in-memory MongoDB seeded with
  // synthetic accounts. loadEnv() already forbids this in production.
  const { startMemoryDb } = await import("./dev/memory-db.js");
  const { seedDevData, SYNTHETIC_ACCOUNTS } = await import("./dev/seed.js");
  const { DEV_ADMIN, seedDevAdmin } = await import("./admin/dev-seed.js");
  const { createSecretBox } = await import("./lib/secret-box.js");
  const memory = await startMemoryDb("dev");
  stopMemoryDb = () => memory.stop();
  await connectDb(memory.uri("owalter"));
  await seedDevData(createSecretBox(env.DATA_ENCRYPTION_KEY));
  await seedDevAdmin(createSecretBox(env.MFA_ENCRYPTION_KEY));
  console.log("[api] in-memory MongoDB with synthetic data — sign in with:");
  for (const a of Object.values(SYNTHETIC_ACCOUNTS)) console.log(`        ${a.email} / ${a.password}`);
  console.log(`        admin portal: ${DEV_ADMIN.email} / ${DEV_ADMIN.password}`);
  console.log(`        admin authenticator secret: ${DEV_ADMIN.totpSecret}`);
  console.log("        (or print the current code: npm run dev:totp -w @owalter/api)");
}

const app = createApp(env);
const server = serve({ fetch: app.fetch, port: env.PORT }, (info) => {
  console.log(`[api] listening on http://localhost:${info.port} (${env.NODE_ENV})`);
  if (env.NODE_ENV === "production" && env.MAIL_TRANSPORT === "smtp") {
    console.warn("[api] mail goes through SMTP: a preview with synthetic data only. Real patients' mail must go through SES (BAA).");
  }
  if (env.NODE_ENV === "production" && env.MAIL_TRANSPORT === "console") {
    console.warn("[api] PREVIEW_NO_EMAIL: no email is sent; codes and notices only appear in this log. A preview with synthetic data only.");
  }
});

/**
 * Stop taking requests, let the ones in flight and their background work
 * finish (so a state change and its audit row land together), then close the
 * database. Cloud Run allows about 10 seconds after SIGTERM.
 */
let stopping = false;
async function shutdown() {
  if (stopping) return;
  stopping = true;
  const drained = new Promise<void>((resolve) => server.close(() => resolve())).then(backgroundSettled);
  const deadline = new Promise<void>((resolve) => setTimeout(resolve, 8_000).unref());
  await Promise.race([drained, deadline]);
  await disconnectDb();
  await stopMemoryDb?.();
  process.exit(0);
}
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
