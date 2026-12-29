import "./config/env.js";
import { app } from "./app.js";
import { connectDatabase, databaseConfigured } from "./config/database.js";
import mongoose from "mongoose";

const port = Number(process.env.PORT || 4000);
if (!Number.isInteger(port) || port < 1 || port > 65535) throw new Error("PORT must be a valid TCP port.");
if (databaseConfigured()) await connectDatabase();
const server = app.listen(port, () => console.log(JSON.stringify({ level: "info", event: "server_listening", port })));
let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(JSON.stringify({ level: "info", event: "server_shutdown", signal }));
  const forceExit = setTimeout(() => process.exit(1), 10000);
  forceExit.unref();
  server.close(async (error) => {
    try { if (databaseConfigured()) await mongoose.disconnect(); }
    finally { clearTimeout(forceExit); process.exit(error ? 1 : 0); }
  });
}
process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
