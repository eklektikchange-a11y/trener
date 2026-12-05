// Eklektik Body — реалистичные локации Зал / Дома / Улица.
// Фон: настоящая фотопанорама (Poly Haven, CC0), «посаженная» на пол (grounded skybox), — даёт глубину и масштаб.
// Вблизи модели: PBR-пол с реальными текстурами (Poly Haven, CC0), 3D-снаряды в реальных размерах,
// мягкие контактные тени (модель — динамическая, снаряды — запекаются один раз).
// Снаряды освещаются той же панорамой (IBL), поэтому сидят «в кадре» фото. Модель и её шейдеры не трогаем:
// scene.environment остаётся прежним (RoomEnvironment), модель освещается как раньше.
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/three/addons/RoundedBoxGeometry.js";
import { mergeGeometries } from "./vendor/three/utils/BufferGeometryUtils.js";

const BASE = new URL("./assets/env/", import.meta.url).href;
const texLoader = new THREE.TextureLoader();
const loadTex = (name, srgb = false) => new Promise((res, rej) => texLoader.load(BASE + name, t => { if (srgb) t.colorSpace = THREE.SRGBColorSpace; res(t); }, undefined, rej));

// ---------- фотопанорама на полу (как three/addons GroundedSkybox, r181) ----------
function groundedSkybox(map, height, radius, res = 96) {
  const geo = new THREE.SphereGeometry(radius, 2 * res, res); geo.scale(1, 1, -1);
  const pos = geo.getAttribute("position"), v = new THREE.Vector3();
  for (let i = 0; i < pos.count; i++) {
    v.fromBufferAttribute(pos, i);
    if (v.y < 0) { const y1 = -height * 3 / 2; const f = v.y < y1 ? -height / v.y : (1 - v.y * v.y / (3 * y1 * y1)); v.multiplyScalar(f); v.toArray(pos.array, 3 * i); }
  }
  pos.needsUpdate = true;
  const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map, depthWrite: false, toneMapped: false, fog: false }));
  m.position.y = height - 0.01; m.renderOrder = -10; m.name = "env-pano";
  return m;
}

// ---------- мягкие контактные тени (по мотивам three.js webgl_shadow_contact) ----------
const BLUR_VS = "varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }";
const blurFS = dir => `uniform sampler2D tDiffuse; uniform float d; varying vec2 vUv;
void main(){ vec4 s = vec4(0.0); vec2 o = ${dir};
  s += texture2D(tDiffuse, vUv - 4.0 * o) * 0.051; s += texture2D(tDiffuse, vUv - 3.0 * o) * 0.0918; s += texture2D(tDiffuse, vUv - 2.0 * o) * 0.12245;
  s += texture2D(tDiffuse, vUv - 1.0 * o) * 0.1531; s += texture2D(tDiffuse, vUv) * 0.1633; s += texture2D(tDiffuse, vUv + 1.0 * o) * 0.1531;
  s += texture2D(tDiffuse, vUv + 2.0 * o) * 0.12245; s += texture2D(tDiffuse, vUv + 3.0 * o) * 0.0918; s += texture2D(tDiffuse, vUv + 4.0 * o) * 0.051;
  gl_FragColor = s; }`;
class ContactShadow {
  constructor({ w, h, res = 256, height = 2, darkness = 1.6, opacity = 0.85, blur = 2.5, y = 0.003, x = 0, z = 0 }) {
    Object.assign(this, { w, h, res, blur, darkness });
    this.rt = new THREE.WebGLRenderTarget(res, res); this.rt.texture.generateMipmaps = false;
    this.rtB = new THREE.WebGLRenderTarget(res, res); this.rtB.texture.generateMipmaps = false;
    const geo = new THREE.PlaneGeometry(w, h).rotateX(Math.PI / 2);
    this.plane = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: this.rt.texture, transparent: true, opacity, depthWrite: false, toneMapped: false }));
    this.plane.scale.y = -1; this.plane.position.set(x, y, z); this.plane.renderOrder = -4; this.plane.name = "env-contact-shadow";
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0, height);
    this.cam.rotation.x = Math.PI / 2; this.cam.position.set(x, y, z); this.cam.updateMatrixWorld();
    this.depth = new THREE.MeshDepthMaterial(); this.depth.depthTest = this.depth.depthWrite = false;
    const dk = { value: darkness };
    this.depth.onBeforeCompile = s => { s.uniforms.darkness = dk; s.fragmentShader = "uniform float darkness;\n" + s.fragmentShader.replace("gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );", "gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );"); };
    this.depth.customProgramCacheKey = () => "env-contact-depth";
    this.blurH = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, d: { value: 0 } }, vertexShader: BLUR_VS, fragmentShader: blurFS("vec2(d, 0.0)"), depthTest: false, depthWrite: false });
    this.blurV = new THREE.ShaderMaterial({ uniforms: { tDiffuse: { value: null }, d: { value: 0 } }, vertexShader: BLUR_VS, fragmentShader: blurFS("vec2(0.0, d)"), depthTest: false, depthWrite: false });
    this.quad = new THREE.Mesh(geo); this.quad.position.copy(this.cam.position); this.quad.updateMatrixWorld();
  }
  _blur(renderer, amount) {
    const q = this.quad;
    q.material = this.blurH; this.blurH.uniforms.tDiffuse.value = this.rt.texture; this.blurH.uniforms.d.value = amount / this.res;
    renderer.setRenderTarget(this.rtB); renderer.render(q, this.cam);
    q.material = this.blurV; this.blurV.uniforms.tDiffuse.value = this.rtB.texture; this.blurV.uniforms.d.value = amount / this.res;
    renderer.setRenderTarget(this.rt); renderer.render(q, this.cam);
  }
  // scene — то, что отбрасывает тень (сцена целиком; всё лишнее заранее скрыто)
  render(renderer, scene) {
    const prevRT = renderer.getRenderTarget(), prevAlpha = renderer.getClearAlpha(), prevColor = renderer.getClearColor(new THREE.Color());
    const bg = scene.background, fog = scene.fog, ov = scene.overrideMaterial, auto = renderer.autoClear, sh = renderer.shadowMap.autoUpdate;
    scene.background = null; scene.fog = null; scene.overrideMaterial = this.depth; renderer.autoClear = true; renderer.shadowMap.autoUpdate = false;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.rt); renderer.clear(); renderer.render(scene, this.cam);
    scene.overrideMaterial = ov;
    this._blur(renderer, this.blur); this._blur(renderer, this.blur * 0.4);
    renderer.setRenderTarget(prevRT); renderer.setClearColor(prevColor, prevAlpha);
    scene.background = bg; scene.fog = fog; renderer.autoClear = auto; renderer.shadowMap.autoUpdate = sh;
  }
  dispose() { this.rt.dispose(); this.rtB.dispose(); this.depth.dispose(); this.blurH.dispose(); this.blurV.dispose(); this.plane.geometry.dispose(); this.plane.material.dispose(); }
}

// ---------- материалы окружения: свет только от панорамы (IBL), «прямые» лампы приложения ослаблены ----------
const ENV_GAIN = 1.0; // LDR-панорама без tone mapping: подтягиваем IBL, чтобы пол/снаряды совпали по яркости с фото
function makeMats(envTex, rotY, uDirect) {
  const list = [];
  const mat = (p) => {
    const { envI = 1, ...rest } = p;
    const m = new THREE.MeshStandardMaterial({ ...rest, envMap: envTex, envMapIntensity: envI * ENV_GAIN });
    m.envMapRotation.set(0, rotY, 0); m.toneMapped = false;
    m.onBeforeCompile = s => { s.uniforms.uDirect = uDirect;
      s.fragmentShader = "uniform float uDirect;\n" + s.fragmentShader.replace("#include <lights_fragment_begin>", "#include <lights_fragment_begin>\n\treflectedLight.directDiffuse *= uDirect; reflectedLight.directSpecular *= uDirect; irradiance *= uDirect;"); };
    m.customProgramCacheKey = () => "env-realism";
    list.push(m); return m;
  };
  return { mat, list };
}

// ---------- простая «лепка» снарядов; потом всё сливается по материалам (мало draw calls) ----------
function kit(group) {
  let T = group;
  const add = (geo, m, x = 0, y = 0, z = 0, rx = 0, ry = 0, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.set(rx, ry, rz); T.add(o); return o; };
  const K = {
    add,
    rbox: (w, h, d, r, m, x, y, z, ry = 0) => add(new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2, h / 2, d / 2)), m, x, y, z, 0, ry),
    cylX: (r, l, m, x, y, z, seg = 24) => add(new THREE.CylinderGeometry(r, r, l, seg), m, x, y, z, 0, 0, Math.PI / 2),
    cylY: (r, l, m, x, y, z, seg = 24) => add(new THREE.CylinderGeometry(r, r, l, seg), m, x, y, z),
    cylZ: (r, l, m, x, y, z, seg = 24) => add(new THREE.CylinderGeometry(r, r, l, seg), m, x, y, z, Math.PI / 2),
    group(x, z, ry, build, y = 0) { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; const prev = T; T = g; build(); T = prev; T.add(g); return g; },
  };
  return K;
}
function mergeByMaterial(root) {
  root.updateMatrixWorld(true);
  const by = new Map();
  root.traverse(o => { if (!o.isMesh) return; const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone(); g.applyMatrix4(o.matrixWorld);
    for (const k of Object.keys(g.attributes)) if (!["position", "normal", "uv"].includes(k)) g.deleteAttribute(k);
    (by.get(o.material) || by.set(o.material, []).get(o.material)).push(g); });
  const out = new THREE.Group();
  for (const [m, gs] of by) { const g = mergeGeometries(gs, false); gs.forEach(x => x.dispose()); const mesh = new THREE.Mesh(g, m); out.add(mesh); }
  root.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
  return out;
}
// кетлбел: литой корпус (Lathe) + ручка
function kettlebell(K, m, x, z, s = 1) {
  const pts = []; for (let i = 0; i <= 16; i++) { const a = -Math.PI / 2 + i / 16 * Math.PI * 0.92; pts.push(new THREE.Vector2(Math.max(0.001, Math.cos(a) * 0.11 * s), (Math.sin(a) + 1) * 0.105 * s)); }
  pts[0].set(0.001, 0.004 * s); pts.splice(1, 0, new THREE.Vector2(0.07 * s, 0)); 
  K.add(new THREE.LatheGeometry(pts, 28), m, x, 0, z);
  K.add(new THREE.TorusGeometry(0.068 * s, 0.017 * s, 10, 28, Math.PI), m, x, 0.245 * s, z);
  for (const d of [-1, 1]) K.add(new THREE.CylinderGeometry(0.017 * s, 0.02 * s, 0.07 * s, 12), m, x + d * 0.068 * s, 0.215 * s, z);
}
// гантель с шестигранными «блинами» (hex dumbbell) — лежит на полу вдоль X
function hexDumbbell(K, rubber, chrome, x, y0, z, r = 0.075, ry = 0) {
  K.group(x, z, ry, () => {
    const y = y0 + r * Math.cos(Math.PI / 6);
    for (const d of [-1, 1]) { K.add(new THREE.CylinderGeometry(r, r, 0.075, 6), rubber, d * 0.105, y, 0, Math.PI / 2, 0, 0).rotation.set(0, 0, Math.PI / 2); K.cylX(0.02, 0.012, chrome, d * 0.148, y, 0, 16); }
    K.cylX(0.016, 0.15, chrome, 0, y, 0, 16);
  });
}

// ================= ЗАЛ =================
function gymProps(K, M) {
  const powder = M.mat({ color: 0x141518, roughness: 0.42, metalness: 0.55 });
  const chrome = M.mat({ color: 0xd8dde3, roughness: 0.22, metalness: 1, envI: 1.1 });
  const rubber = M.mat({ color: 0x121214, roughness: 0.78, metalness: 0 });
  const iron = M.mat({ color: 0x1b1b1e, roughness: 0.55, metalness: 0.35 });
  const vinyl = M.mat({ color: 0x9a1c1f, roughness: 0.42, metalness: 0, envI: 0.9 });
  // штанга с бамперами за моделью (олимпийский гриф 2.2 м, блины Ø45 см)
  K.group(0.15, -1.75, 0.06, () => {
    K.cylX(0.014, 1.31, chrome, 0, 0.225, 0, 20);
    for (const d of [-1, 1]) {
      K.cylX(0.025, 0.42, chrome, d * 0.87, 0.225, 0, 20); K.cylX(0.035, 0.03, chrome, d * 0.66, 0.225, 0, 20);
      K.cylX(0.225, 0.065, rubber, d * 0.715, 0.225, 0, 48); K.cylX(0.225, 0.065, rubber, d * 0.785, 0.225, 0, 48);
      K.cylX(0.052, 0.14, chrome, d * 0.75, 0.225, 0, 24);
    }
  });
  // стойка-гантельница (2 яруса) слева сзади
  K.group(-1.55, -3.1, 0.12, () => {
    for (const dx of [-0.8, 0.8]) { K.rbox(0.06, 0.82, 0.06, 0.008, powder, dx, 0.41, 0.17); K.rbox(0.06, 0.62, 0.06, 0.008, powder, dx, 0.31, -0.2); K.rbox(0.06, 0.05, 0.6, 0.008, powder, dx, 0.025, 0); }
    K.rbox(1.66, 0.04, 0.3, 0.008, powder, 0, 0.78, 0.15); K.rbox(1.66, 0.04, 0.3, 0.008, powder, 0, 0.5, -0.2);
    for (let i = 0; i < 5; i++) { const x = -0.64 + i * 0.32; hexDumbbell(K, rubber, chrome, x, 0.8, 0.15, 0.055 + i * 0.006, Math.PI / 2); hexDumbbell(K, rubber, chrome, x, 0.52, -0.2, 0.075 + i * 0.006, Math.PI / 2); }
  });
  // горизонтальная скамья справа
  K.group(1.35, -2.35, -0.35, () => {
    K.rbox(0.3, 0.075, 1.2, 0.03, vinyl, 0, 0.44, 0); K.rbox(0.26, 0.03, 1.15, 0.01, powder, 0, 0.39, 0);
    for (const dz of [-0.48, 0.48]) { K.rbox(0.06, 0.36, 0.06, 0.01, powder, 0, 0.2, dz); K.rbox(0.48, 0.05, 0.07, 0.012, powder, 0, 0.025, dz); }
  });
  kettlebell(K, iron, -0.7, -0.9, 1); kettlebell(K, iron, -0.95, -1.05, 1.15);
  hexDumbbell(K, rubber, chrome, 0.75, 0.012, -0.65, 0.07, 0.3); hexDumbbell(K, rubber, chrome, 0.82, 0.012, -0.95, 0.07, 0.22);
  // стопка бамперов у стойки
  for (let i = 0; i < 3; i++) K.cylY(0.225, 0.065, rubber, -2.3, 0.0325 + i * 0.066, -1.7, 48);
}
// ================= УЛИЦА =================
function outProps(K, M) {
  const paint = M.mat({ color: 0x3d74a3, roughness: 0.45, metalness: 0.25 });
  const steel = M.mat({ color: 0xc9ced4, roughness: 0.3, metalness: 1 });
  const cap = M.mat({ color: 0x1a1a1a, roughness: 0.6 });
  const post = (x, z, h) => { K.cylY(0.045, h, paint, x, h / 2, z, 24); K.cylY(0.05, 0.02, cap, x, h + 0.01, z, 24); K.cylY(0.09, 0.012, paint, x, 0.026, z, 24); };
  // турник трёх уровней за моделью (трубы Ø89, перекладина Ø32)
  K.group(-0.25, -2.7, 0, () => { post(-1.3, 0, 2.6); post(-0.1, 0, 2.6); post(1.1, 0, 2.3); K.cylX(0.016, 1.2, steel, -0.7, 2.45, 0, 18); K.cylX(0.016, 1.2, steel, 0.5, 2.1, 0, 18); });
  // брусья справа (h 1.25, ширина 0.55, длина 2 м)
  K.group(1.9, -1.0, 0.12, () => { for (const dx of [-0.275, 0.275]) { for (const dz of [-0.85, 0.85]) post(dx, dz, 1.2); K.cylZ(0.022, 2.1, steel, dx, 1.25, 0, 18); } });
  // шведская стенка слева
  K.group(-2.1, -1.3, -0.25, () => { post(-0.45, 0, 2.6); post(0.45, 0, 2.6); for (let i = 0; i < 9; i++) K.cylX(0.014, 0.9, steel, 0, 0.3 + i * 0.27, 0, 14); });
  // скамья для пресса (наклонная) справа сзади
  K.group(1.2, -3.3, -0.5, () => { const g = K.rbox(0.32, 0.06, 1.5, 0.02, M.mat({ color: 0x5b3a22, roughness: 0.7 }), 0, 0.5, 0); g.rotation.x = 0.33; post(0, -0.62, 0.78); post(0, 0.62, 0.3); });
}
// ================= ДОМА =================
function homeProps(K, M) {
  const mat = M.mat({ color: 0x6a5a9e, roughness: 0.9 });
  const neo = M.mat({ color: 0x2c7e8a, roughness: 0.75 });
  const chrome = M.mat({ color: 0xd8dde3, roughness: 0.25, metalness: 1 });
  const iron = M.mat({ color: 0x1b1b1e, roughness: 0.55, metalness: 0.35 });
  const foam = M.mat({ color: 0x1d1f22, roughness: 0.85 });
  K.rbox(0.61, 0.006, 1.83, 0.003, mat, 0, 0.003, -0.25); // коврик 61×183 см под моделью
  hexDumbbell(K, neo, chrome, 0.6, 0, -0.75, 0.05, 0.25); hexDumbbell(K, neo, chrome, 0.66, 0, -1.0, 0.05, 0.1);
  kettlebell(K, iron, -0.62, -0.95, 0.9);
  K.cylX(0.075, 0.45, foam, -0.55, 0.075, -1.55, 32); // ролл
}

const ROOMS = {
  gym: { pano: "gym-pano.webp", h: 1.7, r: 22, rotY: 1.75, floor: { tex: "gym-floor", kind: "pad", w: 3.4, d: 3.4, top: 0.012, tile: 1.0, tint: 0xffffff, bright: 1.5, z: -0.6 }, props: gymProps,
         shadowArea: [9, 9, 0, -1.5], bounds: { r: 4.6, yMin: 0.15, yMax: 2.8, maxDist: 5.4 } },
  outdoor: { pano: "out-pano.webp", h: 1.75, r: 30, rotY: 1.38, floor: { tex: "out-pad", kind: "pad", w: 6.4, d: 5.2, top: 0.02, tile: 1.6, tint: 0xa0a0a0, z: -1.2, curb: true },
         patch: { tex: "out-asphalt", r: 7, fade: 4.5, tile: 2.2, tint: 0x8a8a8a }, props: outProps, shadowArea: [9, 9, 0, -1.5], bounds: { r: 4.8, yMin: 0.15, yMax: 3.2, maxDist: 5.6 } },
  // Lebombo (CC0, polyhaven.com/a/lebombo): светлая пустая комната, без мебели у камеры.
  // rotY 3.46 — солнечная стена за моделью, окно сбоку (u_behind = 0.25 + rotY/2π ≈ 0.80).
  home: { pano: "home-pano.webp", h: 1.55, r: 8, rotY: 3.46, patch: { tex: "home-floor", r: 3.6, fade: 2.0, tile: 1.8, tint: 0xe8d4b0, bright: 1.2 }, props: homeProps,
         shadowArea: [5, 5, 0, -0.8], bounds: { r: 3.6, yMin: 0.15, yMax: 2.5, maxDist: 4.4 } },
};
export const ENV_KINDS = Object.keys(ROOMS);

function radialAlpha(inner, outer) {
  const c = document.createElement("canvas"); c.width = c.height = 256; const g = c.getContext("2d");
  const gr = g.createRadialGradient(128, 128, 128 * inner / outer, 128, 128, 128); gr.addColorStop(0, "#fff"); gr.addColorStop(1, "#000");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256); const t = new THREE.CanvasTexture(c); return t;
}
async function floorMat(M, name, repeat, tint, extra = {}, bright = 1) {
  const [col, nrm, arm] = await Promise.all([loadTex(name + "-col.webp", true), loadTex(name + "-nrm.webp"), loadTex(name + "-arm.webp")]);
  for (const t of [col, nrm, arm]) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); t.anisotropy = 8; }
  const m = M.mat({ map: col, normalMap: nrm, roughnessMap: arm, aoMap: arm, color: tint, roughness: 1, metalness: 0, ...extra }); m.color.multiplyScalar(bright); return m;
}

/**
 * Строит реалистичную локацию. ctx = { renderer, scene, pmrem }.
 * Возвращает THREE.Group c userData: { bounds, fog: null, tick(), dispose(), realism: true }.
 */
export async function buildEnv(kind, ctx) {
  const R = ROOMS[kind] || ROOMS.gym, { renderer, scene } = ctx;
  const g = new THREE.Group(); g.name = "env-real-" + kind;
  const [pano, small] = await Promise.all([loadTex(R.pano, true), loadTex(R.pano.replace("-pano", "-env"), true)]);
  pano.generateMipmaps = false; pano.minFilter = THREE.LinearFilter;
  // IBL из 512×256 (дёшево по памяти). Отдельный PMREMGenerator: в r181 повторное использование генератора
  // после fromScene() другого размера даёт чёрные размытые мипы (проверено), поэтому свой и сразу dispose.
  const gen = new THREE.PMREMGenerator(renderer); const envRT = gen.fromEquirectangular(small); gen.dispose();
  const envTex = envRT.texture; small.dispose();
  const uDirect = { value: 0.18 };
  const M = makeMats(envTex, R.rotY, uDirect);
  const sky = groundedSkybox(pano, R.h, R.r); sky.rotation.y = R.rotY; g.add(sky);

  const tasks = [];
  let top = 0;
  if (R.patch) tasks.push((async () => {
    const p = R.patch, m = await floorMat(M, p.tex, [2 * p.r / p.tile, 2 * p.r / p.tile], p.tint, { alphaMap: radialAlpha(p.fade, p.r), transparent: true, depthWrite: false }, p.bright || 1);
    const mesh = new THREE.Mesh(new THREE.CircleGeometry(p.r, 64), m); mesh.rotation.x = -Math.PI / 2; mesh.position.y = 0.001; mesh.renderOrder = -6; g.add(mesh);
  })());
  if (R.floor) tasks.push((async () => {
    const f = R.floor; top = f.top;
    const m = await floorMat(M, f.tex, [f.w / f.tile, f.d / f.tile], f.tint, {}, f.bright || 1);
    const pad = new THREE.Mesh(new RoundedBoxGeometry(f.w, f.top, f.d, 2, Math.min(0.006, f.top / 2)), m);
    // UV сверху = мировые метры / tile (у RoundedBox UV 0..1 на грань)
    pad.position.set(0, f.top / 2, f.z || 0); g.add(pad);
    if (f.curb) { const cm = M.mat({ color: 0x8d8a84, roughness: 0.9 }); const cw = 0.1, ch = 0.07;
      for (const [w, d, x, z] of [[f.w + 2 * cw, cw, 0, -f.d / 2 - cw / 2], [f.w + 2 * cw, cw, 0, f.d / 2 + cw / 2], [cw, f.d, -f.w / 2 - cw / 2, 0], [cw, f.d, f.w / 2 + cw / 2, 0]]) {
        const c = new THREE.Mesh(new RoundedBoxGeometry(w, ch, d, 2, 0.012), cm); c.position.set(x, ch / 2, z + (f.z || 0)); g.add(c); } }
  })());
  await Promise.all(tasks);

  // снаряды
  const raw = new THREE.Group(); R.props(kit(raw), M);
  raw.traverse(o => { if (o.isMesh && top) o.position.y += 0; });
  raw.position.y = top; // всё стоит на покрытии
  const props = mergeByMaterial(raw); props.position.y = 0; g.add(props);

  // запечённая тень от снарядов (один раз)
  const [sw, sd, sx, sz] = R.shadowArea;
  const propShadow = new ContactShadow({ w: sw, h: sd, res: 512, height: 2.6, darkness: 1.25, opacity: 0.8, blur: 3.0, y: top + 0.002, x: sx, z: sz });
  { const tmp = new THREE.Scene(); tmp.add(props); propShadow.render(renderer, tmp); g.add(props); }
  g.add(propShadow.plane);
  // динамическая тень модели
  const bodyShadow = new ContactShadow({ w: 2.6, h: 2.6, res: 256, height: 1.9, darkness: 1.7, opacity: 0.92, blur: 2.2, y: top + 0.004 });
  g.add(bodyShadow.plane);

  g.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.raycast = () => {}; } });
  let frame = 0;
  g.userData = {
    realism: true, kind, fog: null, bounds: R.bounds,
    // вызывать перед renderer.render(scene, camera); модель обновляет тень раз в 3 кадра
    tick() {
      if (frame++ % 3) return;
      const vis = g.visible; g.visible = false;
      const hid = []; for (const k of ["disc", "ring"]) { const o = scene.userData[k]; if (o && o.visible) { o.visible = false; hid.push(o); } }
      bodyShadow.render(renderer, scene);
      g.visible = vis; hid.forEach(o => (o.visible = true));
    },
    dispose() {
      propShadow.dispose(); bodyShadow.dispose(); envRT.dispose(); pano.dispose();
      M.list.forEach(m => { for (const k of ["map", "normalMap", "roughnessMap", "aoMap", "alphaMap"]) m[k]?.dispose(); m.dispose(); });
      g.traverse(o => { if (o.isMesh) o.geometry.dispose(); });
    },
  };
  if (scene.userData.ring) scene.userData.ring.visible = false; // неоновое кольцо «платформы» в фото-сцене выглядит чужеродно
  return g;
}
