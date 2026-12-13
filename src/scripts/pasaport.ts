// Pasaport: ziyaret edilen iller tarayıcıda saklanır (localStorage). Backend yok.
const ANAHTAR = "81-pasaport";

export function gezilenler(): string[] {
  try { return JSON.parse(localStorage.getItem(ANAHTAR) || "[]"); } catch { return []; }
}

/** İli pasaporta ekler; ilk kez eklendiyse true döner (damga animasyonu için). */
export function damgala(slug: string): boolean {
  const l = gezilenler();
  if (l.includes(slug)) return false;
  l.push(slug);
  localStorage.setItem(ANAHTAR, JSON.stringify(l));
  pasaportuGuncelle();
  return true;
}

export function pasaportuGuncelle() {
  const l = gezilenler();
  document.querySelectorAll<HTMLElement>("[data-pasaport-sayi]").forEach(el => { el.textContent = String(l.length); });
  document.querySelectorAll<SVGElement>(".harita-kap .il").forEach(il => il.classList.toggle("gezildi", l.includes(il.dataset.slug!)));
  document.querySelectorAll<HTMLElement>("[data-pasaport-il]").forEach(li => { li.hidden = !l.includes(li.dataset.pasaportIl!); });
  document.querySelectorAll<HTMLElement>(".pp-bos").forEach(p => { p.hidden = l.length > 0; });
  document.querySelectorAll<HTMLElement>(".pp-bar").forEach(b => b.style.setProperty("--oran", `${(l.length / 81) * 100}%`));
}

// Pasaport penceresi: düğmeye basınca açılır, dışarı tıklayınca / Esc ile kapanır
function kapat(haric?: Element) {
  document.querySelectorAll(".pasaport-kutu").forEach(k => {
    if (k === haric) return;
    k.querySelector<HTMLElement>(".pasaport-panel")!.hidden = true;
    k.querySelector(".pasaport-dugme")!.setAttribute("aria-expanded", "false");
  });
}
document.addEventListener("click", e => {
  const h = e.target as HTMLElement;
  const dugme = h.closest(".pasaport-dugme");
  const kutu = h.closest(".pasaport-kutu");
  if (dugme && kutu) {
    const panel = kutu.querySelector<HTMLElement>(".pasaport-panel")!;
    pasaportuGuncelle();
    panel.hidden = !panel.hidden;
    dugme.setAttribute("aria-expanded", String(!panel.hidden));
    kapat(kutu);
  } else if (!kutu || h.closest(".pp-damgalar a")) kapat();
});
document.addEventListener("keydown", e => { if (e.key === "Escape") kapat(); });
