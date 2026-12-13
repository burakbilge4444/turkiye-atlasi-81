// Kedi asistanın bilgi tabanı: 81 ilin iki dilli seyahat verisi, derlemede tek JSON'a dönüşür.
import { iller, yerel, koordinat } from "../data/iller";

export function GET() {
  const veri = iller.map(il => {
    const tr = yerel(il, "tr"), en = yerel(il, "en");
    return {
      s: il.slug, a: il.ad, p: il.plaka, b: il.bolge, l: il.lezzet,
      tr: { b: tr.bolge, y: tr.yapi, t: tr.tanitim, k: tr.kal, e: tr.ye, g: tr.git, c: koordinat(il.konum, "tr") },
      en: { b: en.bolge, y: en.yapi, t: en.tanitim, k: en.kal, e: en.ye, g: en.git, la: en.lezzetAc, c: koordinat(il.konum, "en") },
    };
  });
  return new Response(JSON.stringify(veri), { headers: { "Content-Type": "application/json" } });
}
