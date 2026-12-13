// Kaynak: dnomak/svg-turkiye-haritasi (MIT). Her ilin path'lerini ayıklayıp src/data/harita.json üretir.
// Kullanım: node scripts/harita.mjs <indirilen index.html>
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(process.argv[2], "utf8");
const viewBox = src.match(/viewBox="([^"]+)"/)[1];
const groupRe = /<g id="([^"]+)" data-plakakodu="(\d+)"[^>]*data-iladi="([^"]+)">([\s\S]*?)<\/g>/g;

const iller = new Map();
for (const [, id, plaka, ad, body] of src.matchAll(groupRe)) {
  if (plaka === "00") continue; // Kıbrıs: 81 il kapsamı dışında
  const d = [...body.matchAll(/\sd="([^"]+)"/g)].map(m => m[1].replace(/\s+/g, " ").trim());
  const slug = id.replace(/-(asya|avrupa)$/, "");
  const isim = ad.replace(/ \((Asya|Avrupa)\)$/, "");
  if (iller.has(plaka)) iller.get(plaka).d.push(...d); // İstanbul iki parça → tek il
  else iller.set(plaka, { plaka, slug, ad: isim, d });
}

const liste = [...iller.values()].sort((a, b) => a.plaka.localeCompare(b.plaka));
if (liste.length !== 81) throw new Error(`81 il bekleniyordu, ${liste.length} bulundu`);
writeFileSync("src/data/harita.json", JSON.stringify({ viewBox, iller: liste }));
console.log(`${liste.length} il yazıldı, viewBox ${viewBox}`);
