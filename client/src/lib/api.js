import { demoApi, demoDesignSvg } from "./demo";

export const DEMO_MODE = import.meta.env.VITE_DEMO_MODE === "true";
const TOKEN_KEY = "condext_token";
const API_BASE = (import.meta.env.VITE_API_URL || "").replace(/\/$/, "");

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function api(path, options = {}) {
 if (DEMO_MODE) return demoApi(path, options);
 const res = await fetch(API_BASE + path, {
 ...options,
 headers: {
 "Content-Type": "application/json",
 ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
 ...(options.headers || {}),
 },
 body: options.body && typeof options.body !== "string" ? JSON.stringify(options.body) : options.body,
 });
 const data = await res.json().catch(() => ({}));
 if (!res.ok) { const e = new Error(data.error || "Something went wrong"); e.code = data.code; e.email = data.email; e.guidance = data.guidance; e.status = res.status; throw e; }
 return data;
}

export async function fetchDesignBlob(postId) {
 if (DEMO_MODE) return demoDesignSvg(postId);
 const res = await fetch(`${API_BASE}/api/plan-posts/${postId}/design.svg`, { headers: { Authorization: `Bearer ${getToken()}` } });
 return res.blob();
}
