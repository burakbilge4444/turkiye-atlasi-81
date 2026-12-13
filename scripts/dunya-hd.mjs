// HD dünya dokuları:
//  1) public/dunya-8k.webp, dunya-4k.webp: Solar System Scope 8K günışığı dokusu (CC BY 4.0)
//  2) public/turkiye.webp: Türkiye bölgesi için Sentinel-2 cloudless (EOX, CC BY-NC-SA 4.0) yaması.
//     Web Mercator karolarını birleştirip küre dokusuyla aynı eşdikdörtgen (equirectangular) izdüşüme çevirir,
//     kenarlarını yumuşak saydamlıkla eritir ki ana dokuyla birleşim yeri görünmesin.
import sharp from "sharp";
import { writeFileSync } from "node:fs";

const UA = { "User-Agent": "81-il-hackathon/1.0 (student front-end project)" };
const indir = async url => {
  for (let i = 0; i < 5; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) return Buffer.from(await r.arrayBuffer());
    await new Promise(s => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error("indirilemedi " + url);
};

// ---- 1) Ana doku
if (!process.argv.includes("--yama")) {
  const ana = await indir("https://www.solarsystemscope.com/textures/download/8k_earth_daymap.jpg");
  await sharp(ana, { limitInputPixels: false }).resize(8192, 4096).webp({ quality: 80 }).toFile("public/dunya-8k.webp");
  await sharp(ana, { limitInputPixels: false }).resize(4096, 2048).webp({ quality: 78 }).toFile("public/dunya-4k.webp");
  console.log("ana doku yazıldı");
}

// ---- 2) Türkiye yaması
export const YAMA = { batı: 25, doğu: 46, kuzey: 43, güney: 35 };
const Z = 8, N = 2 ** Z, T = 256;
const xKaro = lon => ((lon + 180) / 360) * N;
const yKaro = lat => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N; };
const x0 = Math.floor(xKaro(YAMA.batı)), x1 = Math.floor(xKaro(YAMA.doğu));
const y0 = Math.floor(yKaro(YAMA.kuzey)), y1 = Math.floor(yKaro(YAMA.güney));
const W = (x1 - x0 + 1) * T, H = (y1 - y0 + 1) * T;

const isler = [];
for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) isler.push({ x, y });
const karolar = [];
let sira = 0;
await Promise.all(Array.from({ length: 8 }, async () => {
  while (sira < isler.length) {
    const { x, y } = isler[sira++];
    const buf = await indir(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${Z}/${y}/${x}.jpg`);
    karolar.push({ input: buf, left: (x - x0) * T, top: (y - y0) * T });
  }
}));
console.log(`${karolar.length} karo indirildi (${W}x${H})`);
const mozaik = await sharp({ create: { width: W, height: H, channels: 3, background: "#000" } })
  .composite(karolar).removeAlpha().raw().toBuffer();

// Mercator → eşdikdörtgen: her çıktı satırının enlemine karşılık gelen mozaik satırını örnekle
const OW = 4096, OH = Math.round(OW * (YAMA.kuzey - YAMA.güney) / (YAMA.doğu - YAMA.batı));
const cikti = Buffer.alloc(OW * OH * 4);
const mx0 = (xKaro(YAMA.batı) - x0) * T, mx1 = (xKaro(YAMA.doğu) - x0) * T;
const KENAR = 0.16; // kenarlardaki yumuşak geçiş oranı
for (let oy = 0; oy < OH; oy++) {
  const lat = YAMA.kuzey - (oy + 0.5) * (YAMA.kuzey - YAMA.güney) / OH;
  const my = Math.min(H - 1, Math.max(0, Math.round((yKaro(lat) - y0) * T)));
  const vy = oy / (OH - 1);
  for (let ox = 0; ox < OW; ox++) {
    const mx = Math.min(W - 1, Math.round(mx0 + (ox + 0.5) * (mx1 - mx0) / OW));
    const i = (my * W + mx) * 3, o = (oy * OW + ox) * 4;
    cikti[o] = mozaik[i]; cikti[o + 1] = mozaik[i + 1]; cikti[o + 2] = mozaik[i + 2];
    const vx = ox / (OW - 1);
    const d = Math.min(vx, 1 - vx, vy, 1 - vy) / KENAR;
    const a = Math.min(1, d);
    // Deniz saydam: renkler ana dokudan farklı olduğu için birleşim çizgisi denizde görünmesin
    const [r, g, b] = [mozaik[i], mozaik[i + 1], mozaik[i + 2]];
    const deniz = b > r + 6 && b >= g - 4 && r + g + b < 260;
    const su = deniz ? 0 : 1;
    cikti[o + 3] = Math.round(255 * su * a * a * (3 - 2 * a)); // smoothstep
  }
}
await sharp(cikti, { raw: { width: OW, height: OH, channels: 4 } }).webp({ quality: 80, alphaQuality: 60 }).toFile("public/turkiye.webp");
await sharp(cikti, { raw: { width: OW, height: OH, channels: 4 } }).resize(2048).webp({ quality: 78, alphaQuality: 60 }).toFile("public/turkiye-k.webp");
writeFileSync("src/data/yama.json", JSON.stringify(YAMA));
console.log(`Türkiye yaması yazıldı (${OW}x${OH})`);
