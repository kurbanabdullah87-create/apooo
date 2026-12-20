import { writeFile } from "node:fs/promises";

const target = process.argv[2];
if (!target) {
  console.error("Kullanım: node scripts/demo-seed.mjs <çıktı.json>");
  process.exit(2);
}

const today = new Date().toISOString().slice(0, 10);
const demo = {
  generatedAt: new Date().toISOString(),
  customers: [{ name: "Örnek Müşteri", phone: "", email: "", address: "" }],
  jobs: [{ title: "Örnek bakım işi", status: "Devam ediyor", date: today, amount: 12500 }],
  transactions: [{ kind: "payment", amount: 5000, occurred_on: today, note: "Örnek tahsilat" }],
  expenses: [{ amount: 850, occurred_on: today, note: "Örnek malzeme gideri" }],
};
await writeFile(target, `${JSON.stringify(demo, null, 2)}\n`, { flag: "wx" });
