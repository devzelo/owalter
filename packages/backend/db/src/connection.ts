import mongoose from "mongoose";

export type ConnectOptions = {
  /**
   * Production: indexes are built by the release step (`npm run db:migrate`),
   * where a failure stops the deploy, never quietly in the background.
   */
  production?: boolean;
};

/**
 * Opens the single Mongoose connection: the platform's own cluster in
 * production, a synthetic-data database everywhere else (BAA §9.1).
 */
export async function connectDb(uri: string, { production = false }: ConnectOptions = {}) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, {
    serverSelectionTimeoutMS: 10_000,
    // An Atlas M10 node accepts about 15 new connections a second. Each API
    // instance keeps a small pool, and Cloud Run caps the instances (§8), so a
    // burst of new instances can't exhaust the cluster.
    maxPoolSize: 10,
    maxIdleTimeMS: 60_000,
    // In production the API's database user may only read and write data:
    // collections and indexes are made by the release step's user.
    autoIndex: !production,
    autoCreate: !production,
  });
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

export function isDbReady() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}

/**
 * Indexes the models declare that the database doesn't have, as
 * "collection: index" names. The double-booking guards, unique emails and
 * expiry rules all live in indexes, so the API refuses to start without them.
 */
export async function missingIndexes() {
  const missing: string[] = [];
  for (const model of Object.values(mongoose.models)) {
    const { toCreate } = await model.diffIndexes();
    for (const index of toCreate) {
      missing.push(`${model.collection.collectionName}: ${JSON.stringify(index)}`);
    }
  }
  return missing;
}
