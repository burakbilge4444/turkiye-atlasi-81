// Görsel değiştirme aracı (HD).
//   node scripts/gorsel-sec.mjs aday <cikis.jpg> "<etiket>|<arama1;arama2>" ...
//       Commons'ta en az 2000 px genişliğindeki fotoğraflardan aday kontak sayfası üretir, adayları listeler.
//   node scripts/gorsel-sec.mjs commons <plaka> <yapi|lezzet> "<Dosya adı.jpg>"
//   node scripts/gorsel-sec.mjs unsplash <plaka> <yapi|lezzet> <foto-id> "<images.unsplash.com/photo-... adresi>" "<Fotoğrafçı>"
import { readFileSync, writeFileSync } from "node:fs";
import sharp from "sharp";
sharp.cache(false);

const UA = { "User-Agent": "81-il-hackathon/1.0 (student front-end project)" };
const harita = JSON.parse(readFileSync("src/data/harita.json", "utf8"));
const kayitYol = "src/data/gorseller.json";
const kayit = JSON.parse(readFileSync(kayitYol, "utf8"));
const [islem, ...arg] = process.argv.slice(2);
const getir = async url => {
  for (let i = 0; i < 6; i++) {
    await new Promise(ok => setTimeout(ok, 700));
    try {
      const r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(40000) });
      if (r.ok) return r;
      await new Promise(ok => setTimeout(ok, 4000 * (i + 1)));
    } catch { await new Promise(ok => setTimeout(ok, 1500)); }
  }
  throw new Error("indirilemedi: " + url);
};
const temizle = s => (s ?? "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();

async function yaz(plaka, tur, buf, kaynak) {
  const il = harita.iller.find(i => i.plaka === plaka);
  const ad = `public/img/${il.slug}-${tur}`;
  const en = tur === "yapi" ? 1920 : 1280;
  await sharp(buf).rotate().resize({ width: en, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`${ad}.webp`);
  await sharp(buf).rotate().resize({ width: 640 }).webp({ quality: 74 }).toFile(`${ad}-k.webp`);
  (kayit[plaka] ??= {})[tur] = kaynak;
  writeFileSync(kayitYol, JSON.stringify(kayit, null, 2));
  const m = await sharp(`${ad}.webp`).metadata();
  console.log(`✓ ${plaka} ${il.ad} ${tur} → ${m.width}x${m.height}`);
}

if (islem === "aday") {
  const [cikis, ...gruplar] = arg;
  const tum = [];
  for (const g of gruplar) {
    const [etiket, sorgular] = g.split("|");
    const gorulen = new Set();
    for (const q of sorgular.split(";")) {
      const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&generator=search&gsrnamespace=6&gsrlimit=12&gsrsearch=${encodeURIComponent(q + " filetype:bitmap filew:>1999")}&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=330`;
      const j = await (await getir(u)).json();
      const sayfalar = Object.values(j.query?.pages ?? {}).sort((a, b) => a.index - b.index);
      for (const p of sayfalar) {
        const ii = p.imageinfo?.[0];
        if (!ii || !/jpeg/.test(ii.mime) || gorulen.has(p.title)) continue;
        gorulen.add(p.title);
        tum.push({ etiket, no: gorulen.size, dosya: p.title.replace(/^File:/, ""), en: ii.width, boy: ii.height, kucuk: ii.thumburl });
        if (gorulen.size >= 6) break;
      }
      if (gorulen.size >= 6) break;
    }
  }
  const W = 300, H = 200, C = 6;
  const parcalar = await Promise.all(tum.map(async (a, i) => {
    let img;
    try { img = await sharp(Buffer.from(await (await getir(a.kucuk)).arrayBuffer())).resize(W, H, { fit: "cover" }).toBuffer(); }
    catch { img = await sharp({ create: { width: W, height: H, channels: 3, background: "#600" } }).png().toBuffer(); }
    const e = Buffer.from(`<svg width="${W}" height="22"><rect width="100%" height="100%" fill="#000"/><text x="4" y="16" font-family="Arial" font-size="14" fill="#ff0">${a.etiket}-${a.no}</text><text x="${W - 4}" y="16" text-anchor="end" font-family="Arial" font-size="12" fill="#fff">${a.en}x${a.boy}</text></svg>`);
    const x = (i % C) * W, y = Math.floor(i / C) * (H + 22);
    return [{ input: img, left: x, top: y }, { input: e, left: x, top: y + H }];
  }));
  const satir = Math.ceil(tum.length / C) || 1;
  await sharp({ create: { width: C * W, height: satir * (H + 22), channels: 3, background: "#222" } }).composite(parcalar.flat()).jpeg({ quality: 75 }).toFile(cikis);
  for (const a of tum) console.log(`${a.etiket}-${a.no}\t${a.en}x${a.boy}\t${a.dosya}`);
}

if (islem === "commons") {
  const [plaka, tur, dosya] = arg;
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|extmetadata&iiurlwidth=1920&titles=${encodeURIComponent("File:" + dosya)}`;
  const j = await (await getir(u)).json();
  const ii = Object.values(j.query.pages)[0].imageinfo[0];
  const md = ii.extmetadata ?? {};
  const buf = Buffer.from(await (await getir(ii.thumburl || ii.url)).arrayBuffer());
  await yaz(plaka, tur, buf, {
    dosya, sayfa: ii.descriptionurl,
    yazar: temizle(md.Artist?.value) || "Wikimedia Commons",
    lisans: temizle(md.LicenseShortName?.value) || "Özgür lisans",
  });
}

if (islem === "unsplash") {
  const [plaka, tur, id, adres, yazar] = arg;
  const temel = adres.split("?")[0];
  const buf = Buffer.from(await (await getir(`${temel}?w=2400&q=82&fm=jpg&fit=max`)).arrayBuffer());
  await yaz(plaka, tur, buf, { dosya: `unsplash:${id}`, sayfa: `https://unsplash.com/photos/${id}`, yazar, lisans: "Unsplash Lisansı" });
}
