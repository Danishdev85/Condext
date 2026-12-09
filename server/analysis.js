import express from "express";
import { pool } from "./db.js";
import { auth } from "./auth.js";
import { igConfigured } from "./instagramAuth.js";

export const analysisRouter = express.Router();

/* ---------- Pure analysis: normalized data in, snapshot out ----------
   profile: { followers, following, postsCount, bio, hasLink }
   posts:   [{ caption, likes, comments, type: 'reel'|'image'|'carousel', ts, views }] newest first */
export function analyzeData(profile, posts, targetPerWeek) {
  const recent = posts.slice(0, 12);
  const sum = (arr, k) => arr.reduce((a, x) => a + (x[k] || 0), 0);
  const avgLikes = recent.length ? sum(recent, "likes") / recent.length : 0;
  const avgComments = recent.length ? sum(recent, "comments") / recent.length : 0;
  const now = Date.now() / 1000;
  const postsLast30d = posts.filter((p) => now - p.ts <= 30 * 86400).length;
  const mix = {
    reels: recent.filter((p) => p.type === "reel").length,
    photos: recent.filter((p) => p.type === "image").length,
    carousels: recent.filter((p) => p.type === "carousel").length,
  };
  const reelViews = recent.filter((p) => p.type === "reel").reduce((a, p) => a + (p.views || 0), 0) || null;
  const best = recent.length
    ? recent.reduce((a, b) => ((b.likes + b.comments) > (a.likes + a.comments) ? b : a))
    : null;
  const engagementRate = profile.followers > 0 ? ((avgLikes + avgComments) / profile.followers) * 100 : 0;
  const monthlyTarget = Math.max(1, Math.round(targetPerWeek * 4.3));
  const consistency = postsLast30d / monthlyTarget;
  const lastPostAgeDays = posts.length ? Math.floor((now - posts[0].ts) / 86400) : null;

  let score = 30;
  if (profile.hasLink) score += 10;
  if ((profile.bio || "").length >= 80) score += 5;
  score += consistency >= 0.8 ? 20 : consistency >= 0.5 ? 12 : consistency >= 0.25 ? 6 : 2;
  score += engagementRate >= 5 ? 15 : engagementRate >= 3 ? 10 : engagementRate >= 1.5 ? 6 : engagementRate > 0 ? 3 : 0;
  if (mix.reels > 0) score += 10;
  if (mix.carousels > 0) score += 5;
  if (lastPostAgeDays !== null) score += lastPostAgeDays <= 7 ? 5 : lastPostAgeDays <= 30 ? 2 : 0;
  score = Math.min(100, score);

  const findings = [];
  if (lastPostAgeDays !== null && lastPostAgeDays <= 2)
    findings.push({ kind: "good", text: `Your account is active right now, last post ${lastPostAgeDays === 0 ? "today" : lastPostAgeDays === 1 ? "yesterday" : lastPostAgeDays + " days ago"}. Keep this rhythm.` });
  else if (lastPostAgeDays !== null && lastPostAgeDays > 30)
    findings.push({ kind: "warn", text: `Your account has gone quiet, no post in ${lastPostAgeDays} days. Restart with 1 post this week.` });
  if (consistency < 0.5)
    findings.push({ kind: "warn", text: `Only ${postsLast30d} post${postsLast30d === 1 ? "" : "s"} in the last 30 days, but your plan needs about ${monthlyTarget}. Consistency is your biggest gap, Condext plans will fix exactly this.` });
  else
    findings.push({ kind: "good", text: `Good consistency: ${postsLast30d} posts in the last 30 days against a target of about ${monthlyTarget}.` });
  if (best && best.likes + best.comments >= 10)
    findings.push({ kind: "good", text: `Your best recent post got ${best.likes} likes and ${best.comments} comments${best.type === "reel" ? ", and it is a reel/video" : ""}. More content like this is what your audience responds to.` });
  if (engagementRate >= 3)
    findings.push({ kind: "good", text: `Strong engagement: about ${engagementRate.toFixed(1)}% of your followers like or comment on an average post.` });
  else if (recent.length)
    findings.push({ kind: "warn", text: `Engagement is low, about ${engagementRate.toFixed(1)}% per post. Ask questions in captions and reply to every comment to lift it.` });
  if (mix.reels === 0)
    findings.push({ kind: "warn", text: "No reels in your last 12 posts. Reels are how new people discover you, your plan should include them." });
  if (mix.carousels === 0)
    findings.push({ kind: "warn", text: "No carousels in your last 12 posts. Carousels get saved and shared more than single images, worth adding to the mix." });
  if (profile.hasLink)
    findings.push({ kind: "good", text: "Your bio has a website link, so interested visitors have somewhere to go." });
  else
    findings.push({ kind: "warn", text: "Your bio has no website link. Add one, it is the simplest way to turn visitors into customers." });

  return {
    followers: profile.followers, following: profile.following, posts_count: profile.postsCount,
    avg_likes: Math.round(avgLikes * 10) / 10, avg_comments: Math.round(avgComments * 10) / 10,
    reel_views: reelViews, posts_last_30d: postsLast30d, health_score: score,
    findings, content_mix: mix, bio_has_link: profile.hasLink ? 1 : 0,
    best_post: best ? { caption: (best.caption || "").slice(0, 120), likes: best.likes, comments: best.comments, type: best.type } : null,
  };
}

/* ---------- Public Instagram fetch (works from a normal home connection) ---------- */
export class SyncError extends Error {
  constructor(code, message, guidance) { super(message); this.code = code; this.guidance = guidance; }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export function cleanUsername(raw) {
  const s = String(raw || "").trim();
  const fromUrl = s.match(/instagram\.com\/([A-Za-z0-9._]+)/i);
  const name = (fromUrl ? fromUrl[1] : s.replace(/^@/, "")).replace(/\/$/, "");
  return /^[A-Za-z0-9._]{1,30}$/.test(name) ? name : null;
}
async function fetchPublicInstagram(username) {
  let res;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      res = await fetch(`https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`, {
        signal: AbortSignal.timeout(20000),
        headers: {
          "X-IG-App-ID": "936619743392459",
          "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36",
        },
      });
    } catch (e) {
      if (attempt === 0) { await sleep(1200); continue; }
      throw new SyncError("IG_UNREACHABLE",
        "Instagram could not be reached just now (network or timeout).",
        "Wait a minute and press Sync again. If it keeps failing on hosted servers, Instagram may be blocking the host IP; Login with Instagram (Meta app) is the reliable route.");
    }
    if ((res.status === 429 || res.status >= 500) && attempt === 0) { await sleep(2000); continue; }
    break;
  }
  if (res.status === 404) throw new SyncError("IG_NOT_FOUND",
    `No public Instagram profile found for @${username}.`,
    "Check the spelling, or type a different username below and sync that account instead.");
  if (res.status === 401 || res.status === 403 || res.status === 429) throw new SyncError("IG_BLOCKED",
    "Instagram blocked the public profile reading just now. No data was faked or saved.",
    "This is common from hosted/cloud servers. Try again later, try from a home connection, or connect Login with Instagram (needs a Meta developer app) for official sync.");
  if (!res.ok) throw new SyncError("IG_HTTP",
    `Instagram returned an error (${res.status}).`,
    "Wait a few minutes and try Sync again.");
  const json = await res.json().catch(() => null);
  const u = json?.data?.user;
  if (!u) throw new SyncError("IG_PRIVATE_OR_MISSING",
    `The profile @${username} could not be read publicly. It may be private, renamed, or login-walled.`,
    "Make the account public, check the username, or use Login with Instagram for official access.");
  const edges = u.edge_owner_to_timeline_media?.edges || [];
  const posts = edges.map(({ node }) => ({
    caption: node.edge_media_to_caption?.edges?.[0]?.node?.text || "",
    likes: node.edge_liked_by?.count || 0,
    comments: node.edge_media_to_comment?.count || 0,
    type: node.__typename === "GraphSidecar" ? "carousel" : node.is_video ? "reel" : "image",
    ts: node.taken_at_timestamp || 0,
    views: node.video_view_count || null,
  })).sort((a, b) => b.ts - a.ts);
  return {
    profile: {
      followers: u.edge_followed_by?.count || 0,
      following: u.edge_follow?.count || 0,
      postsCount: u.edge_owner_to_timeline_media?.count || 0,
      bio: u.biography || "",
      hasLink: !!(u.external_url || (u.bio_links && u.bio_links.length)),
    },
    posts,
  };
}

/* ---------- Official Instagram Graph fetch (Login with Instagram token) ----------
   Richer than the public page: official counts plus per-post views via insights. */
async function fetchGraphInstagram(user) {
  const token = user.ig_access_token;
  const get = async (url) => {
    const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
    const data = await r.json().catch(() => ({}));
    if (!r.ok) {
      const msg = data?.error?.message || `Graph ${r.status}`;
      if (r.status === 401 || /token|session|expired/i.test(msg))
        throw new SyncError("IG_TOKEN_EXPIRED", "Your Instagram login token has expired or was revoked.",
          "Press Continue with Instagram on the login page to reconnect, then sync again.");
      throw new SyncError("IG_GRAPH", `Instagram official sync failed: ${msg}`,
        "Try Sync again in a few minutes. If it persists, reconnect Login with Instagram.");
    }
    return data;
  };
  const me = await get(
    `https://graph.instagram.com/v22.0/me?fields=username,biography,website,followers_count,follows_count,media_count` +
    `&access_token=${encodeURIComponent(token)}`);
  const media = await get(
    `https://graph.instagram.com/v22.0/me/media?fields=id,caption,media_type,media_product_type,like_count,comments_count,timestamp&limit=25` +
    `&access_token=${encodeURIComponent(token)}`);
  const items = (media.data || []).slice(0, 12);
  const posts = [];
  for (const m of items) {
    const isVideo = m.media_type === "VIDEO" || m.media_product_type === "REELS";
    let views = null;
    if (isVideo) {
      try {
        const ins = await get(
          `https://graph.instagram.com/v22.0/${m.id}/insights?metric=views&access_token=${encodeURIComponent(token)}`);
        views = ins?.data?.[0]?.values?.[0]?.value ?? null;
      } catch { /* views stay null, everything else still works */ }
    }
    posts.push({
      caption: m.caption || "",
      likes: m.like_count || 0,
      comments: m.comments_count || 0,
      type: m.media_type === "CAROUSEL_ALBUM" ? "carousel" : isVideo ? "reel" : "image",
      ts: Math.floor(new Date(m.timestamp).getTime() / 1000) || 0,
      views,
    });
  }
  posts.sort((a, b) => b.ts - a.ts);
  return {
    profile: {
      followers: me.followers_count || 0,
      following: me.follows_count || 0,
      postsCount: me.media_count || 0,
      bio: me.biography || "",
      hasLink: !!me.website,
    },
    posts,
  };
}

async function getProfileRow(userId) {
  const [rows] = await pool.query("SELECT * FROM business_profiles WHERE user_id = ? LIMIT 1", [userId]);
  return rows[0] || null;
}

export async function saveSnapshot(profileId, snap) {
  const [r] = await pool.query(
    `INSERT INTO instagram_snapshots (profile_id, followers, following, posts_count, avg_likes, avg_comments,
     reel_views, posts_last_30d, health_score, findings, best_post, content_mix, bio_has_link)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [profileId, snap.followers, snap.following, snap.posts_count, snap.avg_likes, snap.avg_comments,
     snap.reel_views, snap.posts_last_30d, snap.health_score, JSON.stringify(snap.findings),
     JSON.stringify(snap.best_post), JSON.stringify(snap.content_mix), snap.bio_has_link]);
  return r.insertId;
}

analysisRouter.get("/api/analysis/status", auth, async (req, res) => {
  const profile = await getProfileRow(req.user.id);
  const [urows] = await pool.query("SELECT ig_username, ig_access_token IS NOT NULL AS has_token FROM users WHERE id = ?", [req.user.id]);
  res.json({
    metaAppConfigured: igConfigured(),
    instagramLoginConnected: !!urows[0]?.has_token,
    igUsername: urows[0]?.ig_username || null,
    profileUsername: profile?.instagram_username || null,
    note: igConfigured()
      ? "Official Login with Instagram is available."
      : "Login with Instagram is not switched on: it needs a free Meta developer app (IG_APP_ID + IG_APP_SECRET). Public username sync below still works when Instagram allows it.",
  });
});

analysisRouter.post("/api/analysis/sync", auth, async (req, res) => {
  const profile = await getProfileRow(req.user.id);
  if (!profile) return res.status(400).json({ error: "Finish setup first", code: "NO_PROFILE" });
  const [urows] = await pool.query(
    "SELECT ig_access_token, ig_username FROM users WHERE id = ?", [req.user.id]);
  const igUser = urows[0];
  // Manual fallback: owner can type any public username to analyze.
  const manualRaw = req.body?.username;
  const manual = manualRaw ? cleanUsername(manualRaw) : null;
  if (manualRaw && !manual) return res.status(400).json({
    error: "That does not look like an Instagram username.", code: "BAD_USERNAME",
    guidance: "Type the username only, like dexus_studios, or paste the profile link." });
  try {
    let data = null, source = null, graphError = null;
    if (!manual && igUser?.ig_access_token) {
      try { data = await fetchGraphInstagram(igUser); source = "official"; }
      catch (e) { graphError = e; console.log("[condext] Graph sync failed, trying public:", e.code || e.message); }
    }
    if (!data) {
      const username = manual || profile.instagram_username;
      if (!username) return res.status(400).json({
        error: "No Instagram username saved in your profile yet.", code: "NO_USERNAME",
        guidance: "Type your Instagram username in the manual sync box, or add the profile link in Setup." });
      data = await fetchPublicInstagram(username);
      source = manual ? "manual-public" : "public";
    }
    const snap = analyzeData(data.profile, data.posts, profile.posts_per_week);
    const id = await saveSnapshot(profile.id, snap);
    res.json({ ok: true, source, snapshot: { id, ...snap, synced_at: new Date().toISOString() } });
  } catch (e) {
    if (e instanceof SyncError) {
      return res.status(502).json({ error: e.message, code: e.code, guidance: e.guidance, metaAppConfigured: igConfigured() });
    }
    console.error("[condext] sync failed:", e.code || e.message);
    res.status(502).json({ error: "Could not reach Instagram just now. No data was faked or saved.",
      code: "IG_UNKNOWN", guidance: "Check the username and try Sync again in a little while." });
  }
});

analysisRouter.get("/api/analysis/latest", auth, async (req, res) => {
  const profile = await getProfileRow(req.user.id);
  if (!profile) return res.json({ snapshot: null });
  const [rows] = await pool.query(
    "SELECT * FROM instagram_snapshots WHERE profile_id = ? ORDER BY id DESC LIMIT 1", [profile.id]);
  res.json({ snapshot: rows[0] || null });
});
