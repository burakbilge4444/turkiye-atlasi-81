import harita from "./harita.json";
import icerik from "./icerik.json";
import gorseller from "./gorseller.json";
import seyahat from "./seyahat.json";

export type Dil = "tr" | "en";
export interface Kaynak { dosya: string; sayfa: string; yazar: string; lisans: string }
/** "Türkçe|English" biçimindeki iki dilli değer */
type Ikili = string;
export interface Il {
  plaka: string; slug: string; ad: string; bolge: string;
  lezzet: string; yapi: string; tanitim: string; d: string[];
  konum: [number, number];
  kaynak: { yapi?: Kaynak; lezzet?: Kaynak };
  en: { yapi: string; lezzetAc: string; tanitim: string };
  seyahat: { kal: Ikili; ye: Ikili; git: Ikili[] };
}

const ic = icerik as Record<string, { b: string; l: string; y: string; t: string }>;
const gr = gorseller as Record<string, { yapi?: Kaynak; lezzet?: Kaynak }>;
const sy = seyahat as Record<string, { k: string; y: string; g: string[]; le: string; ye: string; te: string }>;

export const viewBox = harita.viewBox;
export const iller: Il[] = harita.iller.map(h => {
  const c = ic[h.plaka], s = sy[h.plaka];
  return {
    plaka: h.plaka, slug: h.slug, ad: h.ad, d: h.d, konum: h.konum as [number, number],
    bolge: c.b, lezzet: c.l, yapi: c.y, tanitim: c.t,
    kaynak: gr[h.plaka] ?? {},
    en: { yapi: s.ye, lezzetAc: s.le, tanitim: s.te },
    seyahat: { kal: s.k, ye: s.y, git: s.g },
  };
});

export const bolgeler = ["Marmara", "Ege", "Akdeniz", "İç Anadolu", "Karadeniz", "Doğu Anadolu", "Güneydoğu Anadolu"];
export const bolgeEn: Record<string, string> = {
  "Marmara": "Marmara", "Ege": "Aegean", "Akdeniz": "Mediterranean", "İç Anadolu": "Central Anatolia",
  "Karadeniz": "Black Sea", "Doğu Anadolu": "Eastern Anatolia", "Güneydoğu Anadolu": "Southeastern Anatolia",
};

/** "Türkçe|English" → seçili dil (İngilizcesi yoksa Türkçesi) */
export const ikili = (s: string, dil: Dil) => { const [tr, en] = s.split("|"); return dil === "en" ? (en ?? tr) : tr; };

/** Bir ilin seçili dildeki metinleri */
export function yerel(il: Il, dil: Dil) {
  const tr = dil === "tr";
  return {
    bolge: tr ? il.bolge : bolgeEn[il.bolge],
    yapi: tr ? il.yapi : il.en.yapi,
    lezzet: il.lezzet,
    lezzetAc: tr ? "" : il.en.lezzetAc,
    tanitim: tr ? il.tanitim : il.en.tanitim,
    kal: ikili(il.seyahat.kal, dil) === "Merkez" ? (tr ? `${il.ad} merkez` : `central ${il.ad}`) : ikili(il.seyahat.kal, dil),
    ye: ikili(il.seyahat.ye, dil) === "Merkez" ? (tr ? `${il.ad} merkez` : `central ${il.ad}`) : ikili(il.seyahat.ye, dil),
    git: il.seyahat.git.map(g => ikili(g, dil)),
    gitTr: il.seyahat.git.map(g => ikili(g, "tr")),
  };
}

/** Taban yolu ekler (GitHub Pages alt dizini için). */
export const u = (yol: string) => (import.meta.env.BASE_URL.replace(/\/$/, "") + yol);
/** Dile göre yol: /il/x/ → /en/il/x/ */
export const ud = (yol: string, dil: Dil) => u(dil === "en" ? "/en" + yol : yol);
export const gorsel = (il: Il, tur: "yapi" | "lezzet", kucuk = false) => u(`/img/${il.slug}-${tur}${kucuk ? "-k" : ""}.webp`);
/** 39.54° K · 32.20° D  /  39.54° N · 32.20° E */
export const koordinat = (k: [number, number], dil: Dil = "tr") =>
  dil === "en" ? `${k[0].toFixed(2)}° N · ${k[1].toFixed(2)}° E` : `${k[0].toFixed(2)}° K · ${k[1].toFixed(2)}° D`;
/** Türkçe büyük harf (i → İ) */
export const buyuk = (s: string) => s.toLocaleUpperCase("tr");
/** Google Haritalar araması (turist için tek tık yol tarifi) */
export const haritaLink = (yer: string, il: Il) =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${yer}, ${il.ad}`)}`;
