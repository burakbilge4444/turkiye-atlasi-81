// Her il görselinin genişliğini ve netliğini (Laplace kenar enerjisi) ölçer, en kötüleri listeler
import sharp from "sharp";
import { readFileSync } from "fs";
const kok = process.argv[2];
const h = JSON.parse(readFileSync(kok + "/src/data/harita.json"));
const ic = JSON.parse(readFileSync(kok + "/src/data/icerik.json"));
const satir = [];
for (const il of h.iller) for (const t of ["yapi", "lezzet"]) {
  const yol = `${kok}/public/img/${il.slug}-${t}.webp`;
  try {
    const m = await sharp(yol).metadata();
    const { data, info } = await sharp(yol).resize(1024, 683, { fit: "cover" }).greyscale()
      .convolve({ width: 3, height: 3, kernel: [0, 1, 0, 1, -4, 1, 0, 1, 0] }).raw().toBuffer({ resolveWithObject: true });
    let top = 0, kare = 0;
    for (const v of data) { top += v; kare += v * v; }
    const n = data.length, ort = top / n, varyans = kare / n - ort * ort;
    satir.push({ k: `${il.plaka} ${t}`, ad: t === "yapi" ? ic[il.plaka].y : ic[il.plaka].l, en: m.width, boy: m.height, net: Math.round(varyans) });
  } catch (e) { satir.push({ k: `${il.plaka} ${t}`, en: 0, net: 0, ad: "YOK" }); }
}
satir.sort((a, b) => a.net - b.net);
for (const s of satir) console.log(`${s.k.padEnd(10)} ${String(s.en).padStart(5)}x${String(s.boy).padEnd(5)} net=${String(s.net).padStart(5)}  ${s.ad}`);
