// Ana harita etkileşimi: il isimleri, hover/dokunma kartı, ile yakınlaşarak geçiş
import { navigate } from "astro:transitions/client";
import { prefetch } from "astro:prefetch";
const KUCUK = new Set(["Kilis", "Yalova", "Bartın", "Düzce", "Karabük", "Kırıkkale", "Osmaniye", "Bayburt", "Batman", "Iğdır", "Ardahan", "Bilecik", "Kocaeli", "Sakarya", "Rize", "Gümüşhane", "Tunceli", "Bingöl", "Amasya", "Kırşehir", "Aksaray", "Niğde", "Nevşehir", "Uşak", "Burdur", "Hatay", "Siirt", "Şırnak", "Giresun", "Ordu", "Zonguldak", "Çankırı", "Kırklareli", "Tekirdağ", "İstanbul", "Elazığ", "Bitlis", "Muş"]);
// İl adı konumları (SVG viewBox birimi, il slug'ına göre). Her ilin kendi sınırı içinde, kıyıya ve
// komşu sınıra en uzak, etiketin tamamının sığdığı nokta tarayıcıda ölçülerek seçildi; dikdörtgen
// merkezi Antalya, İzmir, Edirne gibi kıyı ve çok parçalı illerde denize düşüyordu. Listede olmayan
// il dikdörtgen merkezini kullanır.
// Üçüncü değer 1 ise ad sığması için küçük yazılır.
const ETIKET: Record<string, [number, number, number?]> = {
  adana:[488.6,330.2], adiyaman:[665.1,297.9], afyonkarahisar:[237.6,243.3], agri:[884.5,166.4], amasya:[518.5,118.3], ankara:[324.8,150.1],
  antalya:[189.5,393.5], artvin:[818.3,92.6], aydin:[83.7,294.2], balikesir:[94.2,168.2], bilecik:[222.5,145.5], bingol:[768.6,210.2],
  bitlis:[848.1,261.3], bolu:[305.7,122.3], burdur:[199.7,319.9], bursa:[140,132.7], canakkale:[41.9,145], cankiri:[381.2,104.8],
  corum:[446.1,146.1], denizli:[151.9,317.4], diyarbakir:[732.4,288], edirne:[44,83.5], elazig:[677,252.3], erzincan:[671.6,185.3],
  erzurum:[786.8,126.7], eskisehir:[249.9,169.7], gaziantep:[608.5,356], giresun:[655.3,115.2], gumushane:[700.8,123.5], hakkari:[943.8,316.8],
  hatay:[539.8,411.8], isparta:[244.6,291.6], mersin:[384.8,403.8], istanbul:[146.5,63.8], izmir:[67.6,257.7], kars:[877.1,134.7],
  kastamonu:[394.4,40.7], kayseri:[497.8,268.6], kirklareli:[89.9,34.4], kirsehir:[418.7,205.8], kocaeli:[219,89.9], konya:[302.8,264.9],
  kutahya:[171.4,201.2], malatya:[624.1,257.8], manisa:[86.5,222.9], kahramanmaras:[586.8,299.1], mardin:[766.6,337.7], mugla:[95.4,328.7],
  mus:[822.8,223.1], nevsehir:[459.4,246.3], nigde:[451.5,294.5], ordu:[595.1,99.3], rize:[775.9,97], sakarya:[252.4,108.6,1],
  samsun:[516.9,86.6], siirt:[849.4,290.3], sinop:[472.4,55.8], sivas:[548.2,205.8], tekirdag:[79.4,71.5], tokat:[532.9,142.9],
  trabzon:[712.8,98], tunceli:[694.6,216.3], sanliurfa:[655.5,347.2], usak:[165.4,252.4], van:[910,277.1], yozgat:[465.3,175.3],
  zonguldak:[317,74.6], aksaray:[403.8,283.3], bayburt:[745.6,134.9], karaman:[373.7,352.3], kirikkale:[406.7,180.7], batman:[818.8,305.7],
  sirnak:[876.8,323.1], bartin:[350.5,52.4], ardahan:[872.3,84.3], igdir:[927.6,147.2], karabuk:[353.7,80.4], kilis:[582.5,372.9],
  osmaniye:[546.8,347.2], duzce:[287,98.7],
};
// 30 büyükşehir belediyesi (plaka): haritada kalın yazılır
const BUYUKSEHIR = new Set("01 06 07 09 10 16 20 21 25 26 27 31 33 34 35 38 41 42 44 45 46 47 48 52 54 55 59 61 63 65".split(" "));
const dokunmatik = () => matchMedia("(hover: none), (max-width: 760px)").matches;

export function haritayiBaslat() {
  const svg = document.querySelector<SVGSVGElement>(".harita-kap .harita");
  if (!svg || svg.dataset.hazir) return;
  svg.dataset.hazir = "1";
  const kap = svg.parentElement!;
  const kart = kap.querySelector<HTMLElement>(".kart")!;
  const img = kart.querySelector<HTMLImageElement>(".kart-img")!;
  const limg = kart.querySelector<HTMLImageElement>(".pul img")!;
  const git = kart.querySelector<HTMLAnchorElement>(".kart-git")!;
  const iller = [...svg.querySelectorAll<SVGAElement>(".il")];
  const isimler = svg.querySelector(".isimler")!;
  const etiketler = new Map<string, SVGTextElement>();

  // İl isimlerini her ilin ortasına yerleştir (getBBox çalışma anında hesaplanır)
  for (const il of iller) {
    const b = il.getBBox();
    const t = document.createElementNS("http://www.w3.org/2000/svg", "text");
    const yer = ETIKET[il.dataset.slug!];
    t.setAttribute("x", String(yer ? yer[0] : b.x + b.width / 2));
    t.setAttribute("y", String(yer ? yer[1] : b.y + b.height / 2));
    const ad = il.dataset.ad!;
    if (yer?.[2]) t.classList.add("kucuk");
    if (BUYUKSEHIR.has(il.dataset.plaka!)) t.classList.add("buyuk");
    else if (KUCUK.has(ad)) t.classList.add("kucuk");
    t.textContent = ad;
    isimler.appendChild(t);
    etiketler.set(il.dataset.slug!, t);
  }

  // Görselleri önceden ısıt: hover anında boş kart görünmesin
  // Üzerine gelinen ilin sayfası ve büyük fotoğrafı da önceden yüklenir: tıklayınca bekleme olmaz
  const isit = (il: SVGAElement) => {
    new Image().src = il.dataset.img!; new Image().src = il.dataset.limg!;
    if (!dokunmatik()) { new Image().src = il.dataset.hero!; prefetch(il.getAttribute("href")!, { ignoreSlowConnection: true }); }
  };

  let aktif: SVGAElement | null = null;
  function goster(il: SVGAElement, x?: number, y?: number) {
    if (aktif && aktif !== il) { aktif.classList.remove("aktif"); etiketler.get(aktif.dataset.slug!)?.classList.remove("vurgulu"); }
    const isimGrubu = svg.querySelector(".isimler");
    if (isimGrubu && il.nextElementSibling !== isimGrubu) svg.insertBefore(il, isimGrubu);   // kalkan il komşularının üstünde görünsün
    aktif = il;
    il.classList.add("aktif");
    etiketler.get(il.dataset.slug!)?.classList.add("vurgulu");
    const d = il.dataset;
    img.src = d.img!; img.alt = d.yapi!;
    limg.src = d.limg!; limg.alt = d.lezzet!;
    kart.querySelector(".k-plaka")!.textContent = "№ " + d.plaka;
    kart.querySelector(".k-bolge")!.textContent = d.bolgeAd ?? d.bolge!;
    kart.querySelector(".kart-ad")!.textContent = d.ad!;
    kart.querySelector(".k-yapi")!.textContent = d.yapi!;
    kart.querySelector(".k-lezzet")!.textContent = d.lezzet!;
    kart.querySelector(".k-konum")!.textContent = d.konum!;
    kart.classList.toggle("gezildi", il.classList.contains("gezildi"));
    git.href = il.getAttribute("href")!;
    git.setAttribute("aria-label", d.ad + " sayfasına git");
    if (x !== undefined && y !== undefined && !dokunmatik()) konumla(x, y);
    kart.classList.add("acik");
    kart.setAttribute("aria-hidden", "false");
  }
  function gizle() {
    if (aktif) { aktif.classList.remove("aktif"); etiketler.get(aktif.dataset.slug!)?.classList.remove("vurgulu"); }
    aktif = null;
    kart.classList.remove("acik");
    kart.setAttribute("aria-hidden", "true");
  }
  function konumla(cx: number, cy: number) {
    const r = kap.getBoundingClientRect();
    const w = kart.offsetWidth, h = kart.offsetHeight;
    let x = cx - r.left + 26, y = cy - r.top - h / 2;
    if (x + w > r.width) x = cx - r.left - w - 26;   // sağa taşarsa sola al
    y = Math.max(-60, Math.min(y, r.height - h + 40));
    kart.style.left = x + "px"; kart.style.top = y + "px";
  }

  for (const il of iller) {
    il.addEventListener("pointerenter", e => { if (e.pointerType === "mouse") { isit(il); goster(il, e.clientX, e.clientY); } });
    il.addEventListener("pointermove", e => { if (e.pointerType === "mouse" && aktif === il) konumla(e.clientX, e.clientY); });
    il.addEventListener("pointerleave", e => { if (e.pointerType === "mouse") gizle(); });
    il.addEventListener("focus", () => { isit(il); const b = il.getBoundingClientRect(); goster(il, b.right, b.top); });
    il.addEventListener("blur", gizle);
    il.addEventListener("click", e => {
      // Dokunmatikte ilk dokunuş kartı açar, ikinci dokunuş/buton sayfaya götürür
      if (dokunmatik() && aktif !== il) { e.preventDefault(); isit(il); goster(il); return; }
      e.preventDefault();
      yaklas(il);
    });
  }
  git.addEventListener("click", e => { if (aktif) { e.preventDefault(); yaklas(aktif); } });
  document.addEventListener("keydown", e => { if (e.key === "Escape") gizle(); });

  /**
   * Dünya→Türkiye geçişinin devamı: kamera seçilen ile iner. İl ekranın ortasına gelip büyür,
   * içi kendi fotoğrafıyla dolar, diğer iller söner; sonra il sayfası açılır ve fotoğraf tam ekrana yayılır.
   */
  let gidiyor = false;
  const resimHazir = (src: string) => new Promise<void>(ok => {
    const i = new Image(); i.onload = i.onerror = () => ok(); i.src = src;
    if (i.complete) ok();
    setTimeout(ok, 2500);                       // ağ yavaşsa sonsuza dek bekleme
  });

  // Animasyon bitmezse (ör. sekme arka planda) geçiş takılmasın
  const bitince = (a: Animation, ms: number) =>
    Promise.race([a.finished.catch(() => {}), new Promise(ok => setTimeout(ok, ms + 250))]);

  async function yaklas(il: SVGAElement) {
    const href = il.getAttribute("href")!;
    sessionStorage.setItem("son-il", il.dataset.slug!);
    if (gidiyor) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) { navigate(href); return; }
    gidiyor = true;
    gizle();
    prefetch(href, { ignoreSlowConnection: true });
    const hazir = resimHazir(il.dataset.hero!);

    // 1) Kamera ile iner: il ekranın ortasına gelir, içi fotoğrafıyla dolar, diğerleri söner
    // İl ekranı dolduracak kadar büyüyeceği için küçük önizleme değil, büyük (HD) fotoğraf kullanılır
    const foto = svg.querySelector("#il-foto image")!;
    foto.setAttribute("href", il.dataset.img!);
    resimHazir(il.dataset.hero!).then(() => foto.setAttribute("href", il.dataset.hero!));
    const r = il.getBoundingClientRect(), s0 = svg.getBoundingClientRect();
    const s = Math.min((innerWidth * 0.5) / r.width, (innerHeight * 0.55) / r.height, 16);
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const tx = innerWidth / 2 - s0.left - s * (cx - s0.left);
    const ty = innerHeight / 2 - s0.top - s * (cy - s0.top);
    il.classList.add("hedef");
    svg.classList.add("yakinlas");
    document.body.classList.add("yakinlasiyor");
    svg.style.transformOrigin = "0 0";
    const iniş = svg.animate(
      [{ transform: "translate(0px, 0px) scale(1)" }, { transform: `translate(${tx}px, ${ty}px) scale(${s})` }],
      { duration: 1300, easing: "cubic-bezier(.76, 0, .24, 1)", fill: "forwards" },
    );

    // 2) İnişin son kısmında fotoğraf ilin ortasından dairesel bir perdeyle ekrana yayılır
    await new Promise(ok => setTimeout(ok, 820));
    await hazir;
    const perde = document.createElement("div");
    perde.className = "gecis-perde";
    perde.innerHTML = `<div><img alt="" src="${il.dataset.hero}"></div>`;
    document.body.append(perde);
    const R = Math.hypot(Math.max(innerWidth - innerWidth / 2, innerWidth / 2), Math.max(innerHeight / 2, innerHeight - innerHeight / 2)) + 40;
    const r0 = Math.min(r.width, r.height) * s * 0.35;
    perde.animate(
      [{ clipPath: `circle(${r0}px at 50% 50%)`, opacity: 0.6 }, { clipPath: `circle(${R}px at 50% 50%)`, opacity: 1 }],
      { duration: 620, easing: "cubic-bezier(.65, 0, .35, 1)", fill: "forwards" },
    );
    await bitince(perde.getAnimations()[0], 620);
    await bitince(iniş, 1300);

    // 3) Sayfa değişir: perdedeki görsel il sayfasının kahraman görseline dönüşür (aynı yer, aynı ölçek)
    await navigate(href);
    perde.remove();
    document.body.classList.remove("yakinlasiyor");
    gidiyor = false;
  }

  // Haritaya geri dönülünce son bakılan il kısa süre nabız gibi atar: kullanıcı nerede kaldığını görür
  const son = sessionStorage.getItem("son-il");
  if (son) svg.querySelector(`.il[data-slug="${son}"]`)?.classList.add("son");

  // Bölge filtresi ve arama
  document.querySelectorAll<HTMLButtonElement>("[data-bolge-filtre]").forEach(btn => btn.addEventListener("click", () => {
    const bolge = btn.dataset.bolgeFiltre!;
    const zatenSecili = btn.getAttribute("aria-pressed") === "true";
    document.querySelectorAll("[data-bolge-filtre]").forEach(b => b.setAttribute("aria-pressed", "false"));
    svg.classList.toggle("filtreli", !zatenSecili);
    iller.forEach(il => {
      const icinde = !zatenSecili && il.dataset.bolge === bolge;
      il.classList.toggle("bolgede", icinde);
      etiketler.get(il.dataset.slug!)?.classList.toggle("bolgede", icinde);
    });
    if (!zatenSecili) btn.setAttribute("aria-pressed", "true");
  }));
}
