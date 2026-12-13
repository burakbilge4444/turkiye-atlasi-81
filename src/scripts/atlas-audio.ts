const copy = {
  tr: {
    music: "Atlas fon müziği",
    loading: "Ses yükleniyor…",
    error: "Ses açılamadı. Tekrar deneyebilirsin.",
    website: "Resmî yayın sayfası",
  },
  en: {
    music: "Atlas soundtrack",
    loading: "Loading audio…",
    error: "Audio couldn’t play. You can try again.",
    website: "Official station page",
  },
};

interface Selection {
  music: boolean;
  name: string;
  website?: string;
}

let selected: Selection | undefined;
let status: "loading" | "playing" | "error" = "loading";
let timer: number | undefined;
let pending = 0;

function audioElement() {
  return document.querySelector<HTMLAudioElement>("#atlas-audio");
}

function render() {
  const panel = document.querySelector<HTMLElement>("[data-atlas-player]");
  const audio = audioElement();
  if (!panel || !audio) return;

  panel.hidden = !selected;
  panel.dataset.durum = status;
  const src = audio.getAttribute("src");
  document.querySelectorAll<HTMLButtonElement>("button[data-atlas-audio]").forEach(b => {
    const bu = !!selected && b.dataset.atlasAudio === src;
    b.setAttribute("aria-pressed", String(bu));
    b.dataset.durum = bu ? status : "";
  });
  audio.hidden = !selected || status !== "playing";
  const text = document.documentElement.lang.startsWith("en") ? copy.en : copy.tr;
  const title = panel.querySelector<HTMLElement>("[data-atlas-title]")!;
  const notice = panel.querySelector<HTMLElement>("[data-atlas-status]")!;
  const link = panel.querySelector<HTMLAnchorElement>("[data-atlas-website]")!;

  title.textContent = selected?.music ? text.music : selected?.name ?? "";
  notice.textContent = selected && status !== "playing" ? text[status] : "";
  link.hidden = !(selected?.website && status === "error");
  if (!link.hidden && selected?.website) {
    link.href = selected.website;
    link.textContent = text.website;
  } else {
    link.removeAttribute("href");
  }
}

function release(audio: HTMLAudioElement) {
  window.clearTimeout(timer);
  pending++;
  audio.pause();
  audio.removeAttribute("src");
  audio.load();
}

function fail(audio: HTMLAudioElement) {
  release(audio);
  status = "error";
  render();
}

function play(button: HTMLButtonElement) {
  const audio = audioElement();
  const source = button.dataset.atlasAudio;
  if (!audio || !source) return;

  release(audio);
  const request = pending;
  const music = button.hasAttribute("data-atlas-music");
  selected = { music, name: button.dataset.atlasName ?? "", website: button.dataset.atlasSite };
  status = "loading";
  audio.loop = music;
  audio.src = source;
  render();

  timer = window.setTimeout(() => fail(audio), 12000);
  // Invoke play() in the click handler so the browser can use the user's gesture.
  void audio.play().then(() => {
    if (request !== pending) return;
    window.clearTimeout(timer);
    status = "playing";
    render();
  }).catch(() => {
    if (request === pending) fail(audio);
  });
}

document.addEventListener("click", (event) => {
  if (!(event.target instanceof Element)) return;
  const button = event.target.closest<HTMLButtonElement>("button[data-atlas-audio], button[data-atlas-stop]");
  if (!button) return;

  if (button.hasAttribute("data-atlas-stop")) {
    const audio = audioElement();
    if (audio) release(audio);
    selected = undefined;
    render();
    const control = [...document.querySelectorAll<HTMLButtonElement>("button[data-atlas-audio]")]
      .find((option) => option.getClientRects().length);
    (control ?? document.querySelector<HTMLElement>("main h1"))?.focus({ preventScroll: true });
  } else if (selected && audioElement()?.getAttribute("src") === button.dataset.atlasAudio && status !== "error") {
    // Çalan yayının düğmesine tekrar basınca kapanır
    const audio = audioElement();
    if (audio) release(audio);
    selected = undefined;
    render();
  } else {
    play(button);
  }
});

document.addEventListener("error", (event) => {
  const audio = audioElement();
  if (selected && event.target === audio && audio?.error) fail(audio);
}, true);

document.addEventListener("astro:page-load", render);
