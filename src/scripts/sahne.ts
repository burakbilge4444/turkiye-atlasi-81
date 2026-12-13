// Açılış sahnesi: kaydırmaya bağlı olarak 3D dünya döner, Türkiye öne gelir ve kamera yaklaşır.
// Geçiş: SVG harita küredeki Türkiye'ye kilitlenir → il sınırları uydu görüntüsünün üstüne çizilir →
// küre solarken iller renklenir → kilit yumuşakça bırakılır ve harita son yerine oturur.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import yama from "../data/yama.json";

gsap.registerPlugin(ScrollTrigger);

const TR = { lat: 39, lon: 35 };
// Türkiye'nin coğrafi sınırları (SVG haritanın kapsadığı alan)
const SINIR = { bati: 25.66, dogu: 44.82, kuzey: 42.11, guney: 35.81 };
const rad = (d: number) => (d * Math.PI) / 180;
const kirp = (t: number) => Math.min(Math.max(t, 0), 1);
const yumusak = (t: number) => { t = kirp(t); return t * t * (3 - 2 * t); };
const cikis = (t: number) => 1 - Math.pow(1 - kirp(t), 3);
const aralik = (p: number, a: number, b: number) => kirp((p - a) / (b - a));
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

let temizle: (() => void) | null = null;
document.addEventListener("astro:before-swap", () => { temizle?.(); temizle = null; });

function webglVar() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

export async function sahneyiBaslat() {
  const sahne = document.querySelector<HTMLElement>("#sahne")!;
  const metin = document.querySelector<HTMLElement>(".giris-metin")!;
  const kaydir = document.querySelector<HTMLElement>(".kaydir")!;
  const ust = document.querySelector<HTMLElement>(".harita-ust")!;
  const ipucu = document.querySelector<HTMLElement>(".ipucu")!;
  const katman = document.querySelector<HTMLElement>(".harita-katman")!;
  const haritaKap = document.querySelector<HTMLElement>(".harita-alan .harita-kap")!;
  const svg = haritaKap.querySelector<SVGSVGElement>("svg")!;
  const canvas = document.querySelector<HTMLCanvasElement>("#dunya")!;
  const okuma = document.querySelector<HTMLElement>(".okuma")!;
  const cerceve = document.querySelector<HTMLElement>(".cerceve")!;
  const irtifaEl = document.querySelector<HTMLElement>("#irtifa");
  const gorusEl = document.querySelector<HTMLElement>("#gorus");
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;

  if (azHareket || !webglVar()) {
    document.documentElement.classList.remove("dunya-aktif");
    document.documentElement.classList.add("dunya-yok");
    return;
  }
  document.documentElement.classList.add("dunya-aktif");

  const THREE = await import("three");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.005, 100);
  const base = import.meta.env.BASE_URL.replace(/\/$/, "");
  const buyukEkran = renderer.capabilities.maxTextureSize >= 8192 && innerWidth > 900;
  const maxAni = renderer.capabilities.getMaxAnisotropy();
  const yukleyici = new THREE.TextureLoader();
  const dokuYukle = (yol: string) => {
    const t = yukleyici.load(base + yol);
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAni;
    return t;
  };

  // Dünya: önce hafif 4K doku, büyük ekranda 8K'ya yükseltilir. Pürüzlülük haritası denizi güneşte parlatır.
  const puruz = yukleyici.load(base + "/dunya-puruz.webp");
  const dunyaMat = new THREE.MeshStandardMaterial({ map: dokuYukle("/dunya-4k.webp"), roughnessMap: puruz, roughness: 1, metalness: 0 });
  if (buyukEkran) yukleyici.load(base + "/dunya-8k.webp", t => {
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = maxAni;
    dunyaMat.map?.dispose(); dunyaMat.map = t; dunyaMat.needsUpdate = true;
  });
  const dunya = new THREE.Mesh(new THREE.SphereGeometry(1, 160, 160), dunyaMat);
  const pivot = new THREE.Group();
  pivot.add(dunya);
  scene.add(pivot);

  // Yakınlaştıkça devreye giren yüksek çözünürlüklü katmanlar (aynı uydu kaynağı: renkler tutarlı)
  type Sinir = { bati: number; dogu: number; kuzey: number; guney: number };
  const katmanEkle = (b: Sinir, r: number, yol: string) => {
    const mat = new THREE.MeshStandardMaterial({
      map: dokuYukle(yol), transparent: true, opacity: 0, roughness: 0.95, metalness: 0, depthWrite: false,
    });
    dunya.add(new THREE.Mesh(
      new THREE.SphereGeometry(r, 128, 64, rad(b.bati + 180), rad(b.dogu - b.bati), rad(90 - b.kuzey), rad(b.kuzey - b.guney)),
      mat
    ));
    return mat;
  };
  const bolgeMat = katmanEkle(yama.bolge, 1.0003, buyukEkran ? "/bolge.webp" : "/bolge-k.webp");
  const yamaMat = katmanEkle(yama.turkiye, 1.0006, buyukEkran ? "/turkiye.webp" : "/turkiye-k.webp");

  // Bulutlar: inerken aralarından geçilir, sonra açılır
  const bulutDoku = yukleyici.load(base + "/bulut.webp");
  const bulutMat = new THREE.MeshStandardMaterial({ color: 0xffffff, alphaMap: bulutDoku, transparent: true, opacity: 0.85, depthWrite: false, roughness: 1 });
  const bulutlar = new THREE.Mesh(new THREE.SphereGeometry(1.012, 96, 96), bulutMat);
  pivot.add(bulutlar);

  // Atmosfer parıltısı (fresnel)
  const atmosferMat = new THREE.ShaderMaterial({
    transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
    uniforms: { uOpak: { value: 1 } },
    vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
    fragmentShader: `uniform float uOpak; varying vec3 vN; void main(){ float i = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(0.45,0.65,1.0,1.0) * i * uOpak; }`,
  });
  pivot.add(new THREE.Mesh(new THREE.SphereGeometry(1.06, 64, 64), atmosferMat));

  const kure = (lat: number, lon: number, r = 1) => {
    const fi = rad(lon + 180), te = rad(90 - lat);
    return new THREE.Vector3(-Math.cos(fi) * Math.sin(te), Math.cos(te), Math.sin(fi) * Math.sin(te)).multiplyScalar(r);
  };

  // Türkiye işareti: kullanıcının gözünü hedefe yönlendirir
  const isaret = new THREE.Mesh(
    new THREE.RingGeometry(0.035, 0.05, 48),
    new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  isaret.position.copy(kure(TR.lat, TR.lon, 1.003));
  isaret.lookAt(isaret.position.clone().multiplyScalar(2));
  dunya.add(isaret);

  // Yıldızlar
  const yp = new Float32Array(2000 * 3);
  for (let i = 0; i < yp.length; i += 3) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(20 + Math.random() * 30);
    yp.set([v.x, v.y, v.z], i);
  }
  const yildizGeo = new THREE.BufferGeometry();
  yildizGeo.setAttribute("position", new THREE.BufferAttribute(yp, 3));
  scene.add(new THREE.Points(yildizGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.8 })));

  scene.add(new THREE.AmbientLight(0xffffff, 0.6));
  const gunes = new THREE.DirectionalLight(0xffffff, 2.1);
  gunes.position.set(-3, 2, 4);
  scene.add(gunes);

  // Türkiye sınırlarından örnek noktalar (ekrandaki izdüşüm kutusunu bulmak için)
  const ornekler: InstanceType<typeof THREE.Vector3>[] = [];
  for (let i = 0; i <= 6; i++) for (let j = 0; j <= 3; j++) {
    ornekler.push(kure(lerp(SINIR.guney, SINIR.kuzey, j / 3), lerp(SINIR.bati, SINIR.dogu, i / 6)));
  }
  const gecici = new THREE.Vector3();

  // Haritanın son (dönüşümsüz) ekran kutusu
  let R = { x: 0, y: 0, w: 1, h: 1 };
  let W = 1, H = 1, bitisZ = 1.4, bitis = { x: 0, y: 0 };
  function olc() {
    W = canvas.clientWidth; H = canvas.clientHeight;
    renderer.setSize(W, H, false);
    camera.aspect = W / H;
    camera.updateProjectionMatrix();
    const eski = haritaKap.style.transform;
    haritaKap.style.transform = "none";
    const r = svg.getBoundingClientRect();
    const k = haritaKap.getBoundingClientRect();
    haritaKap.style.transform = eski;
    // SVG'nin boş kenar payı değil, illerin gerçek sınır kutusu (kullanıcı birimi → piksel)
    let bx0 = Infinity, by0 = Infinity, bx1 = -Infinity, by1 = -Infinity;
    svg.querySelectorAll<SVGGraphicsElement>(".il").forEach(il => {
      const b = il.getBBox();
      bx0 = Math.min(bx0, b.x); by0 = Math.min(by0, b.y); bx1 = Math.max(bx1, b.x + b.width); by1 = Math.max(by1, b.y + b.height);
    });
    const s = r.width / svg.viewBox.baseVal.width;
    R = { x: r.left + bx0 * s, y: r.top + by0 * s, w: (bx1 - bx0) * s, h: (by1 - by0) * s };
    haritaKap.style.transformOrigin = `${R.x + R.w / 2 - k.left}px ${R.y + R.h / 2 - k.top}px`;
    // Kamera mesafesi: küredeki Türkiye, haritanın son genişliğiyle aynı boyda görünsün
    const birim = 2 * Math.tan(rad(camera.fov / 2));
    const trGenislik = 2 * Math.sin(rad((SINIR.dogu - SINIR.bati) / 2)) * Math.cos(rad(TR.lat));
    bitisZ = 1 + (trGenislik * H) / (R.w * birim);
    // Küreyi, Türkiye ekranda haritanın merkezine denk gelecek şekilde kaydır
    const pxBirim = H / (birim * (bitisZ - 1));
    bitis = { x: (R.x + R.w / 2 - W / 2) / pxBirim, y: -(R.y + R.h / 2 - H / 2) / pxBirim };
  }
  olc();
  addEventListener("resize", olc);

  let hedefP = 0, p = 0;
  const tetik = ScrollTrigger.create({
    trigger: sahne, start: "top top", end: "bottom bottom",
    onUpdate: s => { hedefP = s.progress; },
  });
  if (location.search.includes("harita")) {
    scrollTo({ top: sahne.offsetTop + sahne.offsetHeight - innerHeight, behavior: "instant" as ScrollBehavior });
    hedefP = p = 1;
  }

  const zaman = new THREE.Clock();
  let calisiyor = true, raf = 0;
  const genis = () => camera.aspect > 1.1;

  function ciz() {
    if (!calisiyor) return;
    raf = requestAnimationFrame(ciz);
    p += (hedefP - p) * 0.09;
    const t = zaman.getElapsedTime();

    const inis = cikis(aralik(p, 0.02, 0.72));     // dönüş + yaklaşma
    const cizgi = yumusak(aralik(p, 0.44, 0.6));   // il sınırları uydu görüntüsüne çizilir
    const dolgu = yumusak(aralik(p, 0.58, 0.78));  // küre solar, iller renklenir
    const birak = yumusak(aralik(p, 0.66, 0.84));  // harita küreden ayrılıp son yerine oturur
    const arayuz = yumusak(aralik(p, 0.78, 0.92)); // başlık, filtreler, ipucu

    const serbest = -20 + t * 6;
    dunya.rotation.y = -rad(lerp(serbest, TR.lon, inis) + 90);
    pivot.rotation.x = rad(lerp(14, TR.lat, inis));
    pivot.position.set(lerp(genis() ? 0.95 : 0, bitis.x, inis), lerp(genis() ? 0 : 0.45, bitis.y, inis), 0);
    camera.position.set(0, 0, lerp(4.4, bitisZ, inis));
    camera.lookAt(0, 0, 0);

    // Halka hedefi gösterir, yaklaşırken (büyümeden) kaybolur
    (isaret.material as InstanceType<typeof THREE.MeshBasicMaterial>).opacity = (0.55 + 0.45 * Math.sin(t * 3)) * (1 - aralik(p, 0.22, 0.38));
    // Yüksek çözünürlüklü katmanlar yalnızca yaklaşırken belirir
    bolgeMat.opacity = yumusak(aralik(p, 0.12, 0.3));
    yamaMat.opacity = yumusak(aralik(p, 0.26, 0.44));
    // Bulutlar yavaşça döner; iniş sırasında açılıp kaybolur
    bulutlar.rotation.y = dunya.rotation.y + t * 0.012;
    bulutMat.opacity = 0.8 * (1 - yumusak(aralik(p, 0.16, 0.36)));
    bulutlar.scale.setScalar(1 + 0.02 * aralik(p, 0.16, 0.36));
    isaret.scale.setScalar(1 + 0.25 * Math.sin(t * 3));
    atmosferMat.uniforms.uOpak.value = 1 - inis * 0.75;

    // Haritayı küredeki Türkiye'ye kilitle (izdüşüm kutusu), sonra kilidi bırak
    if (cizgi > 0) {
      scene.updateMatrixWorld();
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
      for (const o of ornekler) {
        gecici.copy(o); dunya.localToWorld(gecici); gecici.project(camera);
        const sx = (gecici.x * 0.5 + 0.5) * W, sy = (-gecici.y * 0.5 + 0.5) * H;
        x0 = Math.min(x0, sx); x1 = Math.max(x1, sx); y0 = Math.min(y0, sy); y1 = Math.max(y1, sy);
      }
      const ox = (x0 + x1) / 2 - (R.x + R.w / 2), oy = (y0 + y1) / 2 - (R.y + R.h / 2);
      const kx = (x1 - x0) / R.w, ky = (y1 - y0) / R.h;
      // Bırakma bitince transform tamamen kalkar: içerideki position:fixed (telefon kartı) ekrana göre konumlanır
      haritaKap.style.transform = birak >= 1 ? "none" :
        `translate(${ox * (1 - birak)}px, ${oy * (1 - birak)}px) scale(${lerp(kx, 1, birak)}, ${lerp(ky, 1, birak)})`;
    }

    svg.style.setProperty("--cizgi", String(cizgi));
    svg.style.setProperty("--dolgu", String(dolgu));
    canvas.style.opacity = String(1 - dolgu);
    ust.style.opacity = ipucu.style.opacity = String(arayuz);
    ust.style.transform = `translateY(${(1 - arayuz) * -14}px)`;
    katman.classList.toggle("gorunur", p > 0.86);
    // Gösterge: irtifa ve bakılan nokta (kullanıcı nerede olduğunu bilir)
    if (irtifaEl && (raf & 3) === 0) {
      const km = Math.max(0, (camera.position.z - 1) * 6371);
      irtifaEl.textContent = Math.round(km).toLocaleString("tr-TR") + " km";
      let lon = lerp(serbest, TR.lon, inis); lon = ((lon + 540) % 360) - 180;
      const lat = lerp(14, TR.lat, inis);
      gorusEl!.textContent = (document.documentElement.lang === "en" ? `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? "N" : "S"} · ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? "E" : "W"}` : `${Math.abs(lat).toFixed(1)}° ${lat >= 0 ? "K" : "G"} · ${Math.abs(lon).toFixed(1)}° ${lon >= 0 ? "D" : "B"}`);
    }
    okuma.style.opacity = String(1 - aralik(p, 0.6, 0.72));
    cerceve.style.opacity = String(1 - aralik(p, 0.6, 0.72));
    metin.style.opacity = String(1 - aralik(p, 0, 0.14));
    metin.style.transform = `translateY(${-40 * aralik(p, 0, 0.14)}px)`;
    kaydir.style.opacity = String(1 - aralik(p, 0, 0.06));

    if (dolgu < 1) renderer.render(scene, camera);
  }
  ciz();

  const gorunurluk = () => {
    if (document.hidden) { calisiyor = false; cancelAnimationFrame(raf); }
    else if (!calisiyor) { calisiyor = true; ciz(); }
  };
  document.addEventListener("visibilitychange", gorunurluk);

  temizle = () => {
    calisiyor = false; cancelAnimationFrame(raf);
    tetik.kill();
    removeEventListener("resize", olc);
    document.removeEventListener("visibilitychange", gorunurluk);
    scene.traverse(o => {
      const m = o as InstanceType<typeof THREE.Mesh>;
      m.geometry?.dispose();
      const mat = m.material as InstanceType<typeof THREE.MeshStandardMaterial> | undefined;
      mat?.map?.dispose(); mat?.dispose?.();
    });
    renderer.dispose();
    document.documentElement.classList.remove("dunya-aktif");
  };
}
