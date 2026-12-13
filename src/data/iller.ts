import harita from "./harita.json";
import icerik from "./icerik.json";
import gorseller from "./gorseller.json";

export interface Kaynak { dosya: string; sayfa: string; yazar: string; lisans: string }
export interface Il {
  plaka: string; slug: string; ad: string; bolge: string;
  lezzet: string; yapi: string; tanitim: string; d: string[];
  konum: [number, number];
  kaynak: { yapi?: Kaynak; lezzet?: Kaynak };
}

const ic = icerik as Record<string, { b: string; l: string; y: string; t: string }>;
const gr = gorseller as Record<string, { yapi?: Kaynak; lezzet?: Kaynak }>;

export const viewBox = harita.viewBox;
export const iller: Il[] = harita.iller.map(h => ({
  plaka: h.plaka, slug: h.slug, ad: h.ad, d: h.d, konum: h.konum as [number, number],
  bolge: ic[h.plaka].b, lezzet: ic[h.plaka].l, yapi: ic[h.plaka].y, tanitim: ic[h.plaka].t,
  kaynak: gr[h.plaka] ?? {},
}));

export const bolgeler = ["Marmara", "Ege", "Akdeniz", "İç Anadolu", "Karadeniz", "Doğu Anadolu", "Güneydoğu Anadolu"];

/** Taban yolu ekler (GitHub Pages alt dizini için). */
export const u = (yol: string) => (import.meta.env.BASE_URL.replace(/\/$/, "") + yol);
export const gorsel = (il: Il, tur: "yapi" | "lezzet", kucuk = false) => u(`/img/${il.slug}-${tur}${kucuk ? "-k" : ""}.webp`);
/** 39.54° K · 32.20° D */
export const koordinat = (k: [number, number]) => `${k[0].toFixed(2)}° K · ${k[1].toFixed(2)}° D`;
/** Türkçe büyük harf (i → İ) */
export const buyuk = (s: string) => s.toLocaleUpperCase("tr");
