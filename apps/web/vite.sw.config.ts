import { createHash } from "node:crypto";
import { existsSync, readdirSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { defineConfig } from "vite";

// The service worker is built after the app, into one file of its own at `/sw.js`, with the list of the app's files.

const path = (name: string) => fileURLToPath(new URL(name, import.meta.url));
const filesIn = (folder: string) =>
  existsSync(path(`./dist/${folder}`))
    ? readdirSync(path(`./dist/${folder}`))
        .filter((name) => !name.endsWith(".map"))
        .map((name) => `/${folder}/${name}`)
    : [];

const files = [
  "/index.html",
  "/config.js",
  "/theme.js",
  "/favicon.svg",
  "/manifest.webmanifest",
  ...filesIn("icons"),
  ...filesIn("sounds"),
  ...filesIn("assets"),
];
const version = createHash("sha256")
  .update(files.join("\n"))
  .digest("hex")
  .slice(0, 12);

export default defineConfig({
  define: {
    __SHELL_FILES__: JSON.stringify(files),
    __SHELL_VERSION__: JSON.stringify(version),
  },
  resolve: { alias: { "@": path("./src") } },
  publicDir: false,
  build: {
    emptyOutDir: false,
    // The maps are uploaded to GlitchTip and never served (OBS-FE-05).
    sourcemap: "hidden",
    rolldownOptions: {
      input: path("./src/features/notifications/worker/service-worker.ts"),
      output: { entryFileNames: "sw.js", format: "iife" },
    },
  },
});
