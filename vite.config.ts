import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import { tanstackRouter } from "@tanstack/router-plugin/vite";
import { execFileSync } from "node:child_process";
import { publicSitePlugin } from "./scripts/public-site-plugin";

function getAppCommit() {
  const commit = process.env.VERCEL_GIT_COMMIT_SHA;
  if (commit && /^[a-f\d]{7,40}$/i.test(commit)) return commit.slice(0, 7);
  try { return execFileSync("git", ["rev-parse", "--short", "HEAD"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] }).trim(); }
  catch { return "local"; }
}

export default defineConfig({
  define: { __APP_COMMIT__: JSON.stringify(getAppCommit()) },
  base: "/",
  plugins: [tanstackRouter({ target: "react", autoCodeSplitting: true }), react(), tailwindcss(), publicSitePlugin()],
  resolve: { tsconfigPaths: true },
  build: {
    outDir: ".native-dist",
    emptyOutDir: true,
    sourcemap: false,
    rolldownOptions: {
      output: {
        codeSplitting: {
          groups: [
            { name: "react-vendor", test: /[\\/]node_modules[\\/](react|react-dom|scheduler)[\\/]/, priority: 20 },
          ],
        },
        minify: { compress: { dropConsole: true, dropDebugger: true } },
      },
    },
  },
});
