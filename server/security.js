import express from "express";
import bcrypt from "bcryptjs";
import { pool } from "./db.js";
import { auth } from "./auth.js";
import { sendCodeEmail } from "./mail.js";

export const securityRouter = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function issueCode(userId, purpose) {
  const code = String(Math.floor(100000 + Math.random() * 900000));
  const hash = await bcrypt.hash(code, 10);
  await pool.query("UPDATE auth_codes SET used = 1 WHERE user_id = ? AND purpose = ? AND used = 0", [userId, purpose]);
  await pool.query(
    "INSERT INTO auth_codes (user_id, purpose, code_hash, expires_at) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 15 MINUTE))",
    [userId, purpose, hash]);
  return code;
}

export const CODE_MAX_ATTEMPTS = 5;
export async function checkCode(userId, purpose, code) {
  const [rows] = await pool.query(
    `SELECT * FROM auth_codes WHERE user_id = ? AND purpose = ? AND used = 0 AND expires_at > NOW()
     ORDER BY id DESC LIMIT 1`, [userId, purpose]);
  if (rows.length === 0) return false;
  if ((rows[0].attempts || 0) >= CODE_MAX_ATTEMPTS) {
    await pool.query("UPDATE auth_codes SET used = 1 WHERE id = ?", [rows[0].id]);
    return false;
  }
  const ok = await bcrypt.compare(String(code || "").trim(), rows[0].code_hash);
  if (ok) await pool.query("UPDATE auth_codes SET used = 1 WHERE id = ?", [rows[0].id]);
  else {
    const attempts = (rows[0].attempts || 0) + 1;
    await pool.query("UPDATE auth_codes SET attempts = ?, used = ? WHERE id = ?",
      [attempts, attempts >= CODE_MAX_ATTEMPTS ? 1 : 0, rows[0].id]);
  }
  return ok;
}
/* Resend guard: a fresh code at most once per 60 seconds per account+purpose. */
export async function codeRecentlyIssued(userId, purpose, seconds = 60) {
  const [rows] = await pool.query(
    `SELECT id FROM auth_codes WHERE user_id = ? AND purpose = ?
     AND created_at > DATE_SUB(NOW(), INTERVAL ? SECOND) ORDER BY id DESC LIMIT 1`,
    [userId, purpose, seconds]);
  return rows.length > 0;
}

/* Set / change the account email and send a verification code */
securityRouter.post("/api/account/email", auth, async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return res.status(400).json({ error: "Enter a valid email address" });
  const [dupe] = await pool.query("SELECT id FROM users WHERE email = ? AND id <> ?", [email, req.user.id]);
  if (dupe.length) return res.status(400).json({ error: "That email is already used by another account" });
  await pool.query("UPDATE users SET email = ?, email_verified = 0 WHERE id = ?", [email, req.user.id]);
  const code = await issueCode(req.user.id, "verify_email");
  const sent = await sendCodeEmail(email, code, "verify_email");
  res.json({ ok: true, email, devMode: sent.devMode });
});

/* Verify the email with the 6-digit code */
securityRouter.post("/api/account/email/verify", auth, async (req, res) => {
  const ok = await checkCode(req.user.id, "verify_email", req.body?.code);
  if (!ok) return res.status(400).json({ error: "Wrong or expired code. Codes last 15 minutes." });
  await pool.query("UPDATE users SET email_verified = 1 WHERE id = ?", [req.user.id]);
  res.json({ ok: true });
});

/* Forgot password: email a reset code (same reply either way, no account guessing) */
securityRouter.post("/api/auth/forgot", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  if (EMAIL_RE.test(email)) {
    const [rows] = await pool.query("SELECT id, email_verified FROM users WHERE email = ?", [email]);
    if (rows.length && rows[0].email_verified) {
      const code = await issueCode(rows[0].id, "reset_password");
      await sendCodeEmail(email, code, "reset_password");
    }
  }
  res.json({ ok: true, message: "If that email is on a verified Condext account, a reset code is on its way." });
});

/* Reset the password with the emailed code */
securityRouter.post("/api/auth/reset", async (req, res) => {
  const email = String(req.body?.email || "").trim().toLowerCase();
  const newPassword = String(req.body?.newPassword || "");
  if (newPassword.length < 8) return res.status(400).json({ error: "Password must be at least 8 characters" });
  const [rows] = await pool.query("SELECT id FROM users WHERE email = ?", [email]);
  if (rows.length === 0) return res.status(400).json({ error: "Wrong or expired code. Codes last 15 minutes." });
  const ok = await checkCode(rows[0].id, "reset_password", req.body?.code);
  if (!ok) return res.status(400).json({ error: "Wrong or expired code. Codes last 15 minutes." });
  const hash = await bcrypt.hash(newPassword, 10);
  await pool.query("UPDATE users SET password_hash = ? WHERE id = ?", [hash, rows[0].id]);
  res.json({ ok: true });
});
