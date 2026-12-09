import Icon from "../components/Icon";
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { api } from "../lib/api";

export default function Forgot() {
 const [step, setStep] = useState(1);
 const [email, setEmail] = useState("");
 const [code, setCode] = useState("");
 const [newPassword, setNewPassword] = useState("");
 const [msg, setMsg] = useState("");
 const [error, setError] = useState("");
 const [busy, setBusy] = useState(false);
 const navigate = useNavigate();

 const sendCode = async (e) => {
 e.preventDefault(); setBusy(true); setError("");
 try {
 const r = await api("/api/auth/forgot", { method: "POST", body: { email } });
 setMsg(r.message);
 setStep(2);
 } catch (err) { setError(err.message); } finally { setBusy(false); }
 };

 const reset = async (e) => {
 e.preventDefault(); setBusy(true); setError("");
 try {
 await api("/api/auth/reset", { method: "POST", body: { email, code, newPassword } });
 setStep(3);
 } catch (err) { setError(err.message); } finally { setBusy(false); }
 };

 return (
 <div className="min-h-screen flex items-center justify-center px-4 py-10">
 <div className="w-full max-w-md page-in">
 <div className="text-center mb-8">
 <div className="w-20 h-20 mx-auto rounded-3xl hero-gradient flex items-center justify-center text-4xl shadow-xl shadow-carrot-500/30"><Icon name="heart" size={34} className="text-white" /></div>
 <h1 className="text-3xl font-extrabold tracking-tight mt-5">Forgot your password?</h1>
 <p className="text-cocoa/60 font-medium mt-2">No problem. Your verified email is your way back in.</p>
 </div>
 <div className="card p-7 sm:p-9">
 {step === 1 && (
 <form onSubmit={sendCode}>
 <label className="block text-sm font-bold mb-2">Your account email</label>
 <input className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)}
 placeholder="you@example.com" autoComplete="email" required />
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 <button className="btn-primary w-full mt-6" disabled={busy}>{busy ? "Sending..." : "Email me a reset code →"}</button>
 </form>
 )}
 {step === 2 && (
 <form onSubmit={reset}>
 <div className="text-sm font-semibold text-cocoa/60 bg-carrot-50 border border-carrot-100 rounded-xl px-4 py-3 mb-5">{msg}</div>
 <label className="block text-sm font-bold mb-2">6-digit code from your email</label>
 <input className="input tracking-[0.4em] text-center text-lg font-bold" value={code} onChange={(e) => setCode(e.target.value)}
 placeholder="••••••" inputMode="numeric" maxLength={6} required />
 <label className="block text-sm font-bold mt-5 mb-2">New password</label>
 <input className="input" type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)}
 placeholder="At least 8 characters" autoComplete="new-password" required />
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 <button className="btn-primary w-full mt-6" disabled={busy}>{busy ? "Saving..." : "Set new password "}</button>
 </form>
 )}
 {step === 3 && (
 <div className="text-center py-3">
 <div className="text-5xl mb-3"></div>
 <div className="font-extrabold text-xl">Password changed</div>
 <p className="text-cocoa/55 font-medium mt-2">Login with your new password.</p>
 <button className="btn-primary w-full mt-6" onClick={() => navigate("/login")}>Go to login →</button>
 </div>
 )}
 {step < 3 && (
 <button className="w-full text-center text-sm font-bold text-cocoa/40 hover:text-carrot-700 mt-5" onClick={() => navigate("/login")}>← Back to login</button>
 )}
 </div>
 </div>
 </div>
 );
}
