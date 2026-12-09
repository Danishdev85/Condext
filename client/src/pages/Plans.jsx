import { useEffect, useState } from "react";
import { api, getToken } from "../lib/api";

const CAT_LABEL = { offer: " Offer", tip: " Tip", highlight: " Highlight", review: " Review", behind_scenes: " Behind the scenes", festival: " Festival" };
const FMT_LABEL = { single: " Single post", carousel: " Carousel", reel: " Reel", story: " Story" };
const CTAS = ["DM us to order", "DM us to book", "WhatsApp us to order", "Visit us today", "Comment below to order", "Save this post"];
const TEMPLATES = [{ id: "offer", label: "Offer design" }, { id: "tips", label: "Tips design" }, { id: "product", label: "Product design" }];

const parseDetails = (p) => { try { return typeof p.details === "string" ? JSON.parse(p.details) : (p.details || {}); } catch { return {}; } };

function PostCard({ post, services, onChange }) {
 const [open, setOpen] = useState(false);
 const [details, setDetails] = useState(parseDetails(post));
 const [caption, setCaption] = useState(post.caption || "");
 const [template, setTemplate] = useState(post.template || "product");
 const [designUrl, setDesignUrl] = useState("");
 const [busy, setBusy] = useState("");
 const [copied, setCopied] = useState(false);

 const saveDetails = async (d = details, t = template) => {
 await api(`/api/plan-posts/${post.id}`, { method: "PATCH", body: { details: d, template: t } }).catch(() => {});
 };
 const genCaption = async () => {
 setBusy("caption");
 await saveDetails();
 try {
 const r = await api(`/api/plan-posts/${post.id}/caption`, { method: "POST" });
 setCaption(r.caption);
 setOpen(true);
 } finally { setBusy(""); }
 };
 const saveCaption = async () => { await api(`/api/plan-posts/${post.id}`, { method: "PATCH", body: { caption } }).catch(() => {}); };
 const replace = async () => {
 setBusy("replace");
 try {
 const r = await api(`/api/plan-posts/${post.id}/replace`, { method: "POST" });
 onChange(r.post);
 setCaption(""); setDesignUrl("");
 } finally { setBusy(""); }
 };
 const showDesign = async () => {
 setBusy("design");
 await saveDetails();
 try {
 const res = await fetch(`/api/plan-posts/${post.id}/design.svg`, { headers: { Authorization: `Bearer ${getToken()}` } });
 const blob = await res.blob();
 setDesignUrl(URL.createObjectURL(blob));
 setOpen(true);
 } finally { setBusy(""); }
 };
 const copyCaption = async () => {
 try { await navigator.clipboard.writeText(caption); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* clipboard blocked */ }
 };

 return (
 <div className="card p-6 flex flex-col">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="text-sm font-extrabold text-carrot-700 bg-carrot-50 border border-carrot-100 rounded-full px-3 py-1">
 {new Date(post.scheduled_date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
 </span>
 <span className="chip !py-1 !px-3 text-xs">{CAT_LABEL[post.category] || post.category}</span>
 <span className="chip !py-1 !px-3 text-xs">{FMT_LABEL[post.format] || post.format}</span>
 </div>
 <h3 className="font-extrabold text-lg leading-snug mt-3">{post.title}</h3>
 <p className="text-sm font-medium text-cocoa/60 leading-relaxed mt-1.5 flex-1">{post.idea}</p>
 {post.hook && <p className="text-sm font-semibold text-cocoa/80 mt-2"> Hook: <span className="font-medium">“{post.hook}”</span></p>}
 {post.trend && <p className="text-xs font-semibold text-carrot-700 bg-carrot-50 border border-carrot-100 rounded-lg px-2.5 py-1.5 mt-2"> Trend: {post.trend}</p>}

 <div className="flex flex-wrap gap-2 mt-4">
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => setOpen(!open)}>{open ? "Close" : " Details"}</button>
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={genCaption} disabled={busy}>{busy === "caption" ? "..." : " Caption"}</button>
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={showDesign} disabled={busy}>{busy === "design" ? "..." : " Design"}</button>
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={replace} disabled={busy}>{busy === "replace" ? "..." : "↻ New idea"}</button>
 </div>

 {open && (
 <div className="mt-5 pt-5 border-t border-carrot-100 space-y-4">
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Which service/product is this about?</label>
 <select className="input !py-2.5" value={details.service || ""} onChange={(e) => setDetails({ ...details, service: e.target.value })}>
 <option value="">General post</option>
 {services.map((s) => <option key={s.name} value={s.name}>{s.name}{s.price ? ` — ${s.price}` : ""}</option>)}
 </select>
 </div>
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Offer or price to mention (optional)</label>
 <input className="input !py-2.5" value={details.offer || ""} onChange={(e) => setDetails({ ...details, offer: e.target.value })} placeholder="e.g. 20% off this week only" />
 </div>
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Exact words you want in it (optional)</label>
 <input className="input !py-2.5" value={details.exactWords || ""} onChange={(e) => setDetails({ ...details, exactWords: e.target.value })} placeholder="e.g. Free delivery in Gulgasht" />
 </div>
 <div className="grid grid-cols-2 gap-3">
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Call to action</label>
 <select className="input !py-2.5" value={details.cta || CTAS[0]} onChange={(e) => setDetails({ ...details, cta: e.target.value })}>
 {CTAS.map((c) => <option key={c}>{c}</option>)}
 </select>
 </div>
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Design style</label>
 <select className="input !py-2.5" value={template} onChange={(e) => { setTemplate(e.target.value); setDesignUrl(""); }}>
 {TEMPLATES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}
 </select>
 </div>
 </div>
 <button className="btn-primary !py-2.5 !px-5 text-sm" onClick={() => saveDetails()}>Save details </button>

 {caption && (
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Caption (edit freely)</label>
 <textarea className="input !py-3 min-h-[130px] text-[15px] leading-relaxed" value={caption}
 onChange={(e) => setCaption(e.target.value)} onBlur={saveCaption} />
 <button className="btn-outline !py-2 !px-4 text-sm mt-2" onClick={copyCaption}>{copied ? "Copied " : " Copy caption"}</button>
 </div>
 )}
 {designUrl && (
 <div>
 <label className="block text-xs font-bold text-cocoa/50 uppercase tracking-wide mb-1.5">Your post design</label>
 <img src={designUrl} alt="Post design" className="w-full max-w-[320px] rounded-2xl border border-carrot-100 shadow" />
 <a href={designUrl} download={`condext-design-${post.id}.svg`} className="btn-outline !py-2 !px-4 text-sm mt-3 inline-block"> Download design</a>
 </div>
 )}
 </div>
 )}
 </div>
 );
}

export default function Plans() {
 const [plans, setPlans] = useState([]);
 const [current, setCurrent] = useState(null);
 const [posts, setPosts] = useState([]);
 const [services, setServices] = useState([]);
 const [busy, setBusy] = useState("");
 const [note, setNote] = useState("");

 const loadPlans = async () => {
 const r = await api("/api/plans").catch(() => ({ plans: [] }));
 setPlans(r.plans);
 };
 useEffect(() => {
 loadPlans();
 api("/api/profile").then((r) => {
 // services come embedded in the profile object
 if (r.profile?.services) setServices(r.profile.services);
 }).catch(() => {});
 }, []);

 const create = async (period) => {
 setBusy(period); setNote("");
 try {
 const r = await api("/api/plans", { method: "POST", body: { period } });
 setNote(r.aiPowered ? "Plan created with Gemini AI." : "Plan created. (Gemini key not connected yet, so Condext used its built-in idea engine — add the free key and plans get even more personal.)");
 await loadPlans();
 openPlan(r.planId);
 } catch (e) { setNote(e.message); } finally { setBusy(""); }
 };

 const openPlan = async (id) => {
 const r = await api(`/api/plans/${id}`).catch(() => null);
 if (r) { setCurrent(r.plan); setPosts(r.posts); }
 };
 const refreshCurrent = async () => { if (current) openPlan(current.id); };
 const more = async () => { await api(`/api/plans/${current.id}/more`, { method: "POST" }); refreshCurrent(); };
 const finalize = async () => { await api(`/api/plans/${current.id}/finalize`, { method: "POST" }); await loadPlans(); refreshCurrent(); };
 const trash = async (id) => { await api(`/api/plans/${id}`, { method: "DELETE" }); if (current?.id === id) { setCurrent(null); setPosts([]); } loadPlans(); };

 return (
 <div>
 <div className="flex flex-wrap items-end gap-3">
 <div className="flex-1 min-w-[220px]">
 <h1 className="text-3xl font-extrabold tracking-tight">Plans</h1>
 <p className="text-cocoa/55 font-medium mt-1">Condext suggests, you approve. Change anything, reject anything, it always has another idea.</p>
 </div>
 {current && <button className="btn-outline" onClick={() => { setCurrent(null); setPosts([]); }}>← All plans</button>}
 </div>

 {!current && (
 <>
 <div className="grid sm:grid-cols-2 gap-5 mt-7">
 <button onClick={() => create("week")} disabled={busy} className="card p-7 text-left hover:-translate-y-0.5 transition-transform">
 <div className="text-4xl"></div>
 <div className="font-extrabold text-xl mt-3">1 Week Plan</div>
 <p className="text-cocoa/55 font-medium mt-1">A focused plan for the coming week, on your posting days.</p>
 <span className="btn-primary inline-block mt-5 !py-2.5">{busy === "week" ? "Creating..." : "Create week plan →"}</span>
 </button>
 <button onClick={() => create("month")} disabled={busy} className="card p-7 text-left hover:-translate-y-0.5 transition-transform">
 <div className="text-4xl"></div>
 <div className="font-extrabold text-xl mt-3">Full Month Plan</div>
 <p className="text-cocoa/55 font-medium mt-1">Four weeks of content, balanced across offers, tips, reviews and more.</p>
 <span className="btn-primary inline-block mt-5 !py-2.5">{busy === "month" ? "Creating..." : "Create month plan →"}</span>
 </button>
 </div>
 {note && <div className="mt-5 text-sm font-semibold text-cocoa/70 bg-carrot-50 border border-carrot-100 rounded-xl px-4 py-3">{note}</div>}

 <h2 className="text-xl font-extrabold mt-9 mb-4">Your plans</h2>
 {plans.length === 0 && <p className="text-cocoa/50 font-medium">No plans yet. Create your first one above.</p>}
 <div className="space-y-3">
 {plans.map((p) => (
 <div key={p.id} className="card p-5 flex flex-wrap items-center gap-3">
 <div className="flex-1 min-w-[200px]">
 <div className="font-extrabold">{p.title}</div>
 <div className="text-sm font-medium text-cocoa/50">{p.post_count} posts · {p.period}</div>
 </div>
 <span className={"chip !py-1 !px-3 text-xs " + (p.status === "finalized" ? "chip-on" : "")}>{p.status === "finalized" ? " Finalized" : "Draft"}</span>
 <button className="btn-primary !py-2 !px-4 text-sm" onClick={() => openPlan(p.id)}>Open</button>
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => trash(p.id)}> Trash</button>
 </div>
 ))}
 </div>
 </>
 )}

 {current && (
 <>
 <div className="flex flex-wrap items-center gap-3 mt-6">
 <h2 className="text-2xl font-extrabold flex-1 min-w-[200px]">{current.title}</h2>
 <span className={"chip " + (current.status === "finalized" ? "chip-on" : "")}>{current.status === "finalized" ? " Finalized" : "Draft"}</span>
 <button className="btn-outline !py-2.5" onClick={more}>+ More suggestions</button>
 {current.status !== "finalized" && <button className="btn-primary !py-2.5" onClick={finalize}>Finalize plan </button>}
 <button className="btn-outline !py-2.5" onClick={() => trash(current.id)}> Move to trash</button>
 </div>
 <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 mt-6">
 {posts.map((p) => (
 <PostCard key={p.id} post={p} services={services}
 onChange={(updated) => setPosts((prev) => prev.map((x) => (x.id === updated.id ? { ...x, ...updated } : x)))} />
 ))}
 </div>
 </>
 )}
 </div>
 );
}
