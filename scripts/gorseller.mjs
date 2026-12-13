// Her ilin simge yapısı ve lezzeti için Wikipedia/Wikimedia Commons'tan lisanslı görsel çeker,
// WebP'ye çevirir (1280 px + 640 px) ve kaynakça bilgisini src/data/gorseller.json'a yazar.
// Kullanım: node scripts/gorseller.mjs [plaka...]      (plaka verilmezse hepsi; inmiş olanları atlar)
//           node scripts/gorseller.mjs --zorla 34       (seçilenleri yeniden indirir)
//           node scripts/gorseller.mjs --dosya 34 yapi "Hagia Sophia Mars 2013.jpg"   (elle görsel seç)
import { readFileSync, writeFileSync, existsSync, mkdirSync, renameSync } from "node:fs";

import sharp from "sharp";
sharp.cache(false);

const UA = { "User-Agent": "81-il-hackathon/1.0 (student front-end project)" };
const icerik = JSON.parse(readFileSync("src/data/icerik.json", "utf8"));
const harita = JSON.parse(readFileSync("src/data/harita.json", "utf8"));
const outFile = "src/data/gorseller.json";
const kayit = existsSync(outFile) ? JSON.parse(readFileSync(outFile, "utf8")) : {};
const kaydet = () => writeFileSync(outFile, JSON.stringify(kayit, null, 1));

const arg = process.argv.slice(2);
const zorla = arg.includes("--zorla");

// Wikimedia hız sınırı: tüm istekler sıralı ve aralarında bekleme var; 429'da Retry-After'a uyulur
const bekle = ms => new Promise(r => setTimeout(r, ms));
let sonIstek = 0;
async function getir(url) {
  for (let i = 0; i < 8; i++) {
    const fark = Date.now() - sonIstek;
    if (fark < 900) await bekle(900 - fark);
    sonIstek = Date.now();
    let r;
    try { r = await fetch(url, { headers: UA, signal: AbortSignal.timeout(30000) }); }
    catch (e) { if (i >= 2) throw e; await bekle(2000); continue; }
    if (r.ok) return r;
    if (r.status === 404) return r;
    const ra = Number(r.headers.get("retry-after")) || 0;
    await bekle(Math.max(ra * 1000, 4000 * (i + 1)));
  }
  throw new Error("hız sınırı aşılamadı");
}
const getJson = async url => { const r = await getir(url); return r.ok ? r.json() : {}; };
const temizle = html => (html || "").replace(/<[^>]+>/g, "").replace(/\s+/g, " ").trim();
const bitmap = name => /\.(jpe?g|png|webp|tiff?)$/i.test(name);

async function commonsBilgi(dosya, genislik = 1280) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&prop=imageinfo&iiprop=url|size|extmetadata&iiurlwidth=${genislik}&titles=${encodeURIComponent("File:" + dosya)}`;
  const page = Object.values((await getJson(u)).query?.pages || {})[0];
  const ii = page?.imageinfo?.[0];
  if (!ii) return null;
  const m = ii.extmetadata || {};
  return { dosya, url: ii.thumburl || ii.url, en: ii.width, boy: ii.height, sayfa: ii.descriptionurl,
    yazar: temizle(m.Artist?.value).slice(0, 120) || "Bilinmiyor", lisans: temizle(m.LicenseShortName?.value) || "?" };
}

async function wikiGorsel(baslik) {
  for (const dil of ["tr", "en"]) {
    const s = await getJson(`https://${dil}.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(baslik.replace(/ /g, "_"))}`);
    const src = s.originalimage?.source;
    if (src) {
      const dosya = decodeURIComponent(src.split("/").pop());
      if (bitmap(dosya)) return dosya;
    }
  }
  return null;
}

async function commonsAra(sorgu) {
  const u = `https://commons.wikimedia.org/w/api.php?action=query&format=json&list=search&srnamespace=6&srlimit=10&srsearch=${encodeURIComponent(sorgu + " filetype:bitmap")}`;
  const sonuc = (await getJson(u)).query?.search || [];
  // önce fotoğraf (jpg), harita/çizim (png) en son
  const ilk = sonuc.find(r => /.jpe?g$/i.test(r.title)) ?? sonuc.find(r => bitmap(r.title));
  return ilk ? ilk.title.replace(/^File:/, "") : null;
}

async function indir(bilgi, hedef) {
  const buf = Buffer.from(await (await getir(bilgi.url)).arrayBuffer());
  await sharp(buf).rotate().resize({ width: 1280, withoutEnlargement: true }).webp({ quality: 78 }).toFile(`public/img/${hedef}.webp`);
  await sharp(buf).rotate().resize({ width: 640 }).webp({ quality: 72 }).toFile(`public/img/${hedef}-k.webp`);
}

async function isle(il, tur, elleDosya) {
  const c = icerik[il.plaka];
  const baslik = tur === "yapi" ? c.yw : c.lw;
  const ad = tur === "yapi" ? c.y : c.l;
  let dosya = elleDosya || await wikiGorsel(baslik);
  if (!dosya) dosya = await commonsAra(`${ad} ${il.ad}`);
  if (!dosya) dosya = await commonsAra(ad);
  if (!dosya) throw new Error("görsel bulunamadı");
  const bilgi = await commonsBilgi(dosya);
  if (!bilgi) throw new Error("commons bilgisi yok: " + dosya);
  await indir(bilgi, `${il.slug}-${tur}`);
  const { url, en, boy, ...kaynak } = bilgi;
  return kaynak;
}

mkdirSync("public/img", { recursive: true });

if (arg[0] === "--dosya") {
  const [, plaka, tur, dosya] = arg;
  const il = harita.iller.find(i => i.plaka === plaka);
  (kayit[plaka] ??= {})[tur] = await isle(il, tur, dosya);
  kaydet();
  console.log(`✓ ${plaka} ${il.ad} ${tur}: ${dosya}`);
  process.exit(0);
}

// --hd: tüm görselleri büyük boyutta yeniden işler (simge 2048px, lezzet 1600px); aslı küçük olanları listeler
if (arg[0] === "--hd") {
  const dusuk = [];
  const secili = arg.slice(1);
  for (const il of harita.iller.filter(i => !secili.length || secili.includes(i.plaka))) for (const tur of ["yapi", "lezzet"]) {
    const k = kayit[il.plaka]?.[tur];
    if (!k?.dosya) continue;
    try {
      const hedefEn = tur === "yapi" ? 1920 : 1280;   // Wikimedia standart küçük resim boyutları (önbellekte, hız sınırı yok)
      const b = await commonsBilgi(k.dosya, hedefEn);
      if (!b) { console.log(`✗ ${il.plaka} ${tur}: bilgi yok`); continue; }
      const buf = Buffer.from(await (await getir(b.url)).arrayBuffer());
      const ad = `${il.slug}-${tur}`;
      await sharp(buf).rotate().resize({ width: hedefEn, withoutEnlargement: true }).webp({ quality: 80 }).toFile(`public/img/${ad}.tmp.webp`);
      await sharp(buf).rotate().resize({ width: 640 }).webp({ quality: 74 }).toFile(`public/img/${ad}-k.tmp.webp`);
      renameSync(`public/img/${ad}.tmp.webp`, `public/img/${ad}.webp`);
      renameSync(`public/img/${ad}-k.tmp.webp`, `public/img/${ad}-k.webp`);
      if (b.en < 1400) dusuk.push(`${il.plaka}|${tur}|${b.en}x${b.boy}`);
      console.log(`✓ ${il.plaka} ${tur} ${b.en}x${b.boy}`);
    } catch (e) { console.log(`✗ ${il.plaka} ${tur}: ${e.message}`); }
  }
  console.log("DUSUK " + dusuk.join(" "));
  process.exit(0);
}

// --ara <plaka> <tur> "sorgu1;sorgu2": yöresel adı bulunamayan görseller için genel aramalar (sırayla denenir)
if (arg[0] === "--ara") {
  const [, plaka, tur, sorgular] = arg;
  const il = harita.iller.find(i => i.plaka === plaka);
  let dosya = null;
  for (const s of sorgular.split(";")) if ((dosya = await commonsAra(s.trim()))) break;
  if (!dosya) { console.log(`✗ ${plaka} ${il.ad} ${tur}: yine yok`); process.exit(0); }
  (kayit[plaka] ??= {})[tur] = await isle(il, tur, dosya);
  kaydet();
  console.log(`✓ ${plaka} ${il.ad} ${tur}: ${dosya}`);
  process.exit(0);
}

const secili = arg.filter(a => !a.startsWith("--"));
const hatalar = [];
for (const il of harita.iller.filter(i => !secili.length || secili.includes(i.plaka))) {
  for (const tur of ["yapi", "lezzet"]) {
    if (!zorla && kayit[il.plaka]?.[tur] && existsSync(`public/img/${il.slug}-${tur}.webp`)) continue;
    try {
      (kayit[il.plaka] ??= {})[tur] = await isle(il, tur);
      kaydet();
      console.log(`✓ ${il.plaka} ${il.ad} ${tur}: ${kayit[il.plaka][tur].dosya}`);
    } catch (e) {
      hatalar.push(`${il.plaka} ${il.ad} ${tur}: ${e.message}`);
      console.log(`✗ ${il.plaka} ${il.ad} ${tur}: ${e.message}`);
    }
  }
}
console.log(`\nBitti. Hata: ${hatalar.length}\n${hatalar.join("\n")}`);
