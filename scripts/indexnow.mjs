import { readFileSync } from "node:fs";

const host = "workorapp.com";
const key = "b27190a9cc8e6eb785312ef06ecacd23";
const keyLocation = `https://${host}/${key}.txt`;
const urls = [...readFileSync(process.argv[2] && !process.argv[2].startsWith("--") ? process.argv[2] : "public/sitemap.xml", "utf8")
  .matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => match[1]);
if (!urls.length || urls.some((url) => new URL(url).origin !== `https://${host}`)) throw new Error("Invalid sitemap URLs");
if (!process.argv.includes("--submit")) {
  console.log(`${urls.length} URL hazır. Yayından sonra --submit ile gönderin.`);
} else {
  const check = await fetch(keyLocation, { signal: AbortSignal.timeout(15000) });
  if (!check.ok || (await check.text()).trim() !== key) throw new Error("IndexNow key is not live");
  const result = await fetch("https://api.indexnow.org/indexnow", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ host, key, keyLocation, urlList: [...new Set(urls)] }),
    signal: AbortSignal.timeout(15000),
  });
  if (![200, 202].includes(result.status)) throw new Error(`IndexNow HTTP ${result.status}`);
  console.log(`IndexNow HTTP ${result.status}`);
}
