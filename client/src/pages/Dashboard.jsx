import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, DEMO_MODE } from "../lib/api";

const parse = (v) => { try { return typeof v === "string" ? JSON.parse(v) : v; } catch { return null; } };

function SecurityCard() {
 const [me, setMe] = useState(null);
 const [email, setEmail] = useState("");
 const [code, setCode] = useState("");
 const [msg, setMsg] = useState("");
 const [err, setErr] = useState("");
 const [busy, setBusy] = useState(false);
 const [editing, setEditing] = useState(false);

 const load = async () => {
 const m = await api("/api/auth/me").catch(() => null);
 setMe(m);
 if (m?.email) setEmail(m.email);
 };
 useEffect(() => { load(); }, []);

 const send = async () => {
 setBusy(true); setErr(""); setMsg("");
 try {
 const r = await api("/api/account/email", { method: "POST", body: { email } });
 setMsg(r.devMode
 ? "Code sent. (Development mode: no email service is connected yet, so the code is printed in the server log.)"
 : "Verification code sent to your email. It lasts 15 minutes.");
 setEditing(false);
 load();
 } catch (e) { setErr(e.message); } finally { setBusy(false); }
 };

 const verify = async () => {
 setBusy(true); setErr(""); setMsg("");
 try {
 await api("/api/account/email/verify", { method: "POST", body: { code } });
 setMsg("Email verified If you ever forget your password, this email brings you back in.");
 setCode("");
 load();
 } catch (e) { setErr(e.message); } finally { setBusy(false); }
 };

 if (!me) return null;
 const verified = me.emailVerified;
 const hasEmail = !!me.email;

 return (
 <section className="card p-7 mt-6">
 <div className="flex flex-wrap items-center gap-3">
 <h2 className="text-xl font-extrabold"> Account security</h2>
 {verified
 ? <span className="chip !py-1 !px-3 text-xs chip-on">Email verified </span>
 : <span className="chip !py-1 !px-3 text-xs">Email not verified</span>}
 </div>
 <p className="text-cocoa/55 font-medium mt-2">
 Your login is your <b>username or email</b> plus your password.
 {verified ? " Your verified email can reset your password if you ever forget it." : " Verify your email so a forgotten password never locks you out."}
 </p>
 {(!hasEmail || editing) ? (
 <div className="flex flex-col sm:flex-row gap-3 mt-5">
 <input className="input flex-1" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" />
 <button className="btn-primary !py-3" onClick={send} disabled={busy || !email}>{busy ? "Sending..." : "Send verification code"}</button>
 </div>
 ) : (
 <div className="flex flex-wrap items-center gap-3 mt-5">
 <span className="font-bold">{me.email}</span>
 {!verified && <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => setEditing(true)}>Change email</button>}
 {verified && <button className="btn-outline !py-2 !px-4 text-sm" onClick={() => setEditing(true)}>Change email</button>}
 </div>
 )}
 {hasEmail && !verified && !editing && (
 <div className="flex flex-col sm:flex-row gap-3 mt-4">
 <input className="input flex-1 tracking-[0.35em] font-bold" value={code} onChange={(e) => setCode(e.target.value)}
 placeholder="6-digit code" inputMode="numeric" maxLength={6} />
 <button className="btn-primary !py-3" onClick={verify} disabled={busy || code.length !== 6}>{busy ? "Checking..." : "Verify email "}</button>
 <button className="btn-outline !py-3" onClick={send} disabled={busy}>Resend code</button>
 </div>
 )}
 {msg && <div className="mt-4 text-sm font-semibold text-cocoa/70 bg-carrot-50 border border-carrot-100 rounded-xl px-4 py-3">{msg}</div>}
 {err && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{err}</div>}
 </section>
 );
}

export default function Dashboard() {
 const [profile, setProfile] = useState(null);
 const [snap, setSnap] = useState(null);
 const [latestPlan, setLatestPlan] = useState(null);
 const [syncing, setSyncing] = useState(false);
 const [syncMsg, setSyncMsg] = useState("");
 const [syncGuide, setSyncGuide] = useState("");
 const [manualUser, setManualUser] = useState("");
 const [igStatus, setIgStatus] = useState(null);
 const navigate = useNavigate();

 const load = async () => {
 const p = await api("/api/profile").catch(() => ({ profile: null }));
 setProfile(p.profile);
 const a = await api("/api/analysis/latest").catch(() => ({ snapshot: null }));
 setSnap(a.snapshot);
 const pl = await api("/api/plans").catch(() => ({ plans: [] }));
 setLatestPlan(pl.plans?.[0] || null);
 const st = await api("/api/analysis/status").catch(() => null);
 setIgStatus(st);
 };
 useEffect(() => { load(); }, []);

 const sync = async (username) => {
 setSyncing(true); setSyncMsg(""); setSyncGuide("");
 try {
 const r = await api("/api/analysis/sync", { method: "POST", body: username ? { username } : {} });
 setSnap(r.snapshot);
 setSyncMsg(DEMO_MODE ? "Demo sample data refreshed. Real Instagram sync needs the full hosted version." : r.source === "official" ? "Synced just now via official Instagram login."
 : r.source === "manual-public" ? "Synced just now from the public profile you typed."
 : "Synced just now from the public profile.");
 load();
 } catch (e) {
 setSyncMsg(e.message);
 setSyncGuide(e.guidance || "");
 } finally { setSyncing(false); }
 };

 const findings = parse(snap?.findings) || [];
 const mix = parse(snap?.content_mix);
 const fmt = (n) => (n === null || n === undefined ? "—" : Number(n).toLocaleString());
 const eng = snap ? (Number(snap.avg_likes) + Number(snap.avg_comments)).toFixed(1) : "—";

 return (
 <div>
 {/* Hero — the dashboard itself is the hero (per spec) */}
 <section className="hero-gradient rounded-[2rem] text-white p-7 sm:p-10 shadow-xl shadow-carrot-500/20 overflow-hidden">
 <div className="rise-in flex flex-wrap items-start gap-4">
 <div className="flex-1 min-w-[220px]">
 <div className="text-sm font-bold uppercase tracking-widest text-white/70">Dashboard</div>
 <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight mt-2">
 {profile ? profile.business_name : "Your account, at a glance"}
 </h1>
 <p className="text-white/80 font-medium mt-2 max-w-lg">
 {profile?.instagram_username ? `@${profile.instagram_username} on Instagram, synced with Condext.` : "Synced with your Instagram. Followers, posts and engagement update here."}
 </p>
 </div>
 {profile?.logo_path && <img src={profile.logo_path} alt="logo" className="w-16 h-16 rounded-full object-cover border-4 border-white/40" />}
 </div>
 <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mt-8">
 {[
 { label: "Followers", value: fmt(snap?.followers), d: "rise-in rise-in-1" },
 { label: "Posts", value: fmt(snap?.posts_count), d: "rise-in rise-in-1" },
 { label: "Avg. likes + comments", value: eng, d: "rise-in rise-in-2" },
 { label: "Health score", value: snap ? `${snap.health_score} / 100` : "—", d: "rise-in rise-in-2" },
 ].map((s) => (
 <div key={s.label} className={"bg-white/15 backdrop-blur rounded-3xl p-5 " + s.d}>
 <div className="text-3xl font-extrabold">{s.value}</div>
 <div className="text-sm font-semibold text-white/75 mt-1">{s.label}</div>
 </div>
 ))}
 </div>
 <div className="mt-6 flex flex-wrap items-center gap-3 rise-in rise-in-3">
 <button onClick={() => sync()} disabled={syncing}
 className="bg-white text-carrot-700 font-bold px-6 py-3 rounded-full shadow-lg hover:-translate-y-0.5 transition-transform disabled:opacity-60">
 {syncing ? "Syncing..." : "↻ Sync now"}
 </button>
 <span className="text-sm font-medium text-white/75">
 {syncMsg || (snap ? `Last synced ${new Date(snap.synced_at).toLocaleString()}` : "Not synced yet. Press Sync now to analyze your account.")}
 </span>
 </div>
 {syncGuide && <p className="mt-3 text-sm font-semibold bg-white/15 rounded-2xl px-4 py-3">{syncGuide}</p>}
 {igStatus && !igStatus.metaAppConfigured && (
 <p className="mt-3 text-sm font-medium text-white/75">Login with Instagram is not switched on yet (needs a free Meta developer app). Public username sync below works when Instagram allows it.</p>
 )}
 <div className="mt-4 flex flex-col sm:flex-row gap-3">
 <input className="input flex-1 !bg-white/95 !text-stone-800 placeholder:text-stone-400" value={manualUser} onChange={(e) => setManualUser(e.target.value)}
 placeholder="Manual sync: type an Instagram username, e.g. dexus_studios" />
 <button onClick={() => sync(manualUser.trim())} disabled={syncing || !manualUser.trim()}
 className="bg-white/15 text-white font-bold px-6 py-3 rounded-full border border-white/40 disabled:opacity-50">
 Analyze this username
 </button>
 </div>
 </section>

 <section className="grid md:grid-cols-2 gap-5 mt-6">
 <div className="card p-7">
 <h2 className="text-xl font-extrabold">Account findings</h2>
 {findings.length === 0 && <p className="text-cocoa/55 font-medium mt-2">After a sync, Condext lists plain, honest findings about your account here, with a health score.</p>}
 <ul className="mt-4 space-y-3">
 {findings.map((f, i) => (
 <li key={i} className="flex gap-3 text-[15px] leading-relaxed">
 <span className={f.kind === "good" ? "text-emerald-600" : "text-amber-600"}><Icon name={f.kind === "good" ? "check" : "alert"} size={18} /></span><span className="font-medium text-cocoa/80">{f.text}</span>
 </li>
 ))}
 </ul>
 {mix && (
 <div className="flex flex-wrap gap-2 mt-5">
 <span className="chip !py-1.5 !px-3.5 text-sm"> {mix.reels} reels</span>
 <span className="chip !py-1.5 !px-3.5 text-sm"> {mix.photos} photos</span>
 <span className="chip !py-1.5 !px-3.5 text-sm"> {mix.carousels} carousels</span>
 <span className="chip !py-1.5 !px-3.5 text-sm"> {snap.posts_last_30d} posts in 30 days</span>
 </div>
 )}
 </div>
 <div className="card p-7">
 <h2 className="text-xl font-extrabold">Current plan</h2>
 {latestPlan ? (
 <>
 <div className="font-extrabold text-lg mt-2">{latestPlan.title}</div>
 <p className="text-cocoa/55 font-medium mt-1">{latestPlan.post_count} posts · {latestPlan.status === "finalized" ? "Finalized " : "Draft, still editable"}</p>
 </>
 ) : (
 <p className="text-cocoa/55 font-medium mt-2">No plan yet. Create a week or month plan and its progress will show here.</p>
 )}
 <button className="btn-primary mt-5" onClick={() => navigate("/plans")}>{latestPlan ? "Open Plans →" : "Create a plan →"}</button>
 {profile && (
 <div className="mt-7 pt-5 border-t border-carrot-100">
 <div className="text-sm font-bold text-cocoa/50 uppercase tracking-wide">Your business</div>
 <div className="font-extrabold text-lg mt-1.5">{profile.business_name} <span className="text-cocoa/40 font-semibold text-sm">· {profile.business_type}</span></div>
 <div className="text-sm font-medium text-cocoa/55 mt-1">{profile.posts_per_week} posts/week · {profile.language === "mix" ? "English + Roman Urdu" : profile.language === "roman_urdu" ? "Roman Urdu" : "English"}</div>
 <button className="btn-outline !py-2 !px-4 text-sm mt-4" onClick={() => navigate("/setup")}>Edit business profile</button>
 </div>
 )}
 </div>
 </section>

 <SecurityCard />
 </div>
 );
}
