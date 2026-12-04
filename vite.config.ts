import react from "@vitejs/plugin-react";
import { resolve } from "node:path";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // GitHub Pages serves this project at /md2pdf/
  base: process.env.GITHUB_ACTIONS ? "/md2pdf/" : "/",
  plugins: [react()],
  build: {
    rollupOptions: {
      input: {
        app: resolve(__dirname, "index.html"),
        mermaidRenderer: resolve(__dirname, "mermaid-renderer.html"),
      },
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: "./src/setupTests.ts",
    css: true,
  },
});
