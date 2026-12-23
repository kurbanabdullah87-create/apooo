import { defineConfig } from "vitest/config";
import react from "@vitejs/plugin-react";
import path from "node:path";
import { realpathSync } from "node:fs";

export default defineConfig({
  plugins: [react()],
  // The PDF worker URL can resolve outside this checkout when dependencies are linked.
  server: { fs: { allow: [__dirname, realpathSync(path.join(__dirname, "node_modules", "pdfjs-dist"))] } },
  test: {
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/test/setup.ts"],
    include: ["src/**/*.{test,spec}.{ts,tsx}"],
  },
  resolve: {
    alias: { "@": path.resolve(__dirname, "./src") },
  },
});
