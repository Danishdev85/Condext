import { NavLink, Outlet, useNavigate, useLocation } from "react-router-dom";
import { clearToken, DEMO_MODE } from "../lib/api";
import Icon from "./Icon";

const links = [
 { to: "/dashboard", label: "Dashboard", icon: "home" },
 { to: "/plans", label: "Plans", icon: "calendar" },
 { to: "/tracking", label: "Tracking", icon: "chart" },
];

export default function Layout() {
 const navigate = useNavigate();
 const location = useLocation();
 const logout = () => { clearToken(); navigate("/login"); };
 const navCls = ({ isActive }) =>
 "flex items-center justify-center md:justify-start gap-2.5 px-3 md:px-4 py-2.5 md:py-3 rounded-xl text-sm font-semibold transition-colors " +
 (isActive ? "bg-gradient-to-r from-carrot-500 to-carrot-700 text-white shadow-lg shadow-carrot-900/30"
 : "text-orange-100/70 hover:bg-white/10 hover:text-white");
 return (
 <div className="min-h-screen flex flex-col md:flex-row">
 <aside className="md:w-64 shrink-0 bg-cocoa text-white md:min-h-screen sticky top-0 z-20">
 <div className="flex md:flex-col items-center md:items-stretch justify-between gap-3 px-4 py-3 md:p-6">
 <div className="flex items-center gap-3 md:mb-8">
 <div className="w-10 h-10 md:w-11 md:h-11 rounded-2xl hero-gradient flex items-center justify-center shadow-lg text-white"><Icon name="heart" size={22} /></div>
 <div>
 <div className="text-lg md:text-xl font-extrabold tracking-tight leading-none">Condext</div>
 <div className="text-[11px] text-orange-200/80 font-medium mt-1">Your AI Content Agent{DEMO_MODE ? " · DEMO" : ""}</div>
 </div>
 </div>
 <nav className="hidden md:flex flex-col gap-2">
 {links.map((l) => <NavLink key={l.to} to={l.to} className={navCls}><Icon name={l.icon} size={19} />{l.label}</NavLink>)}
 </nav>
 <button onClick={logout} className="md:mt-8 flex items-center gap-2 px-3 py-2.5 rounded-xl text-sm font-semibold text-orange-100/70 hover:bg-white/10 hover:text-white">
 <Icon name="logout" size={18} /><span className="hidden sm:inline">Logout</span>
 </button>
 </div>
 </aside>
 <main className="flex-1 min-w-0 pb-24 md:pb-0">
 <div className="page-in max-w-6xl mx-auto px-4 sm:px-6 lg:px-10 py-5 md:py-10" key={location.pathname}>
 <Outlet />
 </div>
 </main>
 <nav className="md:hidden fixed bottom-0 inset-x-0 z-30 bg-cocoa/97 backdrop-blur border-t border-white/10 px-3 py-2 grid grid-cols-3 gap-2" style={{paddingBottom:"max(0.5rem, env(safe-area-inset-bottom))"}}>
 {links.map((l) => <NavLink key={l.to} to={l.to} className={navCls}><Icon name={l.icon} size={19} /><span>{l.label}</span></NavLink>)}
 </nav>
 </div>
 );
}
