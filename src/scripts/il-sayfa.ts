/** İl sayfası kaydırma animasyonları (GSAP ScrollTrigger). Her animasyon içeriği okuma sırasına sokar. */
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);
let ctx: gsap.Context | null = null;

/** Sayfa boyunca kenar boşluklarında kıvrılan rota; kaydırdıkça çizilir, işaretçi ekranın %62'sine denk gelen noktada durur. */
function izKur() {
  const svg = document.querySelector<SVGSVGElement>(".iz");
  const main = svg?.parentElement;
  if (!svg || !main) return () => {};
  const yol = svg.querySelector<SVGPathElement>(".iz-yol")!;
  const dolu = svg.querySelector<SVGPathElement>(".iz-dolu")!;
  const isaret = svg.querySelector<SVGGElement>(".iz-isaret")!;
  let L = 0, tablo: { y: number; l: number }[] = [];

  const ciz = () => {
    const W = main.clientWidth, H = main.scrollHeight, ust = main.getBoundingClientRect().top + scrollY;
    svg.setAttribute("viewBox", `0 0 ${W} ${H}`);
    const kap = document.querySelector(".kap")?.getBoundingClientRect().left ?? 40;
    const g = Math.max(12, Math.min(kap * 0.5, 70));
    const bolumler = [...main.querySelectorAll<HTMLElement>(":scope > section, :scope > nav")].slice(1);
    const kahraman = main.querySelector<HTMLElement>(".kahraman")!;
    const n: [number, number][] = [[W / 2, kahraman.offsetHeight - 40]];
    bolumler.forEach((b, i) => {
      const r = b.getBoundingClientRect(), y1 = r.top + scrollY - ust, y2 = y1 + r.height;
      const x = i % 2 ? W - g : g;
      n.push([x, y1 + 60], [x, Math.max(y1 + 120, y2 - 60)]);
    });
    let d = `M${n[0][0]},${n[0][1]}`;
    for (let i = 1; i < n.length; i++) {
      const [x0, y0] = n[i - 1], [x1, y1] = n[i], dy = (y1 - y0) / 2;
      // aynı kenarda hafif dalga, kenar değiştirirken S kıvrımı
      const dal = x0 === x1 ? (i % 4 < 2 ? 1 : -1) * Math.min(g * 0.8, 34) : 0;
      d += ` C${x0 + dal},${y0 + dy} ${x1 + dal},${y1 - dy} ${x1},${y1}`;
    }
    yol.setAttribute("d", d); dolu.setAttribute("d", d);
    L = dolu.getTotalLength();
    dolu.style.strokeDasharray = `${L}`;
    tablo = Array.from({ length: 401 }, (_, i) => { const l = (L * i) / 400; return { l, y: dolu.getPointAtLength(l).y }; });
    guncelle();
  };
  const guncelle = () => {
    if (!L) return;
    const hedef = scrollY + innerHeight * 0.62 - (main.getBoundingClientRect().top + scrollY);
    let l = 0;
    for (const t of tablo) { if (t.y <= hedef) l = Math.max(l, t.l); }
    dolu.style.strokeDashoffset = String(L - l);
    const p = dolu.getPointAtLength(l);
    isaret.setAttribute("transform", `translate(${p.x},${p.y})`);
    isaret.style.opacity = l > 0 ? "1" : "0";
  };
  const ro = new ResizeObserver(() => ciz());
  ro.observe(main);
  addEventListener("scroll", guncelle, { passive: true });
  ciz();
  return () => { ro.disconnect(); removeEventListener("scroll", guncelle); };
}

export function ilSayfasiAnimasyon() {
  ctx?.revert();
  const ust = document.querySelector<HTMLElement>(".ust");
  const kahraman = document.querySelector<HTMLElement>(".kahraman");
  if (!ust || !kahraman) return;

  // Üst çubuk fotoğraftan çıkınca kâğıda döner (hareket azaltılsa da gerekli)
  const cubuk = () => ust.classList.toggle("dolu", kahraman.getBoundingClientRect().bottom < 70);
  cubuk();
  addEventListener("scroll", cubuk, { passive: true });

  // Büyüyerek geçiş: tıklanan fotoğraf yeni sayfanın kahraman görseline dönüşür
  document.querySelectorAll<HTMLAnchorElement>(".serit, .sonraki").forEach(a => a.addEventListener("click", () => {
    kahraman.querySelector("img")!.style.viewTransitionName = "none";
    a.querySelector("img")!.style.viewTransitionName = "il-hero";
  }));

  const izTemizle = izKur();
  const temizle = () => { removeEventListener("scroll", cubuk); izTemizle(); ctx?.revert(); ctx = null; };
  document.addEventListener("astro:before-swap", temizle, { once: true });

  if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
    document.querySelectorAll(".durak").forEach(d => d.classList.add("gecildi"));
    return;
  }

  ctx = gsap.context(() => {
    // 1. Kahraman: fotoğraf yavaş kayar, yazı yukarı süzülüp söner (parallax)
    gsap.to(".k-gorsel", { yPercent: 14, ease: "none", scrollTrigger: { trigger: kahraman, start: "top top", end: "bottom top", scrub: true } });
    gsap.to(".k-metin, .plaka-dev", { yPercent: -30, opacity: 0, ease: "none", scrollTrigger: { trigger: kahraman, start: "35% top", end: "bottom top", scrub: true } });

    // 2. Tanıtım: kelimeler okundukça koyulaşır
    gsap.fromTo(".okunan .kel", { opacity: 0.14 }, {
      opacity: 1, stagger: 0.08, ease: "none",
      scrollTrigger: { trigger: ".okunan", start: "top 82%", end: "bottom 48%", scrub: true },
    });
    // Polaroidler farklı hızlarda süzülür (derinlik hissi)
    gsap.utils.toArray<HTMLElement>(".polaroid").forEach((p, i) => {
      gsap.fromTo(p, { y: 140 + i * 60, rotate: (i % 2 ? 14 : -14) }, {
        y: -20 * i, rotate: parseFloat(getComputedStyle(p).getPropertyValue("--r")) || 0, ease: "none",
        scrollTrigger: { trigger: ".polaroidler", start: "top bottom", end: "bottom 40%", scrub: 0.6 },
      });
    });
    // Eş yükselti çizgileri yavaşça döner
    gsap.fromTo(".topo-cizgi", { rotate: -8, scale: 1.15 }, { rotate: 6, scale: 1, ease: "none", scrollTrigger: { trigger: ".kunye-blok", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(".topo-ad, .topo-plaka, .topo-konum", { opacity: 0, y: 30, stagger: 0.1, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".topo", start: "top 75%" } });
    gsap.from(".kunye-tablo dl div", { opacity: 0, x: 24, stagger: 0.07, duration: 0.6, ease: "power3.out", scrollTrigger: { trigger: ".kunye-tablo", start: "top 80%" } });

    // 3. Sofra: fotoğraf perde gibi açılır, içten yavaşça uzaklaşır
    gsap.fromTo(".sofra-foto", { clipPath: "inset(14% 38% 14% 0%)" }, {
      clipPath: "inset(0% 0% 0% 0%)", ease: "none", scrollTrigger: { trigger: ".sofra", start: "top 85%", end: "top 15%", scrub: true },
    });
    gsap.fromTo(".sofra-foto img", { scale: 1.3 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".sofra", start: "top bottom", end: "bottom top", scrub: true } });
    gsap.from(".sofra-metin > *", { opacity: 0, y: 30, stagger: 0.1, duration: 0.8, ease: "power3.out", scrollTrigger: { trigger: ".sofra-metin", start: "top 70%" } });

    // 4. Rota: kırmızı çizgi kaydırmayla ilerler, geçilen duraklar işaretlenir
    const cizgi = document.querySelector<HTMLElement>(".cizgi i");
    ScrollTrigger.create({
      trigger: ".cizelge", start: "top 65%", end: "bottom 65%", scrub: true,
      onUpdate: s => cizgi?.style.setProperty("--ilerleme", s.progress.toFixed(3)),
    });
    cizgi?.style.setProperty("--ilerleme", "0");
    document.querySelectorAll<HTMLElement>(".durak").forEach(d => {
      ScrollTrigger.create({ trigger: d, start: "top 65%", onToggle: s => d.classList.toggle("gecildi", s.isActive || s.progress > 0), end: "max" });
      gsap.from(d.querySelector(".durak-metin"), { opacity: 0, x: -30, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: d, start: "top 80%" } });
      const img = d.querySelector(".durak-img");
      if (img) gsap.from(img, { opacity: 0, y: 40, rotate: 8, duration: 0.9, ease: "back.out(1.4)", scrollTrigger: { trigger: d, start: "top 80%" } });
    });

    // 5. Bölge kartları sağdan sırayla gelir
    gsap.from(".seritler li", { opacity: 0, x: 60, stagger: 0.07, duration: 0.7, ease: "power3.out", scrollTrigger: { trigger: ".seritler", start: "top 85%" } });

    // 6. Sonraki levha: fotoğraf yaklaşırken ad büyür
    gsap.fromTo(".sonraki img", { scale: 1.2 }, { scale: 1, ease: "none", scrollTrigger: { trigger: ".sonraki", start: "top bottom", end: "bottom bottom", scrub: true } });
    gsap.from(".sonraki-ad", { yPercent: 40, opacity: 0, duration: 1, ease: "power3.out", scrollTrigger: { trigger: ".sonraki", start: "top 70%" } });
  });
  ScrollTrigger.refresh();
}
