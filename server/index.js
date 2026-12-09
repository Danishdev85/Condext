import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";
import { profileRouter } from "./profile.js";
import { analysisRouter } from "./analysis.js";
import { securityRouter, issueCode, checkCode, codeRecentlyIssued } from "./security.js";
import { instagramAuthRouter } from "./instagramAuth.js";
import { sendCodeEmail } from "./mail.js";
import { plansRouter } from "./plans.js";
import { auth, JWT_SECRET } from "./auth.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

dotenv.config();
/* Never let one failed request kill the whole website */
process.on("unhandledRejection", (e) => console.error("Condext unhandled error:", e?.code || e?.message || e));
const app = express();
app.set("trust proxy", 1);
const allowedOrigins = (process.env.CLIENT_URL || "http://localhost:5173")
  .split(",").map((s) => s.trim()).filter(Boolean);
app.use(cors({
  origin(origin, cb) {
    if (!origin || allowedOrigins.includes(origin)) return cb(null, true);
    return cb(new Error("Origin not allowed by CORS"));
  },
}));
app.use(express.json());
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use("/uploads", express.static(path.join(__dirname, "uploads")));

/* Brute-force guard for auth routes: max 30 attempts per IP per 15 minutes */
const authHits = new Map();
app.use("/api/auth", (req, res, next) => {
  const now = Date.now();
  const hits = (authHits.get(req.ip) || []).filter((t) => now - t < 15 * 60 * 1000);
  if (hits.length >= 30) return res.status(429).json({ error: "Too many attempts. Wait a few minutes and try again." });
  hits.push(now);
  authHits.set(req.ip, hits);
  next();
});

/* Idempotent migrations for databases created before these columns existed. */
async function ensureColumns() {
  const adds = [
    ["users", "is_admin", "ALTER TABLE users ADD COLUMN is_admin TINYINT(1) NOT NULL DEFAULT 0"],
    ["auth_codes", "attempts", "ALTER TABLE auth_codes ADD COLUMN attempts INT NOT NULL DEFAULT 0"],
  ];
  for (const [table, col, ddl] of adds) {
    const [rows] = await pool.query(
      "SELECT 1 FROM information_schema.COLUMNS WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?",
      [table, col]);
    if (!rows.length) await pool.query(ddl);
  }
}
async function seedAdmin() {
  await ensureColumns();
  const [rows] = await pool.query("SELECT id, email FROM users LIMIT 1");
  if (rows.length === 0) {
    const username = process.env.ADMIN_USERNAME || "admin";
    const password = process.env.ADMIN_PASSWORD || "change-this-password";
    const email = process.env.ADMIN_EMAIL || null;
    const hash = await bcrypt.hash(password, 10);
    // Seeded owner is exempt from email verification.
    await pool.query("INSERT INTO users (username, email, password_hash, email_verified, is_admin) VALUES (?, ?, ?, 1, 1)", [username, email, hash]);
    console.log(`Condext: created the private account "${username}"`);
  } else {
    // The first/owner account stays exempt; backfill flags on older databases.
    await pool.query("UPDATE users SET is_admin = 1, email_verified = 1 WHERE id = ?", [rows[0].id]);
    if (!rows[0].email && process.env.ADMIN_EMAIL) {
      await pool.query("UPDATE users SET email = ? WHERE id = ?", [process.env.ADMIN_EMAIL, rows[0].id]);
    }
  }
}

app.get("/api/health", async (req, res) => {
  try {
    await pool.query("SELECT 1");
    res.json({ ok: true, app: "Condext", database: "connected" });
  } catch (e) {
    res.status(500).json({ ok: false, database: "not connected", detail: e.code || e.message });
  }
});

app.post("/api/auth/login", async (req, res) => {
  const { username, password } = req.body || {};
  if (!username || !password) return res.status(400).json({ error: "Username and password are required" });
  // Login works with the username OR the account email — both are the account's credentials
  const [rows] = await pool.query("SELECT * FROM users WHERE username = ? OR email = ?", [username, username]);
  if (rows.length === 0) return res.status(401).json({ error: "Wrong username or password" });
  const user = rows[0];
  if (!user.password_hash) return res.status(401).json({ error: "This account signs in with Instagram, use the Instagram button" });
  const ok = await bcrypt.compare(password, user.password_hash);
  if (!ok) return res.status(401).json({ error: "Wrong username or password" });
  if (user.email && !user.email_verified && !user.is_admin) {
    return res.status(403).json({
      error: "Please verify your email first. We sent a 6-digit code to your email when you signed up. Enter it below, or resend a fresh code.",
      code: "EMAIL_NOT_VERIFIED",
      email: user.email,
    });
  }
  const [profiles] = await pool.query(
    "SELECT setup_completed FROM business_profiles WHERE user_id = ? LIMIT 1", [user.id]);
  const setupCompleted = profiles.length > 0 && profiles[0].setup_completed === 1;
  const token = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: "30d" });
  res.json({ token, username: user.username, setupCompleted });
});

app.post("/api/auth/signup", async (req, res) => {
  const username = String(req.body?.username || "").trim();
  const email = String(req.body?.email || "").trim().toLowerCase();
  const password = String(req.body?.password || "");
  if (!/^[A-Za-z0-9._-]{3,30}$/.test(username))
    return res.status(400).json({ error: "Username must be 3-30 characters: letters, numbers, dot, dash or underscore" });
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return res.status(400).json({ error: "Enter a valid email address" });
  if (password.length < 8)
    return res.status(400).json({ error: "Password must be at least 8 characters" });
  const [byName] = await pool.query("SELECT id FROM users WHERE username = ?", [username]);
  if (byName.length) return res.status(400).json({ error: "That username is taken, try another" });
  const [byEmail] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
  if (byEmail.length) return res.status(400).json({ error: "An account with this email already exists, try logging in" });
  const hash = await bcrypt.hash(password, 10);
  const [r] = await pool.query("INSERT INTO users (username, email, password_hash) VALUES (?, ?, ?)", [username, email, hash]);
  // Proper signup: a verification code goes to the new email right away
  const code = await issueCode(r.insertId, "verify_email");
  const sent = await sendCodeEmail(email, code, "verify_email");
  res.json({ ok: true, devMode: sent.devMode, mailFailed: !!sent.failed, verificationRequired: true });
});

/* Verify a new account's email with the signup code (before first login) */
app.post("/api/auth/verify-email", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const [rows] = await pool.query("SELECT id, email_verified FROM users WHERE email = ?", [email]);
  if (rows.length === 0) return res.status(400).json({ error: "Wrong or expired code. Codes last 15 minutes." });
  if (rows[0].email_verified) return res.json({ ok: true, alreadyVerified: true });
  const ok = await checkCode(rows[0].id, "verify_email", req.body?.code);
  if (!ok) return res.status(400).json({ error: "Wrong or expired code. Codes last 15 minutes." });
  await pool.query("UPDATE users SET email_verified = 1 WHERE id = ?", [rows[0].id]);
  res.json({ ok: true });
});

/* Resend the signup verification code */
app.post("/api/auth/resend-code", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const [rows] = await pool.query("SELECT id, email_verified FROM users WHERE email = ?", [email]);
  if (rows.length && !rows[0].email_verified) {
    if (await codeRecentlyIssued(rows[0].id, "verify_email", 60)) {
      return res.status(429).json({ error: "A code was sent less than a minute ago. Check your inbox (and spam), then try resending." });
    }
    const code = await issueCode(rows[0].id, "verify_email");
    const sent = await sendCodeEmail(email, code, "verify_email");
    return res.json({ ok: true, devMode: sent.devMode, mailFailed: !!sent.failed });
  }
  res.json({ ok: true });
});

app.get("/api/auth/me", auth, async (req, res) => {
  const [users] = await pool.query("SELECT username, email, email_verified, ig_username FROM users WHERE id = ?", [req.user.id]);
  const [profiles] = await pool.query(
    "SELECT setup_completed FROM business_profiles WHERE user_id = ? LIMIT 1", [req.user.id]);
  const setupCompleted = profiles.length > 0 && profiles[0].setup_completed === 1;
  res.json({
    username: users[0]?.username || req.user.username,
    email: users[0]?.email || null,
    emailVerified: users[0]?.email_verified === 1,
    igUsername: users[0]?.ig_username || null,
    igConnected: !!users[0]?.ig_username,
    setupCompleted,
  });
});

app.use(profileRouter);
app.use(analysisRouter);
app.use(securityRouter);
app.use(instagramAuthRouter);
app.use(plansRouter);

/* Production single-service mode: serve the built client when it exists
   (client/dist from `npm run build`), so one Render/Railway service hosts all. */
const clientDist = path.join(__dirname, "..", "client", "dist");
if (fs.existsSync(path.join(clientDist, "index.html"))) {
  app.use(express.static(clientDist));
  app.get("*", (req, res, next) => {
    if (req.path.startsWith("/api/") || req.path.startsWith("/uploads/")) return next();
    res.sendFile(path.join(clientDist, "index.html"));
  });
  console.log("Condext: serving built client from client/dist");
}

const PORT = Number(process.env.PORT || 4000);
app.listen(PORT, async () => {
  console.log(`Condext server listening on port ${PORT}`);
  try {
    await seedAdmin();
  } catch (e) {
    console.log("Database not ready yet:", e.code || e.message);
  }
});
