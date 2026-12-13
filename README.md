# 81 · Türkiye'nin 81 İli

**Canlı site (AWS Amplify):** https://81-il-aws-duzgun.amplify.app  
**Yedek (GitHub Pages):** https://burakbilge4444.github.io/turkiye-atlasi-81/  
**Kaynak kod:** https://github.com/burakbilge4444/turkiye-atlasi-81

Uzaydan Türkiye'ye inip 81 ilin her birini meşhur lezzeti ve simge yapısıyla keşfettiren interaktif bir harita.
Fırat Üniversitesi AWS Student Builder Group · Front-End Hackathon projesi.

## Tema yorumumuz
Bir harita normalde bilgi verir; biz haritayı bir **kapıya** çevirdik. 81 il, 81 kapı: ilin üzerine gelince o ilin "yüzü"
(simge yapısı ve lezzeti) belirir, tıklayınca o fotoğraf büyüyerek seni ilin sayfasına taşır.

## Öne çıkanlar
- **Uzaydan iniş:** Kaydırdıkça 3D dünya döner, Türkiye öne gelir, kamera yaklaşır. Yaklaştıkça Türkiye üzerinde Sentinel-2 uydu görüntüsü belirir.
- **Pürüzsüz geçiş:** SVG harita her karede küredeki Türkiye'nin ekran izdüşümüne kilitlenir; il sınırları uydu görüntüsünün üstüne çizilir, küre solarken iller renklenir, sonra harita son yerine oturur.
- **81 il etkileşimli harita:** Hover'da il kırmızıya döner ve gölgesiyle yukarı kalkar, fotoğraflı kart açılır (simge yapı + meşhur lezzet).
- **Kâğıt maket görünümü:** 7 bölge kendi toprak tonunda; ülke kalın kâğıttan kesilmiş gibi kenar ve gölgeyle durur; Karadeniz, Akdeniz ve Ege atlas yazısıyla denizlerde (İngilizcede İngilizce).
- **Okunaklı il adları:** 81 ilin adı, kendi sınırının içinde ölçülerek seçilmiş noktaya yerleştirilir (`harita.ts` → `ETIKET` tablosu); dikdörtgen merkezi kıyı illerinde denize düşüyordu. 30 büyükşehir daha kalın ve büyük yazılır.
- **Daireyle açılan geçiş:** Haritada il seçilince harita o ile yaklaşır, ilin fotoğrafı daire şeklinde açılarak il sayfasına geçer (View Transitions API, HD görsel önceden yüklenir).
- **Her ilin kendi radyosu:** İl sayfasının üstünde o ilin yerel radyosu; yoksa bölgenin TRT radyosu. Basınca canlı çalar, çalarken vinil plak döner, sayfa değişse de ses kesilmez. Kaynak: Radio Browser açık dizini (`scripts/radyolar.mjs` her istasyonun çaldığını doğrular).
- **Plaka Oyunu:** Üst sekmedeki oyunda plaka numarasından ili bil; puan ve seri tutulur.
- **Beni Gezdir çarkı:** Karar veremeyene 81 dilimli şans çarkı. Dilimler bölge renklerinde, kenarda yanıp sönen ampuller, titreyen ibre; dönerken ibrenin altındaki il canlı yazılır, seçilen il kendiliğinden açılır.
- **81 il sayfası:** Tanıtım, mini konum haritası, lezzet bölümü, bölgedeki diğer iller, önceki/sonraki il.
- **Turist için bir günlük rota:** Her ilde sabah / öğle / öğleden sonra / gün batımı planı, nerede kalınır, nerede yenir; her durak tek tıkla Google Haritalar'da açılır.
- **Türkçe + İngilizce:** `/en/` altında 81 ilin tamamı İngilizce (165 statik sayfa). Dil düğmesi aynı sayfanın karşılığına götürür.
- **Pamuk, Van kedisi rehber:** Sağ alt köşedeki sevimli asistan "Gaziantep'te ne yenir?", "Kapadokya'da nereye gidilir?", "Trabzon'da nerede kalınır?" gibi sorulara iki dilde cevap verir. Sitenin kendi verisinden çalışır: API anahtarı gerekmez, anında cevap verir, uydurmaz. Takma adları (Urfa, Antep, Kapadokya), plakaları, bölgeleri ve açık olan il sayfasının bağlamını anlar. Sayfa geçişlerinde sohbet korunur (`transition:persist`). `cevapla()` fonksiyonu ileride AWS Bedrock'a bağlanacak şekilde ayrıldı. Gölgeli, hacimli çizimiyle imlece doğru eğilir; başı ve gözleri imleci izler.
- **Pasaport:** Gezilen her il localStorage'da damgalanır; haritada kobalt tarama, il sayfasında damga animasyonu.
- **Bölge filtresi ve arama:** 7 bölgeyi haritada vurgulama; il, lezzet ya da yapı adına göre arama.
- **Çoklu ekran:** Telefonda dokun → kart → "Keşfet"; harita yatay kaydırılır, isimler okunur kalır.
- **Erişilebilirlik:** İller klavyeyle gezilebilir, `prefers-reduced-motion` açıksa 3D giriş atlanır, tüm görsellerde alt metin.

## Teknolojiler ve neden seçtik
| Teknoloji | Neden |
|---|---|
| **Astro** | 81 il sayfasını tek şablon + tek veri dosyasından **statik HTML** olarak üretir. Her ilin kendi linki var, sayfalar anında açılır, gereksiz JavaScript gönderilmez. |
| **View Transitions (Astro ClientRouter)** | Fotoğrafın büyüyerek yeni sayfaya dönüşmesi için tarayıcının yerel API'si; desteklemeyen tarayıcıda yedek animasyon. |
| **three.js** | 3D dünya. Yalnızca açılış sahnesinde, tembel (lazy) yüklenir. |
| **GSAP ScrollTrigger** | Kaydırmaya bağlı sahne kontrolü (ileri/geri sarılabilir). |
| **Satır içi SVG harita** | Vektör olduğu için her ekranda keskin, CSS ile boyanır, her il klavyeyle odaklanabilir bir bağlantı. |
| **GitHub Pages + Actions** | `main`'e her push otomatik derlenip yayına çıkar (`.github/workflows/pages.yml`). AWS Amplify için derleme ayarı da hazır (`amplify.yml`). |

## Mimari
```
src/data/harita.json   → 81 ilin SVG sınırları (scripts/harita.mjs ile üretildi)
src/data/icerik.json   → il başına bölge, lezzet, simge yapı, tanıtım
src/data/gorseller.json→ görsel kaynakça + lisans (scripts/gorseller.mjs ile üretildi)
src/data/iller.ts      → üç kaynağı birleştiren tipli veri katmanı
src/pages/index.astro  → 3D giriş + harita + arama
src/pages/il/[slug].astro → 81 il sayfası (getStaticPaths)
src/scripts/sahne.ts   → three.js + ScrollTrigger sahnesi
src/scripts/harita.ts  → il adı konumları, hover/dokunma kartı, filtre, ile yakınlaşma geçişi
src/data/radyolar.json → il başına doğrulanmış radyo yayınları (scripts/radyolar.mjs)
src/scripts/atlas-audio.ts → sayfalar arası kesilmeyen radyo oynatıcı
src/pages/plaka-oyunu.astro → Plaka Oyunu (TR + EN)
src/components/BeniGezdir.astro → şans çarkı
src/scripts/kedi.ts    → Pamuk asistanı
```
Görseller derleme öncesinde Wikimedia Commons'tan çekilip WebP'ye çevrilir ve repoda tutulur: sunum sırasında harici servise bağımlılık yok.

## Çalıştırma
```bash
npm install
npm run dev      # http://localhost:4321
npm run build    # dist/
```

## Kaynaklar
- Harita: [dnomak/svg-turkiye-haritasi](https://github.com/dnomak/svg-turkiye-haritasi) (MIT)
- Fotoğraflar: Wikimedia Commons, özgür lisanslar. Tam liste sitedeki **Kaynakça** sayfasında.
- Bulut katmanı: [Solar System Scope](https://www.solarsystemscope.com/textures/) (CC BY 4.0)
- Dünya, bölge ve Türkiye uydu dokuları: [Sentinel-2 cloudless – s2maps.eu](https://s2maps.eu) by EOX IT Services GmbH (Contains modified Copernicus Sentinel data 2020, CC BY-NC-SA 4.0). `scripts/dunya-hd.mjs` karoları birleştirip küre dokusuyla aynı izdüşüme çevirir.
