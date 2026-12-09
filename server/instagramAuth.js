import express from "express";
import crypto from "crypto";
import jwt from "jsonwebtoken";
import { pool } from "./db.js";
import { JWT_SECRET } from "./auth.js";

/* Login with Instagram — official OAuth via the Instagram API (Meta).
   Needs a free Meta developer app: IG_APP_ID + IG_APP_SECRET in server/.env.
   Scopes: basic profile + media insights, so sync can read official data
   (including views/reach that public pages never show). Read-only. */

export const instagramAuthRouter = express.Router();

const appId = () => process.env.IG_APP_ID || "";
const appSecret = () => process.env.IG_APP_SECRET || "";
const clientUrl = () => (process.env.CLIENT_URL || "http://localhost:5173").split(",")[0].trim();
const redirectUri = () =>
  process.env.IG_REDIRECT_URI || `${clientUrl()}/api/auth/instagram/callback`;
export const igConfigured = () => !!(appId() && appSecret());

const SCOPES = "instagram_business_basic,instagram_business_manage_insights";
const pendingStates = new Map(); // state -> timestamp (10 min life)

instagramAuthRouter.get("/api/auth/instagram/status", (req, res) => {
  res.json({ configured: igConfigured() });
});

instagramAuthRouter.get("/api/auth/instagram", (req, res) => {
  if (!igConfigured()) return res.redirect(`${clientUrl()}/login?ig=not_configured`);
  const state = crypto.randomBytes(16).toString("hex");
  pendingStates.set(state, Date.now());
  const url =
    `https://www.instagram.com/oauth/authorize?client_id=${encodeURIComponent(appId())}` +
    `&redirect_uri=${encodeURIComponent(redirectUri())}&response_type=code` +
    `&scope=${encodeURIComponent(SCOPES)}&state=${state}`;
  res.redirect(url);
});

async function fetchJSON(url, options) {
  const r = await fetch(url, { ...options, signal: AbortSignal.timeout(30000) });
  const data = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(data?.error?.message || `HTTP ${r.status}`);
  return data;
}

instagramAuthRouter.get("/api/auth/instagram/callback", async (req, res) => {
  const fail = () => res.redirect(`${clientUrl()}/login?ig=error`);
  try {
    const { code, state } = req.query;
    if (!code || !state || !pendingStates.has(state)) return fail();
    if (Date.now() - pendingStates.get(state) > 10 * 60 * 1000) return fail();
    pendingStates.delete(state);

    // 1) Exchange the code for a short-lived token + the Instagram user id
    const form = new URLSearchParams({
      client_id: appId(),
      client_secret: appSecret(),
      grant_type: "authorization_code",
      redirect_uri: redirectUri(),
      code: String(code).replace(/#_$/, ""),
    });
    const short = await fetchJSON("https://api.instagram.com/oauth/access_token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: form,
    });
    const shortToken = short.access_token;
    const igUserId = String(short.user_id);

    // 2) Trade it for a long-lived token (about 60 days)
    const long = await fetchJSON(
      `https://graph.instagram.com/access_token?grant_type=ig_exchange_token` +
      `&client_secret=${encodeURIComponent(appSecret())}&access_token=${encodeURIComponent(shortToken)}`);
    const token = long.access_token || shortToken;
    const expiresAt = long.expires_in
      ? new Date(Date.now() + long.expires_in * 1000) : null;

    // 3) The account's own profile
    const me = await fetchJSON(
      `https://graph.instagram.com/v22.0/me?fields=user_id,username,account_type` +
      `&access_token=${encodeURIComponent(token)}`);
    const igUsername = me.username || `ig_${igUserId}`;

    // 4) Find or create the Condext account for this Instagram user
    let [rows] = await pool.query("SELECT * FROM users WHERE ig_user_id = ?", [igUserId]);
    let user;
    if (rows.length) {
      user = rows[0];
      await pool.query(
        "UPDATE users SET ig_username = ?, ig_access_token = ?, ig_token_expires_at = ? WHERE id = ?",
        [igUsername, token, expiresAt, user.id]);
    } else {
      let username = igUsername;
      const [dupe] = await pool.query("SELECT id FROM users WHERE username = ?", [username]);
      if (dupe.length) username = `${igUsername}_${igUserId.slice(-4)}`;
      const [r] = await pool.query(
        "INSERT INTO users (username, email, password_hash, ig_user_id, ig_username, ig_access_token, ig_token_expires_at) VALUES (?, NULL, NULL, ?, ?, ?, ?)",
        [username, igUserId, igUsername, token, expiresAt]);
      user = { id: r.insertId, username };
    }

    // 5) Hand the client its Condext session token (in the URL fragment)
    const jwtToken = jwt.sign({ id: user.id, username: user.username }, JWT_SECRET, { expiresIn: "30d" });
    res.redirect(`${clientUrl()}/auth/callback#token=${encodeURIComponent(jwtToken)}`);
  } catch (e) {
    console.log("[condext] Instagram login failed:", e.message);
    fail();
  }
});
