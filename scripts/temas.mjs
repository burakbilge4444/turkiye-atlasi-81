import sharp from "sharp";
import { readFileSync } from "fs";
const kok = process.argv[2], cikis = process.argv[3];
const h = JSON.parse(readFileSync(kok + "/src/data/harita.json")), ic = JSON.parse(readFileSync(kok + "/src/data/icerik.json"));
const ogeler = h.iller.flatMap(il => ["yapi", "lezzet"].map(t => ({ il, t, ad: t === "yapi" ? ic[il.plaka].y : ic[il.plaka].l })));
const W = 220, H = 165, C = 8, R = 6, sayfa = C * R;
for (let s = 0; s * sayfa < ogeler.length; s++) {
  const parca = ogeler.slice(s * sayfa, (s + 1) * sayfa);
  const kat = await Promise.all(parca.map(async (o, i) => {
    let img;
    try { img = await sharp(`${kok}/public/img/${o.il.slug}-${o.t}-k.webp`).resize(W, H, { fit: "cover" }).toBuffer(); }
    catch { img = await sharp({ create: { width: W, height: H, channels: 3, background: "#f00" } }).png().toBuffer(); }
    const etiket = Buffer.from(`<svg width="${W}" height="22"><rect width="100%" height="100%" fill="#000"/><text x="4" y="16" font-family="Arial" font-size="13" fill="#fff">${o.il.plaka} ${o.ad.replace(/&/g, "&amp;")}</text></svg>`);
    return [{ input: img, left: (i % C) * W, top: Math.floor(i / C) * (H + 22) }, { input: etiket, left: (i % C) * W, top: Math.floor(i / C) * (H + 22) + H }];
  }));
  await sharp({ create: { width: C * W, height: R * (H + 22), channels: 3, background: "#222" } }).composite(kat.flat()).jpeg({ quality: 70 }).toFile(`${cikis}/temas-${s + 1}.jpg`);
}
console.log("ok", Math.ceil(ogeler.length / sayfa));
