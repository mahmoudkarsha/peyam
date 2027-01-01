import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";
import app from "./package.json" with { type: "json" };

export default defineConfig({
  plugins: [react(), tailwindcss()],
  define: { __APP_VERSION__: JSON.stringify(app.version) },
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  server: { port: 5174, strictPort: true },
  preview: { port: 5174, strictPort: true },
  build: {
    // The maps are uploaded to GlitchTip and never served (OBS-FE-05).
    sourcemap: "hidden",
    // Making a schema has no side effect. Without this, one schema of the contract brings all of them along.
    rolldownOptions: { treeshake: { manualPureFunctions: ["zod"] } },
  },
});
