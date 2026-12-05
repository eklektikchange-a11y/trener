// Eklektik Body — заставка «водяной человек» (по образцу заставки Eklektik World / «Глобус»).
// Прозрачный, как капля воды, манекен с мышцами; внутри органы — фрукты и овощи. Касание:
// рябь по «воде» в точке касания + звуки касаний из «Глобуса»; касание фрукта — он подпрыгивает
// и показывает подпись «фрукт → орган: чем полезен». Мимо фигуры — всплеск (water). Кнопка
// «Нажмите здесь, чтобы продолжить» появляется, когда приложение готово (как в «Глобусе»).
import * as THREE from "three";
import { GLTFLoader } from "../vendor/three/addons/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/three/addons/meshopt_decoder.module.js";
import { RoomEnvironment } from "../vendor/three/addons/RoomEnvironment.js";
import { buildFruits } from "./fruits.js";

const BASE = new URL("./", import.meta.url).href;

// ---------- тексты ----------
const STR = {
  ru: { go: "Нажмите здесь, чтобы продолжить", hint: "Коснись фрукта внутри", F: {
    brain: ["Грецкий орех", "мозг", "омега-3 (АЛК), полифенолы и витамин E — память и концентрация"],
    eyes: ["Черника", "глаза", "антоцианы и лютеин — поддержка зрения, в том числе в сумерках"],
    lungs: ["Брокколи", "лёгкие", "сульфорафан и витамин C защищают дыхательные пути"],
    heart: ["Гранат", "сердце", "полифенолы и калий — эластичные сосуды и давление"],
    liver: ["Свёкла", "печень", "бетаин помогает печени, нитраты — выносливости"],
    stomach: ["Груша", "желудок", "клетчатка и пектин для лёгкого пищеварения"],
    pancreas: ["Батат", "поджелудочная", "медленные углеводы и клетчатка — ровный сахар"],
    kidneys: ["Фасоль", "почки", "белок, клетчатка и магний; почкам главное — вода"],
    intestines: ["Виноград", "кишечник", "полифенолы и клетчатка кормят полезную микрофлору"],
    bladder: ["Лимон", "мочевой пузырь", "вода с лимоном: цитрат мешает образованию камней"] } },
  uk: { go: "Натисніть тут, щоб продовжити", hint: "Торкнись фрукта всередині", F: {
    brain: ["Волоський горіх", "мозок", "омега-3 (АЛК), поліфеноли й вітамін E — пам'ять і концентрація"],
    eyes: ["Чорниця", "очі", "антоціани й лютеїн — підтримка зору, зокрема в сутінках"],
    lungs: ["Броколі", "легені", "сульфорафан і вітамін C захищають дихальні шляхи"],
    heart: ["Гранат", "серце", "поліфеноли й калій — еластичні судини й тиск"],
    liver: ["Буряк", "печінка", "бетаїн допомагає печінці, нітрати — витривалості"],
    stomach: ["Груша", "шлунок", "клітковина й пектин для легкого травлення"],
    pancreas: ["Батат", "підшлункова", "повільні вуглеводи й клітковина — рівний цукор"],
    kidneys: ["Квасоля", "нирки", "білок, клітковина й магній; ниркам головне — вода"],
    intestines: ["Виноград", "кишківник", "поліфеноли й клітковина живлять корисну мікрофлору"],
    bladder: ["Лимон", "сечовий міхур", "вода з лимоном: цитрат заважає утворенню каменів"] } },
  en: { go: "Tap here to continue", hint: "Tap a fruit inside", F: {
    brain: ["Walnut", "brain", "omega-3 (ALA), polyphenols and vitamin E — memory and focus"],
    eyes: ["Blueberry", "eyes", "anthocyanins and lutein — support vision, including in low light"],
    lungs: ["Broccoli", "lungs", "sulforaphane and vitamin C protect the airways"],
    heart: ["Pomegranate", "heart", "polyphenols and potassium — flexible vessels, healthy pressure"],
    liver: ["Beetroot", "liver", "betaine supports the liver, nitrates boost endurance"],
    stomach: ["Pear", "stomach", "fibre and pectin for easy digestion"],
    pancreas: ["Sweet potato", "pancreas", "slow carbs and fibre — steady blood sugar"],
    kidneys: ["Kidney beans", "kidneys", "protein, fibre and magnesium; kidneys love water"],
    intestines: ["Grapes", "gut", "polyphenols and fibre feed friendly gut bacteria"],
    bladder: ["Lemon", "bladder", "lemon water: citrate helps prevent stones"] } },
};

// ---------- звук: порт логики «Глобуса» (taps / water / start) ----------
// taps.m4a — 7 коротких касаний; «мешок» без повторов подряд, громкость 0.4, атака 8 мс, затухание 45 мс,
// новое касание гасит предыдущее за 40 мс. water.m4a — 11 всплесков в 5 группах, высота ±0.8 полутона,
// до 8 голосов. start.m4a — фоновая петля заставки (0.175), стартует с первым касанием (iOS).
const TAPS = [[0.0, 0.3763], [0.4563, 0.516], [1.0523, 0.8153], [1.9477, 0.5559], [2.5836, 0.4811], [3.1447, 0.6208], [3.8454, 0.3065]];
const WATER = [[0.05, 0.77], [0.92, 1.2], [2.22, 0.89], [3.21, 0.8863], [4.1964, 0.9225], [5.2189, 0.4296], [5.7484, 0.7498], [6.5983, 1.04], [7.7383, 0.8415], [8.6798, 0.99], [9.7698, 1.0216]];
const WATER_GROUPS = [1, 1, 4, 1, 4];
class Snd {
  constructor(muted) { this.muted = muted; this.ctx = null; this.buf = {}; this.ld = {}; this.bag = []; this.last = -1; this.tapVoice = null; this.wt = []; this.wtN = 0; this.wtPos = WATER_GROUPS.map(() => 0); this.introSrc = null; this.introDone = false; this.log = []; this.fmt = null; }
  unlock() {
    if (this.muted) return;
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      this.ctx = new AC(); this.out = this.ctx.createGain(); this.out.connect(this.ctx.destination);
      this.tapG = this.ctx.createGain(); this.tapG.gain.value = 0.4; this.tapG.connect(this.out);
      this.wtG = this.ctx.createGain(); this.wtG.gain.value = 0.178; this.wtG.connect(this.out);
      try { const s = this.ctx.createBufferSource(); s.buffer = this.ctx.createBuffer(1, 1, 22050); s.connect(this.ctx.destination); s.start(0); } catch (e) {}
      ["taps", "water", "start"].forEach(n => this.load(n));
    }
    if (this.ctx.state === "suspended") this.ctx.resume().catch(() => {});
  }
  load(n) {
    if (this.buf[n] || this.ld[n]) return this.ld[n];
    const a = new Audio(), m4a = !!(a.canPlayType && a.canPlayType('audio/mp4; codecs="mp4a.40.2"'));
    const dec = ab => new Promise((res, rej) => this.ctx.decodeAudioData(ab, res, rej));
    const get = ext => fetch(`${BASE}sfx/${n}.${ext}`).then(r => { if (!r.ok) throw 0; return r.arrayBuffer(); }).then(dec).then(b => { this.fmt = this.fmt || ext; return b; });
    this.ld[n] = (m4a ? get("m4a").catch(() => get("mp3")) : get("mp3")).then(b => { this.buf[n] = b; if (n === "start" && this.wantIntro) this.intro(); return b; }).catch(() => { this.ld[n] = null; });
    return this.ld[n];
  }
  intro() {
    this.wantIntro = true;
    if (this.muted || this.introDone || this.introSrc || !this.ctx || !this.buf.start) return;
    const c = this.ctx, s = c.createBufferSource(), g = c.createGain(); s.buffer = this.buf.start; s.loop = true; g.gain.value = 0.175;
    s.connect(g); g.connect(this.out); s.start(c.currentTime + 0.005); this.introSrc = s; this.introG = g; this.log.push(["intro", performance.now()]);
  }
  tap(vol = 0.4) {
    if (this.muted) return; this.unlock(); const c = this.ctx, b = this.buf.taps;
    if (!c || !b) { this.load("taps")?.then(() => this.tap(vol)); return; }
    if (!this.bag.length) { const n = TAPS.map((_, i) => i); for (let i = n.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [n[i], n[j]] = [n[j], n[i]]; } if (n[0] === this.last) [n[0], n[1]] = [n[1], n[0]]; this.bag = n; }
    const i = this.bag.shift(); this.last = i; const [off, dur] = TAPS[i], t = c.currentTime + 0.005;
    const v = this.tapVoice; if (v) try { v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.04); v.src.stop(t + 0.05); } catch (e) {}
    const s = c.createBufferSource(), g = c.createGain(); s.buffer = b; this.tapG.gain.value = vol;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(1, t + 0.008); g.gain.setValueAtTime(1, t + Math.max(0.02, dur - 0.045)); g.gain.linearRampToValueAtTime(0, t + dur);
    s.connect(g); g.connect(this.tapG); s.start(t, off, dur); this.tapVoice = { src: s, g }; this.log.push(["tap", performance.now(), i]);
  }
  water(k = 0.6) {
    if (this.muted) return; this.unlock(); const c = this.ctx, b = this.buf.water;
    if (!c || !b) { this.load("water")?.then(() => this.water(k)); return; }
    const gi = this.wtN % WATER_GROUPS.length; let a = 0; for (let j = 0; j < gi; j++) a += WATER_GROUPS[j];
    const idx = a + (this.wtPos[gi]++ % WATER_GROUPS[gi]); this.wtN++;
    const [off, dur] = WATER[idx], now = c.currentTime;
    this.wt = this.wt.filter(v => v.end > now - 0.05);
    if (this.wt.length >= 8) { const v = this.wt.shift(); try { v.g.gain.setValueAtTime(Math.max(1e-4, v.g.gain.value), now); v.g.gain.linearRampToValueAtTime(0, now + 0.03); v.src.stop(now + 0.04); } catch (e) {} }
    const q = Math.max(0.35, Math.min(1, k)), t = now + 0.003, s = c.createBufferSource(); s.buffer = b;
    const rate = Math.pow(2, ((Math.random() * 2 - 1) * 0.8 + (q - 0.6) * 1.6) / 12); s.playbackRate.value = rate;
    const gv = Math.pow(10, (Math.random() * 2 - 1) * 0.5 / 20) * (0.55 + 0.45 * q), g = c.createGain(), L = Math.max(0.08, dur / rate);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(gv, t + 0.018); g.gain.setValueAtTime(gv, t + Math.max(0.038, L - 0.08)); g.gain.linearRampToValueAtTime(0, t + L);
    s.connect(g); g.connect(this.wtG); s.start(t, off, dur); this.wt.push({ src: s, g, end: t + L }); this.log.push(["water", performance.now(), idx]);
  }
  leave() { // как setSplashQuiet(false) в «Глобусе»: петля гаснет 0.7 с, касания 0.12 с, вода 0.2 с
    this.introDone = true; const c = this.ctx; if (!c) return; const t = c.currentTime;
    const fade = (g, d) => { if (!g) return; try { g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + d); } catch (e) {} };
    fade(this.introG, 0.7); fade(this.tapG, 0.12); fade(this.wtG, 0.2);
    setTimeout(() => { try { this.introSrc && this.introSrc.stop(); } catch (e) {} c.close && c.close().catch(() => {}); }, 900);
  }
}

// ---------- шейдерная «вода»: рябь от касаний + лёгкое дрожание + световой ободок ----------
const NT = 6;
function waterize(mat, U) {
  mat.customProgramCacheKey = () => "bs-water";
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", `#include <common>
        uniform float uTime, uScale, uIdle; uniform vec4 uTaps[${NT}]; varying float vRip;`)
      .replace("#include <beginnormal_vertex>", `#include <beginnormal_vertex>
        float sD = uIdle * 0.0011 * sin(uTime * 1.9 + position.y * 9.0 + position.x * 6.0) * sin(uTime * 1.3 + position.z * 11.0);
        vec3 sG = vec3(0.0); float rip = 0.0;
        for (int i = 0; i < ${NT}; i++) {
          vec4 tp = uTaps[i]; float a = uTime - tp.w;
          if (a < 0.0 || a > 3.2) continue;
          vec3 dv = (position - tp.xyz) * uScale; float d = length(dv);
          float fr = a * 0.5, x = d - fr, dec = exp(-a * 1.35), env = exp(-x * x * 110.0);
          float k = 88.0, amp = 0.012 * dec / (1.0 + d * 5.0);
          sD += amp * env * sin(x * k) + 0.007 * exp(-d * d * 700.0) * sin(a * 28.0) * exp(-a * 4.5);
          float dd = amp * env * (k * cos(x * k) - 220.0 * x * sin(x * k));
          sG += dd * dv / (d + 1e-4); rip += env * dec * (0.25 + 0.75 * pow(0.5 + 0.5 * sin(x * k), 3.0));
        }
        objectNormal = normalize(objectNormal - (sG - dot(sG, objectNormal) * objectNormal) * 0.55);
        vRip = rip;`)
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        transformed += normal * (sD / uScale);`);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        uniform float uRim; varying float vRip;`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        { float fr = pow(1.0 - abs(dot(normal, normalize(vViewPosition))), 3.0);
          totalEmissiveRadiance += vec3(0.45, 0.75, 1.0) * (fr * uRim + vRip * 0.7); }`);
  };
}

// фон: тёмная вода с медленными каустиками (непрозрачный — поэтому он преломляется сквозь фигуру)
function backdrop() {
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: { value: 0 } }, depthWrite: true, toneMapped: false,
    vertexShader: "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }",
    fragmentShader: `varying vec2 vUv; uniform float uTime;
      void main(){
        vec2 p = vUv - vec2(0.5, 0.56); float r = length(p * vec2(1.0, 0.8));
        vec3 c = mix(vec3(0.030, 0.085, 0.14), vec3(0.016, 0.020, 0.040), smoothstep(0.0, 0.48, r));
        vec2 q = vUv * vec2(7.0, 9.0); float t = uTime * 0.25;
        float w = sin(q.x + sin(q.y * 1.3 + t) * 1.4 + t) + sin(q.y * 1.1 + sin(q.x * 1.7 - t * 1.2) * 1.3 - t * 0.7);
        float cst = pow(1.0 - abs(w) * 0.5, 9.0);
        c += vec3(0.20, 0.55, 0.75) * cst * 0.10 * (1.0 - smoothstep(0.08, 0.5, r));
        gl_FragColor = vec4(c, 1.0);
      }` });
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(7, 7), m); mesh.position.set(0, 0.95, -1.6); return mesh;
}
function floorGlow() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(120,200,255,.55)"); g.addColorStop(0.35, "rgba(70,150,230,.18)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; return m;
}
// пузырьки внутри фигуры
function bubbles(geo, mtx, n = 140) {
  const pos = geo.attributes.position, nor = geo.attributes.normal, P = new Float32Array(n * 3), S = new Float32Array(n), v = new THREE.Vector3(), w = new THREE.Vector3();
  const nm = new THREE.Matrix3().getNormalMatrix(mtx);
  for (let i = 0; i < n; i++) {
    const j = Math.floor(Math.random() * pos.count); v.fromBufferAttribute(pos, j).applyMatrix4(mtx); w.fromBufferAttribute(nor, j).applyMatrix3(nm).normalize();
    v.addScaledVector(w, -(0.012 + Math.random() * 0.02)); P.set([v.x, v.y, v.z], i * 3); S[i] = Math.random();
  }
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(P, 3)); g.setAttribute("seed", new THREE.BufferAttribute(S, 1));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `attribute float seed; uniform float uTime, uPx; varying float vA;
      void main(){ float ph = fract(uTime * (0.08 + seed * 0.07) + seed * 7.3); vec3 p = position; p.y += ph * 0.07; p.x += sin(uTime * 2.0 + seed * 40.0) * 0.002;
        vA = sin(ph * 3.14159) * (0.35 + 0.65 * seed); vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        gl_PointSize = uPx * (2.0 + seed * 3.5) * (3.0 / -mv.z); }`,
    fragmentShader: `varying float vA; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c); if (d > 0.5) discard;
      float ring = smoothstep(0.5, 0.36, d) * (0.35 + smoothstep(0.2, 0.42, d)); gl_FragColor = vec4(vec3(0.75, 0.92, 1.0) * ring * vA, 1.0); }` });
  return new THREE.Points(g, m);
}

const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ============================================================================
export function mountSplash(opts = {}) {
  const o = Object.assign({ model: "models/muscles-male.glb", ready: null, timeout: 20000, onLeave: null, onDone: null, lang: null, quality: "auto" }, opts);
  let lang = o.lang; try { lang = lang || localStorage.getItem("trener-lang"); } catch (e) {}
  const T = STR[lang] || STR.ru;
  let muted = false; try { muted = localStorage.getItem("trener-mute") === "1"; } catch (e) {}
  const reduce = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } })();

  // ---- DOM (подхватываем статичную разметку #pre-splash из index.html, если она есть) ----
  let root = document.getElementById("pre-splash");
  if (!root) { root = document.createElement("div"); root.id = "pre-splash"; document.body.appendChild(root); }
  root.classList.add("bs-root");
  if (!root.querySelector(".bs-title")) root.innerHTML = `<img class="bs-poster" alt="" src="${BASE}poster.jpg"><div class="bs-tw"><div class="bs-title">Eklektik<br>Body</div></div><div class="bs-load"><i></i></div>`;
  const q = s => root.querySelector(s);
  const canvas = document.createElement("canvas"); canvas.className = "bs-gl"; root.insertBefore(canvas, q(".bs-tw"));
  const ripLayer = document.createElement("div"); ripLayer.className = "bs-rips"; root.appendChild(ripLayer);
  const label = document.createElement("div"); label.className = "bs-label"; label.hidden = true; root.appendChild(label);
  const hint = document.createElement("div"); hint.className = "bs-hint"; hint.textContent = T.hint; root.appendChild(hint);
  const tapBox = document.createElement("div"); tapBox.className = "bs-tap"; tapBox.hidden = true;
  tapBox.innerHTML = `<button type="button" class="bs-go">${T.go}</button>`; root.appendChild(tapBox);
  const snd = new Snd(muted);
  const S = window.__bodySplash = { snd, perf: {}, state: "loading" };

  // ---- 3D ----
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); } catch (e) { S.glError = String(e); }
  let lite = o.quality === "lite" || /[?&]splash=lite/.test(location.search);
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  const body = new THREE.Group(); scene.add(body);
  const U = { uTime: { value: 0 }, uScale: { value: 1 }, uIdle: { value: reduce ? 0 : 1 }, uRim: { value: 0.55 }, uTaps: { value: Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 0, -99)) } };
  let tapI = 0, glass = null, glassMat = null, head = null, fruits = null, bub = null, bg = null, raf = 0, ready3d = false, appReady = false, leaving = false, dragging = null;
  let yaw = 0, yawV = 0, userYaw = 0, dpr = 1, camDist = 4.4, camLookY = 0.7, camTarget = new THREE.Vector3(0, 0.9, 0), camLock = false;
  const manual = /[?&]manual/.test(location.search), still = /[?&]still/.test(location.search); let fakeNow = 0;
  const clock = () => manual ? fakeNow : performance.now();
  const t0 = clock(); let leaveT = 0;

  // голова: у muscles-*.glb нет черепа/лица, выше Y_CUT_M берём стекло из skin-*.glb (как в fruitbody.js)
  const Y_CUT_M = 1.52, Y_CUT_S = 1.485;
  function cutByY(mesh, keepAbove, yCut) {
    const g = mesh.geometry, pos = g.attributes.position, idx = g.index, M = mesh.matrixWorld, v = new THREE.Vector3(), ys = new Float32Array(pos.count);
    for (let i = 0; i < pos.count; i++) ys[i] = v.fromBufferAttribute(pos, i).applyMatrix4(M).y;
    const n = idx ? idx.count : pos.count, out = [];
    for (let t = 0; t < n; t += 3) { const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2; const cy = (ys[a] + ys[b] + ys[c]) / 3; if ((cy > yCut) === keepAbove) out.push(a, b, c); }
    const ng = g.clone(); ng.setIndex(out); ng.computeBoundingSphere(); ng.computeBoundingBox(); return ng;
  }
  function makeGlass(lite) {
    const common = { color: 0xe6f6ff, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35, specularIntensity: 1 };
    const m = lite
      ? new THREE.MeshPhysicalMaterial({ ...common, color: 0x9fd4ff, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.FrontSide })
      : new THREE.MeshPhysicalMaterial({ ...common, transmission: 1, ior: 1.33, thickness: 0.07, attenuationColor: 0x8fd3ff, attenuationDistance: 0.8, sheen: 0.25, sheenColor: 0xbfe6ff, sheenRoughness: 0.4 });
    waterize(m, U); return m;
  }
  function setQuality(l) {
    lite = l; if (!glass) return; const old = glassMat; glassMat = makeGlass(l); glass.material = glassMat; if (head) head.material = glassMat; old && old.dispose();
    U.uRim.value = l ? 0.9 : 0.55; S.perf.mode = l ? "lite" : "transmission";
  }
  function viewportPx() {
    const vv = window.visualViewport;
    const w = Math.round(Math.max(innerWidth || 0, vv ? vv.width : 0, document.documentElement.clientWidth || 0));
    // покрываем весь layout viewport, включая полосу home-indicator (innerHeight / 100dvh), а не только visualViewport
    const h = Math.round(Math.max(innerHeight || 0, document.documentElement.clientHeight || 0, vv ? vv.height + (vv.offsetTop || 0) : 0));
    return { w: Math.max(1, w), h: Math.max(1, h) };
  }
  function readSafe() {
    const cs = getComputedStyle(document.documentElement);
    const px = v => { const n = parseFloat(v); return Number.isFinite(n) ? n : 0; };
    return { t: px(cs.getPropertyValue("--st")), b: px(cs.getPropertyValue("--sb")) };
  }
  function resize() {
    if (!renderer) return;
    const { w, h } = viewportPx(), safe = readSafe();
    root.style.top = "0px"; root.style.left = "0px"; root.style.width = w + "px"; root.style.height = h + "px";
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h;
    // голова сразу под статус-баром (~6–7 %), стопы и свечение пола — чуть выше подсказки (~76–78 %, подсказка ≈80 %)
    const headPx = Math.max(safe.t + 8, Math.round(h * 0.065));
    const hintTop = h - (104 + safe.b);
    const feetPx = Math.min(Math.round(h * 0.77), hintTop - 16);
    const span = Math.max(220, feetPx - headPx);
    const figH = 1.74, figW = 0.95; // высота модели ≈ 1.705 м + небольшой запас над макушкой
    const fv = THREE.MathUtils.degToRad(camera.fov), tan = Math.tan(fv / 2);
    const distH = (figH * h / span) / 2 / tan, distW = (figW / 2) / (tan * camera.aspect);
    camDist = Math.max(distH, distW);
    const visH = 2 * camDist * tan;
    let feetAt = feetPx;
    if (camDist > distH + 1e-6) { // узкий экран: вписываем по ширине, центрируем в зоне голова–стопы
      const used = figH / visH * h, mid = (headPx + feetPx) / 2;
      feetAt = mid + used / 2;
    }
    const ndcFeet = 1 - 2 * feetAt / h;
    camLookY = -ndcFeet * visH / 2;
    camera.updateProjectionMatrix();
    // заголовок — на середине бёдер (мир y ≈ 0.66)
    const ndcThigh = (0.66 - camLookY) / (camDist * tan);
    root.style.setProperty("--bs-thigh", ((1 - ndcThigh) / 2 * 100).toFixed(2) + "%");
    if (bub) bub.material.uniforms.uPx.value = h * dpr / 844 * 1.2;
  }
  if (renderer) {
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.75);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.transmissionResolutionScale = 0.6; renderer.setClearColor(0x07080c, 1);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.2, 2.6, 2.2); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fc4ff, 1.2); rim.position.set(-1.5, 1.6, -2); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xbfe4ff, 0x0b1020, 0.5));
    bg = backdrop(); scene.add(bg); scene.add(floorGlow());
    fruits = buildFruits(); body.add(fruits.group);
    resize(); addEventListener("resize", resize);
    if (window.visualViewport) { visualViewport.addEventListener("resize", resize); visualViewport.addEventListener("scroll", resize); }
    const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
    // GLB качаем один раз и отдаём приложению тот же буфер (window.__bodySplash.model) — без второй загрузки 1.45 МБ
    S.model = { url: o.model, buf: fetch(o.model).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }) };
    S.model.buf.then(b => new Promise((res, rej) => loader.parse(b.slice(0), o.model.replace(/[^/]*$/, ""), res, rej))).then(async gltf => {
      gltf.scene.traverse(m => { if (m.isMesh && !glass) glass = m; });
      let skinGltf = null;
      try {
        const su = o.model.replace(/muscles-/, "skin-");
        const sb = await fetch(su).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); });
        skinGltf = await new Promise((res, rej) => loader.parse(sb, su.replace(/[^/]*$/, ""), res, rej));
      } catch (e) { console.warn("splash: skin head", e); }
      if (skinGltf) {
        let sk = null; skinGltf.scene.traverse(m => { if (m.isMesh && !sk) sk = m; });
        skinGltf.scene.updateMatrixWorld(true); gltf.scene.updateMatrixWorld(true);
        if (sk) {
          const hg = cutByY(sk, true, Y_CUT_S); ["_partid", "color", "uv"].forEach(a => hg.getAttribute(a) && hg.deleteAttribute(a));
          glass.geometry = cutByY(glass, false, Y_CUT_M);
          head = new THREE.Mesh(hg, null); head.matrixAutoUpdate = false; head.matrix.copy(sk.matrixWorld); head.name = "bs-head"; head.frustumCulled = false;
        }
      }
      const g = glass.geometry; ["_partid", "color", "uv"].forEach(a => g.getAttribute(a) && g.deleteAttribute(a));
      glassMat = makeGlass(lite); glass.material = glassMat; if (head) { head.material = glassMat; body.add(head); }
      S.perf.mode = lite ? "lite" : "transmission";
      body.add(gltf.scene); gltf.scene.updateMatrixWorld(true);
      U.uScale.value = glass.matrixWorld.getMaxScaleOnAxis();
      bub = bubbles(g, glass.matrixWorld); body.add(bub); resize();
      S.perf.tris = g.index ? g.index.count / 3 : g.attributes.position.count / 3; S.hasHead = !!head;
      ready3d = true; S.state = "3d";
    }).catch(err => { S.modelError = String(err); ready3d = true; });
  } else ready3d = true;

  // ---- готовность приложения (как в «Глобусе»: полоска загрузки → кнопка) ----
  const showGo = () => { if (appReady) return; appReady = true; q(".bs-load") && (q(".bs-load").hidden = true); tapBox.hidden = false; S.state = "ready"; };
  Promise.race([Promise.resolve(o.ready), new Promise(r => setTimeout(r, o.timeout))]).catch(() => {}).then(() => {
    const w = () => ready3d ? showGo() : setTimeout(w, 100); w(); });

  // ---- касания ----
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), sph = new THREE.Sphere();
  function hit(cx, cy) {
    const r = canvas.getBoundingClientRect(); ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera); let fruit = null, best = Infinity;
    // ближайший к лучу центр фрукта (в долях радиуса) — вложенные сферы не перекрывают друг друга
    if (fruits) for (const f of fruits.items) {
      sph.center.copy(f.gc).applyMatrix4(f.mesh.matrixWorld); const rad = Math.max(0.026, f.gr * f.base * (f.organ === "lungs" ? 0.8 : 1.1));
      const d = ray.ray.distanceToPoint(sph.center), sc = d / rad; if (d < rad && sc < best) { best = sc; fruit = f; }
    }
    let gp = null; if (glass) { const h = ray.intersectObjects(head ? [glass, head] : [glass], false)[0]; if (h) gp = h.point.clone(); }
    return { fruit, gp };
  }
  function ripple(worldPoint, strength = 1) {
    const lp = glass.worldToLocal(worldPoint.clone()); const now = (clock() - t0) / 1000;
    U.uTaps.value[tapI++ % NT].set(lp.x, lp.y, lp.z, now);
    if (fruits) for (const f of fruits.items) { const d = f.mesh.getWorldPosition(tmp).distanceTo(worldPoint); f.kicks.push([now + d / 0.5, 0.18 * strength / (1 + d * 8)]); }
    jelly += 0.012 * strength;
  }
  function domRipple(x, y, big) { const e = document.createElement("i"); e.className = big ? "big" : ""; e.style.left = x + "px"; e.style.top = y + "px"; ripLayer.appendChild(e); setTimeout(() => e.remove(), 1400); }
  let labelT = 0;
  function showLabel(f) {
    const [fruitName, organ, why] = T.F[f.organ];
    label.innerHTML = `<i style="background:${f.color}"></i><b>${fruitName}</b> <span class="ar">→</span> <b class="o">${organ}</b><small>${why}</small>`;
    label.hidden = false; label.classList.remove("on"); void label.offsetWidth; label.classList.add("on"); label._f = f; labelT = clock();
    hint.classList.add("off");
  }
  let jelly = 0, jellyV = 0;
  function onTap(cx, cy, force) {
    if (leaving) return;
    snd.unlock(); snd.intro();
    const { fruit, gp } = renderer ? hit(cx, cy) : {};
    if (fruit || gp) {
      snd.tap(0.4);
      if (gp && glass) ripple(gp, fruit ? 0.8 : 1);
      if (fruit) { fruit.x += 0; fruit.v += 2.6; fruit.spinV += (Math.random() < 0.5 ? -1 : 1) * 9; showLabel(fruit); S.lastFruit = fruit.id; }
      S.lastTap = fruit ? "fruit:" + fruit.id : "glass";
    } else { snd.water(0.5 + (force || 0) * 0.5); domRipple(cx, cy, true); S.lastTap = "water"; }
    S.taps = (S.taps || 0) + 1;
  }
  const isUI = t => t && t.closest && t.closest(".bs-go");
  root.addEventListener("pointerdown", e => {
    if (isUI(e.target) || leaving) { snd.unlock(); snd.intro(); return; }
    dragging = { id: e.pointerId, x: e.clientX, y: e.clientY, lx: e.clientX, t: performance.now(), moved: false, p: e.pressure };
    try { root.setPointerCapture(e.pointerId); } catch (x) {}
  });
  root.addEventListener("pointermove", e => {
    if (!dragging || dragging.id !== e.pointerId) return; const dx = e.clientX - dragging.lx; dragging.lx = e.clientX;
    if (Math.hypot(e.clientX - dragging.x, e.clientY - dragging.y) > 10) dragging.moved = true;
    if (dragging.moved) { userYaw += dx * 0.011; yawV = dx * 0.011 / Math.max(1, (performance.now() - dragging.t) / 16); dragging.t = performance.now(); }
  });
  const up = e => { if (!dragging || dragging.id !== e.pointerId) return; const d = dragging; dragging = null; if (!d.moved) onTap(e.clientX, e.clientY, d.p > 0 && d.p !== 0.5 ? d.p : 0); };
  root.addEventListener("pointerup", up); root.addEventListener("pointercancel", () => { dragging = null; });
  root.addEventListener("touchmove", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  // ---- уход в приложение (как sp-depart в «Глобусе») ----
  function leave(ev) {
    if (ev) { ev.preventDefault(); ev.stopPropagation(); }
    if (leaving) return; leaving = true; S.state = "leaving"; leaveT = clock();
    snd.unlock(); snd.leave();
    if (glass) { tmp.set(0, 1.3, 0.12); body.localToWorld(tmp); ripple(tmp.clone(), 1.6); }
    root.classList.add("bs-depart");
    try { o.onLeave && o.onLeave(); } catch (e) {}
    setTimeout(() => { root.style.opacity = "0"; }, 30);
    setTimeout(destroy, 1300);
  }
  q(".bs-go").addEventListener("click", leave);
  function destroy() {
    cancelAnimationFrame(raf); removeEventListener("resize", resize);
    if (renderer) { scene.traverse(m => { m.geometry && m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach(x => { x.map && x.map.dispose(); x.dispose(); }); });
      scene.environment && scene.environment.dispose(); renderer.dispose(); try { renderer.forceContextLoss(); } catch (e) {} }
    root.remove(); S.state = "done"; try { o.onDone && o.onDone(); } catch (e) {}
  }

  // ---- кадр ----
  let last = clock(), frames = 0, acc = 0, step = 0;
  const pos = new THREE.Vector3();
  function frame(now, skipRender) {
    if (!manual) raf = requestAnimationFrame(frame);
    if (document.hidden || !renderer) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - t0) / 1000;
    U.uTime.value = t; if (bg) bg.material.uniforms.uTime.value = t; if (bub) bub.material.uniforms.uTime.value = t;
    // поворот: медленное покачивание + инерция пальца
    if (!dragging) { userYaw += yawV; yawV *= 0.93; userYaw *= 0.985; }
    yaw = (reduce || still ? 0 : Math.sin(t * 0.32) * 0.38) + userYaw; body.rotation.y = yaw;
    // желе: пружина масштаба всей фигуры
    jellyV += (-jelly * 90 - jellyV * 9) * dt; jelly += jellyV * dt;
    body.scale.set(1 - jelly * 0.5, 1 + jelly, 1 - jelly * 0.5);
    // фрукты: пружины, «пинки» от волны, вращение при касании
    if (fruits) for (const f of fruits.items) {
      f.kicks = f.kicks.filter(k => { if (t >= k[0]) { f.v += k[1] * 6; return false; } return true; });
      f.v += (-f.x * 160 - f.v * 10) * dt; f.x += f.v * dt;
      f.spinV *= Math.pow(0.04, dt); f.spin += f.spinV * dt; f.spin *= Math.pow(0.2, dt);
      const s = f.base * (1 + f.x * 0.22); f.mesh.scale.setScalar(s);
      f.mesh.rotation.y = f.rot[1] + f.spin + Math.sin(t * 0.9 + f.pos[1] * 20) * 0.06;
      if (!reduce) f.mesh.position.y = f.pos[1] + Math.sin(t * 1.1 + f.pos[0] * 30) * 0.0015;
    }
    // камера; при уходе — «ныряем» в грудь
    let d = camDist, ty = camLookY;
    if (leaving) { const k = ease(Math.min(1, (now - leaveT) / 1150)); d = camDist * (1 - 0.78 * k); ty = camLookY + 0.5 * k; }
    if (!camLock) { camTarget.set(0, ty, 0); camera.position.set(0, ty, d); camera.lookAt(camTarget); }
    // подпись следует за фруктом
    if (!label.hidden && label._f) {
      label._f.mesh.getWorldPosition(pos).project(camera); const r = root.getBoundingClientRect();
      const x = (pos.x * 0.5 + 0.5) * r.width, lw = label.offsetWidth || 260; // подпись внизу, над кнопкой; хвостик смотрит на фрукт
      label.style.setProperty("--ax", Math.max(14, Math.min(lw - 14, x - (r.width - lw) / 2)) + "px");
      if (now - labelT > 3600) { label.classList.remove("on"); if (now - labelT > 3900) label.hidden = true; }
    }
    if (!skipRender) renderer.render(scene, camera);
    if (!S.firstFrame && glass && !skipRender) { S.firstFrame = Math.round(now - t0); root.classList.add("bs-live"); }
    // адаптивное качество: 2 ступени вниз, если кадр дольше ~28 мс
    if (glass && !leaving) { frames++; acc += dt;
      if (frames === 90) { const ms = acc / frames * 1000; S.perf["avgMs" + step] = +ms.toFixed(1);
        if (o.quality === "auto" && ms > 28 && step < 2) { step++; if (step === 1) { dpr = 1; renderer.transmissionResolutionScale = 0.4; resize(); } else setQuality(true); }
        frames = 0; acc = 0; } }
    S.perf.calls = renderer.info.render.calls; S.perf.renderTris = renderer.info.render.triangles; S.perf.dpr = dpr;
  }
  S.look = (px, py, pz, tx = 0, ty = 1.62, tz = 0) => { camLock = true; camera.position.set(px, py, pz); camTarget.set(tx, ty, tz); camera.lookAt(camTarget); };
  S.screenY = wy => { const v = new THREE.Vector3(0, wy, 0).project(camera); const r = root.getBoundingClientRect(); return (-v.y * 0.5 + 0.5) * r.height; };
  S.U = U; S.fruitTris = () => fruits ? Object.fromEntries(fruits.items.map(f => [f.id, (f.mesh.geometry.index ? f.mesh.geometry.index.count : f.mesh.geometry.attributes.position.count) / 3])) : null; S.screenOf = id => { const f = fruits && fruits.items.find(x => x.id === id); if (!f) return null; f.mesh.getWorldPosition(pos).project(camera); const r = root.getBoundingClientRect(); return [(pos.x * 0.5 + 0.5) * r.width, (-pos.y * 0.5 + 0.5) * r.height]; };
  S.step = (ms = 33, n = 1) => { const a = performance.now(); for (let i = 0; i < n; i++) { fakeNow += ms; frame(fakeNow, i < n - 1); } return performance.now() - a; };
  if (!manual) raf = requestAnimationFrame(frame);
  return { ready: showGo, leave, destroy: () => { leaving = true; destroy(); }, setQuality, el: root };
}
