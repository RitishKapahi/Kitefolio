import { Router } from "express";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import rateLimit from "express-rate-limit";
import { databaseConfigured, connectDatabase } from "../config/database.js";
import { User } from "../models/User.js";

export const authRouter = Router();
const registrationLimit = rateLimit({ windowMs: 60 * 60 * 1000, limit: 5, standardHeaders: "draft-7", legacyHeaders: false });
const loginLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 10, standardHeaders: "draft-7", legacyHeaders: false });
const COOKIE_NAME = "kitefolio_token";
const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DUMMY_PASSWORD_HASH = bcrypt.hashSync("kitefolio-invalid-account-password", 12);

function authReady() { return databaseConfigured() && typeof process.env.JWT_SECRET === "string" && process.env.JWT_SECRET.length >= 32; }
function cookieOptions() { return { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", maxAge: 15 * 60 * 1000, path: "/" }; }
function issueToken(user) { return jwt.sign({ sub: user._id.toString(), sv: user.sessionVersion || 0 }, process.env.JWT_SECRET, { algorithm: "HS256", expiresIn: "15m", issuer: "kitefolio", audience: "kitefolio-app" }); }
function publicUser(user) { return { id: user._id.toString(), name: user.name, email: user.email }; }
function unavailable(res) { return res.status(503).json({ error: "Account persistence is not configured." }); }

authRouter.post("/register", registrationLimit, async (req, res, next) => {
  try {
    const name = typeof req.body?.name === "string" ? req.body.name.trim() : "";
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (name.length < 2 || name.length > 80 || email.length > 254 || !EMAIL_PATTERN.test(email) || password.length < 8 || Buffer.byteLength(password, "utf8") > 72) return res.status(400).json({ error: "Enter a valid name, email, and password of at least 8 characters and at most 72 bytes." });
    if (!authReady()) return unavailable(res);
    await connectDatabase();
    const passwordHash = await bcrypt.hash(password, 12);
    if (!await User.exists({ email })) {
      try { await User.create({ name, email, passwordHash }); }
      catch (error) { if (error?.code !== 11000) throw error; }
    }
    return res.status(202).json({ data: { registrationReceived: true, message: "If this address can be registered, you can now sign in." } });
  } catch (error) {
    return next(error);
  }
});

authRouter.post("/login", loginLimit, async (req, res, next) => {
  try {
    const email = typeof req.body?.email === "string" ? req.body.email.trim().toLowerCase() : "";
    const password = typeof req.body?.password === "string" ? req.body.password : "";
    if (email.length > 254 || !EMAIL_PATTERN.test(email) || password.length === 0 || Buffer.byteLength(password, "utf8") > 72) return res.status(400).json({ error: "Enter a valid email and password." });
    if (!authReady()) return unavailable(res);
    await connectDatabase();
    const user = await User.findOne({ email }).select("+passwordHash");
    const valid = await bcrypt.compare(password, user?.passwordHash || DUMMY_PASSWORD_HASH) && Boolean(user);
    if (!valid) return res.status(401).json({ error: "Email or password is incorrect." });
    res.cookie(COOKIE_NAME, issueToken(user), cookieOptions());
    return res.json({ data: publicUser(user) });
  } catch (error) { return next(error); }
});

authRouter.post("/logout", async (req, res, next) => {
  if (!req.is("application/json")) return res.status(415).json({ error: "JSON required." });
  try {
    const token = req.cookies?.[COOKIE_NAME];
    if (token && authReady()) {
      try {
        const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"], issuer: "kitefolio", audience: "kitefolio-app" });
        await connectDatabase();
        await User.updateOne({ _id: payload.sub, $or: [{ sessionVersion: payload.sv }, { sessionVersion: { $exists: false } }] }, { $inc: { sessionVersion: 1 } });
      } catch (error) {
        if (!new Set(["JsonWebTokenError", "TokenExpiredError"]).has(error?.name)) throw error;
      }
    }
    const { maxAge, ...options } = cookieOptions();
    return res.clearCookie(COOKIE_NAME, options).json({ data: { loggedOut: true } });
  } catch (error) { return next(error); }
});

authRouter.get("/me", async (req, res, next) => {
  try {
    if (!authReady()) return res.json({ data: { authenticated: false, persistence: "unavailable" } });
    const token = req.cookies?.[COOKIE_NAME];
    if (!token) return res.json({ data: { authenticated: false } });
    const payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ["HS256"], issuer: "kitefolio", audience: "kitefolio-app" });
    await connectDatabase();
    const user = await User.findById(payload.sub);
    if (!user || (user.sessionVersion || 0) !== (payload.sv || 0)) return res.json({ data: { authenticated: false } });
    return res.json({ data: { authenticated: true, user: publicUser(user) } });
  } catch (error) {
    if (error.name === "JsonWebTokenError" || error.name === "TokenExpiredError") return res.json({ data: { authenticated: false } });
    return next(error);
  }
});
