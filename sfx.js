// Короткие UI-звуки (взяты из приложения «Глобус» того же автора). Web Audio: декодируем один раз,
// играем с низкой громкостью; на iOS контекст разблокируется первым касанием. Выключатель помнится.
const FILES = { open: "visit", close: "visit_off", on: "satpwr", off: "satpwr_off", search: "search", tab: "home", card: "astro_in", zen: "astro_close" };
const KEY = "trener-mute";
let ctx = null, gain = null, muted = false;
const bufs = {}, loading = {};
try { muted = localStorage.getItem(KEY) === "1"; } catch (e) {}
function ensure() {
  if (!ctx) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
    ctx = new AC(); gain = ctx.createGain(); gain.gain.value = 0.28; gain.connect(ctx.destination);
  }
  if (ctx.state === "suspended") ctx.resume().catch(() => {});
  return ctx;
}
function load(name) {
  if (bufs[name] || loading[name] || !ctx) return loading[name];
  loading[name] = fetch(`sfx/${FILES[name]}.mp3`).then(r => r.arrayBuffer())
    .then(a => new Promise((res, rej) => ctx.decodeAudioData(a, res, rej))).then(b => (bufs[name] = b)).catch(() => { loading[name] = null; });
  return loading[name];
}
function unlock() {
  if (!ensure()) return;
  // пустой буфер — «пинок» для iOS Safari
  try { const s = ctx.createBufferSource(); s.buffer = ctx.createBuffer(1, 1, 22050); s.connect(ctx.destination); s.start(0); } catch (e) {}
  Object.keys(FILES).forEach(load);
  window.removeEventListener("touchend", unlock, true); window.removeEventListener("pointerdown", unlock, true); window.removeEventListener("keydown", unlock, true);
}
window.addEventListener("touchend", unlock, true); window.addEventListener("pointerdown", unlock, true); window.addEventListener("keydown", unlock, true);
let last = {};
export function sfx(name, vol = 1) {
  if (muted || !FILES[name] || !ensure()) return;
  const now = performance.now(); if (now - (last[name] || 0) < 90) return; last[name] = now;
  const play = b => { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol; s.buffer = b; s.connect(g); g.connect(gain); s.start(); };
  if (bufs[name]) play(bufs[name]); else { const p = load(name); p && p.then(b => b && performance.now() - now < 400 && play(b)); }
}
export const isMuted = () => muted;
export function setMuted(m) { muted = !!m; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {} }
window.__sfx = { isMuted, setMuted, played: () => ({ ...last }) };
