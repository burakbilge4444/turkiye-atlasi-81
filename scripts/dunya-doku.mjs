// 3D dünya dokusu: NASA Blue Marble (kamu malı), Wikimedia Commons üzerinden. public/dunya.webp üretir.
import sharp from "sharp";

const UA = { "User-Agent": "81-il-hackathon/1.0 (student front-end project)" };
const bekle = ms => new Promise(r => setTimeout(r, ms));
async function getir(url) {
  for (let i = 0; i < 10; i++) {
    const r = await fetch(url, { headers: UA });
    if (r.ok) return r;
    await bekle(5000 * (i + 1));
  }
  throw new Error("indirilemedi: " + url);
}
const dosya = process.argv[2] || "Land ocean ice 8192.png";
const api = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=3840&titles=${encodeURIComponent("File:" + dosya)}`;
const page = Object.values((await (await getir(api)).json()).query.pages)[0];
const ii = page.imageinfo[0];
console.log("Kaynak:", ii.descriptionurl, "| Lisans:", ii.extmetadata?.LicenseShortName?.value);
const buf = Buffer.from(await (await getir(ii.thumburl || ii.url)).arrayBuffer());
await sharp(buf).resize({ width: 4096, height: 2048, fit: "fill" }).webp({ quality: 74 }).toFile("public/dunya.webp");
console.log("public/dunya.webp yazıldı");
