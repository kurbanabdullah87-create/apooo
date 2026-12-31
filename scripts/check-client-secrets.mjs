import { execFileSync } from "node:child_process";
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";

const paths = execFileSync("git", ["ls-files", "--cached", "--others", "--exclude-standard"], { encoding: "utf8" }).split(/\r?\n/).filter(Boolean);
async function collect(dir) {
  try {
    for (const entry of await readdir(dir, { withFileTypes: true })) {
      const p = join(dir, entry.name);
      if (entry.isDirectory()) await collect(p);
      else paths.push(p);
    }
  } catch { /* Build dizini henüz yok. */ }
}
await collect(".native-dist");
const findings = [];
for (const path of new Set(paths)) {
  if (!/\.(?:[cm]?[jt]sx?|json|toml|sql|ya?ml|xml|md|html|css|example|env|map)$/i.test(path) || /(?:node_modules|\.git|package-lock|routeTree\.gen)/.test(path)) continue;
  let content;
  try { if ((await stat(path)).size > 15_000_000) continue; content = await readFile(path, "utf8"); } catch { continue; }
  const tokens = content.match(/\beyJ[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+/g) ?? [];
  for (const token of tokens) {
    try {
      if (JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).role === "service_role") findings.push([path, "service_role JWT"]);
    } catch { /* JWT biçiminde fakat geçersiz. */ }
  }
  if (/\bsb_secret_[A-Za-z0-9_-]{20,}/.test(content)) findings.push([path, "Supabase secret"]);
  if (/-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----\s+[A-Za-z0-9+/=\r\n]{80,}/.test(content)) findings.push([path, "private key"]);
}
for (const [path, kind] of findings) console.error(path, kind);
console.log(`Tarama: ${new Set(paths).size} yol, ${findings.length} anahtar bulgusu.`);
if (findings.length) process.exitCode = 1;

