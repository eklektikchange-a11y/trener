// Eklektik Body — вкладка «Питание»: водяной манекен с фруктами и овощами (интерактивная версия заставки).
// Тот же «водяной» шейдер и стекло, что в заставке; органы заполнены продуктами, а руки, ноги, кисти и стопы — «плотной»
// россыпью мелких продуктов через InstancedMesh (один вызов отрисовки на вид продукта). Касание продукта — свечение,
// подъём, карточка в нижней шторке приложения и кнопка «Связанный орган».
//
// API:  const fb = mountFruitBody({ sex, lang, sfx, sheet:{ open(html), body(), close(), isOpen() }, goAtlas(g), setView(v), root, base })
//       fb.show() / fb.hide() / fb.active / fb.setSex(s) / fb.setLang(l) / fb.select(id|null) / fb.setInset(px) / fb.destroy()
import * as THREE from "three";
import { GLTFLoader } from "../vendor/three/addons/GLTFLoader.js";
import { MeshoptDecoder } from "../vendor/three/addons/meshopt_decoder.module.js";
import { RoomEnvironment } from "../vendor/three/addons/RoomEnvironment.js";
import { FRUITS } from "../splash/fruits.js";
import { BUILD } from "./fruitbody-geo.js";
import { planFill, ANCHORS } from "./fruitbody-fill.js";
import { FOODS, FOOD_BY_ID, FB_UI } from "./fruitbody-data.js";
import { DICT_EXTRA } from "./fruitbody-i18n.js";


// ---- голова: у muscles-*.glb нет черепа/лица (только височные мышцы-«доли»), поэтому выше Y_CUT_M стекло берём из skin-*.glb ----
const Y_CUT_M = 1.52, Y_CUT_S = 1.485;
function cutByY(mesh, keepAbove, yCut) { // новая геометрия: только треугольники с центроидом выше (или ниже) yCut в корневой системе модели
  const g = mesh.geometry, pos = g.attributes.position, idx = g.index, M = mesh.matrixWorld, v = new THREE.Vector3(), ys = new Float32Array(pos.count);
  for (let i = 0; i < pos.count; i++) ys[i] = v.fromBufferAttribute(pos, i).applyMatrix4(M).y;
  const n = idx ? idx.count : pos.count, out = [];
  for (let t = 0; t < n; t += 3) { const a = idx ? idx.getX(t) : t, b = idx ? idx.getX(t + 1) : t + 1, c = idx ? idx.getX(t + 2) : t + 2; const cy = (ys[a] + ys[b] + ys[c]) / 3; if ((cy > yCut) === keepAbove) out.push(a, b, c); }
  const ng = g.clone(); ng.setIndex(out); ng.computeBoundingSphere(); ng.computeBoundingBox(); return ng;
}
const NT = 6;
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ease = t => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;

// ---------- «вода»: тот же шейдер, что в заставке (рябь от касаний + дрожание + световой ободок) ----------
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
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(9, 9), m); mesh.position.set(0, 0.95, -1.6); return mesh;
}
function floorGlow() {
  const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d");
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, "rgba(120,200,255,.55)"); g.addColorStop(0.35, "rgba(70,150,230,.18)"); g.addColorStop(1, "rgba(0,0,0,0)");
  x.fillStyle = g; x.fillRect(0, 0, 128, 128);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(1.3, 1.3), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(cv), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.002; return m;
}
function bubbles(geo, mtx, n = 120) {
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
// ореол выбранного продукта: аддитивные точки, видны сквозь стекло
function makeHalo(max = 260) {
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(max * 3), 3)); g.setAttribute("rad", new THREE.BufferAttribute(new Float32Array(max), 1)); g.setDrawRange(0, 0);
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending,
    uniforms: { uAmt: { value: 0 }, uPx: { value: 400 }, uCol: { value: new THREE.Color(1, 0.7, 0.3) }, uTime: { value: 0 } },
    vertexShader: `attribute float rad; uniform float uPx, uTime; varying float vS;
      void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_Position = projectionMatrix * mv; vS = 0.8 + 0.2 * sin(uTime * 4.0 + position.y * 40.0);
        gl_PointSize = max(10.0, rad * 3.4 * uPx / -mv.z * vS); }`,
    fragmentShader: `uniform float uAmt; uniform vec3 uCol; varying float vS; void main(){ vec2 c = gl_PointCoord - 0.5; float d = length(c) * 2.0; if (d > 1.0) discard;
      float a = pow(1.0 - d, 2.0); gl_FragColor = vec4(mix(uCol, vec3(1.0), 0.35 * (1.0 - d)) * a * uAmt * 0.9, 1.0); }` });
  const p = new THREE.Points(g, m); p.frustumCulled = false; p.renderOrder = 6; return p;
}

// ---------- материалы по продуктам ----------
const MAT = {
  blueberry: { roughness: 0.55, sheen: 0.6, sheenColor: 0x9fb3ff, sheenRoughness: 0.4 }, olive: { roughness: 0.32, clearcoat: 0.6 }, egg: { roughness: 0.45, clearcoat: 0.2 },
  celery: { roughness: 0.5, clearcoat: 0.2 }, cheese: { roughness: 0.5, clearcoat: 0.25 }, orange: { roughness: 0.45, clearcoat: 0.3 }, kiwi: { roughness: 0.55, clearcoat: 0.25 },
  banana: { roughness: 0.5, clearcoat: 0.15 }, spinach: { roughness: 0.55, side: THREE.DoubleSide }, salmon: { roughness: 0.32, clearcoat: 0.7, clearcoatRoughness: 0.15 },
  tomato: { roughness: 0.28, clearcoat: 0.7 }, pepper: { roughness: 0.22, clearcoat: 0.8 }, oat: { roughness: 0.65 }, chickpea: { roughness: 0.7 }, almond: { roughness: 0.6 },
  beet: { roughness: 0.45, clearcoat: 0.3 }, avocado: { roughness: 0.4, clearcoat: 0.3 }, ginger: { roughness: 0.65 },
};
const TINT = {
  olive: (r) => r() < 0.55 ? [0.62, 0.7, 0.28] : [0.3, 0.2, 0.32], blueberry: (r) => { const k = 0.85 + r() * 0.3; return [k * 0.95, k * 0.95, k]; },
  pepper: (r) => r() < 0.5 ? [1, 1, 1] : [1.0, 0.82 + r() * 0.3, 0.5], tomato: (r) => { const k = 0.9 + r() * 0.2; return [k, k * (0.85 + r() * 0.3), k * 0.9]; },
};
const BUILD_KEY = { carrot: "carrot", beet: "beet", egg: "egg", almond: "almond", chickpea: "chickpea", blueberry: "blueberry", olive: "olive", celery: "celery", cheese: "cheese", orange: "orange", kiwi: "kiwi",
  banana: "banana", spinach: "spinach", salmon: "salmon", tomato: "tomato", pepper: "pepper", oat: "oat", avocado: "avocado", ginger: "ginger" };

export function mountFruitBody(api = {}) {
  const A = Object.assign({ sex: () => "male", lang: () => "ru", sfx: () => {}, sheet: null, goAtlas: null, setView: null, root: document.body, base: new URL("../", import.meta.url).href,
    modelUrl: (s) => `${A_base()}models/muscles-${s}.glb`, quality: "auto", manual: false }, api);
  function A_base() { return A.base; }
  const reduce = (() => { try { return matchMedia("(prefers-reduced-motion: reduce)").matches; } catch (e) { return false; } })();
  const qs = location.search, manual = A.manual || /[?&]manual/.test(qs);
  const S = window.__fruitBody = { state: "idle", perf: {}, sel: null, sex: null };
  const UI = () => FB_UI[A.lang()] || FB_UI.ru;
  const tx = (id, i) => { const f = FOOD_BY_ID[id]; return (f.t[A.lang()] || f.t.ru)[i] ?? f.t.ru[i]; };

  // ---- DOM ----
  const root = document.createElement("div"); root.id = "fruitbody"; root.className = "fb-root"; root.hidden = true;
  root.innerHTML = `<canvas class="fb-gl"></canvas><div class="fb-rips"></div><div class="fb-load"><span class="fb-spin"></span><span class="fb-lt"></span></div><div class="fb-hint"></div>
    <div class="fb-seg" role="tablist"><button data-v="body" class="on" role="tab"></button><button data-v="muscle" role="tab"></button></div>`;
  A.root.appendChild(root);
  const canvas = root.querySelector(".fb-gl"), ripLayer = root.querySelector(".fb-rips"), loadEl = root.querySelector(".fb-load"), hintEl = root.querySelector(".fb-hint"), segEl = root.querySelector(".fb-seg");
  const paintText = () => { const u = UI(); hintEl.textContent = u.hint; root.querySelector(".fb-lt").textContent = u.loading; segEl.children[0].textContent = u.tab; segEl.children[1].textContent = u.tabMuscle; };
  paintText();
  segEl.querySelectorAll("button").forEach(b => b.onclick = () => { if (b.dataset.v === "muscle") { A.sfx("tab", 0.6); A.setView && A.setView("muscle"); } });

  // ---- 3D ----
  let renderer = null;
  try { renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: "high-performance" }); } catch (e) { S.glError = String(e); }
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(26, 1, 0.05, 30);
  const body = new THREE.Group(); scene.add(body);
  const U = { uTime: { value: 0 }, uScale: { value: 1 }, uIdle: { value: reduce ? 0 : 1 }, uRim: { value: 0.55 }, uTaps: { value: Array.from({ length: NT }, () => new THREE.Vector4(0, 0, 0, -99)) } };
  let lite = A.quality === "lite" || /[?&]fb=lite/.test(qs), dpr = 1, camDist = 4.4, active = false, raf = 0, ready = false, bg = null, halo = null, tapI = 0;
  const sexes = {}; // sex -> { grp, glass, glassMat, items, foods: {id:{...}}, picks, bub }
  let cur = null, loading = null;
  const view = { yaw: 0, yawV: 0, pitch: 0, zoom: 1, ty: 0.86, zoomT: 1, tyT: 0.86, tx: 0, txT: 0, inset: 0, insetS: 0, topPad: 96, botPad: 62, selAmt: 0 };
  const t0 = () => (manual ? fakeNow : performance.now());
  let fakeNow = 0, startT = 0, last = 0, frames = 0, acc = 0, step = 0;

  function makeGlass(l) {
    const common = { color: 0xe6f6ff, roughness: 0.05, metalness: 0, clearcoat: 1, clearcoatRoughness: 0.04, envMapIntensity: 1.35, specularIntensity: 1 };
    const m = l ? new THREE.MeshPhysicalMaterial({ ...common, color: 0x9fd4ff, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.FrontSide })
      : new THREE.MeshPhysicalMaterial({ ...common, transmission: 1, ior: 1.33, thickness: 0.07, attenuationColor: 0x8fd3ff, attenuationDistance: 0.8, sheen: 0.25, sheenColor: 0xbfe6ff, sheenRoughness: 0.4 });
    waterize(m, U); return m;
  }
  function setQuality(l) {
    lite = l; for (const s of Object.values(sexes)) { const old = s.glassMat; s.glassMat = makeGlass(l); s.glass.material = s.glassMat; if (s.head) s.head.material = s.glassMat; old && old.dispose(); }
    U.uRim.value = l ? 0.9 : 0.55; S.perf.mode = l ? "lite" : "transmission";
  }
  function resize() {
    if (!renderer) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    renderer.setPixelRatio(dpr); renderer.setSize(w, h, false); camera.aspect = w / h;
    const fv = THREE.MathUtils.degToRad(camera.fov), freeH = Math.max(200, h - view.topPad - view.botPad), visH = 1.86 * h / freeH, visW = 0.88;
    camDist = Math.max(visH / 2 / Math.tan(fv / 2), visW / 2 / (Math.tan(fv / 2) * camera.aspect));
    applyView(); if (halo) halo.material.uniforms.uPx.value = h * dpr * 0.5 / Math.tan(fv / 2) * 0.012 * (1 / Math.max(1, dpr));
    for (const s of Object.values(sexes)) s.bub && (s.bub.material.uniforms.uPx.value = h * dpr / 844 * 1.2);
  }
  function applyView() {
    if (!renderer) return; const w = root.clientWidth || innerWidth, h = root.clientHeight || innerHeight;
    camera.zoom = view.zoom; // смещение изображения: тело — в середину свободной области (между шапкой и шторкой)
    const free0 = view.topPad, free1 = h - Math.max(view.botPad, view.insetS), shift = ((free0 + free1) / 2 - h / 2);
    camera.setViewOffset(w, h, 0, -shift, w, h); camera.updateProjectionMatrix();
  }

  // ---------- построение продуктов для пола ----------
  const geoCache = {};
  const anchorMakers = Object.fromEntries(FRUITS.map(f => [f.id, f]));
  const baseMat = (opts, multi) => new THREE.MeshPhysicalMaterial({ vertexColors: !multi, roughness: 0.5, metalness: 0, envMapIntensity: 1.1, ...opts });
  function buildSex(sex, gltf, skinGltf) {
    const grp = new THREE.Group(); grp.name = "fb-" + sex; grp.visible = false; body.add(grp);
    let glass = null; gltf.scene.traverse(m => { if (m.isMesh && !glass) glass = m; });
    let head = null;
    if (skinGltf) { let sk = null; skinGltf.scene.traverse(m => { if (m.isMesh && !sk) sk = m; }); skinGltf.scene.updateMatrixWorld(true); gltf.scene.updateMatrixWorld(true);
      if (sk) { const hg = cutByY(sk, true, Y_CUT_S); ["_partid", "color", "uv"].forEach(a => hg.getAttribute(a) && hg.deleteAttribute(a)); glass.geometry = cutByY(glass, false, Y_CUT_M);
        head = new THREE.Mesh(hg, null); head.matrixAutoUpdate = false; head.matrix.copy(sk.matrixWorld); head.name = "fb-head"; head.frustumCulled = false; } }
    const g = glass.geometry; ["_partid", "color", "uv"].forEach(a => g.getAttribute(a) && g.deleteAttribute(a));
    const glassMat = makeGlass(lite); glass.material = glassMat; if (head) { head.material = glassMat; grp.add(head); } grp.add(gltf.scene); gltf.scene.updateMatrixWorld(true);
    const sc = glass.matrixWorld.getMaxScaleOnAxis(); U.uScale.value = sc;
    const bub = bubbles(g, glass.matrixWorld); grp.add(bub);
    const fr = new THREE.Group(); fr.name = "foods"; grp.add(fr);
    const foods = {}; for (const f of FOODS) foods[f.id] = { def: f, mats: [], meshes: [], picks: [], inst: [], glow: [] };
    const picks = [];
    // якоря-органы
    for (const a of ANCHORS) {
      const F = foods[a.id]; let geo, mat, rad;
      if (a.src) { const mk = anchorMakers[a.src]; const b = mk.make(); geo = b.geo; const base = { vertexColors: !b.multi, roughness: 0.5, metalness: 0, envMapIntensity: 1.1 };
        mat = b.multi ? b.multi.map(m => new THREE.MeshPhysicalMaterial({ ...base, ...m, vertexColors: false })) : new THREE.MeshPhysicalMaterial({ ...base, ...b.mat }); }
      else { const key = BUILD_KEY[a.id]; geo = geoCache[key] || (geoCache[key] = BUILD[key]()); mat = baseMat(MAT[a.id] || {}); }
      geo.computeBoundingSphere();
      const m = new THREE.Mesh(geo, mat); m.position.fromArray(a.pos); m.rotation.set(...a.rot); const sk = a.scale || a.size || 1; m.scale.setScalar(sk); fr.add(m);
      const ent = { mesh: m, base: sk, y0: a.pos[1], rotY: a.rot[1], spin: 0, spinV: 0, lift: 0, glowSprite: null };
      F.meshes.push(ent); (Array.isArray(mat) ? mat : [mat]).forEach(x => F.mats.push(x));
      if (a.glow) { const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 })); sp.scale.setScalar(0.062); sp.position.z = 0.006; sp.renderOrder = 5; m.add(sp); ent.glowSprite = sp; }
      const bs = geo.boundingSphere; const r = Math.max(0.026, bs.radius * sk * 1.0), c = bs.center.clone().multiplyScalar(sk).applyEuler(m.rotation).add(m.position);
      const pk = { id: a.id, x: c.x, y: c.y, z: c.z, r, ent }; F.picks.push(pk); picks.push(pk);
    }
    // россыпь: планировщик
    const plan = planFill(sex); S["plan_" + sex] = { count: plan.count, byType: Object.fromEntries(Object.entries(plan.inst).map(([k, v]) => [k, v.length])) };
    const tmpM = new THREE.Matrix4(), tmpC = new THREE.Color(), seedR = (() => { let s = 12345; return () => ((s = (s * 16807) % 2147483647) / 2147483647); })();
    for (const [id, list] of Object.entries(plan.inst)) {
      const F = foods[id]; const key = BUILD_KEY[id]; const geo = geoCache[key] || (geoCache[key] = BUILD[key]());
      let mat = F.instMat; if (!mat) { mat = baseMat(MAT[id] || {}); F.mats.push(mat); F.instMat = mat; }
      const im = new THREE.InstancedMesh(geo, mat, list.length); im.frustumCulled = false; const tint = TINT[id];
      list.forEach((it, i) => { tmpM.compose(it.p, it.q, new THREE.Vector3(it.s, it.s, it.s)); im.setMatrixAt(i, tmpM); if (id === "chickpea") { const c = it.v === "pea" ? [0.12 + seedR() * 0.1, 0.5 + seedR() * 0.12, 0.05] : [0.62 + seedR() * 0.1, 0.34 + seedR() * 0.06, 0.1]; tmpC.setRGB(c[0], c[1], c[2]); } else if (tint) { const c = tint(seedR); tmpC.setRGB(c[0], c[1], c[2]); } else { const k = 0.9 + seedR() * 0.2; tmpC.setRGB(k, k, k); } im.setColorAt(i, tmpC);
        const pk = { id, x: it.p.x, y: it.p.y, z: it.p.z, r: it.s * 0.55 }; F.picks.push(pk); picks.push(pk); });
      im.instanceMatrix.needsUpdate = true; if (im.instanceColor) im.instanceColor.needsUpdate = true; fr.add(im); F.inst.push(im);
    }
    return { grp, glass, head, glassMat, bub, foods, picks, fr };
  }
  let _glow = null;
  function glowTex() {
    if (_glow) return _glow; const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d"); const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, "rgba(255,220,150,1)"); g.addColorStop(0.25, "rgba(255,160,60,.55)"); g.addColorStop(0.6, "rgba(255,120,30,.15)"); g.addColorStop(1, "rgba(255,100,20,0)");
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); _glow = new THREE.CanvasTexture(cv); _glow.colorSpace = THREE.SRGBColorSpace; return _glow;
  }
  const tick = () => new Promise(r => setTimeout(r, 0));
  async function ensureSex(sex) {
    if (sexes[sex]) return sexes[sex]; if (loading && loading.sex === sex) return loading.p;
    const p = (async () => {
      const loader = new GLTFLoader(); loader.setMeshoptDecoder(MeshoptDecoder); const url = A.modelUrl(sex);
      const buf = await fetch(url).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }); await tick();
      const gltf = await new Promise((res, rej) => loader.parse(buf, url.replace(/[^/]*$/, ""), res, rej)); await tick();
      let skinGltf = null; try { const su = url.replace(/muscles-/, "skin-"), sb = await fetch(su).then(r => { if (!r.ok) throw new Error("HTTP " + r.status); return r.arrayBuffer(); }); skinGltf = await new Promise((res, rej) => loader.parse(sb, su.replace(/[^/]*$/, ""), res, rej)); } catch (e) { console.warn("fruitbody: skin head", e); } await tick();
      const t = performance.now(); const s = buildSex(sex, gltf, skinGltf); S.perf["build_" + sex] = Math.round(performance.now() - t);
      sexes[sex] = s; resize(); return s;
    })();
    loading = { sex, p }; try { return await p; } finally { loading = null; }
  }
  function initGL() {
    if (!renderer || ready) return; ready = true;
    dpr = Math.min(window.devicePixelRatio || 1, lite ? 1 : 1.75);
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.transmissionResolutionScale = 0.6; renderer.setClearColor(0x07080c, 1);
    const pm = new THREE.PMREMGenerator(renderer); scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; pm.dispose();
    const key = new THREE.DirectionalLight(0xffffff, 1.6); key.position.set(1.2, 2.6, 2.2); scene.add(key);
    const rim = new THREE.DirectionalLight(0x7fc4ff, 1.2); rim.position.set(-1.5, 1.6, -2); scene.add(rim);
    scene.add(new THREE.HemisphereLight(0xbfe4ff, 0x0b1020, 0.5));
    bg = backdrop(); scene.add(bg); scene.add(floorGlow()); halo = makeHalo(); body.add(halo);
    addEventListener("resize", resize);
  }

  // ---------- выбор продукта ----------
  let jumpT = 0;
  function select(id, opts = {}) {
    if (!cur) return; S.sel = id;
    for (const [k, F] of Object.entries(cur.foods)) F.target = k === id ? 1 : 0;
    if (id) {
      const F = cur.foods[id]; halo.material.uniforms.uCol.value.set(F.def.dot);
      const pa = halo.geometry.attributes.position, ra = halo.geometry.attributes.rad; let n = 0, cy = 0, minY = 9, maxY = -9;
      for (const pk of F.picks) { if (n >= 260) break; pa.setXYZ(n, pk.x, pk.y, pk.z); ra.setX(n, Math.max(0.012, pk.r)); n++; cy += pk.y; minY = Math.min(minY, pk.y); maxY = Math.max(maxY, pk.y); }
      pa.needsUpdate = true; ra.needsUpdate = true; halo.geometry.setDrawRange(0, n);
      // камера: подъезжаем к продукту; если он занимает всё тело (много экземпляров) — зум меньше
      const span = maxY - minY, mid = n ? cy / n : 0.9; view.tyT = THREE.MathUtils.clamp(mid, 0.4, 1.5); view.zoomT = opts.noZoom ? 1 : span > 0.8 ? 1.15 : span > 0.4 ? 1.5 : 1.95;
      for (const ent of F.meshes) { ent.spinV += (Math.random() < 0.5 ? -1 : 1) * 7; ent.lift = Math.max(ent.lift, 0); }
    } else { view.tyT = 0.86; view.txT = 0; view.zoomT = 1; halo.geometry.setDrawRange(0, 0); }
  }
  function cardHTML(id) {
    const u = UI(), f = FOOD_BY_ID[id], lg = A.lang(), L = f.t[lg] || f.t.ru, name = L[0], organ = L[1];
    const row = (ic, h, txt) => `<div class="food-c"><div class="food-ic">${ic}</div><div><b>${esc(h)}</b><p>${esc(txt)}</p></div></div>`;
    const sex = A.sex(); const extra = L[4] ? (sex === "female" ? row("♀", u.women, L[4]) : "") : "";
    const ln = f.link ? (f.link.n[lg] || f.link.n.ru) : "";
    const links = f.link ? `<div class="chips fb-links"><button class="crumb btn" data-fb-link="${f.link.g}">${esc(u.link)}: ${esc(ln)} ›</button><button class="crumb btn" data-fb-back>${esc(u.back)}</button></div>` : "";
    return `<div class="m-zone">${esc(u.zone)}</div><div class="m-name" id="muscleTitle"><i class="fb-dot" style="background:${f.dot}"></i>${esc(name)}</div>
      <div class="m-func fb-organ">${esc(u.organ)}: <b>${esc(organ)}</b></div>${links}
      ${row("✨", u.why, L[2])}${row("🍽️", u.eat, L[3])}${extra}`;
  }
  function openCard(id) {
    if (!A.sheet) return; const html = cardHTML(id); A.sheet.open(html);
    const b = A.sheet.body(); b.querySelectorAll("[data-fb-link]").forEach(x => x.onclick = () => { A.sfx("tab", 0.6); A.goAtlas && A.goAtlas(x.dataset.fbLink); });
    b.querySelectorAll("[data-fb-back]").forEach(x => x.onclick = () => { A.sfx("off", 0.5); A.sheet.close(); });
  }
  function pickFood(id) { select(id); S.lastFood = id; openCard(id); hintEl.classList.add("off"); }

  // ---------- касания ----------
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3();
  function hit(cx, cy) {
    if (!cur) return {}; const r = canvas.getBoundingClientRect(); body.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const fv = THREE.MathUtils.degToRad(camera.fov), pxPerM = (r.height / 2) / Math.tan(fv / 2) * camera.zoom; let best = null, bs = 1e9;
    for (const pk of cur.picks) {
      tmp.set(pk.x, pk.y, pk.z); if (pk.ent) { tmp.copy(pk.ent.mesh.position); const bs0 = pk.ent.mesh.geometry.boundingSphere; tmp.add(bs0.center.clone().multiplyScalar(pk.ent.base).applyEuler(pk.ent.mesh.rotation)); }
      tmp.applyMatrix4(body.matrixWorld); tmp2.copy(tmp).project(camera); if (tmp2.z > 1) continue;
      const sx = (tmp2.x * 0.5 + 0.5) * r.width + r.left, sy = (-tmp2.y * 0.5 + 0.5) * r.height + r.top, depth = camera.position.distanceTo(tmp);
      const rad = Math.max(15, pk.r * pxPerM / depth), d = Math.hypot(sx - cx, sy - cy); if (d > rad * 1.35) continue; const score = d / rad + depth * 0.05;
      if (score < bs) { bs = score; best = pk; }
    }
    let gp = null; if (!best && cur.glass) { ndc.set((cx - r.left) / r.width * 2 - 1, -(cy - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); const h = ray.intersectObjects(cur.head ? [cur.glass, cur.head] : [cur.glass], false)[0]; if (h) gp = h.point.clone(); }
    return { pk: best, gp };
  }
  function ripple(worldPoint) { const lp = cur.glass.worldToLocal(worldPoint.clone()); U.uTaps.value[tapI++ % NT].set(lp.x, lp.y, lp.z, (t0() - startT) / 1000); }
  function domRipple(x, y) { const e = document.createElement("i"); e.style.left = x + "px"; e.style.top = y + "px"; ripLayer.appendChild(e); setTimeout(() => e.remove(), 1300); }
  function onTap(cx, cy) {
    const { pk, gp } = hit(cx, cy);
    if (pk) { A.sfx("card", 0.6); const r = canvas.getBoundingClientRect(); domRipple(cx - r.left, cy - r.top); if (S.sel === pk.id) { select(pk.id); } pickFood(pk.id); S.lastTap = "food:" + pk.id; }
    else { if (gp) { ripple(gp); A.sfx("tab", 0.25); S.lastTap = "glass"; } else { const r = canvas.getBoundingClientRect(); domRipple(cx - r.left, cy - r.top); S.lastTap = "water"; }
      if (S.sel) { select(null); if (A.sheet && A.sheet.isOpen()) A.sheet.close(); } }
    S.taps = (S.taps || 0) + 1;
  }
  const ptrs = new Map(); let g1 = null, g2 = null;
  canvas.addEventListener("pointerdown", e => { try { canvas.setPointerCapture(e.pointerId); } catch (x) {} ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (ptrs.size === 1) g1 = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, t: performance.now(), moved: false }; else { g1 && (g1.moved = true); const [a, b] = [...ptrs.values()]; g2 = { d: Math.hypot(a.x - b.x, a.y - b.y), z: view.zoomT, cy: (a.y + b.y) / 2 }; } });
  canvas.addEventListener("pointermove", e => { const p = ptrs.get(e.pointerId); if (!p) return; p.x = e.clientX; p.y = e.clientY;
    if (ptrs.size >= 2 && g2) { const [a, b] = [...ptrs.values()]; const d = Math.hypot(a.x - b.x, a.y - b.y); view.zoomT = THREE.MathUtils.clamp(g2.z * d / g2.d, 0.85, 3.2); const cy = (a.y + b.y) / 2, cx = (a.x + b.x) / 2; view.tyT = THREE.MathUtils.clamp(view.tyT + (cy - g2.cy) * 0.0016 / view.zoomT, 0.2, 1.6); view.txT = THREE.MathUtils.clamp(view.txT - (cx - (g2.cx ?? cx)) * 0.0016 / view.zoomT, -0.35, 0.35); g2.cy = cy; g2.cx = cx; return; }
    if (!g1) return; const dx = e.clientX - g1.lx, dy = e.clientY - g1.ly; g1.lx = e.clientX; g1.ly = e.clientY;
    if (Math.hypot(e.clientX - g1.x, e.clientY - g1.y) > 9) g1.moved = true;
    if (g1.moved) { view.yaw += dx * 0.011; view.yawV = dx * 0.011; view.pitch = THREE.MathUtils.clamp(view.pitch + dy * 0.004, -0.35, 0.45); view.idleHold = 2.5; } });
  const up = e => { const had = ptrs.delete(e.pointerId); if (ptrs.size < 2) g2 = null; if (!had || !g1) return; const d = g1; if (ptrs.size === 0) { g1 = null; if (!d.moved) onTap(e.clientX, e.clientY); } };
  canvas.addEventListener("pointerup", up); canvas.addEventListener("pointercancel", e => { ptrs.delete(e.pointerId); g1 = null; g2 = null; });
  canvas.addEventListener("wheel", e => { e.preventDefault(); view.zoomT = THREE.MathUtils.clamp(view.zoomT * Math.exp(-e.deltaY * 0.0012), 0.85, 3.2); }, { passive: false });
  canvas.addEventListener("touchmove", e => { if (e.cancelable) e.preventDefault(); }, { passive: false });

  // ---------- кадр ----------
  function frame(now, skipRender) {
    if (!manual && active) raf = requestAnimationFrame(frame);
    if (!active || !renderer || document.hidden) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now; const t = (now - startT) / 1000;
    U.uTime.value = t; if (bg) bg.material.uniforms.uTime.value = t; halo && (halo.material.uniforms.uTime.value = t);
    if (cur) { cur.bub.material.uniforms.uTime.value = t;
      // поворот: вращение пальцем + инерция; без касаний — мягкое покачивание
      if (!g1) { view.yaw += view.yawV; view.yawV *= 0.93; } view.idleHold = Math.max(0, (view.idleHold || 0) - dt);
      const sway = reduce || /[?&]still/.test(qs) ? 0 : Math.sin(t * 0.32) * 0.28 * (view.idleHold > 0 ? 0 : 1);
      view.sway = (view.sway || 0) + (sway - (view.sway || 0)) * Math.min(1, dt * 2); if (!g1) view.yaw *= Math.pow(0.9, dt * (S.sel ? 0 : 0.5));
      body.rotation.set(view.pitch, view.yaw + view.sway, 0);
      // выбор: сглаженная «яркость» и подъём
      let any = 0;
      for (const F of Object.values(cur.foods)) {
        const tg = F.target || 0; F.amt = (F.amt || 0) + (tg - (F.amt || 0)) * Math.min(1, dt * 7); if (F.amt > 0.001) any = Math.max(any, F.amt);
        const pulse = 0.5 + 0.5 * Math.sin(t * 4.2), ei = F.amt * (0.35 + 0.35 * pulse);
        for (const m of F.mats) { if (m.emissive) { m.emissive.set(F.def.dot); m.emissiveIntensity = ei; } }
        for (const ent of F.meshes) { ent.spinV *= Math.pow(0.04, dt); ent.spin += ent.spinV * dt; ent.spin *= Math.pow(0.25, dt);
          ent.mesh.rotation.y = ent.rotY + ent.spin + (reduce ? 0 : Math.sin(t * 0.9 + ent.y0 * 20) * 0.05) + F.amt * t * 0.9 * (tg ? 1 : 0);
          ent.mesh.position.y = ent.y0 + (reduce ? 0 : Math.sin(t * 1.1 + ent.mesh.position.x * 30) * 0.0015) + F.amt * 0.016; ent.mesh.scale.setScalar(ent.base * (1 + F.amt * 0.14));
          if (ent.glowSprite) ent.glowSprite.material.opacity = reduce ? 0.65 : 0.55 + 0.25 * Math.sin(t * 2.2) + F.amt * 0.6; }
      }
      halo.material.uniforms.uAmt.value = Math.min(1, any * (0.6 + 0.4 * (0.5 + 0.5 * Math.sin(t * 4.2))) * 1.6);
    }
    // камера: пружинный зум к цели; сдвиг под шторку
    const k = 1 - Math.pow(0.0008, dt); view.zoom += (view.zoomT - view.zoom) * k; view.ty += (view.tyT - view.ty) * k; view.insetS += (view.inset - view.insetS) * k;
    view.tx += (view.txT - view.tx) * k; applyView(); camera.position.set(view.tx, view.ty + 0.04, camDist); camera.lookAt(view.tx, view.ty, 0);
    if (!skipRender) renderer.render(scene, camera);
    if (cur && !S.firstFrame && !skipRender) { S.firstFrame = Math.round(performance.now()); root.classList.add("fb-live"); }
    if (cur && !skipRender) { frames++; acc += dt;
      if (frames === 90) { const ms = acc / frames * 1000; S.perf["avgMs" + step] = +ms.toFixed(1);
        if (A.quality === "auto" && ms > 28 && step < 2) { step++; if (step === 1) { dpr = 1; renderer.transmissionResolutionScale = 0.4; resize(); } else setQuality(true); }
        frames = 0; acc = 0; } }
    S.perf.calls = renderer.info.render.calls; S.perf.renderTris = renderer.info.render.triangles; S.perf.dpr = dpr;
  }

  // ---------- публичное ----------
  async function show() {
    if (!renderer) return; active = true; root.hidden = false; root.classList.remove("fb-live-off"); initGL(); paintText(); root.classList.toggle("fb-has", !!cur);
    loadEl.hidden = !!cur; startT = startT || t0(); last = t0(); resize();
    if (!manual) cancelAnimationFrame(raf), (raf = requestAnimationFrame(frame));
    const sex = A.sex(); S.sex = sex; S.state = "loading";
    try { const s = await ensureSex(sex); if (A.sex() !== sex) return; swapSex(s); loadEl.hidden = true; root.classList.add("fb-has"); S.state = "ready"; }
    catch (e) { S.error = String(e); loadEl.hidden = true; S.state = "error"; console.warn("fruitbody", e); }
  }
  function swapSex(s) { for (const x of Object.values(sexes)) x.grp.visible = false; s.grp.visible = true; cur = s; select(S.sel && cur.foods[S.sel] ? S.sel : null); if (!S.sel) { halo.geometry.setDrawRange(0, 0); } }
  function hide() { if (!active) return; active = false; root.hidden = true; cancelAnimationFrame(raf); S.sel = null; view.zoomT = 1; view.tyT = 0.86; view.txT = 0; view.tx = 0; view.zoom = 1; view.ty = 0.86; if (cur) for (const F of Object.values(cur.foods)) { F.target = 0; F.amt = 0; } }
  async function setSex(s) { S.sex = s; if (!active) return; try { const x = await ensureSex(s); if (A.sex() === s) { swapSex(x); if (A.sheet && A.sheet.isOpen() && S.sel) openCard(S.sel); } } catch (e) { S.error = String(e); } }
  function setLang() { paintText(); if (active && S.sel && A.sheet && A.sheet.isOpen()) openCard(S.sel); }
  function setInset(px) { view.inset = Math.max(0, px || 0); }
  function destroy() { active = false; cancelAnimationFrame(raf); removeEventListener("resize", resize); scene.traverse(m => { m.geometry && m.geometry.dispose(); const mm = m.material; (Array.isArray(mm) ? mm : mm ? [mm] : []).forEach(x => { x.map && x.map.dispose(); x.dispose(); }); }); scene.environment && scene.environment.dispose(); renderer && renderer.dispose(); root.remove(); }
  S.step = (ms = 33, n = 1) => { const a = performance.now(); for (let i = 0; i < n; i++) { fakeNow += ms; frame(fakeNow, i < n - 1); } return performance.now() - a; };
  S.screenOf = (id) => { if (!cur) return null; const F = cur.foods[id]; if (!F || !F.picks.length) return null; const r = canvas.getBoundingClientRect(); body.updateMatrixWorld(true); camera.updateMatrixWorld(true);
    const res = F.picks.map(pk => { const v = new THREE.Vector3(pk.x, pk.y, pk.z); if (pk.ent) { v.copy(pk.ent.mesh.position).add(pk.ent.mesh.geometry.boundingSphere.center.clone().multiplyScalar(pk.ent.base).applyEuler(pk.ent.mesh.rotation)); } v.applyMatrix4(body.matrixWorld).project(camera); return [(v.x * 0.5 + 0.5) * r.width + r.left, (-v.y * 0.5 + 0.5) * r.height + r.top, v.z]; }); return res; };
  S.pickFood = pickFood; S.select = select; S.view = view; S.sexes = sexes; S.cardHTML = cardHTML;
  S.counts = () => cur && Object.fromEntries(Object.entries(cur.foods).map(([k, F]) => [k, F.picks.length]));
  return { show, hide, get active() { return active; }, setSex, setLang, select, setInset, destroy, el: root, foods: FOODS, cardHTML, S };
}
