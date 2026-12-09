import express from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { pool } from "./db.js";
import { auth } from "./auth.js";
import { geminiReady, generateSuggestionsAI, generateCaptionAI, generateSuggestionsLocal, generateCaptionLocal } from "./gemini.js";

export const plansRouter = express.Router();
const __dirname = path.dirname(fileURLToPath(import.meta.url));

const DAYSETS = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function scheduleDates(postsPerWeek, period) {
  const days = DAYSETS[Math.min(7, Math.max(1, postsPerWeek))] || DAYSETS[3];
  const weeks = period === "month" ? 4 : 1;
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7)); // next Monday
  const dates = [];
  for (let w = 0; w < weeks; w++) {
    for (const d of days) {
      const dt = new Date(monday);
      dt.setDate(monday.getDate() + w * 7 + ((d + 6) % 7));
      dates.push(fmt(dt));
    }
  }
  return dates.sort();
}

async function getProfile(userId) {
  const [rows] = await pool.query("SELECT * FROM business_profiles WHERE user_id = ? LIMIT 1", [userId]);
  return rows[0] || null;
}
async function getServices(profileId) {
  const [rows] = await pool.query("SELECT name, price FROM business_services WHERE profile_id = ? ORDER BY id", [profileId]);
  return rows;
}
async function getSnapshot(profileId) {
  const [rows] = await pool.query("SELECT * FROM instagram_snapshots WHERE profile_id = ? ORDER BY id DESC LIMIT 1", [profileId]);
  return rows[0] || null;
}
async function makeSuggestions(profile, count, avoid = []) {
  const services = await getServices(profile.id);
  const snapshot = await getSnapshot(profile.id);
  if (geminiReady()) {
    try {
      const ai = await generateSuggestionsAI(profile, services, snapshot, count, avoid);
      console.log("[condext] Plan suggestions written by: Gemini AI");
      return { items: ai, source: "gemini" };
    } catch (e) {
      console.error("[condext] Gemini failed, using built-in engine:", e.message);
    }
  }
  return { items: generateSuggestionsLocal(profile, services, snapshot, count, avoid), source: "built-in" };
}

/** Shape a plan_posts row for the client (details assembled from columns) */
function shapePost(p) {
  return {
    id: p.id, plan_id: p.plan_id, title: p.title, idea: p.idea, category: p.category,
    hook: p.hook_line || "", trend: p.trend_note || "",
    format: p.format, scheduled_date: p.scheduled_date, caption: p.caption,
    template: p.design_template || "product",
    details: {
      service: p.service_name || "", offer: p.offer_text || "",
      exactWords: p.exact_words || "", cta: p.call_to_action || "",
    },
  };
}

async function loadPlan(userId, planId) {
  const [plans] = await pool.query(
    `SELECT p.* FROM plans p JOIN business_profiles bp ON bp.id = p.profile_id
     WHERE p.id = ? AND bp.user_id = ? AND p.deleted_at IS NULL`, [planId, userId]);
  if (!plans.length) return null;
  const [posts] = await pool.query("SELECT * FROM plan_posts WHERE plan_id = ? ORDER BY scheduled_date, id", [planId]);
  const plan = plans[0];
  return {
    plan: { ...plan, period: plan.plan_type, post_count: posts.length },
    posts: posts.map(shapePost),
  };
}
async function findPost(userId, postId) {
  const [rows] = await pool.query(
    `SELECT pp.* FROM plan_posts pp JOIN plans p ON p.id = pp.plan_id
     JOIN business_profiles bp ON bp.id = p.profile_id
     WHERE pp.id = ? AND bp.user_id = ? AND p.deleted_at IS NULL`, [postId, userId]);
  return rows[0] || null;
}

/* Create a plan (week or month) with generated suggestions on scheduled dates */
plansRouter.post("/api/plans", auth, async (req, res) => {
  const profile = await getProfile(req.user.id);
  if (!profile) return res.status(400).json({ error: "Finish setup first" });
  const period = req.body?.period === "month" ? "month" : "week";
  const dates = scheduleDates(profile.posts_per_week, period);
  const { items: suggestions, source: suggestionSource } = await makeSuggestions(profile, dates.length);
  const monthLabel = new Date(dates[0] + "T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const title = period === "month" ? `Monthly plan — ${monthLabel}` : `Week plan — ${dates[0]} to ${dates[dates.length - 1]}`;
  const [r] = await pool.query(
    "INSERT INTO plans (profile_id, title, plan_type, period_start, period_end) VALUES (?, ?, ?, ?, ?)",
    [profile.id, title, period, dates[0], dates[dates.length - 1]]);
  for (let i = 0; i < dates.length; i++) {
    const s = suggestions[i % suggestions.length];
    await pool.query(
      "INSERT INTO plan_posts (plan_id, title, idea, hook_line, trend_note, category, format, scheduled_date, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [r.insertId, s.title, s.idea, s.hook || null, s.trend || null, s.category, s.format, dates[i], i]);
  }
  res.json({ ok: true, planId: r.insertId, title, count: dates.length, aiPowered: suggestionSource === "gemini", suggestionSource });
});

plansRouter.get("/api/plans", auth, async (req, res) => {
  await purgeExpired(req.user.id);
  const [rows] = await pool.query(
    `SELECT p.*, p.plan_type AS period, COUNT(pp.id) AS post_count FROM plans p
     JOIN business_profiles bp ON bp.id = p.profile_id LEFT JOIN plan_posts pp ON pp.plan_id = p.id
     WHERE bp.user_id = ? AND p.deleted_at IS NULL GROUP BY p.id ORDER BY p.id DESC`, [req.user.id]);
  res.json({ plans: rows });
});

plansRouter.get("/api/plans/trash", auth, async (req, res) => {
  await purgeExpired(req.user.id);
  const [rows] = await pool.query(
    `SELECT p.*, p.plan_type AS period, COUNT(pp.id) AS post_count FROM plans p
     JOIN business_profiles bp ON bp.id = p.profile_id LEFT JOIN plan_posts pp ON pp.plan_id = p.id
     WHERE bp.user_id = ? AND p.deleted_at IS NOT NULL GROUP BY p.id ORDER BY p.deleted_at DESC`, [req.user.id]);
  res.json({ plans: rows });
});

plansRouter.get("/api/plans/:id", auth, async (req, res) => {
  const data = await loadPlan(req.user.id, req.params.id);
  if (!data) return res.status(404).json({ error: "Plan not found" });
  res.json(data);
});

plansRouter.post("/api/plans/:id/more", auth, async (req, res) => {
  const data = await loadPlan(req.user.id, req.params.id);
  if (!data) return res.status(404).json({ error: "Plan not found" });
  const profile = await getProfile(req.user.id);
  const { items: extra } = await makeSuggestions(profile, 1, data.posts.map((p) => p.title));
  const last = data.posts.length ? new Date(data.posts[data.posts.length - 1].scheduled_date) : new Date();
  last.setDate(last.getDate() + 2);
  const s = extra[0];
  const [r] = await pool.query(
    "INSERT INTO plan_posts (plan_id, title, idea, hook_line, trend_note, category, format, scheduled_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
    [req.params.id, s.title, s.idea, s.hook || null, s.trend || null, s.category, s.format, fmt(last)]);
  res.json({ ok: true, postId: r.insertId });
});

plansRouter.post("/api/plan-posts/:id/replace", auth, async (req, res) => {
  const post = await findPost(req.user.id, req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  const [siblings] = await pool.query("SELECT title FROM plan_posts WHERE plan_id = ?", [post.plan_id]);
  const profile = await getProfile(req.user.id);
  const { items: fresh } = await makeSuggestions(profile, 3, [...siblings.map((s) => s.title), post.title]);
  const s = fresh.find((x) => x.category !== post.category) || fresh[0];
  await pool.query("UPDATE plan_posts SET title = ?, idea = ?, hook_line = ?, trend_note = ?, category = ?, format = ?, caption = NULL WHERE id = ?",
    [s.title, s.idea, s.hook || null, s.trend || null, s.category, s.format, post.id]);
  res.json({ ok: true, post: shapePost({ ...post, ...s, hook_line: s.hook || null, trend_note: s.trend || null, caption: null }) });
});

plansRouter.patch("/api/plan-posts/:id", auth, async (req, res) => {
  const post = await findPost(req.user.id, req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  const b = req.body || {};
  const fields = [], values = [];
  if (b.title !== undefined) { fields.push("title = ?"); values.push(b.title); }
  if (b.idea !== undefined) { fields.push("idea = ?"); values.push(b.idea); }
  if (b.category !== undefined) { fields.push("category = ?"); values.push(b.category); }
  if (b.format !== undefined) { fields.push("format = ?"); values.push(b.format); }
  if (b.caption !== undefined) { fields.push("caption = ?"); values.push(b.caption); }
  if (b.template !== undefined) { fields.push("design_template = ?"); values.push(b.template); }
  if (b.scheduledDate) { fields.push("scheduled_date = ?"); values.push(b.scheduledDate); }
  if (b.details !== undefined) {
    const d = b.details || {};
    fields.push("service_name = ?", "offer_text = ?", "exact_words = ?", "call_to_action = ?");
    values.push(d.service || null, d.offer || null, d.exactWords || null, d.cta || null);
  }
  if (fields.length) {
    values.push(post.id);
    await pool.query(`UPDATE plan_posts SET ${fields.join(", ")} WHERE id = ?`, values);
  }
  res.json({ ok: true });
});

plansRouter.post("/api/plan-posts/:id/caption", auth, async (req, res) => {
  const post = await findPost(req.user.id, req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  const details = { service: post.service_name || "", offer: post.offer_text || "", exactWords: post.exact_words || "", cta: post.call_to_action || "" };
  const profile = await getProfile(req.user.id);
  let caption = "";
  let captionSource = "built-in";
  if (geminiReady()) {
    try { caption = await generateCaptionAI(profile, post, details); captionSource = "gemini"; console.log("[condext] Caption written by: Gemini AI"); }
    catch (e) { console.error("[condext] Gemini caption failed, using built-in:", e.message); caption = ""; }
  }
  if (!caption) { caption = generateCaptionLocal(profile, post, details); captionSource = "built-in"; }
  await pool.query("UPDATE plan_posts SET caption = ? WHERE id = ?", [caption, post.id]);
  res.json({ ok: true, caption, captionSource });
});

plansRouter.post("/api/plans/:id/finalize", auth, async (req, res) => {
  const profile = await getProfile(req.user.id);
  const [r] = await pool.query(
    "UPDATE plans SET status = 'finalized', finalized_at = NOW() WHERE id = ? AND profile_id = ? AND deleted_at IS NULL",
    [req.params.id, profile?.id || 0]);
  if (!r.affectedRows) return res.status(404).json({ error: "Plan not found" });
  res.json({ ok: true });
});

plansRouter.delete("/api/plans/:id", auth, async (req, res) => {
  const profile = await getProfile(req.user.id);
  await pool.query("UPDATE plans SET deleted_at = NOW() WHERE id = ? AND profile_id = ?", [req.params.id, profile?.id || 0]);
  res.json({ ok: true });
});
plansRouter.post("/api/plans/:id/restore", auth, async (req, res) => {
  const profile = await getProfile(req.user.id);
  await pool.query("UPDATE plans SET deleted_at = NULL WHERE id = ? AND profile_id = ?", [req.params.id, profile?.id || 0]);
  res.json({ ok: true });
});
plansRouter.delete("/api/plans/:id/permanent", auth, async (req, res) => {
  const profile = await getProfile(req.user.id);
  await pool.query("DELETE FROM plans WHERE id = ? AND profile_id = ? AND deleted_at IS NOT NULL", [req.params.id, profile?.id || 0]);
  res.json({ ok: true });
});
async function purgeExpired(userId) {
  await pool.query(
    `DELETE p FROM plans p JOIN business_profiles bp ON bp.id = p.profile_id
     WHERE bp.user_id = ? AND p.deleted_at IS NOT NULL AND p.deleted_at < DATE_SUB(NOW(), INTERVAL 30 DAY)`, [userId]);
}

/* ---------- Post design (SVG, brand template) ---------- */
function wrap(text, per) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    if ((line + " " + w).trim().length > per && line) { lines.push(line); line = w; }
    else line = (line + " " + w).trim();
  }
  if (line) lines.push(line);
  return lines.slice(0, 5);
}
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

plansRouter.get("/api/plan-posts/:id/design.svg", auth, async (req, res) => {
  const post = await findPost(req.user.id, req.params.id);
  if (!post) return res.status(404).json({ error: "Post not found" });
  const profile = await getProfile(req.user.id);
  const primary = profile.color_primary || "#B45309";
  const accent = profile.color_accent || "#FDE68A";
  const titleLines = wrap(post.title, 15);
  const bodyText = post.offer_text || post.service_name || post.idea || "";
  const bodyLines = wrap(bodyText, 30).slice(0, 3);
  const cta = post.call_to_action || "DM us to order";
  const tag = { offer: "SPECIAL OFFER", tip: "GOOD TO KNOW", highlight: "FEATURED", review: "CUSTOMER LOVE", behind_scenes: "BEHIND THE SCENES", festival: "SPECIAL DAY" }[post.category] || "FEATURED";

  let logoImg = "";
  if (profile.logo_path) {
    try {
      const file = path.join(__dirname, profile.logo_path.replace("/uploads/", "uploads/"));
      const buf = fs.readFileSync(file);
      if (buf.length < 500000) {
        const ext = path.extname(file).slice(1).replace("jpg", "jpeg");
        logoImg = `<image href="data:image/${ext};base64,${buf.toString("base64")}" x="390" y="120" width="300" height="300" preserveAspectRatio="xMidYMid slice" clip-path="url(#logoclip)"/>`;
      }
    } catch { /* monogram fallback below */ }
  }
  if (!logoImg) {
    const initials = esc(profile.business_name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase());
    logoImg = `<circle cx="540" cy="270" r="150" fill="${accent}"/><text x="540" y="305" font-size="120" font-weight="800" fill="${primary}" text-anchor="middle" font-family="Arial, sans-serif">${initials}</text>`;
  }
  const titleSvg = titleLines.map((l, i) =>
    `<text x="540" y="${620 + i * 96}" font-size="82" font-weight="800" fill="#FFFFFF" text-anchor="middle" font-family="Arial, sans-serif">${esc(l)}</text>`).join("");
  const bodySvg = bodyLines.map((l, i) =>
    `<text x="540" y="${880 + i * 52}" font-size="40" fill="#FFFFFF" opacity="0.92" text-anchor="middle" font-family="Arial, sans-serif">${esc(l)}</text>`).join("");

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
      <stop offset="0" stop-color="${primary}"/><stop offset="1" stop-color="${primary}" stop-opacity="0.78"/>
    </linearGradient>
    <clipPath id="logoclip"><circle cx="540" cy="270" r="150"/></clipPath>
  </defs>
  <rect width="1080" height="1350" fill="url(#bg)"/>
  <circle cx="980" cy="120" r="230" fill="${accent}" opacity="0.25"/>
  <circle cx="80" cy="1240" r="190" fill="${accent}" opacity="0.18"/>
  ${logoImg}
  <rect x="390" y="470" width="300" height="58" rx="29" fill="${accent}"/>
  <text x="540" y="510" font-size="27" font-weight="700" fill="${primary}" text-anchor="middle" font-family="Arial, sans-serif" letter-spacing="3">${tag}</text>
  ${titleSvg}
  ${bodySvg}
  <rect x="315" y="1060" width="450" height="92" rx="46" fill="#FFFFFF"/>
  <text x="540" y="1120" font-size="38" font-weight="800" fill="${primary}" text-anchor="middle" font-family="Arial, sans-serif">${esc(cta)}</text>
  <text x="540" y="1265" font-size="34" font-weight="700" fill="#FFFFFF" text-anchor="middle" font-family="Arial, sans-serif">${esc(profile.business_name)}</text>
  <text x="540" y="1310" font-size="22" fill="#FFFFFF" opacity="0.7" text-anchor="middle" font-family="Arial, sans-serif">Design by Condext</text>
</svg>`;
  res.setHeader("Content-Type", "image/svg+xml");
  res.send(svg);
});
