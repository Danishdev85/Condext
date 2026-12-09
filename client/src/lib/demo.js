// Condext DEMO mode — static GitHub Pages build only (VITE_DEMO_MODE=true).
// No server, no database: everything lives in this browser's localStorage.
// All numbers below are SAMPLE demo data, clearly labelled in the UI.
const KEY = "condext_demo_state_v1";

const iso = (d) => d.toISOString();
const fmt = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;

function seed() {
  const now = new Date();
  const profile = {
    id: 1, business_name: "Demo Cafe (sample)", business_type: "Cafe",
    target_customers: "Students and families", city_area: "Multan",
    tone: "Friendly", color_primary: "#D63A1F", color_accent: "#FFB59C",
    platforms: "instagram", instagram_url: "@demo_cafe", instagram_username: "demo_cafe",
    facebook_url: "", posts_per_week: 3, language: "english", logo_path: null,
    setup_completed: 1,
    services: [
      { name: "Cold Coffee", price: "" },
      { name: "Chicken Shawarma", price: "" },
      { name: "Family Platter", price: "" },
    ],
  };
  const snapshot = {
    id: 1, followers: 1240, following: 180, posts_count: 86,
    avg_likes: 64, avg_comments: 7, posts_last_30d: 9, health_score: 72,
    synced_at: iso(now), bio_has_link: 0,
    findings: [
      { kind: "good", text: "DEMO sample finding: your best recent post is a reel. More reels will help new people discover you." },
      { kind: "warn", text: "DEMO sample finding: posting is irregular. A fixed weekly plan fixes consistency." },
      { kind: "warn", text: "DEMO sample finding: bio has no website link. Add one so visitors can order." },
    ],
    content_mix: { reels: 4, photos: 6, carousels: 2 },
  };
  const state = { user: null, profile, snapshot, plans: [], posts: [], nextPlanId: 1, nextPostId: 1 };
  const plan = makePlan(state, "week", true);
  plan.status = "finalized"; plan.finalized_at = iso(now);
  return state;
}

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return JSON.parse(raw);
  } catch { /* fresh seed */ }
  const s = seed(); save(s); return s;
}
function save(s) { try { localStorage.setItem(KEY, JSON.stringify(s)); } catch { /* storage full/blocked */ } }

const IDEAS = [
  { category: "highlight", format: "reel", title: (s) => `${s}: watch it being made fresh`, idea: (s, p) => `Short reel showing ${s} prepared step by step at ${p.business_name}. End with a close-up and your location.`, hook: (s) => `This is how our ${s} is made`, trend: "Behind-the-counter reels get saved and shared." },
  { category: "tip", format: "carousel", title: (s) => `Before you order ${s}: a 4-point checklist`, idea: (s) => `Carousel teaching customers what to check before ordering ${s}: freshness, portion, price clarity and timing.`, hook: () => "Save this before your next order", trend: "Checklist carousels earn saves." },
  { category: "offer", format: "single", title: (s) => `${s} this week at our place`, idea: (s) => `Single post featuring ${s}. Add your real offer or price in Details before posting; Condext never invents offers.`, hook: (s) => `Craving ${s}?`, trend: "Clear single-product posts convert viewers to orders." },
  { category: "behind_scenes", format: "story", title: () => "A morning at our counter", idea: (s, p) => `Story series: opening time, fresh stock arriving, first customer of the day at ${p.business_name}.`, hook: () => "Good morning from our kitchen", trend: "Daily stories keep you top of mind." },
  { category: "review", format: "single", title: () => "What our customers say", idea: () => "Share a real customer review with their permission. Never fabricate a review; screenshot a genuine message or quote a happy customer.", hook: () => "Your words, not ours", trend: "Social proof builds trust fast." },
  { category: "tip", format: "reel", title: (s, p) => `What a good ${String(p.business_type || "business").toLowerCase()} should tell you upfront`, idea: () => "Talking reel: prices, timing and quality standards you are honest about. Builds trust with new customers.", hook: () => "We will always tell you this first", trend: "Honesty content performs well locally." },
  { category: "highlight", format: "carousel", title: (s) => `${s}: who it is for, and who should skip it`, idea: (s) => `Honest carousel about ${s}: best for sharing, spice level, portion size, and who may prefer something else.`, hook: () => "Honest answer inside", trend: "Honest comparison posts get comments." },
  { category: "festival", format: "single", title: () => "Weekend plans sorted", idea: (s, p) => `Weekend post inviting families in ${p.city_area || "your area"} to visit ${p.business_name}. Mention timings clearly.`, hook: () => "This weekend, bring the family", trend: "Weekend family posts peak Friday evening." },
];

function scheduleDates(postsPerWeek, period) {
  const DAYSETS = { 1: [3], 2: [2, 5], 3: [1, 3, 5], 4: [1, 2, 4, 6], 5: [1, 2, 3, 4, 5], 6: [1, 2, 3, 4, 5, 6], 7: [0, 1, 2, 3, 4, 5, 6] };
  const days = DAYSETS[Math.min(7, Math.max(1, postsPerWeek || 3))] || DAYSETS[3];
  const weeks = period === "month" ? 4 : 1;
  const now = new Date();
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  monday.setDate(monday.getDate() + ((8 - monday.getDay()) % 7 || 7));
  const dates = [];
  for (let w = 0; w < weeks; w++) for (const d of days) {
    const dt = new Date(monday); dt.setDate(monday.getDate() + w * 7 + ((d + 6) % 7)); dates.push(fmt(dt));
  }
  return dates.sort();
}

function makePost(state, planId, date, index, avoidTitles = []) {
  const profile = state.profile;
  const services = (profile.services?.length ? profile.services : [{ name: "your best seller" }]).map((s) => s.name);
  let idea = IDEAS[index % IDEAS.length];
  let guard = 0;
  while (avoidTitles.includes(idea.title(services[index % services.length], profile)) && guard++ < IDEAS.length) {
    idea = IDEAS[(index + guard) % IDEAS.length];
  }
  const service = services[index % services.length];
  const post = {
    id: state.nextPostId++, plan_id: planId,
    title: idea.title(service, profile), idea: idea.idea(service, profile),
    hook: idea.hook(service, profile), trend: idea.trend,
    category: idea.category, format: idea.format, scheduled_date: date,
    caption: "", template: "product",
    details: { service, offer: "", exactWords: "", cta: "DM us to order" },
  };
  state.posts.push(post);
  return post;
}

function makePlan(state, period, seeded = false) {
  const dates = scheduleDates(state.profile.posts_per_week, period);
  const monthLabel = new Date(dates[0] + "T12:00:00").toLocaleDateString("en-GB", { month: "long", year: "numeric" });
  const plan = {
    id: state.nextPlanId++, period, plan_type: period,
    title: (period === "month" ? `Monthly plan — ${monthLabel}` : `Week plan — ${dates[0]} to ${dates[dates.length - 1]}`) + (seeded ? " (demo sample)" : ""),
    status: "draft", finalized_at: null, deleted_at: null,
    period_start: dates[0], period_end: dates[dates.length - 1],
  };
  state.plans.unshift(plan);
  dates.forEach((d, i) => makePost(state, plan.id, d, i + (state.nextPlanId * 2)));
  return plan;
}

const planView = (state, p) => ({ ...p, post_count: state.posts.filter((x) => x.plan_id === p.id).length });
const err = (message, extra = {}) => { const e = new Error(message); Object.assign(e, extra); return e; };
const delay = () => new Promise((r) => setTimeout(r, 250));

export function demoDesignSvg(postId) {
  const state = load();
  const post = state.posts.find((p) => p.id === Number(postId));
  const profile = state.profile;
  const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  const words = String(post?.title || "Condext Demo").split(/\s+/);
  const lines = []; let line = "";
  for (const w of words) { if ((line + " " + w).trim().length > 16 && line) { lines.push(line); line = w; } else line = (line + " " + w).trim(); }
  if (line) lines.push(line);
  const primary = profile.color_primary || "#D63A1F";
  const accent = profile.color_accent || "#FFB59C";
  const initials = esc(profile.business_name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase());
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1080" height="1350" viewBox="0 0 1080 1350"><rect width="1080" height="1350" fill="${primary}"/><circle cx="980" cy="120" r="230" fill="${accent}" opacity="0.3"/><circle cx="540" cy="270" r="150" fill="${accent}"/><text x="540" y="305" font-size="110" font-weight="800" fill="${primary}" text-anchor="middle" font-family="Arial">${initials}</text><rect x="415" y="465" width="250" height="54" rx="27" fill="${accent}"/><text x="540" y="501" font-size="26" font-weight="700" fill="${primary}" text-anchor="middle" font-family="Arial" letter-spacing="3">DEMO</text>${lines.slice(0, 4).map((l, i) => `<text x="540" y="${640 + i * 92}" font-size="76" font-weight="800" fill="#fff" text-anchor="middle" font-family="Arial">${esc(l)}</text>`).join("")}<rect x="315" y="1060" width="450" height="92" rx="46" fill="#fff"/><text x="540" y="1120" font-size="36" font-weight="800" fill="${primary}" text-anchor="middle" font-family="Arial">${esc(post?.details?.cta || "DM us to order")}</text><text x="540" y="1265" font-size="34" font-weight="700" fill="#fff" text-anchor="middle" font-family="Arial">${esc(profile.business_name)}</text><text x="540" y="1310" font-size="22" fill="#fff" opacity="0.75" text-anchor="middle" font-family="Arial">Demo design by Condext</text></svg>`;
  return new Blob([svg], { type: "image/svg+xml" });
}

export async function demoApi(path, options = {}) {
  await delay();
  const method = (options.method || "GET").toUpperCase();
  const body = options.body && typeof options.body === "object" && !(options.body instanceof FormData) ? options.body : {};
  const state = load();
  const done = (data) => { save(state); return data; };

  if (path === "/api/auth/login" && method === "POST") {
    state.user = { username: body.username || "demo", email: "demo@condext.app" };
    return done({ token: "demo-token", setupCompleted: true, demo: true });
  }
  if (path === "/api/auth/signup" && method === "POST") {
    state.user = { username: body.username || "demo", email: body.email || "demo@condext.app" };
    return done({ ok: true, devMode: true, demo: true, message: "Demo mode: use code 123456 to verify." });
  }
  if (path === "/api/auth/verify-email") {
    if (String(body.code) !== "123456") throw err("Demo mode: enter code 123456 to verify.");
    return done({ ok: true });
  }
  if (path === "/api/auth/resend-code") return done({ ok: true, devMode: true });
  if (path === "/api/auth/forgot") return done({ ok: true, devMode: true, message: "Demo mode: use code 123456." });
  if (path === "/api/auth/reset") {
    if (String(body.code) !== "123456") throw err("Demo mode: enter code 123456.");
    return done({ ok: true });
  }
  if (path === "/api/auth/me") return { id: 1, username: state.user?.username || "demo", email: state.user?.email || "demo@condext.app", emailVerified: true, igUsername: state.profile.instagram_username, setupCompleted: true, demo: true };
  if (path === "/api/account/email") return done({ ok: true, devMode: true });
  if (path === "/api/account/email/verify") return done({ ok: true });

  if (path === "/api/profile" && method === "GET") return { profile: state.profile };
  if (path === "/api/profile" && method === "POST") {
    // Setup sends FormData in the real app; demo converts it in Setup.jsx to a plain object.
    const b = body;
    let services = b.services;
    if (typeof services === "string") { try { services = JSON.parse(services); } catch { services = []; } }
    state.profile = {
      ...state.profile, ...b,
      posts_per_week: Number(b.posts_per_week || 3),
      instagram_username: String(b.instagram_url || "").replace(/^@/, "").split("/").pop() || state.profile.instagram_username,
      services: (services || []).filter((s) => s.name?.trim()),
      logo_path: null, setup_completed: 1,
    };
    if (!state.profile.services.length) state.profile.services = [{ name: "your best seller", price: "" }];
    return done({ ok: true, profileId: 1 });
  }

  if (path === "/api/analysis/status") return { metaAppConfigured: false, demo: true };
  if (path === "/api/analysis/latest") return { snapshot: state.snapshot };
  if (path === "/api/analysis/sync" && method === "POST") {
    state.snapshot = { ...state.snapshot, synced_at: iso(new Date()) };
    return done({ ok: true, source: "demo-sample", snapshot: state.snapshot });
  }

  if (path === "/api/plans" && method === "GET") return { plans: state.plans.filter((p) => !p.deleted_at).map((p) => planView(state, p)) };
  if (path === "/api/plans/trash") return { plans: state.plans.filter((p) => p.deleted_at).map((p) => planView(state, p)) };
  if (path === "/api/plans" && method === "POST") {
    const plan = makePlan(state, body.period === "month" ? "month" : "week");
    return done({ ok: true, planId: plan.id, title: plan.title, count: planView(state, plan).post_count, aiPowered: false, suggestionSource: "demo-built-in" });
  }
  let m = path.match(/^\/api\/plans\/(\d+)$/);
  if (m && method === "GET") {
    const plan = state.plans.find((p) => p.id === Number(m[1]) && !p.deleted_at);
    if (!plan) throw err("Plan not found");
    return { plan: planView(state, plan), posts: state.posts.filter((p) => p.plan_id === plan.id) };
  }
  if (m && method === "DELETE") {
    const plan = state.plans.find((p) => p.id === Number(m[1]));
    if (plan) plan.deleted_at = iso(new Date());
    return done({ ok: true });
  }
  m = path.match(/^\/api\/plans\/(\d+)\/(more|finalize|restore|permanent)$/);
  if (m) {
    const plan = state.plans.find((p) => p.id === Number(m[1]));
    if (!plan) throw err("Plan not found");
    if (m[2] === "more") {
      const posts = state.posts.filter((p) => p.plan_id === plan.id);
      const last = posts.length ? new Date(posts[posts.length - 1].scheduled_date) : new Date();
      last.setDate(last.getDate() + 2);
      const post = makePost(state, plan.id, fmt(last), posts.length + 3, posts.map((p) => p.title));
      return done({ ok: true, postId: post.id });
    }
    if (m[2] === "finalize") { plan.status = "finalized"; plan.finalized_at = iso(new Date()); }
    if (m[2] === "restore") plan.deleted_at = null;
    if (m[2] === "permanent") {
      state.plans = state.plans.filter((p) => p.id !== plan.id);
      state.posts = state.posts.filter((p) => p.plan_id !== plan.id);
    }
    return done({ ok: true });
  }
  m = path.match(/^\/api\/plan-posts\/(\d+)$/);
  if (m && method === "PATCH") {
    const post = state.posts.find((p) => p.id === Number(m[1]));
    if (!post) throw err("Post not found");
    Object.assign(post, body);
    if (body.template) post.template = body.template;
    return done({ ok: true });
  }
  m = path.match(/^\/api\/plan-posts\/(\d+)\/(caption|replace)$/);
  if (m) {
    const post = state.posts.find((p) => p.id === Number(m[1]));
    if (!post) throw err("Post not found");
    if (m[2] === "caption") {
      const p = state.profile;
      post.caption = `${post.hook || post.title}\n\n${post.idea}\n\n${post.details?.offer ? post.details.offer + "\n\n" : ""}${post.details?.exactWords ? post.details.exactWords + "\n\n" : ""}${post.details?.cta || "DM us to order"} — ${p.business_name}${p.city_area ? ", " + p.city_area : ""}\n\n#${String(p.business_name).replace(/[^A-Za-z0-9]/g, "")} #${String(p.city_area || "Pakistan").replace(/[^A-Za-z0-9]/g, "")} #FoodLovers (demo caption)`;
      return done({ ok: true, caption: post.caption, captionSource: "demo-built-in" });
    }
    const siblings = state.posts.filter((p) => p.plan_id === post.plan_id && p.id !== post.id).map((p) => p.title);
    const idx = state.posts.indexOf(post);
    const freshState = { ...state, posts: [] };
    const fresh = makePost(freshState, post.plan_id, post.scheduled_date, post.id + 5, [...siblings, post.title]);
    fresh.id = post.id; fresh.caption = "";
    state.posts[idx] = fresh;
    return done({ ok: true, post: fresh });
  }
  throw err(`Demo mode: ${method} ${path} is not available in the static demo.`);
}
