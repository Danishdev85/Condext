import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, getToken, DEMO_MODE } from "../lib/api";

const TYPES = ["Cafe", "Clinic", "Boutique", "Gym", "Salon", "Academy", "Shop", "Other"];
const TONES = ["Professional", "Friendly", "Fun"];
const PALETTES = [
 ["#D63A1F", "#FFB59C"], ["#7C3AED", "#C4B5FD"], ["#0F766E", "#99F6E4"],
 ["#B45309", "#FDE68A"], ["#1D4ED8", "#BFDBFE"], ["#111827", "#9CA3AF"],
];

export default function Setup() {
 const navigate = useNavigate();
 const [step, setStep] = useState(0);
 const [busy, setBusy] = useState(false);
 const [error, setError] = useState("");
 const [f, setF] = useState({
 business_name: "", business_type: "", custom_type: "",
 services: [{ name: "", price: "" }],
 target_customers: "", city_area: "",
 tone: [], language: "english",
 color_primary: "#D63A1F", color_accent: "#FFB59C",
 platforms: "instagram", instagram_url: "", facebook_url: "",
 posts_per_week: 3,
 });
 const [logoFile, setLogoFile] = useState(null);
 const [logoPreview, setLogoPreview] = useState(null);
 const [igUsername, setIgUsername] = useState("");

 useEffect(() => {
 api("/api/auth/me").then((me) => {
 if (me.igUsername) {
 setIgUsername(me.igUsername);
 setF((p) => (p.instagram_url ? p : { ...p, instagram_url: "@" + me.igUsername }));
 }
 }).catch(() => {});
 }, []);

 const set = (k, v) => setF((p) => ({ ...p, [k]: v }));
 const toggleTone = (t) =>
 setF((p) => ({ ...p, tone: p.tone.includes(t) ? p.tone.filter((x) => x !== t) : (p.tone.length < 2 ? [...p.tone, t] : p.tone) }));

 const STEPS = 7;
 const canNext =
 step === 0 ? (f.business_name.trim() && f.business_type && (f.business_type !== "Other" || f.custom_type.trim())) :
 step === 1 ? f.services.some((s) => s.name.trim()) :
 step === 5 ? ((f.platforms !== "facebook" ? f.instagram_url.trim().length > 2 : true) &&
 (f.platforms !== "instagram" ? f.facebook_url.trim().length > 2 : true)) :
 true;

 const finish = async () => {
 setBusy(true); setError("");
 try {
 if (DEMO_MODE) {
 await api("/api/profile", { method: "POST", body: {
 business_name: f.business_name.trim(),
 business_type: f.business_type === "Other" ? f.custom_type.trim() : f.business_type,
 target_customers: f.target_customers, city_area: f.city_area,
 tone: f.tone.join(", "), color_primary: f.color_primary, color_accent: f.color_accent,
 platforms: f.platforms, instagram_url: f.instagram_url.trim(), facebook_url: f.facebook_url.trim(),
 posts_per_week: f.posts_per_week, language: f.language,
 services: f.services.filter((s) => s.name.trim()),
 }});
 navigate("/dashboard"); return;
 }
 const fd = new FormData();
 fd.append("business_name", f.business_name.trim());
 fd.append("business_type", f.business_type === "Other" ? f.custom_type.trim() : f.business_type);
 fd.append("target_customers", f.target_customers);
 fd.append("city_area", f.city_area);
 fd.append("tone", f.tone.join(", "));
 fd.append("color_primary", f.color_primary);
 fd.append("color_accent", f.color_accent);
 fd.append("platforms", f.platforms);
 fd.append("instagram_url", f.instagram_url.trim());
 fd.append("facebook_url", f.facebook_url.trim());
 fd.append("posts_per_week", String(f.posts_per_week));
 fd.append("language", f.language);
 fd.append("services", JSON.stringify(f.services.filter((s) => s.name.trim())));
 if (logoFile) fd.append("logo", logoFile);
 const res = await fetch("/api/profile", {
 method: "POST",
 headers: { Authorization: `Bearer ${getToken()}` },
 body: fd,
 });
 const data = await res.json().catch(() => ({}));
 if (!res.ok) throw new Error(data.error || "Could not save");
 // Best-effort first analysis of the Instagram account (never blocks setup)
 try {
 await fetch("/api/analysis/sync", { method: "POST", headers: { Authorization: `Bearer ${getToken()}` } });
 } catch { /* dashboard has a Sync button as backup */ }
 navigate("/dashboard");
 } catch (e) { setError(e.message); setBusy(false); }
 };

 const Q = ({ children }) => <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight leading-tight">{children}</h1>;
 const Sub = ({ children }) => <p className="text-cocoa/55 font-medium mt-2">{children}</p>;

 return (
 <div className="min-h-screen px-4 py-10">
 <div className="max-w-xl mx-auto">
 <div className="flex items-center gap-3 mb-3">
 <div className="w-10 h-10 rounded-2xl hero-gradient flex items-center justify-center text-xl"><Icon name="heart" size={34} className="text-white" /></div>
 <div className="font-extrabold text-lg">Condext is asking</div>
 <div className="ml-auto text-sm font-bold text-cocoa/40">Step {step + 1} of {STEPS}</div>
 </div>
 <div className="h-2.5 bg-carrot-100 rounded-full overflow-hidden mb-8">
 <div className="h-full bg-gradient-to-r from-carrot-500 to-carrot-700 rounded-full transition-all duration-500" style={{ width: `${((step + 1) / STEPS) * 100}%` }} />
 </div>

 <div key={step} className="page-in card p-7 sm:p-9">
 {step === 0 && <>
 <Q>What's your business called?</Q>
 <Sub>Your name, and what kind of business it is.</Sub>
 <input className="input mt-6" placeholder="e.g. Cafe Aroma" value={f.business_name} onChange={(e) => set("business_name", e.target.value)} />
 <div className="flex flex-wrap gap-2 mt-6">
 {TYPES.map((t) => <button key={t} type="button" className={"chip " + (f.business_type === t ? "chip-on" : "")} onClick={() => set("business_type", t)}>{t}</button>)}
 </div>
 {f.business_type === "Other" && <input className="input mt-4" placeholder="Type your business type" value={f.custom_type} onChange={(e) => set("custom_type", e.target.value)} />}
 </>}

 {step === 1 && <>
 <Q>What do you sell or offer?</Q>
 <Sub>Add each service or product. Price is optional.</Sub>
 <div className="mt-6 space-y-3">
 {f.services.map((s, i) => (
 <div key={i} className="flex gap-2">
 <input className="input flex-1" placeholder={`Service ${i + 1}, e.g. Haircut`} value={s.name}
 onChange={(e) => set("services", f.services.map((x, j) => j === i ? { ...x, name: e.target.value } : x))} />
 <input className="input w-32" placeholder="Price" value={s.price}
 onChange={(e) => set("services", f.services.map((x, j) => j === i ? { ...x, price: e.target.value } : x))} />
 {f.services.length > 1 && <button type="button" className="px-3 text-carrot-700 font-bold" onClick={() => set("services", f.services.filter((_, j) => j !== i))}></button>}
 </div>
 ))}
 </div>
 <button type="button" className="btn-outline mt-5 !py-2.5 !px-5 text-sm" onClick={() => set("services", [...f.services, { name: "", price: "" }])}>+ Add another</button>
 </>}

 {step === 2 && <>
 <Q>Who are your customers?</Q>
 <Sub>Who do you want to reach, and where?</Sub>
 <label className="block text-sm font-bold mt-6 mb-2">Target customers</label>
 <input className="input" placeholder="e.g. Families and young people who love desi food" value={f.target_customers} onChange={(e) => set("target_customers", e.target.value)} />
 <label className="block text-sm font-bold mt-6 mb-2">City or area you serve</label>
 <input className="input" placeholder="e.g. Gulgasht, Multan" value={f.city_area} onChange={(e) => set("city_area", e.target.value)} />
 </>}

 {step === 3 && <>
 <Q>How should your posts sound?</Q>
 <Sub>Pick up to two tones, and your post language.</Sub>
 <div className="flex flex-wrap gap-2 mt-6">
 {TONES.map((t) => <button key={t} type="button" className={"chip " + (f.tone.includes(t) ? "chip-on" : "")} onClick={() => toggleTone(t)}>{t}</button>)}
 </div>
 <label className="block text-sm font-bold mt-8 mb-3">Post language</label>
 <div className="flex flex-wrap gap-2">
 {[["english", "English"], ["roman_urdu", "Roman Urdu"], ["mix", "Mix of both"]].map(([v, l]) =>
 <button key={v} type="button" className={"chip " + (f.language === v ? "chip-on" : "")} onClick={() => set("language", v)}>{l}</button>)}
 </div>
 </>}

 {step === 4 && <>
 <Q>Your brand look</Q>
 <Sub>Upload your logo and pick your brand colors. Your post designs will use these.</Sub>
 <div className="flex items-center gap-5 mt-6">
 <div className="w-24 h-24 rounded-full bg-carrot-50 border-2 border-dashed border-carrot-300 overflow-hidden flex items-center justify-center text-3xl shrink-0">
 {logoPreview ? <img src={logoPreview} alt="logo" className="w-full h-full object-cover" /> : ""}
 </div>
 <label className="btn-outline !py-2.5 !px-5 text-sm cursor-pointer">
 Upload logo
 <input type="file" accept="image/*" className="hidden" onChange={(e) => {
 const file = e.target.files[0];
 if (file) { setLogoFile(file); setLogoPreview(URL.createObjectURL(file)); }
 }} />
 </label>
 </div>
 <div className="grid grid-cols-2 gap-4 mt-8">
 <div>
 <label className="block text-sm font-bold mb-2">Main color</label>
 <input type="color" className="w-full h-14 rounded-2xl cursor-pointer bg-white border-2 border-carrot-100" value={f.color_primary} onChange={(e) => set("color_primary", e.target.value)} />
 </div>
 <div>
 <label className="block text-sm font-bold mb-2">Accent color</label>
 <input type="color" className="w-full h-14 rounded-2xl cursor-pointer bg-white border-2 border-carrot-100" value={f.color_accent} onChange={(e) => set("color_accent", e.target.value)} />
 </div>
 </div>
 <label className="block text-sm font-bold mt-6 mb-3">Or tap a ready palette</label>
 <div className="flex flex-wrap gap-3">
 {PALETTES.map(([p, a]) => (
 <button key={p} type="button" className="flex rounded-full overflow-hidden border-2 border-white shadow hover:scale-105 transition-transform"
 onClick={() => { set("color_primary", p); set("color_accent", a); }}>
 <span className="w-8 h-8" style={{ background: p }} /><span className="w-8 h-8" style={{ background: a }} />
 </button>
 ))}
 </div>
 </>}

 {step === 5 && <>
 <Q>Where do you post?</Q>
 <Sub>Give me your account link so I can look at it and analyze how it is doing.</Sub>
 {igUsername && (
 <p className="text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3 mt-5">
 Connected as <b>@{igUsername}</b> through Instagram login. Your sync will use Instagram's official data, including post views.
 </p>
 )}
 <div className="flex flex-wrap gap-2 mt-6">
 {[["instagram", "Instagram"], ["facebook", "Facebook"], ["both", "Both"]].map(([v, l]) =>
 <button key={v} type="button" className={"chip " + (f.platforms === v ? "chip-on" : "")} onClick={() => set("platforms", v)}>{l}</button>)}
 </div>
 {f.platforms !== "facebook" && <>
 <label className="block text-sm font-bold mt-7 mb-2">Instagram account link or @username</label>
 <input className="input" placeholder="e.g. https://instagram.com/yourbusiness or @yourbusiness" value={f.instagram_url} onChange={(e) => set("instagram_url", e.target.value)} />
 </>}
 {f.platforms !== "instagram" && <>
 <label className="block text-sm font-bold mt-7 mb-2">Facebook page link</label>
 <input className="input" placeholder="e.g. https://facebook.com/yourpage" value={f.facebook_url} onChange={(e) => set("facebook_url", e.target.value)} />
 </>}
 <p className="text-sm text-cocoa/45 font-medium mt-5">I only read your account to analyze it. I never post or change anything on it.</p>
 </>}

 {step === 6 && <>
 <Q>Last one: how many posts per week?</Q>
 <Sub>And then check everything before we start.</Sub>
 <div className="flex flex-wrap gap-2 mt-6">
 {[1, 2, 3, 4, 5, 6, 7].map((n) =>
 <button key={n} type="button" className={"chip !px-5 " + (f.posts_per_week === n ? "chip-on" : "")} onClick={() => set("posts_per_week", n)}>{n}</button>)}
 </div>
 <div className="bg-carrot-50 border border-carrot-100 rounded-2xl p-5 mt-8 text-[15px] leading-relaxed">
 <div className="font-extrabold mb-2">Your business profile</div>
 <div><b>{f.business_name}</b> · {f.business_type === "Other" ? f.custom_type : f.business_type}</div>
 <div>Services: {f.services.filter((s) => s.name.trim()).map((s) => s.name).join(", ") || "—"}</div>
 <div>Customers: {f.target_customers || "—"} · Area: {f.city_area || "—"}</div>
 <div>Tone: {f.tone.join(" + ") || "—"} · Language: {f.language === "mix" ? "Mix of both" : f.language === "roman_urdu" ? "Roman Urdu" : "English"}</div>
 <div>Platforms: {f.platforms} · Posts/week: {f.posts_per_week}</div>
 {f.instagram_url && <div>Instagram: {f.instagram_url}</div>}
 {f.facebook_url && <div>Facebook: {f.facebook_url}</div>}
 </div>
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 </>}

 <div className="flex items-center gap-3 mt-9">
 {step > 0 && <button type="button" className="btn-outline" onClick={() => setStep(step - 1)}>← Back</button>}
 <div className="flex-1" />
 {step < STEPS - 1
 ? <button type="button" className="btn-primary" disabled={!canNext} onClick={() => setStep(step + 1)}>Continue →</button>
 : <button type="button" className="btn-primary" disabled={busy} onClick={finish}>{busy ? "Saving..." : "Finish setup "}</button>}
 </div>
 </div>
 <p className="text-center text-sm text-cocoa/40 font-medium mt-5">You can change all of this later. Nothing is locked.</p>
 </div>
 </div>
 );
}
