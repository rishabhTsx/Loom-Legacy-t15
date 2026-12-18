import { defineConfig, loadEnv } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig(({ mode }) => {
  const { VITE_API_URL } = loadEnv(mode, ".");
  const target = new URL(VITE_API_URL || "/api", "http://localhost:3000");
  return {
    plugins: [react(), tailwindcss()],
    server: {
      proxy: {
        "/api": {
          target: target.origin,
          changeOrigin: true,
          rewrite: (path) =>
            path.replace(/^\/api/, target.pathname.replace(/\/$/, "")),
        },
      },
    },
  };
});
