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

// ---------- конфиг ----------
export const SPECS = { male: { height: 180, weight: 85 }, female: { height: 168, weight: 60 } }; // рост/вес моделей
const MODEL_HEIGHT = 1.705; // высота исходной модели (м) без волос
const SIZES = {}; // заполняется при загрузке (байты)
const MUSCLES = enrich([...UPPER, ...LOWER]);
const BY_ID = Object.fromEntries(MUSCLES.map(m => [m.id, m]));
const LOCS = ["gym", "home", "out"];
const LOC_KEY = "trener-loc";
let loc = (() => { try { const v = localStorage.getItem(LOC_KEY); return LOCS.includes(v) ? v : "gym"; } catch { return "gym"; } })();
function setLoc(v) { loc = v; try { localStorage.setItem(LOC_KEY, v); } catch {} }
const LN = k => nm("layer", k, LAYER_INFO[k].short), LNF = k => nm("layerFull", k, LAYER_INFO[k].name);
const GN = g => nm("group", g, GROUP_NAMES[g] || g), MN = m => nm("muscle", m.id, m.name);
// название структуры на текущем языке: en — исходное английское имя атласа, ru — словарь, uk — пока русский словарь
const sideEn = s => s === "l" ? " (left)" : s === "r" ? " (right)" : "";
const partName = (p, side = p.s) => lang === "en" ? p.n + sideEn(side) : ruName(p.n, side);
const LAYER_OF_GROUP = g => g.startsWith("m_") ? "muscles" : g.startsWith("b_") ? "skeleton" : g.startsWith("o_") ? "organs" : ["arteries", "veins", "heart"].includes(g) ? "vessels" : "skin";
const $ = s => document.querySelector(s);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

// цвета групп
const GCOL = {
  m: 0xa63a43, m_other: 0x8a3d43,
  b: 0xe9dcc3, b_cartilage: 0xb9c7d6,
  o_brain: 0xe7a3ab, o_heart: 0xa8202c, o_lungs: 0xe58a9a, o_liver: 0x7d2a24, o_stomach: 0xd9896a, o_intestines: 0xe2a688, o_pancreas: 0xe6c27a,
  o_kidneys: 0x8f3530, o_bladder: 0xd9a070, o_eyes: 0xf2f2ee, o_glands: 0xc97a8a, o_throat: 0xd77f86,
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
const camera = new THREE.PerspectiveCamera(32, 1, 0.03, 50);
camera.position.set(0, 1.0, 3.7);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.95, 0);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false; controls.minDistance = 0.45; controls.maxDistance = 6;
controls.minPolarAngle = 0.25; controls.maxPolarAngle = 2.5; controls.rotateSpeed = 0.8;
scene.add(new THREE.HemisphereLight(0xbfdcff, 0x1a1020, 0.75));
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
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.002; scene.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.63, 96), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.35 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; scene.add(ring);
}
const roots = {};
for (const s of ["male", "female"]) { const g = new THREE.Group(); g.scale.setScalar(SPECS[s].height / 100 / MODEL_HEIGHT); g.visible = s === "male"; scene.add(g); roots[s] = g; }

// ---------- общие uniforms ----------
const U = { uTime: { value: 0 }, uBeat: { value: 0 }, uFlow: { value: 0 } };

// ---------- загрузка слоёв ----------
const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder);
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
  mat.onBeforeCompile = (sh) => {
    Object.assign(sh.uniforms, U, { uPartColor: { value: st.colorTex }, uPartHi: { value: st.hiTex }, uN: { value: st.parts.length },
      uHeartMin: { value: st.heartMin }, uHeartMax: { value: st.heartMax }, uHeart: { value: st.heartLocal }, uHeartW: st.heartW });
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float partId; varying float vPart; varying vec3 vWPos; uniform float uBeat, uHeartMin, uHeartMax; uniform vec3 uHeart;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = partId; if (partId >= uHeartMin && partId <= uHeartMax) transformed = uHeart + (transformed - uHeart) * (1.0 + uBeat);")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nvarying float vPart; varying vec3 vWPos; uniform sampler2D uPartColor, uPartHi; uniform float uN, uTime, uFlow; uniform vec3 uHeartW;")
      .replace("#include <color_fragment>", "#include <color_fragment>\nvec2 puv = vec2((floor(vPart + 0.5) + 0.5) / uN, 0.5); vec4 pc = texture2D(uPartColor, puv); float hi = texture2D(uPartHi, puv).r; diffuseColor.rgb = mix(pc.rgb, vec3(1.0, 0.78, 0.32), hi * 0.65);")
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>
        totalEmissiveRadiance += hi * vec3(1.0, 0.5, 0.08) * (0.45 + 0.2 * sin(uTime * 4.0));
        if (uFlow > 0.5) { float dir = pc.a > 0.75 ? 1.0 : (pc.a < 0.25 ? -1.0 : 0.0);
          if (dir != 0.0) { float d = distance(vWPos, uHeartW); float s = fract(d * 6.0 - dir * uTime * 0.55);
            float band = smoothstep(0.0, 0.12, s) * smoothstep(0.42, 0.12, s);
            totalEmissiveRadiance += band * (dir > 0.0 ? vec3(1.0, 0.3, 0.22) : vec3(0.35, 0.6, 1.0)) * 1.1; } }`);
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
function flattenGroin(geo, parts) {
  // Мужские наружные половые органы в атласе входят в «урогенитальную область» кожи. Для женской модели
  // убираем треугольники этой области, лежащие ниже лобка (верхние 25% области остаются как лобок).
  const idx = geo.index; if (!idx) return;
  const pos = geo.getAttribute("position"), pid = geo.getAttribute("partId");
  const ids = new Set(parts.map((p, i) => /^Urogenital region/.test(p.n) ? i : -1).filter(i => i >= 0));
  if (!ids.size) return;
  let z0 = Infinity, z1 = -Infinity;
  for (let i = 0; i < pos.count; i++) if (ids.has(Math.round(pid.getX(i)))) { const z = pos.getZ(i); z0 = Math.min(z0, z); z1 = Math.max(z1, z); }
  const cut = z0 + (z1 - z0) * 0.25; // Z растёт вниз
  const a = idx.array, keep = [];
  for (let t = 0; t < a.length; t += 3) {
    if (ids.has(Math.round(pid.getX(a[t]))) && pos.getZ(a[t]) > cut && pos.getZ(a[t + 1]) > cut && pos.getZ(a[t + 2]) > cut) continue;
    keep.push(a[t], a[t + 1], a[t + 2]);
  }
  geo.setIndex(keep);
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
    new Promise((res, rej) => loader.load(`models/${layer}-${s}.glb`, res, (e) => { if (e.total) { st.prog = e.loaded / e.total; SIZES[k] = e.total; updLoader(); } }, rej)),
  ]).then(([parts, gltf]) => {
    let mesh; gltf.scene.traverse(o => { if (o.isMesh) mesh = o; });
    const geo = mesh.geometry;
    geo.setAttribute("partId", geo.getAttribute("_partid")); geo.deleteAttribute("_partid");
    if (layer === "muscles") trimAbsSheath(geo, parts);
    if (layer === "skin" && s === "female") flattenGroin(geo, parts);
    if (layer === "skin") smoothSeams(geo, parts);
    const n = parts.length;
    const colorTex = makeTex(n, d => parts.forEach((p, i) => {
      const c = new THREE.Color(colorOf(layer, p)); d[i * 4] = c.r * 255; d[i * 4 + 1] = c.g * 255; d[i * 4 + 2] = c.b * 255;
      d[i * 4 + 3] = p.g === "arteries" ? 255 : p.g === "veins" ? 0 : 128;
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
    const mat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: layer === "skeleton" ? 0.55 : 0.45, clearcoat: layer === "skin" ? 0.2 : 0.35, clearcoatRoughness: 0.4,
      sheen: layer === "muscles" ? 0.35 : 0, sheenColor: 0xff9a9a });
    patch(mat, st2);
    mesh.material = mat; mesh.userData.layer = layer; mesh.frustumCulled = false;
    st2.mesh = mesh; st2.mat = mat;
    const holder = new THREE.Group(); holder.add(gltf.scene); roots[s].add(holder); st2.holder = holder;
    L[s][layer] = st2; pending.delete(k); updLoader();
    document.querySelector(`.lchip[data-l=${layer}]`)?.classList.remove("busy");
    applyLayers(); applyHighlight();
    return st2;
  }).catch(e => { pending.delete(k); delete loading[k]; updLoader(); console.warn("load failed", k, e); showLoader(t("load.fail", { x: LN(layer) })); setTimeout(() => showLoader(null), 3000); });
  return st.p;
}
function applyLayers() {
  for (const s of ["male", "female"]) for (const l of LAYER_ORDER) { const st = L[s][l]; if (st) st.holder.visible = layerOn[l]; }
  const inner = layerOn.muscles || layerOn.skeleton || layerOn.organs || layerOn.vessels;
  for (const s of ["male", "female"]) { const sk = L[s].skin; if (sk) { sk.mat.transparent = inner; sk.mat.opacity = inner ? 0.3 : 1; sk.mat.depthWrite = !inner; sk.mesh.renderOrder = inner ? 10 : 0; sk.mat.needsUpdate = true; } }
  document.querySelectorAll(".lchip[data-l]").forEach(c => c.classList.toggle("on", layerOn[c.dataset.l]));
  document.querySelectorAll(".sw[data-l]").forEach(c => c.classList.toggle("on", layerOn[c.dataset.l]));
  U.uFlow.value = layerOn.vessels ? 1 : 0;
  $("#flowcap").hidden = !layerOn.vessels || flowcapClosed;
  for (const l of LAYER_ORDER) if (layerOn[l]) loadLayer(sex, l);
}
let flowcapClosed = false;
$("#flowcap").onclick = () => { flowcapClosed = true; $("#flowcap").hidden = true; };
function setLayer(l, on) { layerOn[l] = on; applyLayers(); hideHint(); }

// ---------- выделение ----------
let sel = null; // { layer, id, group, muscle }
function applyHighlight() {
  for (const s of ["male", "female"]) for (const l of LAYER_ORDER) {
    const st = L[s][l]; if (!st) continue;
    const d = st.hiTex.image.data; d.fill(0);
    if (sel && sel.layer === l) {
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
  const meshes = [];
  for (const l of LAYER_ORDER) { const st = L[sex][l]; if (st && layerOn[l] && (l !== "skin" || !inner)) meshes.push(st.mesh); }
  const hit = ray.intersectObjects(meshes, false)[0];
  if (!hit) return null;
  const st = L[sex][hit.object.userData.layer];
  const id = Math.round(st.mesh.geometry.getAttribute("partId").getX(hit.face.a));
  return { st, id };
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
  $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false");
  document.body.classList.add("sheet-open"); $("#sheetBody").scrollTop = 0;
  viewOffsetTarget = $("#sheet").offsetHeight * 0.5;
}
function closeSheet() {
  sel = null; applyHighlight();
  $("#sheet").classList.remove("open"); $("#sheet").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sheet-open"); viewOffsetTarget = 0;
  if (!$("#train").classList.contains("open")) setTab("atlas");
}
$("#sheetClose").onclick = closeSheet;
const ul = a => `<ul>${a.map(x => `<li>${esc(x)}</li>`).join("")}</ul>`;
const sec = (t, body, open = false) => `<details class="sec" ${open ? "open" : ""}><summary>${esc(t)}</summary>${body}</details>`;
const DISCLAIMER = () => `<div class="disclaimer">${esc(t("disclaimer"))}</div>`;

function selectPart(st, id) {
  const p = st.parts[id];
  const mg = p.g.startsWith("m_") ? p.g.slice(2) : null;
  const muscle = mg && BY_ID[mg] ? BY_ID[mg] : null;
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
  const layer = LAYER_OF_GROUP(g);
  if (!layerOn[layer]) setLayer(layer, true);
  if (layer !== "skin" && layerOn.skin) setLayer("skin", false);
  if (layer === "organs" || layer === "vessels" || layer === "skeleton") { if (layerOn.muscles) setLayer("muscles", false); }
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
      <div class="exm"><b>${esc(t("ex.pm"))}:</b> ${esc(mlist(e.pm))}${e.sm.length ? `<br><b>${esc(t("ex.sm"))}:</b> ${esc(mlist(e.sm))}` : ""}</div>
      <h4>${esc(t("ex.tech"))}</h4><ol>${tc(`ex.${e.id}.steps`, e.steps).map(s => `<li>${esc(s)}</li>`).join("")}</ol>
      <h4>${esc(t("ex.mist"))}</h4>${ul(tc(`ex.${e.id}.mistakes`, e.mistakes))}
      <div class="exloc">${e.loc.map(l => `<span class="tag">${esc(t("loc." + l))}</span>`).join("")}</div>
      <button class="crumb btn exshow" data-m="${e.pm[0]}">${esc(t("ex.show"))}</button>
    </div>
  </div>`;
}
function bindEx(root) {
  root.querySelectorAll(".ex-h").forEach(b => b.onclick = () => b.parentElement.classList.toggle("open"));
  root.querySelectorAll(".exshow").forEach(b => b.onclick = () => { closeTrain(); selectMuscleGroup(b.dataset.m); });
}

// ---------- Тренировки ----------
let trainOpenGroup = null;
const trainEl = $("#train");
function renderTrain() {
  const body = $("#trainBody");
  body.innerHTML = `<div class="chips locseg">${LOCS.map(k => `<button class="chip ${loc === k ? "on" : ""}" data-f="${k}">${esc(t("loc." + k))}</button>`).join("")}</div>
    <div class="note">${esc(t("ex.note." + loc))}</div>` +
    MUSCLES.map(m => { const ex = m.ex.filter(e => e.loc.includes(loc)); return `
      <div class="tg ${trainOpenGroup === m.id ? "open" : ""}" data-m="${m.id}">
        <button class="li tg-h"><span>${esc(MN(m))}<small>${esc(nm("zone", m.zone))}</small></span><span class="cnt">${esc(t("l.ex", { n: ex.length }))} ›</span></button>
        <div class="tg-b">${ex.map(exCard).join("")}</div>
      </div>`; }).join("") + DISCLAIMER();
  body.querySelectorAll(".locseg .chip").forEach(b => b.onclick = () => { setLoc(b.dataset.f); renderTrain(); });
  body.querySelectorAll(".tg-h").forEach(b => b.onclick = () => { const g = b.parentElement; g.classList.toggle("open"); trainOpenGroup = g.classList.contains("open") ? g.dataset.m : null; });
  bindEx(body);
}
function openTrain() { closeSheet(); closeList(); renderTrain(); $("#train").classList.add("open"); $("#train").setAttribute("aria-hidden", "false"); setTab("train"); }
function closeTrain() { $("#train").classList.remove("open"); $("#train").setAttribute("aria-hidden", "true"); setTab("atlas"); }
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
    <div class="note">${esc(t("ex.note." + loc))}</div>${DISCLAIMER()}`;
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
}
function srcList(arr) {
  return `<ul class="srcs">${arr.map(x => `<li><a href="${x.url}" target="_blank" rel="noopener">${esc(x.title)}</a>${x.license ? ` — ${esc(t("info.license"))}: ${x.licenseUrl ? `<a href="${x.licenseUrl}" target="_blank" rel="noopener">${esc(x.license)}</a>` : esc(x.license)}` : ""}<br><small>${esc(t("info.used"))}: ${esc(x.used[lang] || x.used.ru)}</small></li>`).join("")}</ul>`;
}
function openInfoSheet() {
  sel = null; applyHighlight(); sheetKind = "info";
  $("#sheetBody").innerHTML = `<div class="m-zone">${esc(t("info.zone"))}</div><div class="m-name" id="muscleTitle">${esc(t("info.t"))}</div>
    <div class="m-func">${esc(t("info.lead"))}</div>
    <div class="langrow">${LANGS.map(([k, name]) => `<button class="chip ${lang === k ? "on" : ""}" data-lang="${k}">${name}</button>`).join("")}</div>
    ${sec(t("info.models"), srcList(SOURCES.models) + `<p class="credits">${esc(t("info.adapt"))}</p>`, true)}
    ${sec(t("info.facts"), srcList(SOURCES.facts), true)}
    ${sec(t("info.software"), srcList(SOURCES.software))}
    ${lang !== "ru" ? `<div class="note">${esc(t("info.untranslated"))}</div>` : ""}${DISCLAIMER()}`;
  $("#sheetBody").querySelectorAll("[data-lang]").forEach(b => b.onclick = () => setLang(b.dataset.lang));
  openSheet();
}
function openLayerSheet(focus) {
  sel = null; applyHighlight(); sheetKind = "layers:" + (focus || "");
  const order = focus ? [focus, ...LAYER_ORDER.filter(k => k !== focus)] : LAYER_ORDER;
  $("#sheetBody").innerHTML = `<div class="m-zone">${esc(t("atlas"))}</div><div class="m-name" id="muscleTitle">${focus ? esc(LNF(focus)) : esc(t("layers.t"))}</div>
    <div class="m-func">${esc(t("layers.lead"))}</div>` +
    order.map(k => { const I = LAYER_INFO[k]; return `
      <div class="lcard-h"><div class="lcard-t">${I.icon} ${esc(LNF(k))}</div><button class="sw ${layerOn[k] ? "on" : ""}" data-l="${k}" aria-label="${esc(t("showLayer"))}"></button></div>
      <div class="lcard-c">${esc(tc(`layer.${k}.count`, I.count))}</div><div class="lead">${esc(tc(`layer.${k}.lead`, I.lead))}</div>
      ${I.sections.map(([st, items], i) => sec(tc(`layer.${k}.sec.${i}.t`, st), ul(tc(`layer.${k}.sec.${i}.items`, items)))).join("")}${sec(t("facts"), ul(tc(`layer.${k}.facts`, I.facts)))}`; }).join("") +
    `<div style="height:10px"></div><span class="crumb btn" id="toSources">${esc(t("info.t"))} →</span>${DISCLAIMER()}`;
  $("#toSources").onclick = openInfoSheet;
  $("#sheetBody").querySelectorAll(".sw").forEach(s => s.onclick = () => setLayer(s.dataset.l, !layerOn[s.dataset.l]));
  openSheet();
}
$("#layersBtn").onclick = () => openLayerSheet(null);
$("#infoBtn").onclick = () => openInfoSheet();

// табы: Атлас · Тренировки · Питание
document.querySelectorAll(".tab").forEach(tb => tb.onclick = () => {
  const k = tb.dataset.tab;
  if (k === "train") { openTrain(); return; }
  if ($("#train").classList.contains("open")) closeTrain();
  setTab(k);
  if (k === "food") {
    sel = null; applyHighlight(); sheetKind = "food";
    $("#sheetBody").innerHTML = `<div class="m-zone">${esc(t("food.zone"))}</div><div class="m-name" id="muscleTitle">${esc(t("food.t"))}</div>
      <div class="m-func">${esc(t("food.lead"))}</div>${DISCLAIMER()}`;
    openSheet(); setTab("food");
  } else closeSheet();
});
$("#trainClose").onclick = closeTrain;

// слои
$("#layers").innerHTML = LAYER_ORDER.map(k => `<button class="lchip" data-l="${k}" style="--c:${LAYER_INFO[k].color}"><span class="ic">${LAYER_INFO[k].icon}</span><span class="lt">${esc(LN(k))}</span></button>`).join("");
document.querySelectorAll(".lchip").forEach(c => c.onclick = () => setLayer(c.dataset.l, !layerOn[c.dataset.l]));

// пол
$("#sexSeg").querySelectorAll("button").forEach(b => b.onclick = () => setSex(b.dataset.sex));
function setSex(s) {
  sex = s;
  $("#sexSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.sex === s));
  roots.male.visible = s === "male"; roots.female.visible = s === "female";
  roots[s].userData.pop = performance.now();
  $("#spec").textContent = t("spec", { h: SPECS[s].height, w: SPECS[s].weight });
  applyLayers(); applyHighlight();
}

// поиск
const STATIC_GROUPS = Object.keys(GROUP_NAMES).filter(g => g !== "m_other");
function renderList(q = "") {
  q = q.trim().toLowerCase();
  const match = s => !q || s.toLowerCase().includes(q);
  let html = "";
  const ms = MUSCLES.filter(m => match(m.name + " " + MN(m) + " " + m.latin + " " + (m.aliases || "")));
  if (ms.length) html += `<div class="grp">${esc(t("l.muscles"))}</div>` + ms.map(m => `<button class="li" data-m="${m.id}"><span>${esc(MN(m))}<small>${esc(m.latin)}</small></span><span class="cnt">${esc(t("l.ex", { n: m.ex.length }))} ›</span></button>`).join("");
  const gs = STATIC_GROUPS.filter(g => match(GROUP_NAMES[g] + " " + GN(g) + " " + (GROUP_CARDS[g]?.l || "")));
  if (gs.length) html += `<div class="grp">${esc(t("l.groups"))}</div>` + gs.map(g => `<button class="li" data-g="${g}"><span>${esc(GN(g))}<small>${esc(LNF(LAYER_OF_GROUP(g)))} · ${esc(GROUP_CARDS[g]?.l || "")}</small></span><span class="cnt">›</span></button>`).join("");
  if (q.length >= 3) {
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
function openList() { renderList($("#search").value); $("#list").classList.add("open"); $("#list").setAttribute("aria-hidden", "false"); }
function closeList() { $("#list").classList.remove("open"); $("#list").setAttribute("aria-hidden", "true"); $("#search").blur(); }
$("#listBtn").onclick = openList; $("#listClose").onclick = closeList;
$("#search").oninput = e => renderList(e.target.value);

// ---------- язык ----------
function renderLangPop() {
  $("#langCode").textContent = LANGS.find(x => x[0] === lang)[2];
  $("#langPop").innerHTML = LANGS.map(([k, name]) => `<button data-lang="${k}" class="${k === lang ? "on" : ""}">${name}</button>`).join("");
  $("#langPop").querySelectorAll("button").forEach(b => b.onclick = () => { $("#langPop").hidden = true; setLang(b.dataset.lang); });
}
$("#langBtn").onclick = e => { e.stopPropagation(); $("#langPop").hidden = !$("#langPop").hidden; };
document.addEventListener("pointerdown", e => { if (!$("#langPop").hidden && !e.target.closest("#rail")) $("#langPop").hidden = true; });
onLang(() => {
  renderLangPop();
  document.querySelectorAll(".lchip .lt").forEach(el => { el.textContent = LN(el.parentElement.dataset.l); });
  $("#spec").textContent = t("spec", { h: SPECS[sex].height, w: SPECS[sex].weight });
  if ($("#list").classList.contains("open")) renderList($("#search").value);
  if ($("#train").classList.contains("open")) renderTrain();
  if ($("#sheet").classList.contains("open")) {
    const keep = sel;
    if (sheetKind === "muscle" && curMuscle) renderMuscle(curMuscle, curPart);
    else if (sheetKind === "struct" && curStruct) renderStructure(...curStruct);
    else if (sheetKind === "info") openInfoSheet();
    else if (sheetKind && sheetKind.startsWith("layers:")) openLayerSheet(sheetKind.slice(7) || null);
    else if (sheetKind === "food") document.querySelector('.tab[data-tab="food"]').click();
    if (keep && (sheetKind === "muscle" || sheetKind === "struct")) { sel = keep; applyHighlight(); }
  }
});
applyStatic(); renderLangPop();

// ---------- полноэкранный режим ----------
function setZen(on) {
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
  controls.update();
  // экран «Тренировки» полностью закрывает сцену — не рисуем её (экономия батареи)
  if (!trainEl.classList.contains("open")) renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);
setSex("male");

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// хук для автотестов
window.__trener = {
  setSex, setLayer, selectGroup, selectMuscleGroup, closeSheet, loadLayer, rotateTo, openLayerSheet,
  state: () => ({ sex, sel, layers: { ...layerOn }, loaded: Object.fromEntries(Object.entries(L).map(([s, o]) => [s, Object.keys(o)])), title: document.querySelector("#muscleTitle")?.textContent, azimuth: azimuth(), sizes: SIZES }),
  // экранные координаты видимой части группы (для тестов тапа)
  debugPart(layer, re) {
    const st = L[sex][layer], g = st.mesh.geometry, pos = g.getAttribute("position"), pid = g.getAttribute("partId"), r = new RegExp(re), out = {};
    for (let i = 0; i < pos.count; i++) { const p = st.parts[Math.round(pid.getX(i))]; if (!r.test(p.n)) continue; const o = out[p.n] ||= { min: [9, 9, 9], max: [-9, -9, -9], n: 0 };
      [pos.getX(i), pos.getY(i), pos.getZ(i)].forEach((v, k) => { o.min[k] = Math.min(o.min[k], v); o.max[k] = Math.max(o.max[k], v); }); o.n++; }
    return out;
  },
  setLang, setZen, openInfoSheet, openTrain, closeTrain, setLoc, exercises: () => MUSCLES.flatMap(m => m.ex.map(e => ({ g: m.id, id: e.id, loc: e.loc, pm: e.pm, sm: e.sm }))), lang: () => lang,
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
  pick: (x, y) => { const h = pickAt(x, y); return h ? { layer: h.st.layer, ...h.st.parts[h.id] } : null; },
};
