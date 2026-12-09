import { BrowserRouter, Routes, Route, Navigate } from "react-router-dom";
import { getToken } from "./lib/api";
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
 return (
 <BrowserRouter>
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
 </BrowserRouter>
 );
}
