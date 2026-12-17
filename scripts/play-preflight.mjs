import { readdir, readFile } from "node:fs/promises";
import { join, relative } from "node:path";

const roots = ["src", "android", "supabase", "public"];
const blocked = /ekstre|iyzico|HIDE_OVERLAY_WINDOWS|AIza|service_role|%100\s+güvenli/i;
const textExtensions = new Set([".ts", ".tsx", ".js", ".mjs", ".json", ".xml", ".sql", ".html", ".css", ".kt", ".gradle", ".toml", ".md"]);
const findings = [];

async function scan(directory) {
  const normalizedDirectory = directory.replaceAll("\\", "/");
  if (normalizedDirectory.includes("android/app/src/main/assets/public")) return;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    if (entry.name === ".temp" || entry.name === "build" || entry.name === ".gradle") continue;
    const path = join(directory, entry.name);
    if (entry.isDirectory()) await scan(path);
    else if (textExtensions.has(entry.name.slice(entry.name.lastIndexOf(".")))) {
      const content = await readFile(path, "utf8");
      content.split(/\r?\n/).forEach((line, index) => { if (blocked.test(line)) findings.push(`${relative(process.cwd(), path)}:${index + 1}`); });
    }
  }
}

for (const root of roots) await scan(root);
if (findings.length) {
  console.error(`Play ön kontrolünde engelli eşleşme: ${findings.slice(0, 25).join(", ")}`);
  process.exit(1);
}
console.log("Play ön kontrolü temiz.");
