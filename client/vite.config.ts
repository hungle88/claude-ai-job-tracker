import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    port: 5173,
    // Same-origin in dev: the browser talks to Vite, which forwards /api to Express.
    proxy: {
      "/api": { target: "http://localhost:4000", changeOrigin: false },
    },
  },
});
