import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setToken, DEMO_MODE } from "../lib/api";

export default function Login() {
 const [mode, setMode] = useState("login"); // "login" | "signup"
 const [username, setUsername] = useState("");
 const [password, setPassword] = useState("");
 const [suUsername, setSuUsername] = useState("");
 const [suEmail, setSuEmail] = useState("");
 const [suPassword, setSuPassword] = useState("");
 const [suConfirm, setSuConfirm] = useState("");
 const [verifyEmail, setVerifyEmail] = useState("");
 const [vCode, setVCode] = useState("");
 const [devMode, setDevMode] = useState(false);
 const [igMsg, setIgMsg] = useState("");
 const [error, setError] = useState("");
 const [notice, setNotice] = useState("");
 const [busy, setBusy] = useState(false);
 const navigate = useNavigate();

 useEffect(() => {
 const q = new URLSearchParams(window.location.search);
 if (q.get("ig") === "error") setError("Instagram login did not complete. Try again, or use your email below.");
 if (q.get("ig") === "not_configured") setIgMsg("Instagram login is not switched on yet on this copy of Condext. Email login below works fully.");
 }, []);

 const continueWithInstagram = async () => {
 setIgMsg("");
 if (DEMO_MODE) { setIgMsg("Demo version: Instagram login is not connected. Tap Enter Demo below."); return; }
 try {
 const r = await fetch("/api/auth/instagram/status").then((x) => x.json());
 if (r.configured) { window.location.href = "/api/auth/instagram"; return; }
 } catch { /* fall through to the note */ }
 setIgMsg("Instagram login is not switched on yet: it needs a free Meta developer app (App ID + Secret) added to the server settings. Until then, email login below works fully.");
 };

 const switchMode = (m) => { setMode(m); setError(""); };

 const submitLogin = async (e) => {
 e.preventDefault();
 setBusy(true); setError("");
 try {
 const data = await api("/api/auth/login", { method: "POST", body: { username, password } });
 setToken(data.token);
 navigate(data.setupCompleted ? "/dashboard" : "/welcome");
 } catch (err) {
 if (err.code === "EMAIL_NOT_VERIFIED" && err.email) {
 setVerifyEmail(err.email);
 setNotice("");
 }
 setError(err.message);
 } finally { setBusy(false); }
 };

 const submitSignup = async (e) => {
 e.preventDefault();
 setError("");
 if (suPassword !== suConfirm) { setError("The two passwords do not match"); return; }
 setBusy(true);
 try {
 const data = await api("/api/auth/signup", {
 method: "POST",
 body: { username: suUsername, email: suEmail, password: suPassword },
 });
 setDevMode(!!data.devMode);
 setVerifyEmail(suEmail);
 } catch (err) {
 setError(err.message);
 } finally { setBusy(false); }
 };

 const finishToLogin = (msg) => {
 setUsername(verifyEmail);
 setPassword("");
 setNotice(msg);
 setVerifyEmail("");
 setVCode("");
 setMode("login");
 };

 const submitVerify = async (e) => {
 e.preventDefault();
 setBusy(true); setError("");
 try {
 await api("/api/auth/verify-email", { method: "POST", body: { email: verifyEmail, code: vCode } });
 finishToLogin("Email verified Your account is ready, now log in.");
 } catch (err) {
 setError(err.message);
 } finally { setBusy(false); }
 };

 const resendCode = async () => {
 setBusy(true); setError("");
 try {
 const data = await api("/api/auth/resend-code", { method: "POST", body: { email: verifyEmail } });
 setDevMode(!!data.devMode);
 setNotice(data.mailFailed ? "The email could not be sent just now. Try resending in a minute." : "A fresh code is on its way. It lasts 15 minutes.");
 } catch (err) {
 setError(err.message);
 } finally { setBusy(false); }
 };

 const tabBtn = (active) =>
 `flex-1 py-3 rounded-xl font-extrabold text-sm transition-all ${active ? "hero-gradient text-white shadow-lg shadow-carrot-500/30" : "text-cocoa/50 hover:text-cocoa"}`;

 return (
 <div className="min-h-screen flex items-center justify-center px-4 py-10">
 <div className="w-full max-w-md page-in">
 <div className="text-center mb-8">
 <div className="w-20 h-20 mx-auto rounded-3xl hero-gradient flex items-center justify-center text-4xl shadow-xl shadow-carrot-500/30"><Icon name="heart" size={34} className="text-white" /></div>
 <h1 className="text-4xl font-extrabold tracking-tight mt-5">Condext</h1>
 <p className="text-cocoa/60 font-medium mt-2">Your private AI content agent.<br />{mode === "login" ? "Login to continue." : "Create your account to begin."}</p>
 </div>

 <div className="card p-7 sm:p-9">
 {!verifyEmail && (
 <div className="mb-7">
 <button type="button" onClick={continueWithInstagram}
 className="w-full py-3.5 rounded-full font-extrabold text-white text-[15px] shadow-lg hover:opacity-95 transition-opacity"
 style={{ background: "linear-gradient(45deg, #FEDA75, #FA7E1E, #D62976, #962FBF, #4F5BD5)" }}>
 Continue with Instagram
 </button>
 {igMsg && <p className="text-xs font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3 mt-3">{igMsg}</p>}
 <div className="flex items-center gap-3 mt-6">
 <div className="flex-1 h-px bg-carrot-100" />
 <span className="text-xs font-bold text-cocoa/40">OR USE YOUR EMAIL</span>
 <div className="flex-1 h-px bg-carrot-100" />
 </div>
 </div>
 )}
 {DEMO_MODE && !verifyEmail && (
 <div className="mb-6 text-center">
 <button type="button" className="btn-primary w-full !py-4 text-base" onClick={async () => { const d = await api("/api/auth/login", { method: "POST", body: { username: "demo", password: "demo" } }); setToken(d.token); navigate("/dashboard"); }}>Enter Demo — no password needed</button>
 <p className="text-xs font-semibold text-cocoa/50 mt-3">Demo version with sample data. Anything you change is saved only in this browser.</p>
 </div>
 )}
 {verifyEmail ? (
 <form onSubmit={submitVerify}>
 <div className="text-center text-4xl mb-3"></div>
 <h2 className="text-xl font-extrabold text-center">Verify your email</h2>
 <p className="text-sm text-cocoa/60 font-medium text-center mt-2">
 Account created. We sent a 6-digit code to<br /><b className="text-cocoa">{verifyEmail}</b>
 </p>
 {devMode && (
 <p className="text-xs font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3 mt-4">
 Development mode: no email service is connected on this machine yet, so the code is printed in the server window's log.
 </p>
 )}
 <label className="block text-sm font-bold mb-2 mt-6">Verification code</label>
 <input className="input tracking-[0.35em] font-bold text-center" value={vCode}
 onChange={(e) => setVCode(e.target.value)} placeholder="6-digit code" inputMode="numeric" maxLength={6} required />
 {notice && <div className="mt-4 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">{notice}</div>}
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 <button className="btn-primary w-full mt-6" disabled={busy || vCode.length !== 6}>{busy ? "Checking..." : "Verify email"}</button>
 <div className="flex items-center justify-between mt-4">
 <button type="button" className="text-sm font-bold text-carrot-700 hover:text-carrot-600" onClick={resendCode} disabled={busy}>Resend code</button>
 <button type="button" className="text-sm font-bold text-cocoa/50 hover:text-cocoa"
 onClick={() => finishToLogin("Verify your email to activate your account, then log in.")}>Back to login</button>
 </div>
 <p className="text-xs text-stone-500 mt-4 text-center">Login stays locked until this email is verified. Codes last 15 minutes; after 5 wrong tries, request a fresh code.</p>
 </form>
 ) : (
 <>
 <div className="flex gap-2 bg-carrot-50 border border-carrot-100 rounded-2xl p-1.5 mb-7">
 <button type="button" className={tabBtn(mode === "login")} onClick={() => switchMode("login")}>Log in</button>
 <button type="button" className={tabBtn(mode === "signup")} onClick={() => switchMode("signup")}>Sign up</button>
 </div>

 {notice && mode === "login" && (
 <div className="mb-5 text-sm font-semibold text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-xl px-4 py-3">{notice}</div>
 )}

 {mode === "login" ? (
 <form onSubmit={submitLogin}>
 <label className="block text-sm font-bold mb-2">Email or username</label>
 <input className="input" value={username} onChange={(e) => setUsername(e.target.value)}
 placeholder="Your email or username" autoComplete="username" required />
 <p className="text-xs text-stone-500 mt-2 mb-5">Sign in with your <b>email address</b> or your username, whichever you prefer.</p>
 <label className="block text-sm font-bold mb-2">Password</label>
 <input className="input" type="password" value={password} onChange={(e) => setPassword(e.target.value)}
 placeholder="Your password" autoComplete="current-password" required />
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 <button className="btn-primary w-full mt-7" disabled={busy}>{busy ? "Logging in..." : "Login →"}</button>
 <button type="button" className="w-full text-center text-sm font-bold text-carrot-700 hover:text-carrot-600 mt-4"
 onClick={() => navigate("/forgot")}>Forgot password?</button>
 </form>
 ) : (
 <form onSubmit={submitSignup}>
 <label className="block text-sm font-bold mb-2">Username</label>
 <input className="input mb-5" value={suUsername} onChange={(e) => setSuUsername(e.target.value)}
 placeholder="Choose a username" autoComplete="username" required />
 <label className="block text-sm font-bold mb-2">Email</label>
 <input className="input mb-5" type="email" value={suEmail} onChange={(e) => setSuEmail(e.target.value)}
 placeholder="you@example.com" autoComplete="email" required />
 <label className="block text-sm font-bold mb-2">Password</label>
 <input className="input mb-5" type="password" value={suPassword} onChange={(e) => setSuPassword(e.target.value)}
 placeholder="At least 8 characters" autoComplete="new-password" required />
 <label className="block text-sm font-bold mb-2">Confirm password</label>
 <input className="input" type="password" value={suConfirm} onChange={(e) => setSuConfirm(e.target.value)}
 placeholder="Type the password again" autoComplete="new-password" required />
 {error && <div className="mt-4 text-sm font-semibold text-carrot-700 bg-carrot-50 border border-carrot-200 rounded-xl px-4 py-3">{error}</div>}
 <button className="btn-primary w-full mt-7" disabled={busy}>{busy ? "Creating account..." : "Create account →"}</button>
 <p className="text-xs text-stone-500 mt-4 text-center">A verification code is sent to your email, so your account is truly yours and a forgotten password can always be recovered.</p>
 </form>
 )}
 </>
 )}

 <p className="text-center text-xs text-cocoa/40 font-medium mt-6">Private workspace · your plans stay in your account</p>
 </div>
 </div>
 </div>
 );
}
