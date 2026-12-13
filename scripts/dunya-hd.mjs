// HD dünya dokuları — hepsi aynı kaynaktan (Sentinel-2 cloudless, EOX, CC BY-NC-SA 4.0), renkler tutarlı:
//   public/dunya-8k.webp / dunya-4k.webp   tüm küre (z5 karolar → eşdikdörtgen)
//   public/dunya-puruz.webp                deniz parlasın diye pürüzlülük haritası (deniz koyu = parlak)
//   public/bolge.webp                      Akdeniz–Kafkasya bölgesi (z7), yaklaşırken
//   public/turkiye.webp / turkiye-k.webp   Türkiye (z8), en yakın görünüm
//   public/bulut.webp                      bulut katmanı (Solar System Scope, CC BY 4.0)
// Kullanım: node scripts/dunya-hd.mjs [kure] [bolge] [turkiye] [bulut]   (boş = hepsi)
import sharp from "sharp";
import { writeFileSync } from "node:fs";

sharp.cache(false);
const UA = { "User-Agent": "81-il-hackathon/1.0 (student front-end project)" };
const sec = process.argv.slice(2);
const yap = ad => !sec.length || sec.includes(ad);
const indir = async url => {
  for (let i = 0; i < 6; i++) {
    try {
      const r = await fetch(url, { headers: UA });
      if (r.ok) return Buffer.from(await r.arrayBuffer());
    } catch {}
    await new Promise(s => setTimeout(s, 1500 * (i + 1)));
  }
  throw new Error("indirilemedi " + url);
};

const T = 256;
const xKaro = (lon, N) => ((lon + 180) / 360) * N;
const yKaro = (lat, N) => { const r = (lat * Math.PI) / 180; return ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * N; };

/** Bir bölgenin Mercator karolarını indirip eşdikdörtgen RGBA buffer'a çevirir. */
async function bolgeUret(z, b, OW, kenar) {
  const N = 2 ** z;
  const x0 = Math.max(0, Math.floor(xKaro(b.bati, N))), x1 = Math.min(N - 1, Math.floor(xKaro(b.dogu - 1e-9, N)));
  const y0 = Math.max(0, Math.floor(yKaro(b.kuzey, N))), y1 = Math.min(N - 1, Math.floor(yKaro(b.guney, N)));
  const W = (x1 - x0 + 1) * T, H = (y1 - y0 + 1) * T;
  const mozaik = Buffer.alloc(W * H * 3);
  const isler = [];
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) isler.push({ x, y });
  let sira = 0, bitti = 0;
  await Promise.all(Array.from({ length: 10 }, async () => {
    while (sira < isler.length) {
      const { x, y } = isler[sira++];
      const jpg = await indir(`https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2020_3857/default/g/${z}/${y}/${x}.jpg`);
      const raw = await sharp(jpg).removeAlpha().resize(T, T).raw().toBuffer();
      for (let r = 0; r < T; r++) raw.copy(mozaik, ((y - y0) * T + r) * W * 3 + (x - x0) * T * 3, r * T * 3, (r + 1) * T * 3);
      if (++bitti % 100 === 0) console.log(`  z${z}: ${bitti}/${isler.length}`);
    }
  }));
  const OH = Math.round(OW * (b.kuzey - b.guney) / (b.dogu - b.bati));
  const out = Buffer.alloc(OW * OH * 4);
  const mx0 = (xKaro(b.bati, N) - x0) * T, mx1 = (xKaro(b.dogu, N) - x0) * T;
  for (let oy = 0; oy < OH; oy++) {
    const lat = Math.max(-85, Math.min(85, b.kuzey - (oy + 0.5) * (b.kuzey - b.guney) / OH));
    const myf = (yKaro(lat, N) - y0) * T;
    const my = Math.min(H - 1, Math.max(0, Math.round(myf)));
    const vy = oy / (OH - 1);
    for (let ox = 0; ox < OW; ox++) {
      const mx = Math.min(W - 1, Math.round(mx0 + (ox + 0.5) * (mx1 - mx0) / OW));
      const i = (my * W + mx) * 3, o = (oy * OW + ox) * 4;
      out[o] = mozaik[i]; out[o + 1] = mozaik[i + 1]; out[o + 2] = mozaik[i + 2];
      let a = 1;
      if (kenar) { const vx = ox / (OW - 1); a = Math.min(1, Math.min(vx, 1 - vx, vy, 1 - vy) / kenar); a = a * a * (3 - 2 * a); }
      out[o + 3] = Math.round(255 * a);
    }
  }
  return { out, OW, OH };
}
const kaydet = (r, w, yol, q = 80, alfa = true) => {
  let s = sharp(r.out, { raw: { width: r.OW, height: r.OH, channels: 4 } });
  if (w !== r.OW) s = s.resize(w);
  if (!alfa) s = s.removeAlpha();
  return s.webp({ quality: q, alphaQuality: 60 }).toFile(yol);
};

if (yap("kure")) {
  console.log("Küre (z5)…");
  const r = await bolgeUret(5, { bati: -180, dogu: 180, kuzey: 90, guney: -90 }, 8192, 0);
  await kaydet(r, 8192, "public/dunya-8k.webp", 82, false);
  await kaydet(r, 4096, "public/dunya-4k.webp", 80, false);
  // Pürüzlülük: deniz (mavi, koyu) parlak → düşük değer, kara mat → yüksek değer
  const g = Buffer.alloc(r.OW * r.OH);
  for (let i = 0, j = 0; j < g.length; i += 4, j++) {
    const R = r.out[i], G = r.out[i + 1], B = r.out[i + 2];
    g[j] = B > R + 8 && R + G + B < 300 ? 70 : 245;
  }
  await sharp(g, { raw: { width: r.OW, height: r.OH, channels: 1 } }).resize(2048).blur(1.2).webp({ quality: 70 }).toFile("public/dunya-puruz.webp");
  console.log("küre yazıldı");
}

export const BOLGE = { bati: 8, dogu: 64, kuzey: 54, guney: 26 };
export const TURKIYE = { bati: 25, dogu: 46, kuzey: 43, guney: 35 };

if (yap("bolge")) {
  console.log("Bölge (z7)…");
  const r = await bolgeUret(7, BOLGE, 4096, 0.1);
  await kaydet(r, 4096, "public/bolge.webp", 76);
  await kaydet(r, 2048, "public/bolge-k.webp", 74);
  console.log("bölge yazıldı");
}

if (yap("turkiye")) {
  console.log("Türkiye (z8)…");
  const r = await bolgeUret(8, TURKIYE, 4096, 0.12);
  await kaydet(r, 3072, "public/turkiye.webp", 76);
  await kaydet(r, 2048, "public/turkiye-k.webp", 74);
  console.log("türkiye yazıldı");
}

if (yap("bulut")) {
  const b = await indir("https://www.solarsystemscope.com/textures/download/8k_earth_clouds.jpg");
  await sharp(b, { limitInputPixels: false }).resize(4096, 2048).greyscale().webp({ quality: 70 }).toFile("public/bulut.webp");
  console.log("bulut yazıldı");
}

writeFileSync("src/data/yama.json", JSON.stringify({ bolge: BOLGE, turkiye: TURKIYE }));
