// Короткие UI-звуки (взяты из приложения «Глобус» того же автора). Web Audio: декодируем один раз,
// играем с низкой громкостью; на iOS контекст разблокируется первым касанием. Выключатель помнится.
const FILES = { open: "visit", close: "visit_off", on: "satpwr", off: "satpwr_off", search: "search", tab: "home", card: "visit" };
// «card» — тот же короткий щелчок, что и «open», но тише (звуки «астронавта» убраны)
const VOL = { card: 0.5 };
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
let last = {}, quiet = 0;
// выполнить действие без звуков интерфейса (например, переход во вкладку «Тренировки»)
export function quietly(fn) { quiet++; try { return fn(); } finally { quiet--; } }
export function sfx(name, vol = 1) {
  if (quiet) return;
  if (muted || !FILES[name] || !ensure()) return;
  const now = performance.now(); if (now - (last[name] || 0) < 90) return; last[name] = now;
  const play = b => { const s = ctx.createBufferSource(), g = ctx.createGain(); g.gain.value = vol * (VOL[name] ?? 1); s.buffer = b; s.connect(g); g.connect(gain); s.start(); };
  if (bufs[name]) play(bufs[name]); else { const p = load(name); p && p.then(b => b && performance.now() - now < 400 && play(b)); }
}
export const isMuted = () => muted;
export function setMuted(m) { muted = !!m; try { localStorage.setItem(KEY, muted ? "1" : "0"); } catch (e) {} }
window.__sfx = { isMuted, setMuted, played: () => ({ ...last }) };

// ---------- фоновая музыка (отдельно от звуков интерфейса) ----------
// Файл assets/music/bg.mp3 готовит владелец; пока его нет — кнопка скрыта.
export const MUSIC_SRC = "assets/music/bg.mp3";
const MKEY = "trener-music";
let music = null, musicOn = false, musicAvail = false;
try { musicOn = localStorage.getItem(MKEY) === "1"; } catch (e) {}
export const isMusicOn = () => musicOn;
export const hasMusic = () => musicAvail;
export async function probeMusic() {
  try { const r = await fetch(MUSIC_SRC, { method: "HEAD", cache: "no-store" }); musicAvail = r.ok && !/text\/html/.test(r.headers.get("content-type") || ""); } catch (e) { musicAvail = false; }
  return musicAvail;
}
function musicEl() {
  if (!music) { music = new Audio(MUSIC_SRC); music.loop = true; music.preload = "none"; music.volume = 0.18; }
  return music;
}
export function playMusic() { if (!musicAvail || !musicOn) return; const m = musicEl(); m.play().catch(() => {}); }
export function setMusicOn(on) {
  musicOn = !!on; try { localStorage.setItem(MKEY, musicOn ? "1" : "0"); } catch (e) {}
  if (musicOn) playMusic(); else if (music) music.pause();
}
// iOS: запуск только из жеста пользователя
const musicGesture = () => { if (musicAvail && musicOn && (!music || music.paused)) playMusic(); };
window.addEventListener("touchend", musicGesture, true); window.addEventListener("click", musicGesture, true);
document.addEventListener("visibilitychange", () => { if (!music) return; if (document.hidden) music.pause(); else if (musicOn && musicAvail) music.play().catch(() => {}); });
