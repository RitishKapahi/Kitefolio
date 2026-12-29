import mongoose from "mongoose";

let connectionPromise;
mongoose.connection.on("disconnected", () => { connectionPromise = undefined; });

export function databaseConfigured() {
  return Boolean(process.env.MONGODB_URI);
}

export async function connectDatabase() {
  if (!databaseConfigured()) return false;
  if (mongoose.connection.readyState === 1) return true;
  if (!connectionPromise) {
    connectionPromise = mongoose.connect(process.env.MONGODB_URI, { serverSelectionTimeoutMS: 5000, maxPoolSize: 20 })
      .then(() => true)
      .catch((error) => { connectionPromise = undefined; throw error; });
  }
  return connectionPromise;
}
