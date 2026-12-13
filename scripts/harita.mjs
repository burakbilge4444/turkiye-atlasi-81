// Kaynak: dnomak/svg-turkiye-haritasi (MIT). Her ilin path'lerini ayıklayıp src/data/harita.json üretir.
// Ayrıca her ilin alan merkezini (sınır kutusu ortası) yaklaşık enlem/boylama çevirir.
// Kullanım: node scripts/harita.mjs <indirilen index.html>
import { readFileSync, writeFileSync } from "node:fs";

const src = readFileSync(process.argv[2], "utf8");
const viewBox = src.match(/viewBox="([^"]+)"/)[1];
const groupRe = /<g id="([^"]+)" data-plakakodu="(\d+)"[^>]*data-iladi="([^"]+)">([\s\S]*?)<\/g>/g;

// Path sınır kutusu (kontrol noktaları dahil, yaklaşık)
function kutu(d, k) {
  const tok = d.match(/[a-zA-Z]|-?\d*\.?\d+(?:e[-+]?\d+)?/g);
  let i = 0, x = 0, y = 0, sx = 0, sy = 0, cmd = "";
  const nokta = (px, py) => { k.x0 = Math.min(k.x0, px); k.x1 = Math.max(k.x1, px); k.y0 = Math.min(k.y0, py); k.y1 = Math.max(k.y1, py); };
  const n = () => parseFloat(tok[i++]);
  while (i < tok.length) {
    if (/[a-zA-Z]/.test(tok[i])) cmd = tok[i++];
    const rel = cmd === cmd.toLowerCase(), C = cmd.toUpperCase();
    const ox = rel ? x : 0, oy = rel ? y : 0;
    if (C === "Z") { x = sx; y = sy; continue; }
    if (C === "M" || C === "L" || C === "T") { x = ox + n(); y = oy + n(); if (C === "M") { sx = x; sy = y; cmd = rel ? "l" : "L"; } }
    else if (C === "H") x = ox + n();
    else if (C === "V") y = oy + n();
    else if (C === "C") { nokta(ox + n(), oy + n()); nokta(ox + n(), oy + n()); x = ox + n(); y = oy + n(); }
    else if (C === "S" || C === "Q") { nokta(ox + n(), oy + n()); x = ox + n(); y = oy + n(); }
    else if (C === "A") { n(); n(); n(); n(); n(); x = ox + n(); y = oy + n(); }
    else i++;
    nokta(x, y);
  }
}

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

// SVG koordinatı → coğrafi koordinat (Türkiye'nin uç noktalarına doğrusal eşleme)
const SINIR = { bati: 25.66, dogu: 44.82, kuzey: 42.11, guney: 35.81 };
const genel = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity };
for (const il of liste) { il.kutu = { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity }; il.d.forEach(d => kutu(d, il.kutu)); }
for (const il of liste) { genel.x0 = Math.min(genel.x0, il.kutu.x0); genel.x1 = Math.max(genel.x1, il.kutu.x1); genel.y0 = Math.min(genel.y0, il.kutu.y0); genel.y1 = Math.max(genel.y1, il.kutu.y1); }
for (const il of liste) {
  const cx = (il.kutu.x0 + il.kutu.x1) / 2, cy = (il.kutu.y0 + il.kutu.y1) / 2;
  const lon = SINIR.bati + (cx - genel.x0) / (genel.x1 - genel.x0) * (SINIR.dogu - SINIR.bati);
  const lat = SINIR.kuzey - (cy - genel.y0) / (genel.y1 - genel.y0) * (SINIR.kuzey - SINIR.guney);
  il.konum = [+lat.toFixed(2), +lon.toFixed(2)];
  delete il.kutu;
}
writeFileSync("src/data/harita.json", JSON.stringify({ viewBox, iller: liste }));
console.log(`${liste.length} il yazıldı. Örnek: ${liste[5].ad} ${liste[5].konum}`);
