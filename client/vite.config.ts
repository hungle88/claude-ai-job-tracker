import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  // Empty prefix loads unprefixed vars for this config only. They are never exposed to the
  // browser bundle, which only receives VITE_-prefixed vars.
  const env = loadEnv(mode, process.cwd(), "");
  const apiProxyTarget = env.API_PROXY_TARGET ?? "http://localhost:4000";

  return {
    plugins: [react(), tailwindcss()],
    server: {
      port: 5173,
      strictPort: true,
      // Same-origin in dev: the browser talks to Vite, which forwards /api to Express.
      proxy: {
        "/api": { target: apiProxyTarget, changeOrigin: false },
      },
    },
  };
});
