import { readFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const config = JSON.parse(await readFile("vercel.json", "utf8"));
const headers = config.headers.flatMap((entry) => entry.headers);
const csp = headers.find((header) => header.key.toLowerCase() === "content-security-policy")?.value ?? "";
const html = await readFile(".native-dist/index.html", "utf8");
const errors = [];
for (const match of html.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi)) {
  if (/\bsrc\s*=/i.test(match[1]) || !match[2].trim()) continue;
  const hash = "sha256-" + createHash("sha256").update(match[2].replace(/\r\n/g, "\n")).digest("base64");
  if (!csp.includes("'" + hash + "'")) errors.push("CSP inline script hash eksik: " + hash);
}
for (const key of ["Strict-Transport-Security", "X-Content-Type-Options", "Content-Security-Policy"]) {
  if (!headers.some((header) => header.key.toLowerCase() === key.toLowerCase())) errors.push("Eksik başlık: " + key);
}
if (!csp.includes("frame-ancestors 'none'") || !csp.includes("object-src 'none'")) errors.push("CSP koruması eksik.");
if (errors.length) { console.error(errors.join("\n")); process.exitCode = 1; }
else console.log("Web güvenlik başlıkları ve CSP hash doğrulandı.");
