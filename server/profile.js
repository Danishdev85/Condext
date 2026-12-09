import express from "express";
import multer from "multer";
import fs from "fs";

import path from "path";
import { fileURLToPath } from "url";
const uploadsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), "uploads");
fs.mkdirSync(uploadsDir, { recursive: true });
import { pool } from "./db.js";
import { auth } from "./auth.js";

const upload = multer({
  storage: multer.diskStorage({
    destination: uploadsDir,
    filename: (req, file, cb) => cb(null, `logo-${Date.now()}${path.extname(file.originalname)}`),
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
});

export const profileRouter = express.Router();

function usernameFromUrl(url) {
  if (!url) return null;
  const clean = url.trim().replace(/\/$/, "");
  const part = clean.split("/").pop().replace("@", "");
  return part || null;
}

profileRouter.get("/api/profile", auth, async (req, res) => {
  const [profiles] = await pool.query("SELECT * FROM business_profiles WHERE user_id = ? LIMIT 1", [req.user.id]);
  if (profiles.length === 0) return res.json({ profile: null });
  const profile = profiles[0];
  const [services] = await pool.query(
    "SELECT name, price FROM business_services WHERE profile_id = ? ORDER BY sort_order, id", [profile.id]);
  res.json({ profile: { ...profile, services } });
});

profileRouter.post("/api/profile", auth, upload.single("logo"), async (req, res) => {
  try {
    const b = req.body;
    const services = JSON.parse(b.services || "[]");
    const [existing] = await pool.query("SELECT id, logo_path FROM business_profiles WHERE user_id = ? LIMIT 1", [req.user.id]);
    const logoPath = req.file ? `/uploads/${req.file.filename}` : (existing[0]?.logo_path || null);
    const values = [
      b.business_name, b.business_type, b.custom_type || null, b.target_customers || null, b.city_area || null,
      b.tone || null, logoPath, b.color_primary || null, b.color_accent || null,
      b.platforms || "instagram", b.instagram_url || null, usernameFromUrl(b.instagram_url),
      b.facebook_url || null, Number(b.posts_per_week || 3), b.language || "english",
    ];
    let profileId;
    if (existing.length > 0) {
      profileId = existing[0].id;
      await pool.query(
        `UPDATE business_profiles SET business_name=?, business_type=?, custom_type=?, target_customers=?, city_area=?,
         tone=?, logo_path=?, color_primary=?, color_accent=?, platforms=?, instagram_url=?,
         instagram_username=?, facebook_url=?, posts_per_week=?, language=?, setup_completed=1 WHERE id=?`,
        [...values, profileId]);
      await pool.query("DELETE FROM business_services WHERE profile_id = ?", [profileId]);
    } else {
      const [r] = await pool.query(
        `INSERT INTO business_profiles (user_id, business_name, business_type, custom_type, target_customers, city_area,
         tone, logo_path, color_primary, color_accent, platforms, instagram_url, instagram_username,
         facebook_url, posts_per_week, language, setup_completed)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1)`,
        [req.user.id, ...values]);
      profileId = r.insertId;
    }
    for (let i = 0; i < services.length; i++) {
      if (services[i].name?.trim()) {
        await pool.query("INSERT INTO business_services (profile_id, name, price, sort_order) VALUES (?, ?, ?, ?)",
          [profileId, services[i].name.trim(), services[i].price || null, i]);
      }
    }
    res.json({ ok: true, profileId });
  } catch (e) {
    res.status(500).json({ error: "Could not save your answers: " + (e.code || e.message) });
  }
});
