import { useEffect, useState } from "react";
import { api, getToken } from "../lib/api";

const CAT_LABEL = { offer: " Offer", tip: " Tip", highlight: " Highlight", review: " Review", behind_scenes: " Behind the scenes", festival: " Festival" };
const FMT_LABEL = { single: " Single", carousel: " Carousel", reel: " Reel", story: " Story" };

function PlanDetail({ planId, onBack }) {
 const [data, setData] = useState(null);
 useEffect(() => { api(`/api/plans/${planId}`).then(setData).catch(() => setData(null)); }, [planId]);
 const downloadDesign = async (postId) => {
 const res = await fetch(`/api/plan-posts/${postId}/design.svg`, { headers: { Authorization: `Bearer ${getToken()}` } });
 const url = URL.createObjectURL(await res.blob());
 const a = document.createElement("a");
 a.href = url; a.download = `condext-design-${postId}.svg`; a.click();
 URL.revokeObjectURL(url);
 };
 if (!data) return <p className="text-cocoa/50 font-medium mt-6">Loading...</p>;
 return (
 <div className="mt-6">
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={onBack}>← Back to history</button>
 <h2 className="text-2xl font-extrabold mt-4">{data.plan.title}</h2>
 <p className="text-cocoa/55 font-medium mt-1">
 Finalized {data.plan.finalized_at ? new Date(data.plan.finalized_at).toLocaleDateString("en-GB", { day: "numeric", month: "long", year: "numeric" }) : ""} · {data.posts.length} posts
 </p>
 <div className="grid md:grid-cols-2 xl:grid-cols-3 gap-5 mt-6">
 {data.posts.map((p) => (
 <div key={p.id} className="card p-6">
 <div className="flex items-center gap-2 flex-wrap">
 <span className="text-sm font-extrabold text-carrot-700 bg-carrot-50 border border-carrot-100 rounded-full px-3 py-1">
 {new Date(p.scheduled_date).toLocaleDateString("en-GB", { weekday: "short", day: "numeric", month: "short" })}
 </span>
 <span className="chip !py-1 !px-3 text-xs">{CAT_LABEL[p.category] || p.category}</span>
 <span className="chip !py-1 !px-3 text-xs">{FMT_LABEL[p.format] || p.format}</span>
 </div>
 <h3 className="font-extrabold leading-snug mt-3">{p.title}</h3>
 {p.caption
 ? <p className="text-sm font-medium text-cocoa/60 leading-relaxed mt-2 whitespace-pre-line">{p.caption}</p>
 : <p className="text-sm font-medium text-cocoa/40 mt-2">No caption saved for this post.</p>}
 <button className="btn-outline !py-2 !px-4 text-sm mt-4" onClick={() => downloadDesign(p.id)}> Download design</button>
 </div>
 ))}
 </div>
 </div>
 );
}

export default function Tracking() {
 const [plans, setPlans] = useState([]);
 const [trash, setTrash] = useState([]);
 const [openId, setOpenId] = useState(null);
 const [confirmId, setConfirmId] = useState(null);

 const load = async () => {
 const r = await api("/api/plans").catch(() => ({ plans: [] }));
 setPlans(r.plans.filter((p) => p.status === "finalized"));
 const t = await api("/api/plans/trash").catch(() => ({ plans: [] }));
 setTrash(t.plans);
 };
 useEffect(() => { load(); }, []);

 const trashPlan = async (id) => { await api(`/api/plans/${id}`, { method: "DELETE" }); load(); };
 const restore = async (id) => { await api(`/api/plans/${id}/restore`, { method: "POST" }); load(); };
 const forever = async (id) => { await api(`/api/plans/${id}/permanent`, { method: "DELETE" }); setConfirmId(null); load(); };
 const daysLeft = (deletedAt) => Math.max(0, 30 - Math.floor((Date.now() - new Date(deletedAt).getTime()) / 86400000));

 if (openId) return <div><h1 className="text-3xl font-extrabold tracking-tight">Tracking</h1><PlanDetail planId={openId} onBack={() => setOpenId(null)} /></div>;

 return (
 <div>
 <h1 className="text-3xl font-extrabold tracking-tight">Tracking</h1>
 <p className="text-cocoa/55 font-medium mt-1">Every finalized plan, kept as history. Nothing is lost by accident — deleted plans rest in Trash for 30 days.</p>

 <h2 className="text-xl font-extrabold mt-8 mb-4">Finalized plans</h2>
 {plans.length === 0 && <p className="text-cocoa/50 font-medium">No finalized plans yet. Finalize a plan and it will live here.</p>}
 <div className="space-y-3">
 {plans.map((p) => (
 <div key={p.id} className="card p-5 flex flex-wrap items-center gap-3">
 <div className="flex-1 min-w-[200px]">
 <div className="font-extrabold">{p.title}</div>
 <div className="text-sm font-medium text-cocoa/50">
 {p.post_count} posts · finalized {p.finalized_at ? new Date(p.finalized_at).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" }) : ""}
 </div>
 </div>
 <span className="chip chip-on !py-1 !px-3 text-xs"> Finalized</span>
 <button className="btn-primary !py-2 !px-4 text-sm" onClick={() => setOpenId(p.id)}>Open</button>
 <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => trashPlan(p.id)}> Trash</button>
 </div>
 ))}
 </div>

 <h2 className="text-xl font-extrabold mt-10 mb-4"> Trash</h2>
 {trash.length === 0 && <p className="text-cocoa/50 font-medium">Trash is empty.</p>}
 <div className="space-y-3">
 {trash.map((p) => (
 <div key={p.id} className="card p-5 flex flex-wrap items-center gap-3 opacity-90">
 <div className="flex-1 min-w-[200px]">
 <div className="font-extrabold">{p.title}</div>
 <div className="text-sm font-medium text-cocoa/50">{p.post_count} posts · auto-deletes in {daysLeft(p.deleted_at)} days</div>
 </div>
 <button className="btn-primary !py-2 !px-4 text-sm" onClick={() => restore(p.id)}>↩ Restore</button>
 {confirmId === p.id
 ? <button className="btn-primary !py-2 !px-4 text-sm !bg-none" style={{ background: "#B91C1C" }} onClick={() => forever(p.id)}>Really delete forever?</button>
 : <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => setConfirmId(p.id)}>Delete forever</button>}
 </div>
 ))}
 </div>
 </div>
 );
}
