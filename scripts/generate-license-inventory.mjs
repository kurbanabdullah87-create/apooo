import { readFile, writeFile } from "node:fs/promises";
const source = process.argv[2];
if (!source) throw new Error("license-checker JSON yolu gerekli.");
const packages = JSON.parse((await readFile(source, "utf8")).replace(/^\uFEFF/, ""));
const rows = Object.entries(packages).sort(([a], [b]) => a.localeCompare(b)).map(([name, item]) =>
  `| ${name.replace(/\|/g, "\\|")} | ${String(item.licenses).replace(/\|/g, "\\|")} | ${item.repository ?? "—"} |`);
await writeFile("THIRD_PARTY_LICENSES.md", "# Üçüncü taraf lisansları\n\nlicense-checker --production çıktısı. Android Gradle ve görsel lisansları ayrıca incelenmelidir. MPL ve CC-BY yükümlülükleri için dağıtılan bileşenlerin lisans metinlerini ve atıflarını kontrol edin.\n\n| Paket | Lisans | Kaynak |\n|---|---|---|\n" + rows.join("\n") + "\n");

