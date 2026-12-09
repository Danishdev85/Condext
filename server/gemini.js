import dotenv from "dotenv";
dotenv.config();

const KEY = process.env.GEMINI_API_KEY || "";
const MODEL = process.env.GEMINI_MODEL || "gemini-flash-latest";
const TIMEOUT_MS = Math.min(90000, Math.max(5000, Number(process.env.GEMINI_TIMEOUT_MS || 45000)));

export const geminiReady = () => !!KEY;
export const geminiStatus = () => ({ configured: !!KEY, model: MODEL, timeoutMs: TIMEOUT_MS });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
/* Key travels in a header, never in the URL (URLs end up in logs).
   One retry on rate-limit/server errors; timeouts and bad JSON fail fast
   so the caller can fall back to the built-in engine. Errors are logged
   with status only, never the key or prompt. */
async function geminiJSON(prompt) {
  let lastErr;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(MODEL)}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": KEY },
          body: JSON.stringify({
            contents: [{ parts: [{ text: prompt }] }],
            generationConfig: { responseMimeType: "application/json", temperature: 0.9 },
          }),
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
      if (!res.ok) {
        const err = new Error(`Gemini HTTP ${res.status}`);
        err.status = res.status;
        throw err;
      }
      const data = await res.json();
      const text = data?.candidates?.[0]?.content?.parts?.map((x) => x.text || "").join("") || "";
      if (!text) throw new Error("Gemini returned no text");
      try { return JSON.parse(text); }
      catch { throw new Error("Gemini returned invalid JSON"); }
    } catch (e) {
      lastErr = e;
      const retryable = e.status === 429 || (e.status >= 500 && e.status < 600);
      console.error(`[condext] Gemini attempt ${attempt + 1} failed:`, e.name === "TimeoutError" ? `timeout after ${TIMEOUT_MS}ms` : e.message);
      if (!retryable || attempt === 1) break;
      await sleep(1500);
    }
  }
  throw lastErr;
}

const langNote = (language) =>
  language === "mix" ? "Write ideas so captions can mix English and Roman Urdu naturally."
  : language === "roman_urdu" ? "The audience reads Roman Urdu; keep ideas suited to Roman Urdu captions."
  : "The audience reads English.";

const parseJ = (v, fb) => {
  if (v === null || v === undefined) return fb;
  if (typeof v === "object") return v;
  try { return JSON.parse(v); } catch { return fb; }
};

export async function generateSuggestionsAI(profile, services, snapshot, count, avoidTitles = []) {
  const prompt = `You are Condext, an expert AI content strategist for a small business. Your ideas must feel current, specific and scroll-stopping, never generic.
Business: ${profile.business_name} (${profile.business_type}${profile.custom_type ? ", " + profile.custom_type : ""})
Sells/offers: ${services.map((s) => s.name + (s.price ? " (" + s.price + ")" : "")).join(", ") || "general services"}
Target customers: ${profile.target_customers || "local customers"}
Area: ${profile.city_area || ""}
Tone: ${profile.tone || "Friendly"}
${langNote(profile.language)}
Instagram analysis: followers ${snapshot?.followers ?? "unknown"}, health score ${snapshot?.health_score ?? "unknown"}, findings: ${(parseJ(snapshot?.findings, [])).map((f) => f.text).join(" | ") || "none yet"}
Create exactly ${count} content suggestions covering EVERY type of content a growing account needs: offers/promotions, tips/education, product/service highlights, customer reviews/stories, behind the scenes, and festival/occasion posts. Formats must vary across: single, carousel, reel, story, and reels should be well represented because they drive discovery.

TREND PLAYBOOK — build ideas on these proven, currently-performing formats (adapt each to THIS business, its services and its customers):
- Hook-first reels: the first 3 seconds decide everything; every reel idea MUST include a "hook" line that creates curiosity or calls out a pain ("Stop scrolling if you...", "Nobody tells you this about...", "POV: ...").
- POV reels: "POV: you finally found a ${profile.business_type} that..." style, filmed simply.
- Before/after transformation reels (start with the result, then the process).
- Myth-busting: "3 myths about ... that cost you money" as reel or carousel.
- Save-worthy carousels: checklists, price guides, "things to check before you book" — content people save.
- Relatable niche humor / meme-style post the target customer would share with a friend.
- Day-in-the-life / satisfying process behind-the-scenes reels (real work, real people).
- FAQ reels that answer real customer questions and objections (price, time, quality).
- Customer transformation stories and review spotlights (social proof).
- Story engagement series: polls, question boxes, this-or-that, countdown to an offer.
- Occasion/festival hooks tied to what this audience celebrates.
- Trending audio: for at least one reel, set "trend" to advise using a currently trending Instagram audio (describe the vibe, e.g. "a trending upbeat audio"), never invent a specific song title.
Rules: NEVER invent prices, discounts, deadlines, reviews, statistics or offers. Use only prices listed above; if an idea needs an offer, tell the owner to add their real offer. Titles must be specific to THIS business (use its services and prices where natural), no filler titles like "More about X". Use the analysis findings: if reels performed best, lean into personal reels; if carousels are missing, include save-worthy carousels. Every idea gets a "hook" (the opening line/first-3-seconds text; for posts/carousels, the first line that stops the scroll) and a "trend" (one short line naming the format/trend it rides, or "" when it is a classic post).
Avoid repeating these titles: ${avoidTitles.join(" | ") || "none"}
Return ONLY a JSON array of objects: {"title": "...", "idea": "1-2 sentence plain description of exactly what to film/post", "hook": "...", "trend": "...", "category": "offer|tip|highlight|review|behind_scenes|festival", "format": "single|carousel|reel|story"}`;
  const out = await geminiJSON(prompt);
  if (!Array.isArray(out) || out.length === 0) throw new Error("Bad AI response: not a non-empty array");
  const CATS_OK = ["offer", "tip", "highlight", "review", "behind_scenes", "festival"];
  const FMT_OK = ["single", "carousel", "reel", "story"];
  const clean = out
    .filter((s) => s && typeof s === "object" && String(s.title || "").trim() && String(s.idea || "").trim())
    .slice(0, count)
    .map((s) => ({
      title: String(s.title).trim().slice(0, 190),
      idea: String(s.idea).trim().slice(0, 1000),
      hook: String(s.hook || "").trim().slice(0, 255),
      trend: String(s.trend || "").trim().slice(0, 255),
      category: CATS_OK.includes(s.category) ? s.category : "highlight",
      format: FMT_OK.includes(s.format) ? s.format : "single",
    }));
  if (clean.length < Math.min(count, 1)) throw new Error("Bad AI response: no usable suggestions");
  // Top up from the built-in engine if Gemini returned fewer than asked.
  if (clean.length < count) {
    const extra = generateSuggestionsLocal(profile, services, snapshot, count - clean.length,
      [...avoidTitles, ...clean.map((c) => c.title)]);
    clean.push(...extra);
  }
  return clean;
}

export async function generateCaptionAI(profile, post, details) {
  const prompt = `Write one Instagram caption for this post.
Business: ${profile.business_name} (${profile.business_type}). Tone: ${profile.tone || "Friendly"}. Area: ${profile.city_area || ""}.
Language rule: ${profile.language === "mix" ? "Mix English and Roman Urdu naturally" : profile.language === "roman_urdu" ? "Mostly Roman Urdu" : "English"}.
Post idea: ${post.title} — ${post.idea || ""}
Details from the owner: service=${details.service || "general"}, offer=${details.offer || "none"}, must include these exact words if given: ${details.exactWords || "none"}, call to action: ${details.cta || "DM us"}.
Never invent prices, discounts or reviews; use only the details given. Keep it friendly, 3-6 short lines, end with the call to action, then 4-6 relevant hashtags on the last line. Return ONLY JSON: {"caption": "..."}`;
  const out = await geminiJSON(prompt);
  const caption = typeof out?.caption === "string" ? out.caption.trim() : "";
  if (!caption) throw new Error("Bad AI response: empty caption");
  return caption.slice(0, 2200);
}

/* ---------------- Built-in generator (no API key needed) ----------------
   Uses the business profile + account analysis so plans are still personal. */
const CATS = ["offer", "tip", "highlight", "review", "behind_scenes", "festival"];
const FORMATS = ["single", "carousel", "reel", "story"];

export function generateSuggestionsLocal(profile, services, snapshot, count, avoidTitles = []) {
  const name = profile.business_name || "your business";
  const type = (profile.custom_type || profile.business_type || "business").trim();
  const typeL = type.toLowerCase();
  const area = profile.city_area || "your area";
  const audience = (profile.target_customers || "").trim() || `people in ${area} looking for a ${typeL} they can trust`;
  const tone = (profile.tone || "Friendly").trim();
  const toneL = tone.toLowerCase();
  const platforms = profile.platforms || "instagram";
  const platformNote = platforms === "both" ? "Post it on Instagram and Facebook, same idea, caption adjusted for each."
    : platforms === "facebook" ? "Made for Facebook: a little more explanation in the caption works well there."
    : "Made for Instagram: strong first line, save/share friendly.";
  const langNote2 = profile.language === "roman_urdu" ? "Caption in Roman Urdu, the way your customers actually talk."
    : profile.language === "mix" ? "Caption mixing English and Roman Urdu naturally."
    : "Caption in simple, clear English.";
  const svc = (services || []).filter((s) => s?.name?.trim());
  const list = svc.length ? svc : [{ name: `your main ${typeL} service`, price: "" }];
  const mix = parseJ(snapshot?.content_mix, null);
  const best = parseJ(snapshot?.best_post, null);
  const findings = parseJ(snapshot?.findings, []) || [];
  const priceOf = (s) => (s.price ? ` Your listed price is ${s.price}; use only that figure, do not add a discount unless you decide one.` : " Do not state a price in this post unless you add your real price first.");

  // Audience-aware openers, rotated so hooks do not repeat inside one plan.
  const audienceHooks = [
    `If you are ${audience}, read this before you book.`,
    `Stop scrolling if you have been putting this off.`,
    `The question ${audience} ask us most, answered honestly.`,
    `Nobody explains this part clearly, so we will.`,
    `Save this for the day you actually need it.`,
    `Three things to check before you spend anything.`,
  ];
  let hookIdx = 0;
  const nextHook = (specific) => specific || audienceHooks[hookIdx++ % audienceHooks.length];

  const pool = [];
  list.forEach((s, i) => {
    const S = s.name.trim();
    pool.push(
      { category: "highlight", format: i % 2 ? "carousel" : "single",
        title: `${S}: who it is for, and who should skip it`,
        hook: nextHook(`Honest answer: ${S} is not for everyone. Here is who it helps most.`),
        trend: "Honest-fit post, naming who should skip builds more trust than selling to everyone",
        idea: `For ${name} (${typeL}, ${area}): slide/photo 1 names who ${S} suits (${audience}), slide 2 names who should choose something else, slide 3 is how to ask. Tone: ${toneL}. ${platformNote} ${langNote2}${priceOf(s)}` },
      { category: "tip", format: "carousel",
        title: `Before you book ${S}: a 4-point checklist`,
        hook: nextHook(`Check these 4 things before booking ${S}, point 3 is the one people forget.`),
        trend: "Save-worthy checklist carousel",
        idea: `One check per slide, written for ${audience}: what to ask, what to confirm, what a good answer sounds like, and one red flag. End with ${name} inviting questions, no hard sell. ${platformNote}` },
      { category: "behind_scenes", format: "reel",
        title: `How ${S} actually happens at ${name}`,
        hook: nextHook(`POV: you booked ${S} at ${name}. Here is what happens next.`),
        trend: "Process / POV reel, start with the finished result, then the steps",
        idea: `Film the real steps of ${S} in order, 20-35 seconds, captions on screen for silent viewers. Show hands, tools/materials and the final check. Keep it ${toneL}, real work over stock-looking shots. ${langNote2}` },
      { category: "tip", format: "reel",
        title: `${S} myths that waste your money`,
        hook: nextHook(`3 myths about ${S} that quietly cost ${audience} money.`),
        trend: "Myth-busting hook-first reel",
        idea: `Face to camera or voiceover over work clips: myth, truth, what to do instead, three rounds. Only claim what ${name} can prove in its own work; no invented statistics. ${platformNote}` },
      { category: "highlight", format: "reel",
        title: `Before, during, after: ${S}`,
        hook: nextHook("Start with the after. Then rewind."),
        trend: "Before/after transformation reel",
        idea: `Open on the finished ${S} result, cut to the starting point, then two or three in-between moments. Ask the customer first and credit them only with permission. ${priceOf(s)}` },
      { category: "offer", format: "story",
        title: `This week at ${name}: ${S} questions open`,
        hook: nextHook(`Thinking about ${S}? Ask us anything today.`),
        trend: "Story question box + poll, warm-audience engagement without inventing an offer",
        idea: `Story series: poll (${S} now or later?), question box, then answer the best two questions on camera. If YOU want to add a real offer or deadline, add it in the post details; Condext will not invent one. ${platformNote}` },
    );
  });

  pool.push(
    { category: "tip", format: "reel", title: `What a good ${typeL} should tell you upfront`,
      hook: nextHook(`A good ${typeL} tells you these things before taking your money.`),
      trend: "Trust / transparency reel",
      idea: `List what ${name} confirms before starting: scope, time, total cost basis, and what happens if plans change. Written for ${audience} in ${area}. Only state policies ${name} actually follows.` },
    { category: "review", format: "single", title: "One real customer, in their own words",
      hook: nextHook("Real words beat polished claims."),
      trend: "Social proof, permission-first",
      idea: `Ask one recent customer for two honest lines and permission to post them with the work photo. If nobody agrees yet, post the request itself and collect replies; never write a fake review.` },
    { category: "review", format: "reel", title: "From first message to finished work",
      hook: nextHook("Watch the last 5 seconds, that reaction is the point."),
      trend: "Customer journey story reel",
      idea: `Tell one real job at ${name}: the problem, the choice made, the result. Use only a real customer story with permission; otherwise film your own walkthrough of a typical job and label it as such.` },
    { category: "behind_scenes", format: "reel", title: `A working day at ${name}`,
      hook: nextHook(`POV: a normal working day at ${name}, no filter.`),
      trend: "Day-in-the-life reel",
      idea: `Six short clips: opening/prep, first job, a detail most people never see, a problem solved, finishing touches, closing. Tone: ${toneL}. ${langNote2}` },
    { category: "behind_scenes", format: "story", title: "You choose our next post",
      hook: nextHook("Your vote decides what we explain next."),
      trend: "Story poll series",
      idea: `Two polls pitting real topics for ${audience} against each other (for example ${list[0].name} basics vs common mistakes). Post the winner within 48 hours and say the audience chose it.` },
    { category: "tip", format: "carousel", title: `Questions to ask any ${typeL} before paying`,
      hook: nextHook("Ask these 5 questions. A good answer is specific."),
      trend: "Save-worthy buyer-guide carousel",
      idea: `Five questions ${audience} should ask, what a clear answer sounds like, and how ${name} answers each one. No competitor names, no invented claims. ${platformNote}` },
    { category: "highlight", format: "reel", title: `New here? Start with this`,
      hook: nextHook(`New to ${name}? This 30-second tour is for you.`),
      trend: "Pinned intro reel for profile visitors",
      idea: `Who ${name} helps (${audience}), the main services (${list.map((s) => s.name).join(", ")}), where (${area}), and exactly how to contact you. Pin it to the profile.` },
    { category: "festival", format: "single", title: "Mark the next occasion your customers care about",
      hook: nextHook("A warm wish first, business second."),
      trend: "Occasion post, only when a real occasion is near",
      idea: `Check the calendar for the next occasion ${audience} actually celebrate. Post genuine wishes from ${name}; add an offer only if you have decided a real one, with its real terms.` },
    { category: "offer", format: "single", title: "What working with us includes, plainly",
      hook: nextHook("No fine print. Here is exactly what is included."),
      trend: "Clear-scope value post instead of a discount claim",
      idea: `Lay out what a customer gets from ${name}, step by step, and what is not included. If you run a real promotion, add its exact terms in the details; otherwise this post sells clarity, not a discount.${list[0]?.price ? ` Listed starting point: ${list[0].name} ${list[0].price}.` : ""}` },
  );
  if (svc.some((s) => s.price)) {
    pool.push({ category: "tip", format: "carousel", title: "Our listed prices, and what changes them",
      hook: nextHook("Honest prices, and the reasons they move."),
      trend: "Price-transparency carousel using only owner-listed prices",
      idea: `One slide per service using ONLY your listed prices (${svc.filter((s) => s.price).map((s) => `${s.name}: ${s.price}`).join("; ")}), plus what makes a job cost more or less. Do not add figures you have not set.` });
  }
  if (best?.type === "reel") {
    pool.unshift({ category: "behind_scenes", format: "reel", title: `The face behind ${name}`,
      hook: nextHook("Your best post was a reel. Your audience wants the person, so here they are."),
      trend: "Personal intro reel, based on your own account data",
      idea: `Your synced data shows a reel performed best. Film a short personal intro for ${audience}: who you are, what ${name} does in ${area}, one thing you refuse to compromise on.` });
  }
  if (mix && mix.carousels === 0) {
    pool.unshift({ category: "tip", format: "carousel", title: `Save this: ${typeL} basics in 5 slides`,
      hook: nextHook("Save this before your next booking."),
      trend: "Save-worthy carousel, your synced account has none in recent posts",
      idea: `Your recent posts include no carousels. Teach five basics ${audience} get wrong, one per slide, ${toneL} tone. ${platformNote}` });
  }
  if (findings.some((f) => /no website link/i.test(f.text || ""))) {
    pool.push({ category: "highlight", format: "story", title: "One tap to reach us",
      hook: nextHook("Everything you need is one tap away now."),
      trend: "Bio-link fix announcement story",
      idea: `Your sync found no website link in the bio. Add your real link first, then run this story showing where it leads and what visitors can do there.` });
  }

  const seen = new Set((avoidTitles || []).map((t) => String(t).toLowerCase()));
  const byCat = {};
  pool.forEach((p) => { (byCat[p.category] = byCat[p.category] || []).push(p); });
  const picks = [];
  // Greedy balanced pick: rotate categories, but prefer candidates whose
  // service and format have been used least, so a month plan spreads across
  // all services instead of repeating the first one.
  const svcOf = (p) => list.find((s) => p.title.toLowerCase().includes(s.name.trim().toLowerCase()))?.name || "";
  let guard = 0;
  while (picks.length < count && guard++ < 300) {
    let progressed = false;
    for (const cat of CATS) {
      if (picks.length >= count) break;
      const candidates = (byCat[cat] || []).filter((p) => !seen.has(p.title.toLowerCase()) && !picks.includes(p));
      if (!candidates.length) continue;
      const score = (p) =>
        picks.filter((x) => svcOf(x) && svcOf(x) === svcOf(p)).length * 3 +
        picks.filter((x) => x.format === p.format).length +
        (picks.at(-1)?.format === p.format ? 2 : 0);
      candidates.sort((a, b) => score(a) - score(b));
      picks.push(candidates[0]);
      progressed = true;
    }
    if (!progressed) break;
  }
  // Deterministic varied fillers (never "More about X (n)"): rotate angle x service.
  const angles = [
    (s) => ({ title: `${s}: the detail most people miss`, format: "reel", category: "tip",
      hook: `The small detail in ${s} that changes the result.`,
      idea: `Zoom into one detail of ${s} at ${name}, explain why it matters to ${audience}, show it done well.` }),
    (s) => ({ title: `${s} or the alternative? How to choose`, format: "carousel", category: "tip",
      hook: `Choosing between options? Use these 3 tests.`,
      idea: `Compare ${s} with the common alternative honestly: cost basis, time, best fit. Recommend the alternative when it truly fits better.` }),
    (s) => ({ title: `Your ${s} questions, answered part by part`, format: "reel", category: "tip",
      hook: "You asked. Short, honest answers.",
      idea: `Answer three real questions about ${s} collected from comments, DMs or the shop floor. Invite the next round in comments.` }),
    (s) => ({ title: `A week of ${s} at ${name}, in 30 seconds`, format: "reel", category: "behind_scenes",
      hook: "Seven days, thirty seconds, real work.",
      idea: `One clip per day of ${s} work at ${name}, stitched with dates. Shows consistency better than any claim.` }),
    (s) => ({ title: `${s}: what happens if you wait`, format: "single", category: "highlight",
      hook: "Waiting has a cost too. Here is the honest version.",
      idea: `Explain, without scare tactics, what changes when ${audience} delay ${s}, and when waiting is actually fine.` }),
    (s) => ({ title: `Poll: what should we show next about ${s}?`, format: "story", category: "behind_scenes",
      hook: "Two choices. You decide.",
      idea: `Story poll with two concrete ${s} topics, then deliver the winner and credit the voters.` }),
  ];
  let ai = 0;
  while (picks.length < count) {
    const s = list[ai % list.length].name.trim();
    const a = angles[Math.floor(ai / list.length) % angles.length](s);
    ai++;
    if (seen.has(a.title.toLowerCase()) || picks.some((p) => p.title === a.title)) {
      if (ai > count * list.length * angles.length + 50) break;
      continue;
    }
    picks.push({ ...a, trend: "Varied angle on a core service, keeps a month plan from repeating itself",
      idea: `${a.idea} Tone: ${toneL}. ${platformNote} ${langNote2}` });
  }
  return picks.slice(0, count);
}


export function generateCaptionLocal(profile, post, details) {
  const name = profile.business_name;
  const service = details.service || "";
  const offer = details.offer ? `\n${details.offer}` : "";
  const exact = details.exactWords ? `\n${details.exactWords}` : "";
  const cta = details.cta || "DM us to book yours";
  const tags = `#${name.replace(/[^A-Za-z0-9]/g, "")} #${(profile.business_type || "Business").replace(/[^A-Za-z0-9]/g, "")} #SmallBusiness #Pakistan`;
  if (profile.language === "roman_urdu" || profile.language === "mix") {
    return `${post.hook_line || post.title}\n\n${service ? service + " ab " + name + " par. " : ""}${profile.city_area ? profile.city_area + " mein " : ""}kaam saaf, baat seedhi, aur har cheez pehle confirm.${offer}${exact}\n\nOrder ya booking ke liye: ${cta}\n\n${tags}`;
  }
  return `${post.hook_line || post.title}\n\n${service ? `At ${name}: ${service}. ` : ""}${profile.target_customers ? `Made for ${profile.target_customers}. ` : ""}Clear scope, honest terms, confirmed before we start.${offer}${exact}\n\n${cta}\n\n${tags}`;
}
