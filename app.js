import "./server/src/config/env.js";
import { app } from "./server/src/app.js";

// Vercel serves this exported Express app as a single Node.js Function.
export default app;
