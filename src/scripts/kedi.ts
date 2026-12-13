/**
 * Pamuk — Van kedisi gezi rehberi.
 * Cevaplar sitenin kendi 81 il verisinden (kedi-veri.json) üretilir: anahtar gerekmez, internetsiz ve anında çalışır.
 * Gerçek bir dil modeline (ör. AWS Bedrock) bağlamak için yalnızca `cevapla()` bir Lambda URL'ine fetch atacak şekilde değiştirilir;
 * arayüz aynı kalır.
 */
type Yerel = { b: string; y: string; t: string; k: string; e: string; g: string[]; la?: string; c: string };
type Kayit = { s: string; a: string; p: string; b: string; l: string; tr: Yerel; en: Yerel };
type Cevap = { html: string; il?: Kayit; oneriler?: string[] };

let veri: Kayit[] | null = null;
let sonIl: Kayit | undefined;

/** Türkçe/İngilizce metni karşılaştırılabilir yapar: "Şanlıurfa'da" → "sanliurfa'da" */
const norm = (s: string) =>
  s.toLocaleLowerCase("tr").replace(/ı/g, "i").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[’`]/g, "'");
const kac = (s: string) => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]!);
const rastgele = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];

/** Yaygın takma adlar ve turistik bölge adları → il */
const TAKMA: Record<string, string> = {
  urfa: "sanliurfa", antep: "gaziantep", maras: "kahramanmaras", afyon: "afyonkarahisar", izmit: "kocaeli",
  antakya: "hatay", kapadokya: "nevsehir", cappadocia: "nevsehir", goreme: "nevsehir", bodrum: "mugla", fethiye: "mugla",
  marmaris: "mugla", kusadasi: "aydin", efes: "izmir", ephesus: "izmir", pamukkale: "denizli", safranbolu: "karabuk",
  alanya: "antalya", kas: "antalya", uzungol: "trabzon", sumela: "trabzon", nemrut: "adiyaman", gobeklitepe: "sanliurfa",
  ayder: "rize", abant: "bolu", troy: "canakkale", truva: "canakkale", gelibolu: "canakkale", gallipoli: "canakkale",
  istanbul: "istanbul", constantinople: "istanbul", amasra: "bartin", hasankeyf: "batman", ani: "kars", salda: "burdur",
};

const BOLGE: [RegExp, string][] = [
  [/guneydogu|southeast/, "Güneydoğu Anadolu"], [/\bdogu anadolu|eastern anatolia|\bdogu\b|\beast\b/, "Doğu Anadolu"],
  [/ic anadolu|central anatolia/, "İç Anadolu"], [/karadeniz|black sea/, "Karadeniz"], [/akdeniz|mediterranean/, "Akdeniz"],
  [/\bege\b|aegean/, "Ege"], [/marmara/, "Marmara"],
];

const NIYET: [string, RegExp][] = [
  ["selam", /^(merhaba|selam|selamlar|hey|hi|hello|naber|miyav|meow|slm)\b/],
  ["kim", /kimsin|adin ne|who are you|your name|sen kim/],
  ["tesekkur", /tesekkur|sagol|eyvallah|thank/],
  ["pasaport", /pasaport|passport|kac il|damga|stamp/],
  ["rota", /rota|plan|program|itinerar|route|\bbir gun|1 gun|gunluk|one day|a day|\btrip\b/],
  ["kal", /otel|kalin|kalinir|kalayim|kalacak|kalmak|konakla|pansiyon|hotel|stay|sleep|hostel|accommodat/],
  ["yemek", /\bne ye|yenir|yemek|yiyece|lezzet|mutfa|tatli|meshur ne|\beat|food|dish|cuisine|taste|restaurant|lokanta/],
  ["gez", /nereye|gez|gorul|gorme|gidil|gitmeli|yer|mekan|visit|see\b|sight|attraction|things to do|\bgo\b|where/],
  ["oner", /oner|rastgele|surpriz|surprise|random|recommend|suggest|bilmiyorum|karar/],
  ["bilgi", /nedir|hakkinda|anlat|bilgi|tell me|about|what is|info/],
];

function ilBul(mesaj: string): Kayit | undefined {
  if (!veri) return;
  const n = norm(mesaj);
  const kelimeler = n.split(/[^a-z0-9']+/).map(k => k.split("'")[0]).filter(Boolean);
  // 1) Tam il adı ya da ekli hali (Mardin'de, ankarada); uzun adlar önce
  const adaylar = [...veri].sort((a, b) => b.a.length - a.a.length);
  for (const il of adaylar) {
    const ad = norm(il.a);
    if (kelimeler.some(k => k === ad || (k.startsWith(ad) && k.length - ad.length <= 4 && ad.length >= 4))) return il;
  }
  // 2) Plaka ("34")
  const plaka = n.match(/\b(\d{1,2})\b/);
  if (plaka) { const p = plaka[1].padStart(2, "0"); const il = veri.find(i => i.p === p); if (il && /plaka|plate|\b\d{1,2}\b$/.test(n)) return il; }
  // 3) Takma ad / turistik yer
  for (const k of kelimeler) for (const [t, slug] of Object.entries(TAKMA)) if (k.startsWith(t) && k.length - t.length <= 4) return veri.find(i => i.s === slug);
  // 4) Simge, lezzet ya da gezi durağı adı geçiyorsa ("baklava", "Sümela")
  const uzun = kelimeler.filter(k => k.length >= 5);
  if (uzun.length) {
    for (const il of veri) {
      const hay = norm([il.l, il.tr.y, il.en.y, ...il.tr.g, ...il.en.g].join(" "));
      if (uzun.some(k => hay.includes(k))) return il;
    }
  }
}

function niyetBul(mesaj: string) {
  const n = norm(mesaj);
  return NIYET.find(([, r]) => r.test(n))?.[0];
}

const sayfaIli = () => veri?.find(i => i.s === document.body.dataset.il);

function oneriler(dil: string, il?: Kayit): string[] {
  if (il) return dil === "en"
    ? [`${il.a}: what to eat?`, `${il.a}: where to go?`, `${il.a}: where to stay?`, `${il.a}: one-day plan`]
    : [`${il.a}: ne yenir?`, `${il.a}: nereye gidilir?`, `${il.a}: nerede kalınır?`, `${il.a}: 1 günlük rota`];
  return dil === "en"
    ? ["Surprise me", "What to eat in Gaziantep?", "Cappadocia: where to go?", "Black Sea suggestions"]
    : ["Bana bir il öner", "Gaziantep'te ne yenir?", "Kapadokya'da nereye gidilir?", "Karadeniz önerisi"];
}

export async function cevapla(soru: string, dil: "tr" | "en", base: string): Promise<Cevap> {
  if (!veri) veri = await fetch(`${base}/kedi-veri.json`).then(r => r.json());
  const en = dil === "en";
  const sayfa = (il: Kayit) => `${base}${en ? "/en" : ""}/il/${il.s}/`;
  const link = (il: Kayit, metin = il.a) => `<a href="${sayfa(il)}">${kac(metin)}</a>`;
  const harita = (q: string, il: Kayit) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(`${q}, ${il.a}`)}`;

  const niyet = niyetBul(soru);
  const bolge = BOLGE.find(([r]) => r.test(norm(soru)))?.[1];
  let il = ilBul(soru);
  const acikIl = !!il;

  // Genel konuşma
  if (niyet === "selam" && !il) return { html: en
    ? `<p>Meow! I'm <b>Pamuk</b>, a Van cat — one blue eye, one amber. I know all 81 provinces by nose.</p><p>Ask me what to eat, where to go or where to stay.</p>`
    : `<p>Miyav! Ben <b>Pamuk</b>, bir gözü mavi bir gözü kehribar Van kedisi. 81 ilin hepsini koklayarak bilirim.</p><p>Bana ne yenir, nereye gidilir, nerede kalınır diye sor.</p>`, oneriler: oneriler(dil, sayfaIli()) };
  if (niyet === "kim") return { html: en
    ? `<p>I'm Pamuk, a fluffy Van cat from the shores of Lake Van. I answer from this atlas's own data on 81 provinces, so I'm quick — and I never make up hotels.</p>`
    : `<p>Ben Pamuk, Van Gölü kıyısından pamuk gibi bir Van kedisi. Bu atlasın 81 il verisinden cevap veririm; hızlıyımdır ve otel uydurmam.</p>`, oneriler: oneriler(dil, sayfaIli()) };
  if (niyet === "tesekkur") return { html: en ? `<p>Purr… you're welcome! 🐾 Have a great trip.</p>` : `<p>Mırr… rica ederim! 🐾 İyi yolculuklar.</p>`, oneriler: oneriler(dil, sonIl) };
  if (niyet === "pasaport") {
    const n = (JSON.parse(localStorage.getItem("81-pasaport") || "[]") as string[]).length;
    return { html: en
      ? `<p>Your passport has <b>${n}/81</b> stamps. ${n < 81 ? `${81 - n} doors left to open!` : "You've seen them all. Legendary!"}</p>`
      : `<p>Pasaportunda <b>${n}/81</b> damga var. ${n < 81 ? `Açılacak ${81 - n} kapı kaldı!` : "Hepsini gezmişsin, efsanesin!"}</p>`, oneriler: oneriler(dil) };
  }

  // Bölge sorusu (il adı yoksa): o bölgeden öneri
  if (bolge && !acikIl) {
    const bolgedekiler = veri!.filter(i => i.b === bolge);
    const sec = rastgele(bolgedekiler);
    sonIl = sec;
    const ad = en ? sec.en.b : bolge;
    return { il: sec, html: en
      ? `<p>The ${kac(ad)} region has ${bolgedekiler.length} provinces. My pick: ${link(sec)} — ${kac(sec.en.y)}, and don't miss <b>${kac(sec.l)}</b>.</p><p>Others: ${bolgedekiler.filter(i => i !== sec).slice(0, 6).map(i => link(i)).join(", ")}…</p>`
      : `<p>${kac(ad)} Bölgesi'nde ${bolgedekiler.length} il var. Benim seçimim: ${link(sec)}. ${kac(sec.tr.y)} görülmeli, <b>${kac(sec.l)}</b> mutlaka tadılmalı.</p><p>Diğerleri: ${bolgedekiler.filter(i => i !== sec).slice(0, 6).map(i => link(i)).join(", ")}…</p>`,
      oneriler: oneriler(dil, sec) };
  }

  if (niyet === "oner" && !acikIl) {
    const sec = rastgele(veri!);
    sonIl = sec;
    const y = en ? sec.en : sec.tr;
    return { il: sec, html: en
      ? `<p>Closing my eyes, spinning the globe… 🐾 <b>${link(sec)}</b>!</p><p>${kac(y.t)}</p>`
      : `<p>Gözlerimi kapattım, küreyi çevirdim… 🐾 <b>${link(sec)}</b>!</p><p>${kac(y.t)}</p>`, oneriler: oneriler(dil, sec) };
  }

  // İl belirtilmediyse: konuşmadaki son il, yoksa açık olan il sayfası
  il ??= sonIl ?? sayfaIli();
  if (!il) return { html: en
    ? `<p>Which province? Type a name like <i>Mardin</i>, or ask “<i>What to eat in Trabzon?</i>”.</p>`
    : `<p>Hangi il? Bir il adı yaz, mesela <i>Mardin</i>, ya da “<i>Trabzon'da ne yenir?</i>” diye sor.</p>`, oneriler: oneriler(dil) };
  sonIl = il;
  const y = en ? il.en : il.tr;
  const sec = (a: string, b: string) => (en ? b : a);
  const gez = [y.y, ...y.g].filter((g, i, a) => a.findIndex(x => norm(x) === norm(g)) === i);

  let html: string;
  switch (niyet) {
    case "yemek":
      html = sec(
        `<p>${link(il)} denince akla ilk <b>${kac(il.l)}</b> gelir. En iyisini <b>${kac(y.e)}</b> çevresinde ararım.</p><p><a href="${harita(`${il.l} ${il.tr.e}`, il)}" target="_blank" rel="noopener">Lokantaları haritada gör ↗</a></p>`,
        `<p>In ${link(il)}, the must-try is <b>${kac(il.l)}</b>${y.la ? ` — ${kac(y.la)}` : ""}. I'd sniff it out around <b>${kac(y.e)}</b>.</p><p><a href="${harita(`${il.l} ${il.tr.e}`, il)}" target="_blank" rel="noopener">See restaurants on the map ↗</a></p>`);
      break;
    case "gez":
      html = sec(
        `<p>${link(il)} için gezi listem:</p><ol>${gez.map(g => `<li>${kac(g)}</li>`).join("")}</ol><p>Sırayla gezmek istersen bir günlük rotam da var.</p>`,
        `<p>My list for ${link(il)}:</p><ol>${gez.map(g => `<li>${kac(g)}</li>`).join("")}</ol><p>Want them in order? I have a one-day plan too.</p>`);
      break;
    case "kal":
      html = sec(
        `<p>${link(il)} için <b>${kac(y.k)}</b> çevresinde kalmanı öneririm: gezilecek yerlere yakın, akşam yürüyüşüne uygun.</p><p><a href="${harita(`otel ${il.tr.k}`, il)}" target="_blank" rel="noopener">Otelleri haritada gör ↗</a></p>`,
        `<p>In ${link(il)} I'd stay around <b>${kac(y.k)}</b>: close to the sights and nice for an evening stroll.</p><p><a href="${harita(`hotel ${il.tr.k}`, il)}" target="_blank" rel="noopener">See hotels on the map ↗</a></p>`);
      break;
    case "rota":
      html = sec(
        `<p><b>Bir günde ${kac(il.a)}</b></p><ul><li><b>09:00</b> ${kac(y.g[0])}</li><li><b>12:30</b> ${kac(y.e)} civarında ${kac(il.l)}</li><li><b>14:30</b> ${kac(y.g[1])}</li><li><b>18:30</b> ${kac(y.g[2])}</li><li><b>Gece</b> ${kac(y.k)} çevresinde konakla</li></ul><p>${link(il, "Rotanın tamamı ve haritalar →")}</p>`,
        `<p><b>A day in ${kac(il.a)}</b></p><ul><li><b>09:00</b> ${kac(y.g[0])}</li><li><b>12:30</b> ${kac(il.l)} around ${kac(y.e)}</li><li><b>14:30</b> ${kac(y.g[1])}</li><li><b>18:30</b> ${kac(y.g[2])}</li><li><b>Night</b> stay around ${kac(y.k)}</li></ul><p>${link(il, "Full itinerary with maps →")}</p>`);
      break;
    default:
      html = sec(
        `<p><b>${kac(il.p)} · ${link(il)}</b> <small>(${kac(y.b)})</small></p><p>${kac(y.t)}</p><p>Simgesi <b>${kac(y.y)}</b>, sofrası <b>${kac(il.l)}</b>.</p>`,
        `<p><b>${kac(il.p)} · ${link(il)}</b> <small>(${kac(y.b)})</small></p><p>${kac(y.t)}</p><p>Landmark: <b>${kac(y.y)}</b>. Taste: <b>${kac(il.l)}</b>.</p>`);
  }
  return { html, il, oneriler: oneriler(dil, il) };
}

/* ---------------- Arayüz ---------------- */
function bagla(kok: HTMLElement) {
  if (kok.dataset.bagli) return;
  kok.dataset.bagli = "1";
  const dil = (kok.dataset.dil as "tr" | "en") || "tr";
  const base = kok.dataset.base || "";
  const panel = kok.querySelector<HTMLElement>(".kedi-panel")!;
  const dugme = kok.querySelector<HTMLButtonElement>(".kedi-dugme")!;
  const akis = kok.querySelector<HTMLElement>(".kedi-akis")!;
  const onerKutu = kok.querySelector<HTMLElement>(".kedi-oneriler")!;
  const form = kok.querySelector<HTMLFormElement>(".kedi-form")!;
  const girdi = form.querySelector<HTMLInputElement>("input")!;
  const balon = kok.querySelector<HTMLElement>(".kedi-balon")!;
  let ilkAcilis = true;

  // 3B his: Pamuk imlece doğru eğilir, başı ve gözleri imleci izler (dokunmatikte ve azaltılmış harekette kapalı)
  if (matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)").matches) {
    let kare = 0;
    addEventListener("pointermove", e => {
      if (kare) return;
      kare = requestAnimationFrame(() => {
        kare = 0;
        const r = dugme.getBoundingClientRect();
        const dx = Math.max(-1, Math.min(1, (e.clientX - (r.left + r.width / 2)) / 500));
        const dy = Math.max(-1, Math.min(1, (e.clientY - (r.top + r.height / 2)) / 400));
        dugme.style.setProperty("--ry", `${dx * 22}deg`);
        dugme.style.setProperty("--rx", `${-dy * 14}deg`);
        dugme.style.setProperty("--gx", `${dx * 3}px`);
        dugme.style.setProperty("--gy", `${dy * 2.4}px`);
      });
    }, { passive: true });
  }

  const ekle = (html: string, kim: "kedi" | "kullanici") => {
    const d = document.createElement("div");
    d.className = `k-mesaj k-${kim}`;
    if (kim === "kedi") d.innerHTML = html; else d.textContent = html;
    akis.append(d);
    akis.scrollTop = akis.scrollHeight;
  };
  const onerileriGoster = (l: string[] = []) => {
    onerKutu.replaceChildren(...l.map(o => {
      const b = document.createElement("button");
      b.type = "button"; b.textContent = o;
      b.addEventListener("click", () => sor(o));
      return b;
    }));
  };

  async function sor(soru: string) {
    soru = soru.trim();
    if (!soru) return;
    ekle(soru, "kullanici");
    onerileriGoster();
    const yaziyor = document.createElement("div");
    yaziyor.className = "k-yaziyor"; yaziyor.innerHTML = "<i></i><i></i><i></i>";
    akis.append(yaziyor); akis.scrollTop = akis.scrollHeight;
    kok.classList.add("dusunuyor");
    const [c] = await Promise.all([
      cevapla(soru, dil, base).catch(() => ({ html: dil === "en" ? "<p>Hmm, my whiskers lost the signal. Try again?</p>" : "<p>Bıyıklarım sinyali kaçırdı. Bir daha dener misin?</p>" } as Cevap)),
      new Promise(r => setTimeout(r, 550 + Math.random() * 450)),
    ]);
    yaziyor.remove();
    kok.classList.remove("dusunuyor");
    ekle(c.html, "kedi");
    onerileriGoster(c.oneriler);
  }

  const ac = (acik: boolean) => {
    panel.hidden = !acik;
    balon.hidden = true;
    dugme.setAttribute("aria-expanded", String(acik));
    if (acik && ilkAcilis) {
      ilkAcilis = false;
      const il = document.body.dataset.il;
      const ad = il ? document.querySelector("h1")?.textContent : "";
      ekle(dil === "en"
        ? `<p>Meow! I'm <b>Pamuk</b> 🐾 Ask me what to eat, where to go or where to stay in any province.</p>${ad ? `<p>We're in <b>${kac(ad)}</b> — ask away.</p>` : ""}`
        : `<p>Miyav! Ben <b>Pamuk</b> 🐾 Hangi ilde ne yenir, nereye gidilir, nerede kalınır, bana sor.</p>${ad ? `<p>Şu an <b>${kac(ad)}</b> sayfasındayız, buradan başlayabiliriz.</p>` : ""}`, "kedi");
      cevapla("", dil, base).catch(() => {}); // veriyi önden yükle
      onerileriGoster(oneriler(dil, il && ad ? { a: ad } as Kayit : undefined));
    }
    if (acik) setTimeout(() => girdi.focus({ preventScroll: true }), 60);
  };

  dugme.addEventListener("click", () => ac(panel.hidden));
  balon.addEventListener("click", () => ac(true));
  kok.querySelector(".kedi-kapat")!.addEventListener("click", () => { ac(false); dugme.focus(); });
  panel.addEventListener("keydown", e => { if (e.key === "Escape") { ac(false); dugme.focus(); } });
  form.addEventListener("submit", e => { e.preventDefault(); const s = girdi.value; girdi.value = ""; sor(s); });

  // Kendini tanıtma: balon tıklanana ya da panel açılana kadar kalır
  const selamla = () => {
    if (!panel.hidden || sessionStorage.getItem("kedi-selam")) return;
    sessionStorage.setItem("kedi-selam", "1");
    balon.hidden = false;
    kok.classList.add("selamla");
    setTimeout(() => kok.classList.remove("selamla"), 4000);
  };
  kok.dataset.selamla = "1";
  (kok as any).selamla = selamla;
}

/** Ana sayfada harita açıldığı an kedi gelir ve kendini tanıtır; diğer sayfalarda kısa bir beklemeden sonra. */
function selamZamanla() {
  const kok = document.querySelector<HTMLElement & { selamla?: () => void }>(".kedi");
  if (!kok?.selamla) return;
  const katman = document.querySelector(".harita-katman");
  const dunya = document.documentElement.classList.contains("dunya-aktif");
  if (katman && dunya) {
    const bak = () => { if (katman.classList.contains("gorunur")) { gozcu.disconnect(); setTimeout(kok.selamla!, 700); } };
    const gozcu = new MutationObserver(bak);
    gozcu.observe(katman, { attributes: true, attributeFilter: ["class"] });
    bak();
    document.addEventListener("astro:before-swap", () => gozcu.disconnect(), { once: true });
  } else setTimeout(kok.selamla, 2500);
}

export function kediyiBaslat() {
  // Yeni sayfada bağlam o sayfanın iline döner
  const calistir = () => { sonIl = undefined; document.querySelectorAll<HTMLElement>(".kedi").forEach(bagla); selamZamanla(); };
  calistir();
  document.addEventListener("astro:page-load", calistir);
}
