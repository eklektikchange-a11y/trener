import * as THREE from "three";
import { OrbitControls } from "./vendor/three/addons/OrbitControls.js";
import { RoomEnvironment } from "./vendor/three/addons/RoomEnvironment.js";
import { GLTFLoader } from "./vendor/three/addons/GLTFLoader.js";
import { MeshoptDecoder } from "./vendor/three/addons/meshopt_decoder.module.js";
import { UPPER } from "./data1.js";
import { LOWER } from "./data2.js";
import { enrich } from "./data3.js";
import { LAYER_INFO, LAYER_ORDER } from "./info.js";
import { GROUP_CARDS, GROUP_NAMES, PART_CARDS } from "./cards.js";
import { ruName } from "./names_ru.js";
import { t, nm, tc, lang, setLang, onLang, LANGS, applyStatic } from "./i18n/i18n.js";
import { SOURCES } from "./sources.js";
import { createLungs, setLungState, getLungState, onLungState, mountLungToggle, mountLungPill, LUNG_TEXT } from "./lungs-state.js";
import { createOrgans } from "./organs.js";
import { createMuscles, setMuscleHighlight } from "./muscles-realism.js";
import { createXray } from "./xray.js";
import { mountSplash } from "./splash/splash.js";
import { createFigure } from "./figures.js";
import { LIB, loadLibrary, mergeLibrary, sortForSex, demoSlot, tilePreviews, exExtra, programList, programView, bindPrograms } from "./library.js";
import { sfx, quietly, isMuted, setMuted, probeMusic, hasMusic, isMusicOn, setMusicOn } from "./sfx.js";
import { PERSONA, skinZone, personaColor, personaUniforms, PERSONA_VERT_DECL, PERSONA_VERT, PERSONA_FRAG_DECL, PERSONA_NORMAL, makeEyes, makeHairExtras, makeSuitGusset, SHOW_TATTOOS } from "./persona.js";

// ---------- конфиг ----------
export const SPECS = { male: { height: 180, weight: 85, age: 34 }, female: { height: 168, weight: 60, age: 35 } }; // рост/вес/возраст моделей (для будущих расчётов: BMR/калории, пульсовые зоны)
const plural = (n, one, few, many) => { const a = n % 10, b = n % 100; return a === 1 && b !== 11 ? one : a >= 2 && a <= 4 && (b < 12 || b > 14) ? few : many; };
const ageStr = n => lang === "en" ? `${n} y` : lang === "uk" ? `${n} ${plural(n, "рік", "роки", "років")}` : `${n} ${plural(n, "год", "года", "лет")}`;
const specStr = s => t("spec", { h: SPECS[s].height, w: SPECS[s].weight }) + " · " + ageStr(SPECS[s].age);
const MODEL_HEIGHT = 1.705; // высота исходной модели (м) без волос
const SIZES = {}; // заполняется при загрузке (байты)
const MUSCLES = enrich([...UPPER, ...LOWER]);
const BY_ID = Object.fromEntries(MUSCLES.map(m => [m.id, m]));
const LOCS = ["gym", "home", "out"];
const LOC_KEY = "trener-loc";
let loc = (() => { try { const v = localStorage.getItem(LOC_KEY); return LOCS.includes(v) ? v : "gym"; } catch { return "gym"; } })();
function setLoc(v) { loc = v; try { localStorage.setItem(LOC_KEY, v); } catch {} if (typeof setEnv === "function" && envReady) setEnv(ENV_OF_LOC_[v] || "gym"); }
const ENV_OF_LOC_ = { gym: "gym", home: "home", out: "outdoor" }; let envReady = false;
const LN = k => nm("layer", k, LAYER_INFO[k].short), LNF = k => nm("layerFull", k, LAYER_INFO[k].name);
const GN = g => nm("group", g, GROUP_NAMES[g] || (g?.startsWith("m_") && BY_ID[g.slice(2)] ? MN(BY_ID[g.slice(2)]) : g)), MN = m => nm("muscle", m.id, m.name);
// название структуры на текущем языке: en — исходное английское имя атласа, ru — словарь, uk — пока русский словарь
const sideEn = s => s === "l" ? " (left)" : s === "r" ? " (right)" : "";
const partName = (p, side = p.s) => lang === "en" ? p.n + sideEn(side) : ruName(p.n, side);
const LAYER_OF_GROUP = g => g.startsWith("m_") ? "muscles" : g.startsWith("b_") ? "skeleton" : g.startsWith("o_") ? "organs" : ["arteries", "veins", "heart"].includes(g) ? "vessels" : "skin";
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// цвета групп
const GCOL = {
  m: 0xa63a43, m_other: 0x8a3d43,
  b: 0xe6dcc6, b_cartilage: 0xd9d4c4,
  o_brain: 0xc9a7a0, o_heart: 0x8a3a31, o_lungs: 0xd9a79f, o_liver: 0x7d2a24, o_stomach: 0xd9896a, o_intestines: 0xd8978a, o_pancreas: 0xe6c27a,
  o_kidneys: 0x8f3530, o_bladder: 0xd9a070, o_spleen: 0x6e2234, o_repro: 0xc9707a, o_breast: 0xe8c890, o_eyes: 0xe4dbcf, o_glands: 0xc97a8a, o_throat: 0xd77f86,
  arteries: 0xd8262f, veins: 0x2f5fd0, heart: 0xa01c28,
  skin: 0xe9bf9f, hair: 0x2b1d14, nails: 0xf1d3c7,
};
const colorOf = (layer, p) => GCOL[p.g] ?? (layer === "muscles" ? GCOL.m : layer === "skeleton" ? GCOL.b : 0xcc8888);

// ---------- сцена ----------
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.5;
const camera = new THREE.PerspectiveCamera(32, 1, 0.03, 140);
camera.position.set(0, 1.0, 3.7);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.95, 0);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.minDistance = 0.45; controls.maxDistance = 6;
controls.minPolarAngle = 0.25; controls.maxPolarAngle = 2.5; controls.rotateSpeed = 0.8;
const hemi = new THREE.HemisphereLight(0xbfdcff, 0x1a1020, 0.75); scene.add(hemi);
const key = new THREE.DirectionalLight(0xfff1e0, 2.2); key.position.set(1.5, 3, 2.5); scene.add(key);
const fill = new THREE.DirectionalLight(0x8fdcff, 0.8); fill.position.set(-2.5, 1.5, 1); scene.add(fill);
const rim = new THREE.DirectionalLight(0x8fdcff, 1.4); rim.position.set(0, 2, -3); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffb070, 0.8); rim2.position.set(2.5, 1, -2); scene.add(rim2);
{
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(143,220,255,0.35)"); gr.addColorStop(0.45, "rgba(90,168,255,0.12)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.002; scene.add(disc); scene.userData.disc = disc;
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.63, 96), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.35 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; scene.add(ring); scene.userData.ring = ring;
}
// v6: «студия» для режима просвечивания — светлый фон и мягкий рассеянный свет (реф. 1, 23–25); окружение (зал) скрывается
let studioOn = false, studioSaved = null;
function setStudio(on) {
  on = !!on; if (studioOn === on) return; studioOn = on;
  document.body.classList.toggle("studio", on);
  if (envGroup) envGroup.visible = !on;
  scene.fog = on ? null : (envGroup?.userData.fog || null);
  renderer.setClearColor(0xf2f1ef, on ? 1 : 0);
  if (on) { studioSaved = { L: [hemi, key, fill, rim, rim2].map(l => ({ l, c: l.color.getHex(), i: l.intensity, g: l.groundColor?.getHex() })), disc: scene.userData.disc.visible, ring: scene.userData.ring.visible, env: scene.environmentIntensity };
    scene.userData.disc.visible = scene.userData.ring.visible = false; hemi.color.set(0xffffff); hemi.groundColor.set(0xd9d2cc); hemi.intensity = 1.05; key.color.set(0xfff6ec); key.intensity = 1.3; fill.color.set(0xffffff); fill.intensity = 0.9; rim.color.set(0xffffff); rim.intensity = 0.8; rim2.color.set(0xfff4ea); rim2.intensity = 0.5; scene.environmentIntensity = 0.8; }
  else if (studioSaved) { studioSaved.L.forEach(({ l, c, i, g }) => { l.color.setHex(c); l.intensity = i; if (g !== undefined) l.groundColor.setHex(g); });
    scene.userData.disc.visible = studioSaved.disc; scene.userData.ring.visible = studioSaved.ring; scene.environmentIntensity = studioSaved.env; studioSaved = null; }
}
const roots = {};
for (const s of ["male", "female"]) { const g = new THREE.Group(); g.scale.setScalar(SPECS[s].height / 100 / MODEL_HEIGHT); g.visible = s === "male"; scene.add(g); roots[s] = g; }

// ---------- общие uniforms ----------
const U = { uTime: { value: 0 }, uBeat: { value: 0 }, uFlow: { value: 0 } };
let lungPill = null, lungCard = null;   // UI лёгких (lungs-state.js)

// ---------- заставка (splash/) ----------
// Монтируем до первой загрузки слоя: заставка сама качает models/muscles-male.glb и делится буфером (см. loadLayer).
let splashReady = () => {};
try { if (/[?&]nosplash/.test(location.search)) throw 0; mountSplash({ ready: new Promise(r => (splashReady = r)), lang }); }
catch (e) { if (e) console.warn("splash", e); document.getElementById("pre-splash")?.remove(); }

// ---------- загрузка слоёв ----------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
const FIG = { female: createFigure({ loader, root: roots.female, sex: "female", time: U.uTime }) };   // v5h: девушка пользователя в основном виде «Кожа» (мужчина — прежний атлас)
const L = { male: {}, female: {} };  // L[sex][layer] = { mesh, parts, colorTex, hiTex, centers, ... }
const loading = {};
const layerOn = { skin: false, muscles: true, vessels: false, organs: false, skeleton: false };
let sex = "male";
const showLoader = (t) => { $("#loader").hidden = !t; if (t) $("#loaderText").textContent = t; };
const pending = new Set();
function updLoader() {
  if (!pending.size) return showLoader(null);
  const parts = [...pending].map(k => { const [s, l] = k.split(":"); const p = loading[k]?.prog; return `${LAYER_INFO[l].short}${p ? " " + Math.round(p * 100) + "%" : ""}`; });
  showLoader(t("loading", { x: parts.join(", ") }));
}
function makeTex(n, fill) {
  const data = new Uint8Array(n * 4); fill(data);
  const t = new THREE.DataTexture(data, n, 1, THREE.RGBAFormat); t.needsUpdate = true; t.magFilter = t.minFilter = THREE.NearestFilter; return t;
}
function patch(mat, st) {
  mat.customProgramCacheKey = () => (st.persona ? (st.xray ? st.xray.cacheKey : "trener-persona") : st.organs ? st.organs.cacheKey : st.muscles ? st.muscles.cacheKey : "trener-base");
  mat.onBeforeCompile = (sh) => {
    if (st.persona) Object.assign(sh.uniforms, st.persona);
    Object.assign(sh.uniforms, U, { uPartColor: { value: st.colorTex }, uPartHi: { value: st.hiTex }, uN: { value: st.parts.length },
      uHeartMin: { value: st.heartMin }, uHeartMax: { value: st.heartMax }, uHeart: { value: st.heartLocal }, uHeartW: st.heartW });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float partId; flat varying float vPart; varying vec3 vWPos; uniform float uBeat, uHeartMin, uHeartMax; uniform vec3 uHeart;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = partId; if (partId >= uHeartMin && partId <= uHeartMax) transformed = uHeart + (transformed - uHeart) * (1.0 + uBeat);")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;" + (st.persona ? PERSONA_VERT : ""));
    if (st.persona) sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + PERSONA_VERT_DECL);
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\n" + (st.persona ? PERSONA_FRAG_DECL : "") + "\nflat varying float vPart; varying vec3 vWPos; uniform sampler2D uPartColor, uPartHi; uniform float uN, uTime, uFlow; uniform vec3 uHeartW;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nvec2 puv = vec2((floor(vPart + 0.5) + 0.5) / uN, 0.5); vec4 pc = texture2D(uPartColor, puv); float hi = texture2D(uPartHi, puv).r; " + (st.persona ? "pc.rgb = personaApply(pc.rgb, floor((pc.a - 0.3) * 10.0 + 0.5));" : "") + "diffuseColor.rgb = mix(pc.rgb, vec3(1.0, 0.78, 0.32), hi * 0.65);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += hi * vec3(1.0, 0.5, 0.08) * (0.45 + 0.2 * sin(uTime * 4.0));
        if (uFlow > 0.5) { float dir = pc.a > 0.75 ? 1.0 : (pc.a < 0.25 ? -1.0 : 0.0);
          if (dir != 0.0) { float d = distance(vWPos, uHeartW); float s = fract(d * 6.0 - dir * uTime * 0.55);
            float band = smoothstep(0.0, 0.12, s) * smoothstep(0.42, 0.12, s);
            totalEmissiveRadiance += band * (dir > 0.0 ? vec3(1.0, 0.3, 0.22) : vec3(0.35, 0.6, 1.0)) * 1.1; } }`);
    if (st.persona) sh.fragmentShader = sh.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + PERSONA_NORMAL);
    if (st.organs) st.organs.extendShader(sh);   // последним: органы (+ лёгкие внутри)
    if (st.muscles) st.muscles.extendShader(sh);   // реализм мышц (на одном материале с органами не встречается)
    if (st.xray) st.xray.extendSkinShader(sh);     // v6: просвечивание кожи (Френель, стиль, половинный разрез) — только кожа
  };
}
// Апоневроз косых мышц в атласе закрывает прямую мышцу живота спереди: убираем его треугольники
// над прямой мышцей, чтобы пресс был виден и нажимался (в узле glTF ось Z — высота).
function trimAbsSheath(geo, parts) {
  const idx = geo.index; if (!idx) return;
  const pos = geo.getAttribute("position"), pid = geo.getAttribute("partId");
  const rect = new Set(), sheet = new Set();
  parts.forEach((p, i) => { if (/^Rectus abdominis/.test(p.n)) rect.add(i); if (/abdominal oblique|Transversus abdominis/.test(p.n)) sheet.add(i); });
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < pos.count; i++) if (rect.has(Math.round(pid.getX(i)))) { const x = pos.getX(i), y = pos.getZ(i); x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  if (!isFinite(x0)) return;
  const pad = (x1 - x0) * 0.04, a = idx.array, keep = [];
  const inside = v => { const x = pos.getX(v), y = pos.getZ(v); return x > x0 + pad && x < x1 - pad && y > y0 && y < y1; };
  for (let t = 0; t < a.length; t += 3) {
    if (sheet.has(Math.round(pid.getX(a[t]))) && inside(a[t]) && inside(a[t + 1]) && inside(a[t + 2])) continue;
    keep.push(a[t], a[t + 1], a[t + 2]);
  }
  geo.setIndex(keep); geo.computeBoundingSphere(); geo.computeBoundingBox();
}
// Кожа в атласе состоит из областей; сглаживаем нормали на их границах, чтобы не было «швов».
// Женская модель — морф мужского атласа: убираем мужские наружные половые органы в урогенитальной
// области (вершины прижимаются к гладкой поверхности между лобком и промежностью).
// В узле glTF: локальная Y — «вперёд», локальная Z — высота (со знаком минус).
function flattenGroin(geo, parts, node) {
  // Женская модель — адаптация мужского атласа: мужские наружные половые органы входят в «урогенитальную
  // область» кожи. Прижимаем эти вершины к гладкой поверхности лобка/промежности (её закрывает купальник).
  const pos = geo.getAttribute("position"), pid = geo.getAttribute("partId"), nor = geo.getAttribute("normal");
  const ids = new Set(parts.map((p, i) => /^Urogenital region/.test(p.n) ? i : -1).filter(i => i >= 0));
  if (!ids.size) return;
  node.updateMatrix(); const M = node.matrix, Mi = M.clone().invert(), v = new THREE.Vector3(), moved = [], region = [];
  for (let i = 0; i < pos.count; i++) {
    if (!ids.has(Math.round(pid.getX(i)))) continue;
    region.push(i);
    v.fromBufferAttribute(pos, i).applyMatrix4(M);
    const y0 = v.y, z0 = v.z;
    v.y = Math.max(v.y, 0.742);
    const t = THREE.MathUtils.smoothstep(v.y, 0.742, 0.845), xr = Math.min(1, Math.abs(v.x) / 0.038);
    const target = -0.005 + 0.083 * Math.pow(t, 0.7) - 0.012 * xr * xr;
    v.z = Math.min(v.z, target); v.x *= 1 - 0.25 * (1 - t);
    if (v.y !== y0 || v.z !== z0) { v.applyMatrix4(Mi); pos.setXYZ(i, v.x, v.y, v.z); moved.push(i); }
  }
  // мембрана: лапласово сглаживание внутренних вершин области (граница со смежными областями закреплена)
  const key = i => pos.getX(i).toFixed(4) + "," + pos.getY(i).toFixed(4) + "," + pos.getZ(i).toFixed(4);
  const other = new Set(); for (let i = 0; i < pos.count; i++) if (!ids.has(Math.round(pid.getX(i)))) other.add(key(i));
  const mov = new Set(region.filter(i => !other.has(key(i)))), idx = geo.index.array, nb = new Map();
  for (let f = 0; f < idx.length; f += 3) for (let k = 0; k < 3; k++) { const a = idx[f + k]; if (!mov.has(a)) continue; if (!nb.has(a)) nb.set(a, new Set()); nb.get(a).add(idx[f + (k + 1) % 3]); nb.get(a).add(idx[f + (k + 2) % 3]); }
  // объединяем дубликаты вершин по позиции (швы внутри области)
  const groups = new Map(); for (const i of mov) { const k = key(i); if (!groups.has(k)) groups.set(k, []); groups.get(k).push(i); }
  const reps = [...groups.values()], P = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { P[i * 3] = pos.getX(i); P[i * 3 + 1] = pos.getY(i); P[i * 3 + 2] = pos.getZ(i); }
  for (let it = 0; it < 80; it++) for (const g of reps) {
    let sx = 0, sy = 0, sz = 0, n = 0;
    for (const i of g) for (const j of nb.get(i) || []) { sx += P[j * 3]; sy += P[j * 3 + 1]; sz += P[j * 3 + 2]; n++; }
    if (!n) continue; for (const i of g) { P[i * 3] = sx / n; P[i * 3 + 1] = sy / n; P[i * 3 + 2] = sz / n; }
  }
  for (const i of mov) pos.setXYZ(i, P[i * 3], P[i * 3 + 1], P[i * 3 + 2]);
  moved.length = 0; moved.push(...region);
  pos.needsUpdate = true;
  const tmp = new THREE.BufferGeometry(); tmp.setAttribute("position", pos); tmp.setIndex(geo.index); tmp.computeVertexNormals();
  const tn = tmp.getAttribute("normal"); for (const i of moved) nor.setXYZ(i, tn.getX(i), tn.getY(i), tn.getZ(i)); nor.needsUpdate = true; tmp.dispose();
}
function smoothSeams(geo, parts) {
  const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal"), pid = geo.getAttribute("partId");
  if (!nor) return;
  const skin = parts.map(p => p.g === "skin"), buckets = new Map(), keys = new Array(pos.count);
  const N = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { const v = new THREE.Vector3(nor.getX(i), nor.getY(i), nor.getZ(i)).normalize(); N[i * 3] = v.x; N[i * 3 + 1] = v.y; N[i * 3 + 2] = v.z; }
  for (let i = 0; i < pos.count; i++) {
    if (!skin[Math.round(pid.getX(i))]) continue;
    const k = Math.round(pos.getX(i) * 400) + "," + Math.round(pos.getY(i) * 400) + "," + Math.round(pos.getZ(i) * 400);
    keys[i] = k; let b = buckets.get(k); if (!b) buckets.set(k, b = []); b.push(i);
  }
  const out = N.slice();
  for (let i = 0; i < pos.count; i++) {
    const b = keys[i] && buckets.get(keys[i]); if (!b || b.length < 2) continue;
    let x = 0, y = 0, z = 0;
    for (const j of b) { const d = N[i * 3] * N[j * 3] + N[i * 3 + 1] * N[j * 3 + 1] + N[i * 3 + 2] * N[j * 3 + 2]; if (d > 0.5) { x += N[j * 3]; y += N[j * 3 + 1]; z += N[j * 3 + 2]; } }
    const l = Math.hypot(x, y, z) || 1; out[i * 3] = x / l; out[i * 3 + 1] = y / l; out[i * 3 + 2] = z / l;
  }
  geo.setAttribute("normal", new THREE.BufferAttribute(out, 3));
}
function loadLayer(s, layer) {
  const k = `${s}:${layer}`;
  if (L[s][layer]) return Promise.resolve(L[s][layer]);
  if (loading[k]) return loading[k].p;
  const st = { prog: 0 };
  loading[k] = st; pending.add(k); updLoader();
  document.querySelector(`.lchip[data-l=${layer}]`)?.classList.add("busy");
  st.p = Promise.all([
    fetch(`models/${layer}-${s}.json`).then(r => r.json()),
    new Promise((res, rej) => {
      const url = `models/${layer}-${s}.glb`, sp = window.__bodySplash && window.__bodySplash.model;
      const net = () => loader.load(url, res, (e) => { if (e.total) { st.prog = e.loaded / e.total; SIZES[k] = e.total; updLoader(); } }, rej);
      if (sp && sp.url === url) sp.buf.then(b => { SIZES[k] = b.byteLength; loader.parse(b.slice(0), "models/", res, rej); }, net); else net();
    }),
  ]).then(([parts, gltf]) => {
    let mesh; gltf.scene.traverse(o => { if (o.isMesh) mesh = o; });
    const geo = mesh.geometry;
    geo.setAttribute("partId", geo.getAttribute("_partid")); geo.deleteAttribute("_partid");
    if (layer === "muscles") trimAbsSheath(geo, parts);
    // кожа теперь собрана офлайн в одну поверхность (skinfuse), паховая область сглажена там же
    if (layer === "skin") smoothSeams(geo, parts);
    const n = parts.length;
    const colorTex = makeTex(n, d => parts.forEach((p, i) => {
      const c = new THREE.Color(layer === "skin" ? personaColor(s, p, colorOf(layer, p)) : colorOf(layer, p)); d[i * 4] = c.r * 255; d[i * 4 + 1] = c.g * 255; d[i * 4 + 2] = c.b * 255;
      d[i * 4 + 3] = layer === "skin" ? Math.round((0.3 + skinZone(p) * 0.1) * 255) : p.g === "arteries" ? 255 : p.g === "veins" ? 0 : 128;
    }));
    const hiTex = makeTex(n, () => {});
    // центры частей (локальные координаты) и сердце
    const pos = geo.getAttribute("position"), pid = geo.getAttribute("partId");
    const sum = new Float64Array(n * 3), cnt = new Uint32Array(n);
    for (let i = 0; i < pos.count; i++) { const id = Math.round(pid.getX(i)); sum[id * 3] += pos.getX(i); sum[id * 3 + 1] += pos.getY(i); sum[id * 3 + 2] += pos.getZ(i); cnt[id]++; }
    const centers = parts.map((_, i) => new THREE.Vector3(sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]).divideScalar(Math.max(cnt[i], 1)));
    const heartIds = parts.map((p, i) => (p.g === "heart" || p.g === "o_heart") ? i : -1).filter(i => i >= 0);
    const st2 = { parts, colorTex, hiTex, centers, layer, heartMin: heartIds.length ? Math.min(...heartIds) : -1, heartMax: heartIds.length ? Math.max(...heartIds) : -2,
      heartLocal: new THREE.Vector3(), heartW: { value: new THREE.Vector3(0.02, 1.3, 0.03) } };
    if (heartIds.length) { heartIds.forEach(i => st2.heartLocal.add(centers[i])); st2.heartLocal.divideScalar(heartIds.length); }
    const mat = layer === "skin"
      ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.52, clearcoat: 0.05, clearcoatRoughness: 0.55, sheen: 0.45, sheenRoughness: 0.5, sheenColor: 0xd0806a, specularIntensity: 0.32, side: THREE.DoubleSide })
      : layer === "organs" ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.4, clearcoat: 0.3, clearcoatRoughness: 0.3, specularIntensity: 0.45 })
      : layer === "skeleton" ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.68, clearcoat: 0.06, clearcoatRoughness: 0.6, sheen: 0.25, sheenRoughness: 0.8, sheenColor: 0xfff4dc, specularIntensity: 0.35 })   // v6: кость — матовая слоновая кость (реф. 25)
      : new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: 0.45, clearcoat: 0.35, clearcoatRoughness: 0.4,
      sheen: layer === "muscles" ? 0.35 : 0, sheenColor: 0xff9a9a });
    if (layer === "skin") {
      mesh.updateMatrix();
      st2.persona = personaUniforms(s, null); st2.persona.uNode.value.copy(mesh.matrix); st2.xray = xr;
      const P = PERSONA[s];
      if (P.tattoos && SHOW_TATTOOS) new THREE.TextureLoader().load(P.tattoos, tx => { tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; st2.persona.uTat.value = tx; st2.persona.uTatOn.value = 1; });
      const extras = new THREE.Group(); extras.add(makeEyes(P.iris));
      if (P.ponytail) extras.add(makeHairExtras(P.hair, P.headband));
      st2.eyeGroup = extras;
      // вставка-«ластовица» отключена: выглядела как шар; складки в паху сглаживает шейдер (PERSONA_NORMAL)
      gltf.scene.add(extras); st2.extras = [];
      extras.traverse(o => { if (o.isMesh) st2.extras.push(o.material); });
    }
    // мышцы: волокна, сухожилия, AO, оранжевая подсветка (bake грузится параллельно, ~275 КБ gzip)
    if (layer === "muscles") { st2.muscles = createMuscles({ timeUniform: U.uTime }); st2.muscles.attach(mesh, parts, { sex: s, hiTex, centers }); }   // v2: muscles2 (оранжево-красные, кремовые фасции, контур выделения, жир груди у женщины)
    if (layer === "organs") st2.organs = createOrgans({ baseUrl: "assets/organs/", lungs: createLungs({ baseUrl: "assets/lungs/" }) }).attach(mesh, parts, { root: gltf.scene });
    if (layer === "vessels") { st2.organs = createOrgans({ baseUrl: "assets/organs/", vessels: true }).attach(mesh, parts, { root: gltf.scene }); xr.attachNerves(s, mesh, parts); }
    patch(mat, st2);
    mesh.material = mat; mesh.userData.layer = layer; mesh.frustumCulled = false;
    st2.mesh = mesh; st2.mat = mat;
    const holder = new THREE.Group(); holder.add(gltf.scene); roots[s].add(holder); st2.holder = holder;
    L[s][layer] = st2; pending.delete(k); updLoader();
    // крючок для внешних модулей (например, lungs-state.js): можно поменять LUNG_LOOK или материал лёгких
    if (layer === "organs") window.dispatchEvent(new CustomEvent("trener:organs-loaded", { detail: { sex: s, mesh, material: mat, parts, organs: st2.organs } }));
    document.querySelector(`.lchip[data-l=${layer}]`)?.classList.remove("busy");
    applyLayers(); applyHighlight();
    return st2;
  }).catch(e => { pending.delete(k); delete loading[k]; updLoader(); console.warn("load failed", k, e); showLoader(t("load.fail", { x: LN(layer) })); setTimeout(() => showLoader(null), 3000); });
  return st.p;
}
function applyLayers() {
  for (const s of ["male", "female"]) for (const l of LAYER_ORDER) { const st = L[s][l]; if (st) st.holder.visible = layerOn[l]; }
  const organsOnly = layerOn.organs && !layerOn.skeleton;   // изолированные органы: без черепа и глаз сверху
  for (const s of ["male", "female"]) {
    const org = L[s].organs, sk = L[s].skin;
    org?.organs?.setHideEyes?.(organsOnly);
    if (sk?.eyeGroup) sk.eyeGroup.visible = !organsOnly;
  }
  const inner = layerOn.muscles || layerOn.skeleton || layerOn.organs || layerOn.vessels;
  xr.state.on = xray;
  for (const s of ["male", "female"]) xr.applySkin(L[s].skin, inner && layerOn.skin);   // v6: кожа-«призрак» по Френелю вместо плоской opacity 0.3
  // v5h: только кожа (без внутренних слоёв) → фигура пользователя (figures.js) вместо атласной кожи;
  // атласная кожа остаётся для просвечивания и внутренних слоёв, её области перенесены на фигуру (нажатия + подсветка)
  for (const s in FIG) {
    const f = FIG[s], want = s === sex && layerOn.skin && !inner;
    if (want && !f.ready()) f.ensure().then(() => applyLayers(), () => {});
    const on = want && f.ready() && !!L[s].skin;
    if (on) f.bindAtlas(L[s].skin);
    f.holder.visible = on;
    if (on) L[s].skin.holder.visible = false;
  }
  xr.syncNerves(); setStudio(xr.studioWanted() && layerOn.skin && inner);
  document.querySelectorAll(".lchip[data-l]").forEach(c => c.classList.toggle("on", layerOn[c.dataset.l]));
  document.querySelectorAll(".sw[data-l]").forEach(c => c.classList.toggle("on", layerOn[c.dataset.l]));
  U.uFlow.value = layerOn.vessels ? 1 : 0;
  lungPill?.show(layerOn.organs);
  const xb = $("#xrayBtn"); if (xb) { xb.classList.toggle("on", xray); xb.setAttribute("aria-pressed", String(xray)); }
  $("#flowcap").hidden = !layerOn.vessels || flowcapClosed;
  for (const l of LAYER_ORDER) if (layerOn[l]) loadLayer(sex, l);
}
let flowcapClosed = false;
$("#flowcap").onclick = () => { flowcapClosed = true; $("#flowcap").hidden = true; };
// Кожа по умолчанию непрозрачная («живой человек»): включение кожи прячет внутренние слои и запоминает их,
// выключение — возвращает. Режим «Просвечивание» (xray) — по желанию, кожа полупрозрачная поверх слоёв.
const INNER = ["muscles", "vessels", "organs", "skeleton"], XRAY_KEY = "trener-xray";
let xray = (() => { try { return localStorage.getItem(XRAY_KEY) === "1"; } catch { return false; } })(), innerSaved = null;
function setLayer(l, on) {
  if (layerOn[l] !== on) sfx(on ? "on" : "off", 0.8);
  if (!xray) {
    if (l === "skin" && on) { innerSaved = INNER.filter(k => layerOn[k]); INNER.forEach(k => { layerOn[k] = false; }); }
    else if (l === "skin" && !on) { if (!INNER.some(k => layerOn[k])) (innerSaved && innerSaved.length ? innerSaved : ["muscles"]).forEach(k => { layerOn[k] = true; }); innerSaved = null; }
    else if (on && layerOn.skin) { layerOn.skin = false; innerSaved = null; }
    if (l === "organs" && on && layerOn.skeleton) layerOn.skeleton = false;
  }
  layerOn[l] = on; applyLayers(); hideHint();
}
const xr = createXray((() => { try { return JSON.parse(localStorage.getItem(XRAY_KEY + "-style") || "{}"); } catch { return {}; } })());
/** setXray(true|false) — как раньше; setXray({ on, style: 'porcelain'|'natural', half: 'none'|'left'|'right', layers: [...], studio, nerves }) — v6 */
function setXray(arg) {
  const o = arg && typeof arg === "object" ? arg : { on: !!arg };
  xray = o.on !== undefined ? !!o.on : true; try { localStorage.setItem(XRAY_KEY, xray ? "1" : "0"); } catch {}
  if (o.style || o.half) { xr.setStyle(o.style || xr.state.style, o.half || xr.state.half); try { localStorage.setItem(XRAY_KEY + "-style", JSON.stringify({ style: xr.state.style, half: xr.state.half })); } catch {} }
  if (o.studio !== undefined) xr.state.studio = o.studio;
  if (o.nerves !== undefined) xr.state.nerves = !!o.nerves;
  if (xray && typeof arg === "object") {   // объектная форма: сразу показываем кожу-призрак и нужные внутренние слои (по умолчанию как на реф. 1)
    const want = o.layers || xr.state.layers; layerOn.skin = true; INNER.forEach(k => { layerOn[k] = want.includes(k); }); innerSaved = null;
  }
  if (!xray && layerOn.skin && INNER.some(k => layerOn[k])) { innerSaved = INNER.filter(k => layerOn[k]); INNER.forEach(k => { layerOn[k] = false; }); }
  if (xray && layerOn.skin && !INNER.some(k => layerOn[k])) (innerSaved && innerSaved.length ? innerSaved : (typeof arg === "object" ? xr.state.layers : ["muscles"])).forEach(k => { layerOn[k] = true; });
  applyLayers();
  const xb = $("#xrayBtn"); if (xb) { xb.classList.toggle("on", xray); xb.setAttribute("aria-pressed", String(xray)); }
}

$("#xrayBtn").onclick = () => { setXray({ on: !xray, style: "porcelain", half: "none" }); sfx(xray ? "on" : "off", 0.7); };

// ---------- выделение ----------
let sel = null; // { layer, id, group, muscle }
function applyHighlight() {
  for (const s of ["male", "female"]) for (const l of LAYER_ORDER) {
    const st = L[s][l]; if (!st) continue;
    const d = st.hiTex.image.data; d.fill(0);
    if (sel && sel.ex && l === "muscles" && st.muscles) {
      setMuscleHighlight(st.muscles, { primary: sel.ex.pm, secondary: sel.ex.sm });   // pm — оранжевый, sm — светлее (янтарный)
    } else if (sel && sel.ex && l === "muscles") {
      st.parts.forEach((p, i) => { d[i * 4] = sel.ex.pm.has(p.g) ? 255 : sel.ex.sm.has(p.g) ? 95 : 0; });
    } else if (sel && sel.layer === l) {
      st.parts.forEach((p, i) => { if (sel.muscle ? p.g === sel.group : (sel.groupAll ? p.g === sel.group : (p.n === sel.name))) d[i * 4] = 255; });
    }
    st.hiTex.needsUpdate = true;
  }
}

// ---------- камера ----------
let camAnim = null;
function azimuth() { const v = camera.position.clone().sub(controls.target); return Math.atan2(v.x, v.z); }
function facingBack() { return Math.abs(azimuth()) > Math.PI / 2; }
function animateCam({ az, target, dist }) {
  const v = camera.position.clone().sub(controls.target);
  const r0 = v.length(), a0 = azimuth(), el = Math.asin(v.y / r0);
  let d = az === undefined ? 0 : Math.atan2(Math.sin(az - a0), Math.cos(az - a0));
  camAnim = { a0, d, r0, r1: dist ?? r0, el, t0: performance.now(), dur: 650, tg0: controls.target.clone(), tg1: target ? target.clone() : controls.target.clone() };
}
function rotateTo(az) { animateCam({ az }); }
let viewOffset = 0, viewOffsetTarget = 0;
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h; camera.fov = w / h < 0.6 ? 36 : 30;
  camera.setViewOffset(w, h, 0, viewOffset, w, h);
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();
function worldCenter(st, id) { return st.centers[id].clone().applyMatrix4(st.mesh.matrixWorld); }
function focusOn(st, ids) {
  const c = new THREE.Vector3(); ids.forEach(i => c.add(worldCenter(st, i))); c.divideScalar(ids.length);
  // повернуть к стороне, где структура видна
  const sideBack = c.z < -0.02 && Math.abs(c.x) < 0.25;
  const target = new THREE.Vector3(0, THREE.MathUtils.clamp(c.y, 0.25, 1.6), 0);
  animateCam({ target, az: sideBack !== facingBack() && Math.abs(c.z) > 0.04 ? (c.z < 0 ? Math.PI : 0) : undefined });
}

// ---------- тап ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const inner = layerOn.muscles || layerOn.skeleton || layerOn.organs || layerOn.vessels;
  const fig = FIG[sex];
  if (fig && fig.holder.visible && fig.pickMeshes().length) {   // v5h: фигура пользователя — область берём из перенесённого partId
    const h = ray.intersectObjects(fig.pickMeshes(), false)[0];
    const id = h ? Math.round(h.object.geometry.getAttribute("partId").getX(h.face.a)) : -1;
    return id >= 0 ? { st: L[sex].skin, id, hit: h } : null;
  }
  const meshes = [];
  for (const l of LAYER_ORDER) { const st = L[sex][l]; if (st && layerOn[l] && (l !== "skin" || !inner)) meshes.push(st.mesh); }
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  const st = L[sex][hit.object.userData.layer];
  const id = Math.round(st.mesh.geometry.getAttribute("partId").getX(hit.face.a));
  return { st, id, hit };
}
let down = null;
canvas.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; hideHint(); });
canvas.addEventListener("pointerup", e => {
  if (!down) return;
  if (Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8 && performance.now() - down.t < 1000) {
    const h = pickAt(e.clientX, e.clientY);
    if (h) selectPart(h.st, h.id); else closeSheet();
  }
  down = null;
});

// ---------- UI: карточки ----------
function hideHint() { $("#hint").classList.add("off"); }
setTimeout(hideHint, 6000);
function openSheet() {
  sfx($("#sheet").classList.contains("open") ? "card" : "open", 0.8);
  $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false");
  document.body.classList.add("sheet-open"); $("#sheetBody").scrollTop = 0;
  viewOffsetTarget = sheetShift($("#sheet").offsetHeight);
  document.documentElement.style.setProperty("--sheet-h", $("#sheet").offsetHeight + "px");
}
function closeSheet() {
  if ($("#sheet").classList.contains("open")) sfx("close", 0.8);
  sel = null; applyHighlight();
  $("#sheet").classList.remove("open"); $("#sheet").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sheet-open"); viewOffsetTarget = 0;
  document.documentElement.style.setProperty("--sheet-h", "0px");
  if (mode === "atlas") setTab("atlas");
  if (fbActive()) { fb.setInset(0); fb.select(null); }
}
$("#sheetClose").onclick = closeSheet;
// выключатель звука (помнится)
function renderMute() { const m = isMuted(); $("#muteBtn").classList.toggle("off", m); $("#muteBtn").setAttribute("aria-pressed", String(!m)); const k = m ? "btn.soundOff" : "btn.soundOn"; $("#muteBtn").title = t(k); $("#muteBtn").setAttribute("aria-label", t(k)); }
$("#muteBtn").onclick = () => { setMuted(!isMuted()); renderMute(); sfx("on", 0.7); };
function renderMusic() { const b = $("#musicBtn"); b.hidden = !hasMusic(); const on = isMusicOn(); b.classList.toggle("off", !on); b.setAttribute("aria-pressed", String(on)); const k = on ? "btn.musicOn" : "btn.musicOff"; b.title = t(k); b.setAttribute("aria-label", t(k)); }
$("#musicBtn").onclick = () => { setMusicOn(!isMusicOn()); renderMusic(); };
probeMusic().then(renderMusic);
// ---------- шторка: перетаскивание за ручку, высота без «шагов», запоминается ----------
const SHEET_KEY = "trener-sheet-h";
function sheetShift(h) { return Math.min(h, window.innerHeight * 0.62) * 0.5; }
const sheetMin = () => 90, sheetMax = () => Math.round(window.innerHeight * 0.9 - (parseFloat(getComputedStyle($("#sheet")).bottom) || 0));
function setSheetH(h, save) {
  h = Math.round(Math.min(sheetMax(), Math.max(sheetMin(), h)));
  $("#sheet").style.height = h + "px";
  if ($("#sheet").classList.contains("open")) document.documentElement.style.setProperty("--sheet-h", h + "px");
  if ($("#sheet").classList.contains("open")) { viewOffsetTarget = sheetShift(h); if (fbActive()) fb.setInset(h); }
  if (save) try { localStorage.setItem(SHEET_KEY, String(h)); } catch (e) {}
  return h;
}
{ const v = parseFloat(localStorage.getItem(SHEET_KEY)); if (v > 0) setSheetH(v); }
(() => {
  const grab = $("#sheetGrab"), sh = $("#sheet"); let drag = null;
  const start = (y, id) => { drag = { y, h: sh.getBoundingClientRect().height, id }; sh.classList.add("dragging"); };
  const move = y => { if (drag) { const h = setSheetH(drag.h + (drag.y - y)); viewOffset = viewOffsetTarget; resize(); drag.cur = h; } };
  const end = () => { if (!drag) return; setSheetH(sh.getBoundingClientRect().height, true); drag = null; sh.classList.remove("dragging"); };
  grab.addEventListener("pointerdown", e => { e.preventDefault(); e.stopPropagation(); start(e.clientY, e.pointerId); try { grab.setPointerCapture(e.pointerId); } catch (_) {} });
  grab.addEventListener("pointermove", e => { if (drag && e.pointerId === drag.id) { e.preventDefault(); e.stopPropagation(); move(e.clientY); } });
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) grab.addEventListener(t, e => { e.stopPropagation(); end(); });
  // запасной путь для старых WebKit без pointer events
  grab.addEventListener("touchstart", e => { if (!window.PointerEvent) { start(e.touches[0].clientY, "t"); } e.stopPropagation(); }, { passive: true });
  grab.addEventListener("touchmove", e => { e.preventDefault(); e.stopPropagation(); if (!window.PointerEvent) move(e.touches[0].clientY); }, { passive: false });
  grab.addEventListener("touchend", e => { e.stopPropagation(); if (!window.PointerEvent) end(); });
  window.addEventListener("resize", () => { const v = parseFloat(sh.style.height); if (v) setSheetH(v); });
})();
const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const sec = (t, body, open = false) => `<details class="sec" ${open ? "open" : ""}><summary>${esc(t)}</summary>${body}</details>`;
// дисклеймер и служебные примечания вынесены в ⓘ (по просьбе владельца) — в панелях их нет
const DISCLAIMER = () => "";

function selectPart(st, id) {
  const p = st.parts[id];
  const mg = p.g.startsWith("m_") ? p.g.slice(2) : null;
  const muscle = mg && BY_ID[mg] ? BY_ID[mg] : null;
  if (muscle) setFocus(muscle.id);
  if (mode !== "atlas") {
    if (!muscle) return;
    curEx = null; showFocus(false);
    focusOn(st, st.parts.map((q, i) => q.g === p.g ? i : -1).filter(i => i >= 0));
    renderModeSheet(); openSheet(); return;
  }
  sel = { layer: st.layer, id, group: p.g, name: p.n, muscle: !!muscle };
  applyHighlight();
  const ids = st.parts.map((q, i) => (muscle ? q.g === p.g : q.n === p.n) ? i : -1).filter(i => i >= 0);
  focusOn(st, ids);
  if (muscle) renderMuscle(muscle, p);
  else renderStructure(st.layer, p);
  openSheet();
}
function selectMuscleGroup(id) {
  const m = BY_ID[id]; if (!m) return;
  setFocus(id);
  if (mode !== "atlas") { curEx = null; renderModeSheet(); openSheet(); loadLayer(sex, "muscles").then(() => showFocus(true)); return; }
  if (!layerOn.muscles) setLayer("muscles", true);
  loadLayer(sex, "muscles").then(st => {
    if (!st) return;
    sel = { layer: "muscles", group: "m_" + id, muscle: true }; applyHighlight();
    const ids = st.parts.map((q, i) => q.g === "m_" + id ? i : -1).filter(i => i >= 0);
    if (ids.length) focusOn(st, ids);
    const wantBack = m.side === "back"; if (wantBack !== facingBack()) rotateTo(wantBack ? Math.PI : 0);
  });
  renderMuscle(m, null); openSheet();
}
function selectGroup(g) {
  // группы мышц тренажёра (m_traps …) — это мышцы с полной карточкой и упражнениями, а не «сырой» ключ
  if (g?.startsWith("m_") && BY_ID[g.slice(2)]) return selectMuscleGroup(g.slice(2));
  const layer = LAYER_OF_GROUP(g);
  if (!layerOn[layer]) setLayer(layer, true);
  if (layer !== "skin" && layerOn.skin) setLayer("skin", false);
  if (layer === "organs" || layer === "vessels" || layer === "skeleton") { if (layerOn.muscles) setLayer("muscles", false); }
  if (layer === "organs" && !xray && layerOn.skeleton) setLayer("skeleton", false);
  loadLayer(sex, layer).then(st => {
    if (!st) return;
    sel = { layer, group: g, groupAll: true }; applyHighlight();
    const ids = st.parts.map((q, i) => q.g === g ? i : -1).filter(i => i >= 0);
    if (ids.length) focusOn(st, ids);
  });
  renderStructure(layer, { g, n: "", s: "" }); openSheet();
}

let curMuscle = null, curPart = null, sheetKind = null, curStruct = null;
// карточка упражнения (одна и та же в панели мышцы и в «Тренировках»)
const mlist = ids => ids.map(id => BY_ID[id] ? MN(BY_ID[id]) : id).join(", ");
function exCard(e) {
  return `<div class="ex" data-ex="${e.id}">
    <button class="ex-h">
      <div class="ex-n"><span>${esc(tc(`ex.${e.id}.name`, e.name))}</span><span class="ar">›</span></div>
      <div class="tags"><span class="tag">${esc(nm("eq", e.eq))}</span><span class="tag l${e.lvl}">${esc(nm("lvl", e.lvl))}</span><span class="tag sets">${esc(e.sets)}</span></div>
    </button>
    <div class="ex-b">
      <div class="ex-demo" data-demo="${e.id}" aria-label="${esc(t("ex.demoT"))}"><div class="demo-ph"><span class="play">▶</span><span>${esc(t("ex.demo"))}</span></div></div>
      <div class="exm"><b>${esc(t("ex.pm"))}:</b> ${esc(mlist(e.pm))}${e.sm.length ? `<br><b>${esc(t("ex.sm"))}:</b> ${esc(mlist(e.sm))}` : ""}</div>
      <h4>${esc(t("ex.tech"))}</h4><ol>${tc(`ex.${e.id}.steps`, e.steps).map(s => `<li>${esc(s)}</li>`).join("")}</ol>
      <h4>${esc(t("ex.mist"))}</h4>${ul(tc(`ex.${e.id}.mistakes`, e.mistakes))}
      ${exExtra(e, sex)}
      <div class="exloc">${e.loc.map(l => `<span class="tag">${esc(t("loc." + l))}</span>`).join("")}</div>
      ${mode === "atlas" ? `<button class="crumb btn exshow" data-m="${e.pm[0]}">${esc(t("ex.show"))}</button>` : ""}
    </div>
  </div>`;
}
function bindEx(root) {
  root.querySelectorAll(".ex-h").forEach(b => b.onclick = () => {
    const card = b.parentElement, open = !card.classList.contains("open");
    root.querySelectorAll(".ex.open").forEach(x => x !== card && x.classList.remove("open"));
    card.classList.toggle("open", open); sfx(open ? "card" : "off", 0.5);
    if (open) { curEx = card.dataset.ex; highlightExercise(EX_BY_ID[curEx]); playExerciseDemo(curEx); }
    else { curEx = null; if (mode === "atlas") { if (curMuscle) { sel = { layer: "muscles", group: "m_" + curMuscle.id, muscle: true }; applyHighlight(); } } else showFocus(false); }
  });
  root.querySelectorAll(".exshow").forEach(b => b.onclick = () => selectMuscleGroup(b.dataset.m));
  root.querySelectorAll(".ex [data-libex]").forEach(b => b.onclick = () => { // вариант упражнения → его карточка
    const id = b.dataset.libex; if (!EX_BY_ID[id]) return; sfx("card", 0.6);
    if (mode === "train") { curEx = id; renderExDetail(EX_BY_ID[id]); return; }
    const c = root.querySelector(`.ex[data-ex="${id}"]`); if (c && !c.classList.contains("open")) c.querySelector(".ex-h").click(); c?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  });
}

// ---------- Тренировки ----------
let trainOpenGroup = null;
const trainEl = $("#train");
function renderTrain() {
  const body = $("#trainBody");
  body.innerHTML = `<div class="chips locseg">${LOCS.map(k => `<button class="chip ${loc === k ? "on" : ""}" data-f="${k}">${esc(t("loc." + k))}</button>`).join("")}</div>
` +
    MUSCLES.map(m => { const ex = m.ex.filter(e => e.loc.includes(loc)); return `
      <div class="tg ${trainOpenGroup === m.id ? "open" : ""}" data-m="${m.id}">
        <button class="li tg-h"><span>${esc(MN(m))}<small>${esc(nm("zone", m.zone))}</small></span><span class="cnt">${esc(t("l.ex", { n: ex.length }))} ›</span></button>
        <div class="tg-b">${ex.map(exCard).join("")}</div>
      </div>`; }).join("") + DISCLAIMER();
  body.querySelectorAll(".locseg .chip").forEach(b => b.onclick = () => { setLoc(b.dataset.f); renderTrain(); });
  body.querySelectorAll(".tg-h").forEach(b => b.onclick = () => { const g = b.parentElement; g.classList.toggle("open"); trainOpenGroup = g.classList.contains("open") ? g.dataset.m : null; });
  bindEx(body);
}
function openTrain() { quietly(() => setMode("train")); }
function closeTrain() { setMode("atlas"); }

// ---------- Питание: водяной манекен с фруктами и овощами (fruitbody/, грузится лениво) ----------
const FB_VIEW_KEY = "trener-food-view";
let foodView = (() => { try { return localStorage.getItem(FB_VIEW_KEY) === "muscle" ? "muscle" : "body"; } catch { return "body"; } })();
let fb = null, fbLoading = null;
const fbActive = () => !!(fb && fb.active);
function fbMount() {
  if (fb) return Promise.resolve(fb);
  return fbLoading || (fbLoading = import("./fruitbody/fruitbody.js").then(m => {
    fb = m.mountFruitBody({ sex: () => sex, lang: () => lang, sfx,
      sheet: { open(html) { sheetKind = "fruit"; $("#sheetBody").innerHTML = html; openSheet(); fb.setInset($("#sheet").offsetHeight); }, body: () => $("#sheetBody"), close: closeSheet, isOpen: () => $("#sheet").classList.contains("open") },
      goAtlas(g) { setMode("atlas"); setTimeout(() => selectGroup(g), 60); }, setView: v => setFoodView(v) });
    return fb;
  }).catch(e => { console.warn("fruitbody", e); fbLoading = null; }));
}
function setFoodView(v) {
  foodView = v === "muscle" ? "muscle" : "body"; try { localStorage.setItem(FB_VIEW_KEY, foodView); } catch {}
  if (mode === "food") setMode("food");
}

// ---------- режимы: Атлас · Тренировки · Питание (общий выбор мышцы) ----------
let mode = "atlas", curEx = null, atlasLayers = null;
const FOCUS_KEY = "trener-focus";
let focus = (() => { try { const v = localStorage.getItem(FOCUS_KEY); return BY_ID[v] ? v : null; } catch { return null; } })();
const EX_BY_ID = Object.fromEntries(MUSCLES.flatMap(m => m.ex.map(e => [e.id, e])));
let curProg = null;
// Полная библиотека (917 упражнений, 44 программы): грузится после старта, до этого — стартовый набор data1/2/3.js
loadLibrary().then(() => {
  mergeLibrary(MUSCLES, EX_BY_ID);
  if (mode === "train") renderTrainSheet();
  if ($("#train").classList.contains("open")) renderTrain();
}).catch(err => console.warn("library", err));
document.addEventListener("trener:demos", () => { if (curEx) playExerciseDemo(curEx); const b = $("#sheetBody"); if (b) tilePreviews(b, sex); });
function setFocus(id) { focus = BY_ID[id] ? id : null; try { localStorage.setItem(FOCUS_KEY, focus || ""); } catch {} }
function setMode(k) {
  if (!["atlas", "train", "food"].includes(k)) k = "atlas";
  closeList(); $("#train").classList.remove("open"); $("#train").setAttribute("aria-hidden", "true");
  const prev = mode; mode = k; document.body.dataset.mode = k; setTab(k); curEx = null;
  const fbOn = k === "food" && foodView === "body"; document.body.classList.toggle("fb-on", fbOn);
  if (!fbOn && fb) fb.hide();
  if (k === "atlas") {
    if (atlasLayers) { Object.assign(layerOn, atlasLayers); atlasLayers = null; applyLayers(); }
    if (prev !== "atlas") closeSheet();
    return;
  }
  // мышечный вид: только мышцы, без кнопок слоёв
  if (!atlasLayers) atlasLayers = { ...layerOn };
  for (const l of LAYER_ORDER) layerOn[l] = l === "muscles";
  applyLayers();
  if (fbOn) { closeSheet(); fbMount().then(f => { if (f && mode === "food" && foodView === "body") f.show(); }); return; } // водяной манекен: без шторки, пока не нажали на продукт
  renderModeSheet(); openSheet();
  loadLayer(sex, "muscles").then(() => showFocus(prev === "atlas" || prev !== k));
}
function showFocus(move) {
  const st = L[sex].muscles;
  if (!focus) { sel = null; applyHighlight(); return; }
  sel = { layer: "muscles", group: "m_" + focus, muscle: true }; applyHighlight();
  if (!move || !st) return;
  const ids = st.parts.map((q, i) => q.g === "m_" + focus ? i : -1).filter(i => i >= 0);
  if (ids.length) focusOn(st, ids);
  const wantBack = BY_ID[focus].side === "back"; if (wantBack !== facingBack()) rotateTo(wantBack ? Math.PI : 0);
}
function highlightExercise(e) {
  if (!e) return;
  sel = { layer: "muscles", ex: { pm: new Set(e.pm.map(x => "m_" + x)), sm: new Set(e.sm.map(x => "m_" + x)) } }; applyHighlight();
}
// Задел под анимации: модуль анимаций слушает "trener:exercise-demo", вызывает preventDefault()
// и рисует демонстрацию в detail.slot (.ex-demo). Пока обработчика нет — остаётся заглушка.
function playExerciseDemo(exerciseId) {
  const slot = document.querySelector(`.ex-demo[data-demo="${exerciseId}"]`);
  const ev = new CustomEvent("trener:exercise-demo", { detail: { exerciseId, exercise: EX_BY_ID[exerciseId] || null, slot, sex }, cancelable: true });
  const handled = !window.dispatchEvent(ev);
  if (slot) slot.classList.toggle("ready", handled);
  return handled;
}
window.playExerciseDemo = playExerciseDemo;
// демо: готовый ролик demos/<sex>/<id>.mp4 или заглушка «появится в обновлении»
window.addEventListener("trener:exercise-demo", ev => { if (demoSlot(ev.detail.slot, ev.detail.exerciseId, ev.detail.sex)) ev.preventDefault(); });
const ZONES = [...new Set(MUSCLES.map(m => m.zone))];
const locChips = () => `<div class="chips locseg">${LOCS.map(k => `<button class="chip ${loc === k ? "on" : ""}" data-f="${k}">${esc(t("loc." + k))}</button>`).join("")}</div>`;
const groupChips = () => ZONES.map(z => `<div class="gz"><div class="gz-t">${esc(nm("zone", z))}</div><div class="chips">${MUSCLES.filter(m => m.zone === z).map(m => `<button class="chip ${focus === m.id ? "on" : ""}" data-pick="${m.id}">${esc(MN(m))}</button>`).join("")}</div></div>`).join("");
function bindPick(root) {
  root.querySelectorAll("[data-pick]").forEach(b => b.onclick = () => { sfx("card", 0.6); selectMuscleGroup(b.dataset.pick); });
}
function renderModeSheet() { if (mode === "train") renderTrainSheet(); else if (mode === "food") renderFoodSheet(); }
// плитка упражнения (сетка 2 колонки): слот превью — сюда позже придёт анимация (data-preview)
const EQ_IC = { bb: "🏋️", db: "💪", bw: "🤸", band: "➰", mc: "⚙️", bar: "🧗", bench: "🪑", pbars: "🤸", run: "🏃", stairs: "🪜" };
const setsBadge = s => { const m = String(s).match(/^\s*[\d–-]+\s*×\s*[\d–-]+/); return (m ? m[0] : String(s)).replace(/\s*×\s*/, "×"); };
function exTile(e) {
  return `<button class="ext ${curEx === e.id ? "on" : ""}" data-tile="${e.id}">
    <div class="ext-prev" data-preview="${e.id}"><span class="ext-ic">${EQ_IC[e.eq] || "🏋️"}</span></div>
    <div class="ext-n">${esc(tc(`ex.${e.id}.name`, e.name))}</div>
    <span class="ext-b">${esc(setsBadge(tc(`ex.${e.id}.sets`, e.sets)))}</span><span class="ext-l l${e.lvl}"></span>
  </button>`;
}
function renderExDetail(e) {
  const body = $("#sheetBody"), m = focus && BY_ID[focus];
  const backT = curProg ? (LIB.programs.find(p => p.id === curProg)?.name?.ru || t("tr.zone")) : m ? MN(m) : t("tr.zone");
  body.innerHTML = `<button class="crumb btn exback">‹ ${esc(backT)}</button>
    <div class="m-zone">${esc(t("tr.zone"))} · ${esc(t("loc." + loc))}</div>
    <div class="m-name" id="muscleTitle">${esc(tc(`ex.${e.id}.name`, e.name))}</div>
    ${exCard(e).replace('class="ex"', 'class="ex open detail"')}${DISCLAIMER()}`;
  body.querySelector(".exback").onclick = () => { sfx("off", 0.5); curEx = null; renderTrainSheet(); showFocus(false); };
  body.querySelector(".ex-h").onclick = null; body.scrollTop = 0;
  body.querySelectorAll("[data-libex]").forEach(b => b.onclick = () => { if (!EX_BY_ID[b.dataset.libex]) return; sfx("card", 0.6); curEx = b.dataset.libex; renderExDetail(EX_BY_ID[curEx]); });
  highlightExercise(e); playExerciseDemo(e.id);
}
function renderTrainSheet() {
  sheetKind = "train"; const m = focus && BY_ID[focus], body = $("#sheetBody");
  if (m && curEx && EX_BY_ID[curEx] && EX_BY_ID[curEx].loc.includes(loc)) { renderExDetail(EX_BY_ID[curEx]); return; }
  const progBind = () => bindPrograms(body, { open: id => { sfx("card", 0.6); curProg = id; renderTrainSheet(); body.scrollTop = 0; },
    openEx: id => { if (!EX_BY_ID[id]) return; sfx("card", 0.6); curEx = id; renderExDetail(EX_BY_ID[id]); }, rerender: () => renderTrainSheet() });
  if (curProg && !m) { // экран программы
    body.innerHTML = `<button class="crumb btn progback">‹ ${esc(t("tr.zone"))}</button><div class="m-zone">${esc(t("tr.zone"))} · ${esc(t("loc." + loc))}</div>
      ${programView(curProg, sex)}${DISCLAIMER()}`;
    body.querySelector(".progback").onclick = () => { sfx("off", 0.5); curProg = null; renderTrainSheet(); };
    progBind(); return;
  }
  if (!m) {
    body.innerHTML = `<div class="m-zone">${esc(t("tr.zone"))}</div><div class="m-name" id="muscleTitle">${esc(t("tr.pick"))}</div>
      <div class="m-func">${esc(t("tr.pickLead"))}</div>${locChips()}
      <div class="lcard-h"><div class="lcard-t">${esc(t("tr.programs"))}</div></div>${programList(loc, sex)}
      ${sec(t("tr.byMuscle"), groupChips(), true)}${DISCLAIMER()}`;
    progBind();
  } else {
    const list = sortForSex(m.ex.filter(e => e.loc.includes(loc)), sex);
    body.innerHTML = `<div class="m-zone">${esc(t("tr.zone"))} · ${esc(nm("zone", m.zone))}</div>
      <div class="m-name" id="muscleTitle">${esc(MN(m))}</div><div class="m-lat">${esc(m.latin)}</div>
      ${locChips()}
      <div class="lcard-h"><div class="lcard-t">${esc(t("tr.for", { x: MN(m) }))}</div></div>
      ${list.length ? `<div class="exgrid">${list.map(exTile).join("")}</div>` : `<div class="note">${esc(t("tr.none"))}</div>`}
      ${sec(t("tr.change"), groupChips())}${DISCLAIMER()}`;
  }
  body.querySelectorAll(".locseg .chip").forEach(b => b.onclick = () => { sfx("tab", 0.5); setLoc(b.dataset.f); renderTrainSheet(); showFocus(false); });
  bindPick(body);
  body.querySelectorAll("[data-tile]").forEach(b => b.onclick = () => { sfx("card", 0.6); curEx = b.dataset.tile; renderExDetail(EX_BY_ID[curEx]); });
  tilePreviews(body, sex);
}
function renderFoodSheet() {
  sheetKind = "food"; const m = focus && BY_ID[focus], w = SPECS[sex].weight, body = $("#sheetBody");
  const card = (ic, h, txt) => `<div class="food-c"><div class="food-ic">${ic}</div><div><b>${esc(h)}</b><p>${esc(txt)}</p></div></div>`;
  body.innerHTML = `<div class="chips"><button class="chip" data-fbview="body">🥗 ${esc(t("food.mannequin"))}</button></div>
    <div class="m-zone">${esc(t("food.zone"))}${m ? " · " + esc(nm("zone", m.zone)) : ""}</div>
    <div class="m-name" id="muscleTitle">${esc(m ? t("food.for", { x: MN(m) }) : t("food.forAll"))}</div>
    ${m ? "" : `<div class="m-func">${esc(t("food.pickLead"))}</div>`}
    ${card("🥩", t("food.prot"), t("food.protT", { w, a: Math.round(1.6 * w), b: Math.round(2.2 * w) }))}
    ${card("🔥", t("food.kcal"), t("food.kcalT"))}
    ${card("💧", t("food.water"), t("food.waterT", { l: (0.033 * w).toFixed(1).replace(".", lang === "en" ? "." : ",") }))}
    <div class="food-slot" data-food-muscle="${m ? m.id : ""}"><div class="note">${esc(t("food.more"))}</div></div>
    ${sec(t("tr.change"), groupChips(), !m)}${DISCLAIMER()}`;
  bindPick(body);
  body.querySelectorAll("[data-fbview]").forEach(b => b.onclick = () => { sfx("tab", 0.6); setFoodView(b.dataset.fbview); });
}
function setTab(k) { document.querySelectorAll(".tab").forEach(x => x.classList.toggle("on", x.dataset.tab === k)); }

function renderMuscle(m, part) {
  curMuscle = m; curPart = part; sheetKind = "muscle";
  const list = m.ex.filter(e => e.loc.includes(loc));
  $("#sheetBody").innerHTML = `
    <div class="m-zone">${esc(nm("zone", m.zone))} · ${esc(t("muscles"))}</div>
    <div class="m-name" id="muscleTitle">${esc(MN(m))}</div>
    <div class="m-lat">${esc(m.latin)}</div>
    ${part ? `<span class="crumb">${esc(t("youTapped", { x: partName(part) || part.n }))}</span>` : ""}
    <div class="m-func">${esc(tc(`muscle.${m.id}.func`, m.func))}</div>
    ${sec(t("grow.t"), ul([1, 2, 3, 4].map(i => t("grow." + i))))}
    ${sec(t("harm.t"), ul([1, 2, 3, 4].map(i => t("harm." + i))))}
    <div class="lcard-h"><div class="lcard-t">${esc(t("ex.t"))}</div></div>
    <div class="chips">${LOCS.map(k => `<button class="chip ${loc === k ? "on" : ""}" data-f="${k}">${esc(t("loc." + k))}</button>`).join("")}</div>
    ${list.map(exCard).join("")}
    ${DISCLAIMER()}`;
  $("#sheetBody").querySelectorAll(".chip").forEach(b => b.onclick = () => { setLoc(b.dataset.f); renderMuscle(curMuscle, curPart); });
  bindEx($("#sheetBody"));
}
function renderStructure(layer, p) {
  sheetKind = "struct"; curStruct = [layer, p];
  const c = PART_CARDS[p.n] || GROUP_CARDS[p.g] || GROUP_CARDS.m_other;
  const ck = PART_CARDS[p.n] ? "part." + p.n : "card." + (GROUP_CARDS[p.g] ? p.g : "m_other");
  const T = (f, v) => tc(`${ck}.${f}`, v);
  const gname = GN(p.g);
  const local = p.n ? partName(p) : "";
  const title = p.n ? (local || p.n) : gname;
  $("#sheetBody").innerHTML = `
    <div class="m-zone">${esc(LNF(layer))} · ${esc(gname)}</div>
    <div class="m-name" id="muscleTitle">${esc(title)}</div>
    <div class="m-lat">${p.n ? (lang === "en" ? esc(c.l) : esc(p.n) + (local ? "" : esc(t("noLocalName")))) : esc(c.l)}</div>
    ${p.n && c ? `<span class="crumb btn" data-g="${p.g}">${esc(t("group", { x: GN(GROUP_CARDS[p.g] ? p.g : "m_other") }))}</span>` : ""}
    <div class="m-func">${esc(T("what", c.what))}</div>
    ${sec(t("s.fn"), ul(T("fn", c.fn)), true)}
    ${sec(layer === "skeleton" || layer === "organs" ? t("s.goodBone") : t("s.good"), ul(T("good", c.good)))}
    ${sec(t("s.bad"), ul(T("bad", c.bad)))}
    ${sec(t("s.care"), ul(T("care", c.care)))}
    <span class="crumb btn" data-layer="${layer}">${esc(t("aboutLayer", { x: LNF(layer) }))}</span>${DISCLAIMER()}`;
  $("#sheetBody").querySelectorAll(".crumb[data-g]").forEach(b => b.onclick = () => selectGroup(b.dataset.g));
  $("#sheetBody").querySelectorAll(".crumb[data-layer]").forEach(b => b.onclick = () => openLayerSheet(b.dataset.layer));
  lungCard?.destroy(); lungCard = null;
  if (p.g === "o_lungs") {   // лёгкие: переключатель «Здоровые / Курильщик» прямо в карточке
    lungCard = mountLungToggle($("#sheetBody"), { lang, sound: sfx });
    const lead = $("#sheetBody").querySelector(".m-func"); if (lead) lead.after(lungCard.el);
  }
}
lungPill = mountLungPill(document.body, { lang, sound: sfx });
lungPill.el.id = "lungPill"; lungPill.show(layerOn.organs);
function srcList(arr) {
  const L = v => v && typeof v === "object" ? (v[lang] || v.ru) : v;
  return `<ul class="srcs">${arr.map(x => `<li><a href="${x.url}" target="_blank" rel="noopener">${esc(L(x.title))}</a>${x.license ? ` — ${esc(t("info.license"))}: ${x.licenseUrl ? `<a href="${x.licenseUrl}" target="_blank" rel="noopener">${esc(L(x.license))}</a>` : esc(L(x.license))}` : ""}<br><small>${esc(t("info.used"))}: ${esc(x.used[lang] || x.used.ru)}</small></li>`).join("")}</ul>`;
}
function openInfoSheet() {
  sel = null; applyHighlight(); sheetKind = "info";
  $("#sheetBody").innerHTML = `<div class="m-zone">${esc(t("info.zone"))}</div><div class="m-name" id="muscleTitle">${esc(t("info.t"))}</div>
    <div class="m-func">${esc(t("info.lead"))}</div>
    <div class="langrow">${LANGS.map(([k, name]) => `<button class="chip ${lang === k ? "on" : ""}" data-lang="${k}">${name}</button>`).join("")}</div>
    ${sec(t("info.models"), srcList(SOURCES.models) + `<p class="credits">${esc(t("info.adapt"))}</p>`, true)}
    ${sec(t("info.facts"), srcList(SOURCES.facts), true)}
    ${sec(t("info.software"), srcList(SOURCES.software))}
    ${sec(t("info.notes"), `<div class="disclaimer">${esc(t("disclaimer"))}</div>` + ul([t("ex.note.gym"), t("ex.note.home"), t("ex.note.out"), t("ex.hl"), t("xray.lead"), (LUNG_TEXT[lang] || LUNG_TEXT.ru).note].concat(lang !== "ru" ? [t("info.untranslated")] : [])), true)}`;
  $("#sheetBody").querySelectorAll("[data-lang]").forEach(b => b.onclick = () => setLang(b.dataset.lang));
  openSheet();
}
function openLayerSheet(focus) {
  sel = null; applyHighlight(); sheetKind = "layers:" + (focus || "");
  const order = focus ? [focus, ...LAYER_ORDER.filter(k => k !== focus)] : LAYER_ORDER;
  $("#sheetBody").innerHTML = `<div class="m-zone">${esc(t("atlas"))}</div><div class="m-name" id="muscleTitle">${focus ? esc(LNF(focus)) : esc(t("layers.t"))}</div>
    <div class="m-func">${esc(t("layers.lead"))}</div>
    <div class="lcard-h xr"><div class="lcard-t">👁 ${esc(t("xray"))}</div><button class="sw xray ${xray ? "on" : ""}" aria-label="${esc(t("xray"))}"></button></div><div class="lead">${esc(t("xray.lead"))}</div>` +
    order.map(k => { const I = LAYER_INFO[k]; return `
      <div class="lcard-h"><div class="lcard-t">${I.icon} ${esc(LNF(k))}</div><button class="sw ${layerOn[k] ? "on" : ""}" data-l="${k}" aria-label="${esc(t("showLayer"))}"></button></div>
      <div class="lcard-c">${esc(tc(`layer.${k}.count`, I.count))}</div><div class="lead">${esc(tc(`layer.${k}.lead`, I.lead))}</div>
      ${I.sections.map(([st, items], i) => sec(tc(`layer.${k}.sec.${i}.t`, st), ul(tc(`layer.${k}.sec.${i}.items`, items)))).join("")}${sec(t("facts"), ul(tc(`layer.${k}.facts`, I.facts)))}`; }).join("") +
    `<div style="height:10px"></div><span class="crumb btn" id="toSources">${esc(t("info.t"))} →</span>${DISCLAIMER()}`;
  $("#toSources").onclick = openInfoSheet;
  $("#sheetBody").querySelectorAll(".sw[data-l]").forEach(s => s.onclick = () => setLayer(s.dataset.l, !layerOn[s.dataset.l]));
  $("#sheetBody").querySelector(".sw.xray").onclick = e => { setXray(!xray); e.currentTarget.classList.toggle("on", xray); sfx(xray ? "on" : "off", 0.7); };
  openSheet();
}
$("#layersBtn").onclick = () => openLayerSheet(null);
$("#infoBtn").onclick = () => openInfoSheet();

// табы: Атлас · Тренировки · Питание
// переход в «Тренировки» — без звуков (просьба владельца); остальные вкладки как раньше
document.querySelectorAll(".tab").forEach(tb => tb.onclick = () => { const k = tb.dataset.tab; if (k === "train") { quietly(() => setMode(k)); return; } if (k !== mode) sfx("tab", 0.7); setMode(k); });
$("#trainClose").onclick = closeTrain;

// слои
$("#layers").innerHTML = LAYER_ORDER.map(k => `<button class="lchip" data-l="${k}" title="${esc(LN(k))}" aria-label="${esc(LN(k))}" style="--c:${LAYER_INFO[k].color}"><span class="ic">${LAYER_INFO[k].icon}</span><span class="lt">${esc(LN(k))}</span></button>`).join("");
document.querySelectorAll(".lchip").forEach(c => c.onclick = () => setLayer(c.dataset.l, !layerOn[c.dataset.l]));

// пол
$("#sexSeg").querySelectorAll("button").forEach(b => b.onclick = () => setSex(b.dataset.sex));
function setSex(s) {
  sex = s;
  $("#sexSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.sex === s));
  roots.male.visible = s === "male"; roots.female.visible = s === "female";
  roots[s].userData.pop = performance.now();
  $("#spec").textContent = specStr(s);
  applyLayers(); applyHighlight();
  fb && fb.setSex(s);
  if (mode !== "atlas" && !fbActive()) loadLayer(s, "muscles").then(() => { if (curEx) highlightExercise(EX_BY_ID[curEx]); else showFocus(false); if (sheetKind === "food") renderFoodSheet(); });
}

// поиск
const STATIC_GROUPS = Object.keys(GROUP_NAMES).filter(g => g !== "m_other");
function renderList(q = "") {
  q = q.trim().toLowerCase();
  const match = s => !q || s.toLowerCase().includes(q);
  let html = "";
  const ms = MUSCLES.filter(m => match(m.name + " " + MN(m) + " " + m.latin + " " + (m.aliases || "")));
  if (ms.length) html += `<div class="grp">${esc(t("l.muscles"))}</div>` + ms.map(m => `<button class="li" data-m="${m.id}"><span>${esc(MN(m))}<small>${esc(m.latin)}</small></span><span class="cnt">${esc(t("l.ex", { n: m.ex.length }))} ›</span></button>`).join("");
  const gs = mode !== "atlas" ? [] : STATIC_GROUPS.filter(g => match(GROUP_NAMES[g] + " " + GN(g) + " " + (GROUP_CARDS[g]?.l || "")));
  if (gs.length) html += `<div class="grp">${esc(t("l.groups"))}</div>` + gs.map(g => `<button class="li" data-g="${g}"><span>${esc(GN(g))}<small>${esc(LNF(LAYER_OF_GROUP(g)))} · ${esc(GROUP_CARDS[g]?.l || "")}</small></span><span class="cnt">›</span></button>`).join("");
  if (q.length >= 3 && mode === "atlas") {
    const found = [];
    for (const l of LAYER_ORDER) { const st = L[sex][l]; if (!st) continue; const seen = new Set();
      st.parts.forEach((p, i) => { const ru = (lang === "en" ? "" : ruName(p.n, "")) || ""; if (!seen.has(p.n) && (ru.toLowerCase().includes(q) || p.n.toLowerCase().includes(q))) { seen.add(p.n); found.push({ l, i, p, ru }); } }); }
    if (found.length) html += `<div class="grp">${esc(t("l.parts"))}</div>` + found.slice(0, 60).map(f => `<button class="li" data-l="${f.l}" data-i="${f.i}"><span>${esc(f.ru || f.p.n)}<small>${esc(f.p.n)}</small></span><span class="cnt">›</span></button>`).join("");
  }
  $("#listBody").innerHTML = html || `<div class="grp">${esc(t("l.none"))}</div>`;
  $("#listBody").querySelectorAll(".li[data-m]").forEach(b => b.onclick = () => { closeList(); selectMuscleGroup(b.dataset.m); });
  $("#listBody").querySelectorAll(".li[data-g]").forEach(b => b.onclick = () => { closeList(); selectGroup(b.dataset.g); });
  $("#listBody").querySelectorAll(".li[data-i]").forEach(b => b.onclick = () => { closeList(); selectPart(L[sex][b.dataset.l], +b.dataset.i); });
}
function openList() { sfx("search"); renderList($("#search").value); $("#list").classList.add("open"); $("#list").setAttribute("aria-hidden", "false"); }
function closeList() { if ($("#list").classList.contains("open")) sfx("close", 0.6); $("#list").classList.remove("open"); $("#list").setAttribute("aria-hidden", "true"); $("#search").blur(); }
$("#listBtn").onclick = openList; $("#listClose").onclick = closeList;
$("#search").oninput = e => renderList(e.target.value);

// ---------- язык ----------
function renderLangPop() {
  $("#langCode").textContent = LANGS.find(x => x[0] === lang)[2];
  $("#langPop").innerHTML = LANGS.map(([k, name]) => `<button data-lang="${k}" class="${k === lang ? "on" : ""}">${name}</button>`).join("");
  $("#langPop").querySelectorAll("button").forEach(b => b.onclick = () => { $("#langPop").hidden = true; sfx("tab", 0.7); setLang(b.dataset.lang); });
}
$("#langBtn").onclick = e => { e.stopPropagation(); sfx($("#langPop").hidden ? "open" : "close", 0.6); $("#langPop").style.top = Math.round($("#langBtn").getBoundingClientRect().top) + "px"; $("#langPop").hidden = !$("#langPop").hidden; };
document.addEventListener("pointerdown", e => { if (!$("#langPop").hidden && !e.target.closest("#rail") && !e.target.closest("#langPop")) $("#langPop").hidden = true; });
onLang(() => {
  renderLangPop(); renderMute(); renderMusic(); lungPill?.setLang(lang); lungCard?.setLang(lang); fb && fb.setLang(lang);
  document.querySelectorAll(".lchip .lt").forEach(el => { const n = LN(el.parentElement.dataset.l); el.textContent = n; el.parentElement.title = n; el.parentElement.setAttribute("aria-label", n); });
  $("#spec").textContent = specStr(sex);
  if ($("#list").classList.contains("open")) renderList($("#search").value);
  if ($("#train").classList.contains("open")) renderTrain();
  if ($("#sheet").classList.contains("open")) {
    const keep = sel;
    if (sheetKind === "muscle" && curMuscle) renderMuscle(curMuscle, curPart);
    else if (sheetKind === "struct" && curStruct) renderStructure(...curStruct);
    else if (sheetKind === "info") openInfoSheet();
    else if (sheetKind && sheetKind.startsWith("layers:")) openLayerSheet(sheetKind.slice(7) || null);
    else if (sheetKind === "train" || sheetKind === "food") renderModeSheet();
    if (keep && (sheetKind === "muscle" || sheetKind === "struct")) { sel = keep; applyHighlight(); }
  }
});
applyStatic(); renderLangPop(); renderMute();

// ---------- полноэкранный режим ----------
function setZen(on) {
  // полноэкранный режим — без звука
  document.body.classList.toggle("zen", on);
  if (on) { closeSheet(); closeList(); if ($("#train").classList.contains("open")) closeTrain(); $("#langPop").hidden = true; hideHint(); }
  $("#zenBtn").setAttribute("aria-label", t(on ? "btn.unzen" : "btn.zen")); $("#zenBtn").title = t(on ? "btn.unzen" : "btn.zen");
}
$("#zenBtn").onclick = () => setZen(!document.body.classList.contains("zen"));

// ---------- цикл ----------
const ease = t => 1 - Math.pow(1 - t, 3);
function loop(now) {
  U.uTime.value = now / 1000;
  const ph = (now / 1000 * 1.15) % 1; U.uBeat.value = layerOn.vessels || layerOn.organs ? 0.07 * Math.exp(-ph * 9) * Math.sin(ph * 30) * (ph < 0.35 ? 1 : 0) + 0.03 * Math.max(0, Math.sin(ph * Math.PI * 2)) : 0;
  if (camAnim) {
    const t = Math.min(1, (now - camAnim.t0) / camAnim.dur), k = ease(t);
    controls.target.lerpVectors(camAnim.tg0, camAnim.tg1, k);
    const a = camAnim.a0 + camAnim.d * k, r = camAnim.r0 + (camAnim.r1 - camAnim.r0) * k;
    camera.position.set(controls.target.x + Math.sin(a) * Math.cos(camAnim.el) * r, controls.target.y + Math.sin(camAnim.el) * r, controls.target.z + Math.cos(a) * Math.cos(camAnim.el) * r);
    if (t >= 1) camAnim = null;
  }
  if (Math.abs(viewOffset - viewOffsetTarget) > 0.5) { viewOffset += (viewOffsetTarget - viewOffset) * 0.15; resize(); }
  const r = roots[sex], pop = r.userData.pop;
  if (pop) { const t = Math.min(1, (now - pop) / 450); r.position.y = (1 - ease(t)) * -0.06; if (t >= 1) r.userData.pop = 0; }
  for (const l of ["vessels", "organs"]) { const st = L[sex][l]; if (st) st.heartW.value.copy(st.heartLocal).applyMatrix4(st.mesh.matrixWorld); }
  controls.update(); clampCamera();
  // экран «Тренировки» полностью закрывает сцену — не рисуем её (экономия батареи)
  if (!trainEl.classList.contains("open") && !fbActive()) { envGroup?.userData.tick?.(); renderer.render(scene, camera); }
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setSex("male");
// ---------- окружение (зал): лениво, после первой модели ----------
let envGroup = null, envKind = null, envBounds = null, envFogSpan = 10;
// камера остаётся внутри сцены (не проходит сквозь стены/пол); туман начинается за моделью
function clampCamera() {
  if (!envBounds) return;
  const p = camera.position, h = Math.hypot(p.x, p.z);
  if (h > envBounds.r) { p.x *= envBounds.r / h; p.z *= envBounds.r / h; }
  p.y = Math.min(envBounds.yMax, Math.max(envBounds.yMin, p.y));
  if (scene.fog) { const d = p.distanceTo(controls.target); scene.fog.near = d + 0.8; scene.fog.far = d + 0.8 + envFogSpan; }
}
function envMats(g) { const out = []; g.traverse(o => { if (o.isMesh) out.push(o.material); }); return out; }
function fadeEnv(g, from, to, ms, done) {
  const mats = envMats(g), t0 = performance.now();
  mats.forEach(m => { m.userData.op ??= m.opacity; m.userData.tr ??= m.transparent; m.transparent = true; m.needsUpdate = true; });
  const step = now => {
    const k = Math.min(1, (now - t0) / ms), e = k * k * (3 - 2 * k);
    mats.forEach(m => { m.opacity = m.userData.op * (from + (to - from) * e); });
    if (k < 1) requestAnimationFrame(step);
    else { mats.forEach(m => { m.opacity = m.userData.op * to; if (to >= 1) { m.transparent = m.userData.tr; m.needsUpdate = true; } }); done && done(); }
  };
  requestAnimationFrame(step);
}
async function setEnv(kind = "gym") {
  if (envKind === kind) return; envKind = kind;
  let next = null;
  try { const { buildEnv } = await import("./env-realism.js"); if (envKind !== kind) return; next = await buildEnv(kind, { renderer, scene }); }
  catch (e) { console.warn("env-realism failed, fallback to procedural env", e); }
  if (envKind !== kind) { next?.userData.dispose?.(); return; } // успели переключить ещё раз
  if (!next) { const { makeEnv, contactShadow } = await import("./env.js"); if (envKind !== kind) return; next = makeEnv(kind); next.add(contactShadow(1.5)); scene.userData.ring.visible = true; }
  const old = envGroup;
  if (old) fadeEnv(old, 1, 0, 450, () => { scene.remove(old); old.userData.dispose?.(); old.traverse(o => { if (o.isMesh) { o.geometry.dispose(); o.material.map?.dispose(); o.material.dispose(); } }); });
  envGroup = next; scene.add(envGroup);
  fadeEnv(envGroup, 0, 1, 550);
  scene.fog = envGroup.userData.fog || null;
  const HEMI = { gym: [0xbfdcff, 0x1a1020, 0.75], home: [0xffe6cc, 0x2a2018, 0.8], outdoor: [0xd2e8ff, 0x34432c, 0.9] }[kind] || [0xbfdcff, 0x1a1020, 0.75];
  hemi.color.set(HEMI[0]); hemi.groundColor.set(HEMI[1]); hemi.intensity = HEMI[2];
  document.body.dataset.env = kind;
  scene.userData.disc.visible = false; scene.userData.ring.material.opacity = 0.18;
  envBounds = envGroup.userData.bounds || null; envFogSpan = scene.fog ? scene.fog.far - scene.fog.near : 10;
  controls.maxDistance = envBounds ? envBounds.maxDist : 4.2; controls.maxPolarAngle = 1.68;
  document.body.classList.add("has-env");
  if (studioOn) { envGroup.visible = false; scene.fog = null; }   // v6: окружение подгрузилось во время «студии»
}
const envStart = () => (window.requestIdleCallback || (f => setTimeout(f, 300)))(() => { envReady = true; setEnv(ENV_OF_LOC_[loc] || "gym"); });
loadLayer("male", "muscles").then(envStart, envStart).finally(() => splashReady());

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// хук для автотестов
window.__trener = {
  setSex, setLayer, selectGroup, selectMuscleGroup, closeSheet, loadLayer, rotateTo, openLayerSheet,
  state: () => ({ sex, sel, layers: { ...layerOn }, loaded: Object.fromEntries(Object.entries(L).map(([s, o]) => [s, Object.keys(o)])), title: document.querySelector("#muscleTitle")?.textContent, azimuth: azimuth(), sizes: SIZES }),
  // экранные координаты видимой части группы (для тестов тапа)
  debugBody(layer, re) {
    const st = L[sex][layer], g = st.mesh.geometry, pos = g.getAttribute("position"), pid = g.getAttribute("partId"), r = new RegExp(re), out = {}, v = new THREE.Vector3();
    st.mesh.updateMatrix();
    for (let i = 0; i < pos.count; i++) { const p = st.parts[Math.round(pid.getX(i))]; if (!r.test(p.n)) continue; const k = p.n + "|" + p.s; const o = out[k] ||= { min: [9, 9, 9], max: [-9, -9, -9], c: [0, 0, 0], n: 0 };
      v.fromBufferAttribute(pos, i).applyMatrix4(st.mesh.matrix); [v.x, v.y, v.z].forEach((x, j) => { o.min[j] = +Math.min(o.min[j], x).toFixed(3); o.max[j] = +Math.max(o.max[j], x).toFixed(3); o.c[j] += x; }); o.n++; }
    for (const k in out) out[k].c = out[k].c.map(x => +(x / out[k].n).toFixed(3));
    return out;
  },
  debugSlice(layer, y, dy = 0.006) {
    const st = L[sex][layer], pos = st.mesh.geometry.getAttribute("position"), v = new THREE.Vector3(), o = { xmin: 9, xmax: -9, zmin: 9, zmax: -9, n: 0 };
    st.mesh.updateMatrix();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i).applyMatrix4(st.mesh.matrix); if (Math.abs(v.y - y) > dy || Math.abs(v.x) > 0.16) continue; o.xmin = Math.min(o.xmin, v.x); o.xmax = Math.max(o.xmax, v.x); o.zmin = Math.min(o.zmin, v.z); o.zmax = Math.max(o.zmax, v.z); o.n++; }
    return o;
  },
  debugPart(layer, re) {
    const st = L[sex][layer], g = st.mesh.geometry, pos = g.getAttribute("position"), pid = g.getAttribute("partId"), r = new RegExp(re), out = {};
    for (let i = 0; i < pos.count; i++) { const p = st.parts[Math.round(pid.getX(i))]; if (!r.test(p.n)) continue; const o = out[p.n] ||= { min: [9, 9, 9], max: [-9, -9, -9], n: 0 };
      [pos.getX(i), pos.getY(i), pos.getZ(i)].forEach((v, k) => { o.min[k] = Math.min(o.min[k], v); o.max[k] = Math.max(o.max[k], v); }); o.n++; }
    return out;
  },
  organs: (sx = sex) => L[sx].organs || null, setLungState, getLungState,
  setLang, setZen, openInfoSheet, openTrain, closeTrain, setLoc, exercises: () => MUSCLES.flatMap(m => m.ex.map(e => ({ g: m.id, id: e.id, loc: e.loc, pm: e.pm, sm: e.sm }))), lang: () => lang,
  lookAt(tx, ty, tz, px, py, pz) { camAnim = null; controls.target.set(tx, ty, tz); camera.position.set(px, py, pz); controls.update(); },
  camPos: () => camera.position.toArray().map(v => +v.toFixed(2)), maxDist: () => controls.maxDistance,
  scene, renderer, camera, roots, layersOf: (sx = sex) => L[sx], envGroup: () => envGroup,   // v2: для автотестов/скриншотов
  setEnv, setXray, xray: () => xray, xrayState: () => ({ ...xr.state }), setStudio, setMode, mode: () => mode, focus: () => focus, playExerciseDemo,
  resetView() { camAnim = null; viewOffset = viewOffsetTarget; resize(); controls.target.set(0, 0.95, 0); camera.position.set(0, 1.0, 3.7); controls.update(); },
  screenOfGroup(layer, g) {
    const st = L[sex][layer]; if (!st) return [];
    const ids = new Set(st.parts.map((p, i) => p.g === g ? i : -1).filter(i => i >= 0));
    const pos = st.mesh.geometry.getAttribute("position"), pid = st.mesh.geometry.getAttribute("partId"), v = new THREE.Vector3(), out = [];
    for (let i = 0; i < pos.count; i += 7) if (ids.has(Math.round(pid.getX(i)))) {
      v.fromBufferAttribute(pos, i).applyMatrix4(st.mesh.matrixWorld).project(camera);
      out.push({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight });
    }
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out.slice(0, 300);
  },
  pick: (x, y) => { const h = pickAt(x, y); return h ? { layer: h.st.layer, ...h.st.parts[h.id], p: h.hit.point.toArray().map(v => +v.toFixed(3)), nz: h.hit.face && +h.hit.face.normal.z.toFixed(2) } : null; },
};
