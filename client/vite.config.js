import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "");
  const target = env.VITE_PROXY_TARGET || "http://localhost:4000";
  return {
    base: env.VITE_BASE || "/",
    plugins: [react(), tailwindcss()],
    server: { port: 5173, host: true, proxy: { "/api": target, "/uploads": target } },
    preview: { port: 4173, host: true },
  };
});
