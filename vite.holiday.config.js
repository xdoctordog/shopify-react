
import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import { resolve } from "node:path";

export default defineConfig({
  plugins: [react()],
  publicDir: false,
  define: { "process.env.NODE_ENV": JSON.stringify("production") },
  build: {
    outDir: "extensions/ring-builder/assets",
    emptyOutDir: false,
    assetsInlineLimit: 0,
    minify: "esbuild",
    sourcemap: false,
    lib: {
      entry: resolve(import.meta.dirname, "src/holiday-effects/main.tsx"),
      name: "HolidayApp",
      fileName: () => "holiday-effects.js",
      formats: ["iife"],
    },
    rollupOptions: {
      output: {
        assetFileNames: (info) =>
          info.name?.endsWith(".css")
            ? "holiday-effects.css"
            : info.name ?? "[name][extname]",
      },
    },
  },
});
