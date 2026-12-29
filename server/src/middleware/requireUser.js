import jwt from "jsonwebtoken";
import { connectDatabase } from "../config/database.js";
import { User } from "../models/User.js";

export async function requireUser(req, res, next) {
  try {
    const token = req.cookies?.kitefolio_token;
    if (!token || !process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) return res.status(401).json({ error: "Sign in to access your saved portfolio." });
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"] });
    if (typeof payload.sub !== "string") return res.status(401).json({ error: "Sign in to access your saved portfolio." });
    await connectDatabase();
    const user = await User.findById(payload.sub).select("_id sessionVersion").lean();
    if (!user || (user.sessionVersion || 0) !== (payload.sv || 0)) return res.status(401).json({ error: "Sign in to access your saved portfolio." });
    req.userId = user._id;
    return next();
  } catch (error) {
    if (error?.name === "JsonWebTokenError" || error?.name === "TokenExpiredError") return res.status(401).json({ error: "Sign in to access your saved portfolio." });
    return next(error);
  }
}
