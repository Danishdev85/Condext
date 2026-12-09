import { BrowserRouter, HashRouter, Routes, Route, Navigate } from "react-router-dom";
import { getToken, DEMO_MODE } from "./lib/api";
import Layout from "./components/Layout";
import Login from "./pages/Login";
import AuthCallback from "./pages/AuthCallback";
import Forgot from "./pages/Forgot";
import Welcome from "./pages/Welcome";
import Dashboard from "./pages/Dashboard";
import Setup from "./pages/Setup";
import ComingNext from "./pages/ComingNext";
import Plans from "./pages/Plans";
import Tracking from "./pages/Tracking";

function Protected({ children }) {
 return getToken() ? children : <Navigate to="/login" replace />;
}

export default function App() {
 const Router = DEMO_MODE ? HashRouter : BrowserRouter;
 return (
 <Router>
 {DEMO_MODE && <div style={{position:"sticky",top:0,zIndex:60,background:"#111827",color:"#fff",textAlign:"center",fontSize:12,fontWeight:700,padding:"6px 10px"}}>DEMO VERSION — sample data only, saved in your browser. Full version needs hosting.</div>}
 <Routes>
 <Route path="/login" element={<Login />} />
 <Route path="/auth/callback" element={<AuthCallback />} />
 <Route path="/forgot" element={<Forgot />} />
 <Route path="/welcome" element={<Protected><Welcome /></Protected>} />
 <Route path="/setup" element={<Protected><Setup /></Protected>} />
 <Route element={<Protected><Layout /></Protected>}>
 <Route path="/dashboard" element={<Dashboard />} />
 <Route path="/plans" element={<Plans />} />
 <Route path="/tracking" element={<Tracking />} />
 </Route>
 <Route path="*" element={<Navigate to={getToken() ? "/dashboard" : "/login"} replace />} />
 </Routes>
 </Router>
 );
}
