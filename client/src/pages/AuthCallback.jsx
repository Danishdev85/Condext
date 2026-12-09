import Icon from "../components/Icon";
import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { api, setToken } from "../lib/api";

/* Landing page after "Login with Instagram": the server redirects here with
 the Condext session token in the URL fragment (#token=...). */
export default function AuthCallback() {
 const navigate = useNavigate();
 const [msg, setMsg] = useState("Connecting your Instagram…");

 useEffect(() => {
 const m = window.location.hash.match(/token=([^&]+)/);
 if (!m) { setMsg("Something went wrong. Please try logging in again."); return; }
 setToken(decodeURIComponent(m[1]));
 window.history.replaceState(null, "", "/auth/callback");
 api("/api/auth/me")
 .then((me) => navigate(me.setupCompleted ? "/dashboard" : "/welcome", { replace: true }))
 .catch(() => setMsg("Connected, but the session could not be read. Try logging in again."));
 }, [navigate]);

 return (
 <div className="min-h-screen flex items-center justify-center px-4">
 <div className="text-center page-in">
 <div className="w-20 h-20 mx-auto rounded-3xl hero-gradient flex items-center justify-center text-4xl shadow-xl shadow-carrot-500/30"><Icon name="heart" size={34} className="text-white" /></div>
 <p className="font-bold text-cocoa/60 mt-5">{msg}</p>
 </div>
 </div>
 );
}
