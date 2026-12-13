// Açılış sahnesi: kaydırmaya bağlı olarak 3D dünya döner, Türkiye öne gelir, kamera yaklaşır,
// ardından küre solar ve düz SVG harita belirir. three.js yalnızca bu sahne için tembel yüklenir.
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

const TR_ENLEM = 39, TR_BOYLAM = 35;
const rad = (d: number) => (d * Math.PI) / 180;
const yumusak = (t: number) => 1 - Math.pow(1 - Math.min(Math.max(t, 0), 1), 3);
const aralik = (p: number, a: number, b: number) => Math.min(Math.max((p - a) / (b - a), 0), 1);

let temizle: (() => void) | null = null;
document.addEventListener("astro:before-swap", () => { temizle?.(); temizle = null; });

function webglVar() {
  try { const c = document.createElement("canvas"); return !!(c.getContext("webgl2") || c.getContext("webgl")); } catch { return false; }
}

export async function sahneyiBaslat() {
  const sahne = document.querySelector<HTMLElement>("#sahne")!;
  const katman = document.querySelector<HTMLElement>(".harita-katman")!;
  const metin = document.querySelector<HTMLElement>(".giris-metin")!;
  const kaydir = document.querySelector<HTMLElement>(".kaydir")!;
  const canvas = document.querySelector<HTMLCanvasElement>("#dunya")!;
  const azHareket = matchMedia("(prefers-reduced-motion: reduce)").matches;

  // Hareket azaltma açıksa ya da WebGL yoksa: doğrudan harita
  if (azHareket || !webglVar()) {
    document.documentElement.classList.add("dunya-yok");
    return;
  }
  document.documentElement.classList.add("dunya-aktif");
  document.documentElement.classList.remove("dunya-yok");

  const THREE = await import("three");
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(35, 1, 0.01, 100);

  // Dünya
  const yukleyici = new THREE.TextureLoader();
  const doku = yukleyici.load(import.meta.env.BASE_URL.replace(/\/$/, "") + "/dunya.webp");
  doku.colorSpace = THREE.SRGBColorSpace;
  doku.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const dunya = new THREE.Mesh(
    new THREE.SphereGeometry(1, 128, 128),
    new THREE.MeshStandardMaterial({ map: doku, roughness: 0.9, metalness: 0 })
  );
  const pivot = new THREE.Group();
  pivot.add(dunya);
  scene.add(pivot);

  // Atmosfer parıltısı (fresnel)
  const atmosfer = new THREE.Mesh(
    new THREE.SphereGeometry(1.06, 64, 64),
    new THREE.ShaderMaterial({
      transparent: true, side: THREE.BackSide, blending: THREE.AdditiveBlending, depthWrite: false,
      uniforms: { uOpak: { value: 1 } },
      vertexShader: `varying vec3 vN; void main(){ vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform float uOpak; varying vec3 vN; void main(){ float i = pow(0.72 - dot(vN, vec3(0.0,0.0,1.0)), 3.0); gl_FragColor = vec4(0.45,0.65,1.0,1.0) * i * uOpak; }`,
    })
  );
  pivot.add(atmosfer);

  // Türkiye işareti: kullanıcının gözünü hedefe yönlendirir
  const isaret = new THREE.Mesh(
    new THREE.RingGeometry(0.035, 0.05, 48),
    new THREE.MeshBasicMaterial({ color: 0xd9a441, transparent: true, side: THREE.DoubleSide, depthWrite: false })
  );
  const fi = rad(TR_BOYLAM + 180), te = rad(90 - TR_ENLEM);
  isaret.position.set(-Math.cos(fi) * Math.sin(te), Math.cos(te), Math.sin(fi) * Math.sin(te)).multiplyScalar(1.004);
  isaret.lookAt(isaret.position.clone().multiplyScalar(2));
  dunya.add(isaret);

  // Yıldızlar
  const yildizGeo = new THREE.BufferGeometry();
  const yp = new Float32Array(1800 * 3);
  for (let i = 0; i < yp.length; i += 3) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(20 + Math.random() * 30);
    yp[i] = v.x; yp[i + 1] = v.y; yp[i + 2] = v.z;
  }
  yildizGeo.setAttribute("position", new THREE.BufferAttribute(yp, 3));
  const yildizlar = new THREE.Points(yildizGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 0.06, transparent: true, opacity: 0.8 }));
  scene.add(yildizlar);

  scene.add(new THREE.AmbientLight(0xffffff, 0.55));
  const gunes = new THREE.DirectionalLight(0xffffff, 2.2);
  gunes.position.set(-3, 2, 4);
  scene.add(gunes);

  let bitisZ = 1.4;
  function boyutla() {
    const w = canvas.clientWidth, h = canvas.clientHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    // Türkiye (~0.27 birim genişlik) ekran genişliğinin ~%72'sini kaplayacak mesafe
    const gorunurBirim = 2 * Math.tan(rad(camera.fov / 2)) * camera.aspect;
    bitisZ = 1 + 0.27 / (0.72 * gorunurBirim);
  }
  boyutla();
  addEventListener("resize", boyutla);

  // Kaydırma ilerlemesi (0 → 1)
  let hedefP = 0, p = 0;
  const tetik = ScrollTrigger.create({
    trigger: sahne, start: "top top", end: "bottom bottom",
    onUpdate: s => { hedefP = s.progress; },
  });

  // Haritaya dönüşte (?harita) girişi atla
  if (location.search.includes("harita")) {
    const hedefY = sahne.offsetTop + sahne.offsetHeight - innerHeight;
    if (scrollY < hedefY - 10) scrollTo({ top: hedefY, behavior: "instant" as ScrollBehavior });
    hedefP = p = 1;
  }

  const baslangicBoylam = -20; // açılışta Avrupa/Afrika görünür
  const zaman = new THREE.Clock();
  let calisiyor = true, raf = 0;

  function ciz() {
    if (!calisiyor) return;
    raf = requestAnimationFrame(ciz);
    p += (hedefP - p) * 0.1; // yumuşak takip

    const t = zaman.getElapsedTime();
    const inis = yumusak(aralik(p, 0.02, 0.58));   // dönüş + yaklaşma
    const gecis = aralik(p, 0.5, 0.74);           // küre → harita

    // Boylam: serbest dönüşten Türkiye'ye
    const serbest = baslangicBoylam + t * 6;
    const boylam = serbest + ((TR_BOYLAM - serbest) * inis);
    dunya.rotation.y = -rad(boylam + 90);
    pivot.rotation.x = rad(14 + (TR_ENLEM - 14) * inis);
    // Masaüstünde küre başta sağda durur (başlık solda okunur), inerken ortaya kayar
    pivot.position.x = (camera.aspect > 1.1 ? 0.95 : 0) * (1 - inis);
    pivot.position.y = (camera.aspect > 1.1 ? 0 : 0.45) * (1 - inis);
    camera.position.set(0, 0, 4.4 + (bitisZ - 4.4) * inis);
    camera.lookAt(0, 0, 0);

    (isaret.material as THREE.MeshBasicMaterial).opacity = (0.55 + 0.45 * Math.sin(t * 3)) * (1 - gecis);
    isaret.scale.setScalar(1 + 0.25 * Math.sin(t * 3));
    (atmosfer.material as THREE.ShaderMaterial).uniforms.uOpak.value = 1 - inis * 0.7;

    canvas.style.opacity = String(1 - gecis);
    katman.style.opacity = String(gecis);
    katman.style.transform = `scale(${1.12 - 0.12 * yumusak(gecis)})`;
    katman.classList.toggle("gorunur", gecis > 0.95);
    metin.style.opacity = String(1 - aralik(p, 0, 0.14));
    metin.style.transform = `translateY(${-40 * aralik(p, 0, 0.14)}px)`;
    kaydir.style.opacity = String(1 - aralik(p, 0, 0.06));

    if (gecis < 1) renderer.render(scene, camera);
  }
  ciz();

  // Sayfa görünmezken çizimi durdur (pil/performans)
  const gorunurluk = () => {
    if (document.hidden) { calisiyor = false; cancelAnimationFrame(raf); }
    else if (!calisiyor) { calisiyor = true; ciz(); }
  };
  document.addEventListener("visibilitychange", gorunurluk);

  temizle = () => {
    calisiyor = false; cancelAnimationFrame(raf);
    tetik.kill();
    removeEventListener("resize", boyutla);
    document.removeEventListener("visibilitychange", gorunurluk);
    renderer.dispose(); doku.dispose();
    scene.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); (m.material as THREE.Material | undefined)?.dispose?.(); });
    document.documentElement.classList.remove("dunya-aktif");
  };
}
