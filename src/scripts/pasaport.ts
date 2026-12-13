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
  return true;
}

export function pasaportuGuncelle() {
  const l = gezilenler();
  document.querySelectorAll<HTMLElement>("[data-pasaport-sayi]").forEach(el => { el.textContent = String(l.length); });
  document.querySelectorAll<SVGElement>(".harita-kap .il").forEach(il => il.classList.toggle("gezildi", l.includes(il.dataset.slug!)));
}
