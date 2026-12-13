// Radio Browser dizininden her il için yerel radyo seçer, yayının gerçekten açıldığını doğrular
// ve src/data/radyolar.json'a yazar. Yerel yayın bulunamayan ile TRT'nin bölge radyosu atanır.
// Kullanım: node scripts/radyolar.mjs <radio-browser.json>
import { readFileSync, writeFileSync } from "node:fs";

const istasyonlar = JSON.parse(readFileSync(process.argv[2], "utf8"));
const { iller } = JSON.parse(readFileSync("src/data/harita.json", "utf8"));
const norm = s => (s || "").toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "");
// İlçe/eski ad eşleşmeleri (tam kelime aranır)
const ek = {
  "23": ["firat", "harput", "karakocan"], "63": ["urfa"], "27": ["antep"], "46": ["maras"], "31": ["antakya", "iskenderun"],
  "33": ["icel", "tarsus"], "10": ["bandirma", "edremit", "ayvalik"], "65": ["ercis"], "13": ["tatvan"], "04": ["dogubayazit"],
  "60": ["zile"], "55": ["bafra", "terme"], "53": ["ardesen"], "16": ["inegol"], "48": ["bodrum", "fethiye", "marmaris"],
  "07": ["alanya", "manavgat"], "17": ["gokceada"], "36": ["sarikamis"], "67": ["devrek"], "28": ["espiye"],
};
const TRT = {
  trabzon: { ad: "TRT Trabzon Radyosu", yayin: "https://radio-trttrabzon.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr/kanallar/trabzon" },
  erzurum: { ad: "TRT Erzurum Radyosu", yayin: "https://radio-trterzurum.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr/kanallar/erzurum" },
  gap: { ad: "TRT GAP Diyarbakır Radyosu", yayin: "https://radio-trtgap.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr/kanallar/gap-diyarbakir" },
  cukurova: { ad: "TRT Çukurova Radyosu", yayin: "https://radio-trtcukurova.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr" },
  antalya: { ad: "TRT Antalya Radyosu", yayin: "https://radio-trtantalya.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr/kanallar/antalya" },
  memleketim: { ad: "TRT Memleketim FM", yayin: "https://radio-trtmemleketimfm.medya.trt.com.tr/master.m3u8", site: "https://radyo.trt.net.tr" },
};
const bolgeTrt = {
  trabzon: "08 28 29 52 53 55 57 61 69 05 60 37 74 67 78 81 14 19",
  erzurum: "24 25 36 75 04 76 49 12 62",
  gap: "21 47 72 56 73 63 02 30 13 65 44 23",
  cukurova: "01 33 31 80 46 27 79 51 70 68",
  antalya: "07 15 32 48 20",
};
const trtIcin = p => TRT[Object.keys(bolgeTrt).find(k => bolgeTrt[k].split(" ").includes(p)) ?? "memleketim"];

async function caliyorMu(url) {
  try {
    const c = new AbortController();
    const t = setTimeout(() => c.abort(), 7000);
    const r = await fetch(url, { signal: c.signal, headers: { "User-Agent": "Mozilla/5.0", "Icy-MetaData": "0" } });
    const tur = r.headers.get("content-type") || "";
    let ok = r.ok && /audio|mpeg|aac|ogg|octet-stream|mpegurl/i.test(tur);
    if (ok) { const okuyucu = r.body.getReader(); const { value } = await okuyucu.read(); ok = !!value?.length; okuyucu.cancel().catch(() => {}); }
    clearTimeout(t); c.abort();
    return ok;
  } catch { return false; }
}

const sonuc = {};
for (const il of iller) {
  const anahtar = [norm(il.ad), ...(ek[il.plaka] ?? [])];
  const aday = istasyonlar
    .filter(s => s.lastcheckok === 1 && s.url_resolved.startsWith("https") && !/\.m3u8/i.test(s.url_resolved))
    .filter(s => { const t = " " + norm(`${s.name} ${s.state}`).replace(/[^a-z0-9]+/g, " ") + " "; return anahtar.some(k => t.includes(` ${k} `)); })
    .sort((a, b) => b.clickcount - a.clickcount);
  const secilen = [];
  for (const s of aday) {
    if (secilen.length >= 3) break;
    if (secilen.some(x => norm(x.ad) === norm(s.name.trim()))) continue;
    if (await caliyorMu(s.url_resolved)) secilen.push({ ad: s.name.trim().replace(/\s+/g, " "), yayin: s.url_resolved, site: s.homepage?.startsWith("http") ? s.homepage : undefined, tur: "yerel" });
  }
  const trt = trtIcin(il.plaka);
  sonuc[il.plaka] = { istasyonlar: [...secilen, { ...trt, tur: secilen.length ? "trt" : "bolge" }] };
  console.log(il.plaka, il.ad, "→", sonuc[il.plaka].istasyonlar.map(s => s.ad).join(" · "));
}
writeFileSync("src/data/radyolar.json", JSON.stringify(sonuc, null, 1));
