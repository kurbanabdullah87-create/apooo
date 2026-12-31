import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { loadEnv } from "vite";

const env = { ...process.env, VITE_CLOUDFLARE_GATEWAY: "true" };
const config = JSON.parse(readFileSync("wrangler.jsonc", "utf8"));
const publicEnv = loadEnv("production", process.cwd(), "VITE_");
if (publicEnv.VITE_SUPABASE_URL?.replace(/\/$/, "") !== config.vars.SUPABASE_ORIGIN ||
    !publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY ||
    publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY.startsWith("sb_secret_")) {
  throw new Error("Cloudflare build requires a matching Supabase URL and public key.");
}
try {
  const payload = JSON.parse(Buffer.from(publicEnv.VITE_SUPABASE_PUBLISHABLE_KEY.split(".")[1], "base64url").toString());
  if (payload.role === "service_role") throw new Error("Private Supabase key is not allowed.");
} catch (error) {
  if (error.message === "Private Supabase key is not allowed.") throw error;
}
for (const key of Object.keys(env)) {
  if (/^(DATABASE_URL|DIRECT_URL|SUPABASE_DB_URL|PG[A-Z_]+)$/.test(key)) delete env[key];
}
const result = spawnSync(process.execPath, [resolve("node_modules/vite/bin/vite.js"), "build", "--outDir", config.assets.directory], {
  env, stdio: "inherit",
});
if (result.status !== 0) process.exit(result.status ?? 1);
const sitemap = readFileSync(resolve(config.assets.directory, "sitemap.xml"), "utf8");
const robots = readFileSync(resolve(config.assets.directory, "robots.txt"), "utf8");
const denied = [...robots.matchAll(/^Disallow:\s*(\S+)\s*$/gm)].map((match) => match[1]);
for (const match of sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)) {
  const url = new URL(match[1]);
  const target = url.pathname + url.search;
  if (denied.some((rule) => rule.endsWith("$") ? target === rule.slice(0, -1) : target.startsWith(rule))) {
    throw new Error(`Sitemap URL blocked by robots.txt: ${url.pathname}`);
  }
}
const vercel = JSON.parse(readFileSync("vercel.json", "utf8"));
const headers = vercel.headers.filter((rule) => !rule.has).map(({ source, headers }) =>
  [source === "/(.*)" ? "/*" : source.replace(/\/:\w+\*$/, "/*"), ...headers.map(({ key, value }) => `  ${key}: ${value}`)].join("\n")
).join("\n\n");
writeFileSync(resolve(config.assets.directory, "_headers"), headers + "\n");
writeFileSync(resolve(config.assets.directory, "_redirects"), vercel.redirects.filter((rule) => !rule.has).map(
  ({ source, destination, statusCode }) => `${source} ${destination} ${statusCode}`
).join("\n") + "\n");
