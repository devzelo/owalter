import mongoose from "mongoose";

/**
 * Opens the single Mongoose connection: the platform's own cluster in
 * production, a synthetic-data database everywhere else (BAA §9.1).
 */
export async function connectDb(uri: string) {
  mongoose.set("strictQuery", true);
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 10_000 });
  return mongoose.connection;
}

export async function disconnectDb() {
  await mongoose.disconnect();
}

export function isDbReady() {
  return mongoose.connection.readyState === mongoose.ConnectionStates.connected;
}
