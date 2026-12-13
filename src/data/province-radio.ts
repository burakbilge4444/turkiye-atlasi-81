// İl radyoları: scripts/radyolar.mjs Radio Browser dizininden seçip yayının açıldığını doğrular.
// Yerel yayın bulunamayan ile TRT'nin bölge radyosu atanır (tur: "bolge"); yerel olanların sonunda TRT seçeneği de durur (tur: "trt").
import veri from "./radyolar.json";

export interface Station {
  ad: string;
  yayin: string;
  site?: string;
  tur: "yerel" | "trt" | "bolge";
}

export const provinceRadio = veri as Record<string, { istasyonlar: Station[] }>;
export const ilRadyosu = (plaka: string) => provinceRadio[plaka]?.istasyonlar[0];
