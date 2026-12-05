// muscles-realism.js — реалистичные мышцы слоя «Мышцы» (Eklektik Body).
// • направление волокон для каждой вершины (запечено: главная ось части / сходимость веера к сухожилию / явные правила
//   для косых, прямой мышцы живота, зубчатой, круговых мышц) → тонкая исчерченность вдоль волокон;
// • маска сухожилий/апоневрозов (по имени части + анатомические правила: сухожильный ромб трапеции, пояснично-грудная фасция,
//   белая линия и сухожильные перемычки пресса, сухожилия предплечья/голени, ахиллово, сухожилие трицепса…) → перламутрово-белые;
// • запечённый AO по щелям между мышцами;
// • подсветка: основная (pm) — ярко-оранжевая, вторичная (sm) — светлее, оранжево-янтарная, с мягким свечением.
// Архитектура как у lungs-state.js / organs.js: вшивается в существующий patch() через onBeforeCompile,
// ВЫЗЫВАТЬ ПОСЛЕДНИМ: ctl.extendShader(sh); mat.customProgramCacheKey = () => ctl.cacheKey ("trener-muscles").
// Использует из patch() приложения: атрибут partId, локальные `hi` (подсветка из uPartHi) — оба уже есть в app.js.
import * as THREE from "three";

const DEF = {
  baseUrl: "assets/muscles/",
  belly: [0x7a1c17, 0xa8322a, 0xc4473b],       // тёмная борозда пучка → тело → блик (sRGB)
  tendon: [0xd6cabb, 0xfaf5ec],                 // сухожилие: тень → перламутр
  hiPrimary: [0xff8c12, 0xffd23a],              // выбранная мышца: брюшко → сухожильная часть
  hiSecondary: [0xffb45a, 0xffe09a],            // вторичные мышцы
  detailTile: 0.072,                            // размер тайла детали в локальных единицах меша (≈ 6 см)
  stretch: 14.0, tendonStretch: 32.0,            // во сколько раз «растянут» шум вдоль волокна
  bump: 1.0,
};
const ALL = new Set();   // все подключённые контроллеры (male/female) — для setMuscleHighlight без аргумента-цели

const lin = (hex) => new THREE.Color(hex);    // THREE.Color(hex) → линейное пространство (ColorManagement)

export function createMuscles(opts = {}) {
  const o = { ...DEF, ...opts };
  const grey = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); grey.needsUpdate = true;
  const U = {
    uMusOn: { value: 1 }, uMusDetail: { value: grey }, uMusCtr: { value: null }, uMusTile: { value: 1 / o.detailTile },
    uMusStretch: { value: new THREE.Vector2(1 / o.stretch, 1 / o.tendonStretch) }, uMusBump: { value: o.bump },
    uMusBelly: { value: o.belly.map(lin) }, uMusTendon: { value: o.tendon.map(lin) },
    uMusHiP: { value: o.hiPrimary.map(lin) }, uMusHiS: { value: o.hiSecondary.map(lin) },
    uMusTime: opts.timeUniform || { value: 0 },
  };
  const ctl = {
    cacheKey: "trener-muscles", uniforms: U, parts: null, hiTex: null, mesh: null, ready: false, stats: {},
    /** после geo.setAttribute("partId", …) и trimAbsSheath(); hiTex — st.hiTex приложения (общая подсветка) */
    attach(mesh, parts, { sex = "male", hiTex = null, centers = null } = {}) {
      const t0 = performance.now(), geo = mesh.geometry, n = geo.getAttribute("position").count;
      ctl.mesh = mesh; ctl.parts = parts; ctl.hiTex = hiTex; ctl.sex = sex;
      // по умолчанию: волокна «вверх», без сухожилий, AO = 1 (пока не загрузился bake)
      const a = new Uint8Array(n * 4); for (let i = 0; i < n; i++) { a[i * 4] = 128; a[i * 4 + 1] = 255; a[i * 4 + 2] = 0; a[i * 4 + 3] = 255; }
      geo.setAttribute("musA", new THREE.BufferAttribute(a, 4, true));
      // центры частей (локальные) → float-текстура для vertex shader
      const ctr = new Float32Array(parts.length * 4);
      if (centers) centers.forEach((c, i) => { ctr[i * 4] = c.x; ctr[i * 4 + 1] = c.y; ctr[i * 4 + 2] = c.z; });
      else { const pos = geo.getAttribute("position"), pid = geo.getAttribute("partId"), cnt = new Float32Array(parts.length);
        for (let i = 0; i < n; i++) { const k = Math.round(pid.getX(i)); ctr[k * 4] += pos.getX(i); ctr[k * 4 + 1] += pos.getY(i); ctr[k * 4 + 2] += pos.getZ(i); cnt[k]++; }
        for (let k = 0; k < parts.length; k++) { const c = Math.max(cnt[k], 1); ctr[k * 4] /= c; ctr[k * 4 + 1] /= c; ctr[k * 4 + 2] /= c; } }
      const ct = new THREE.DataTexture(ctr, parts.length, 1, THREE.RGBAFormat, THREE.FloatType);
      ct.minFilter = ct.magFilter = THREE.NearestFilter; ct.needsUpdate = true; U.uMusCtr.value = ct;
      // общая текстура детали (один раз на оба пола)
      loadDetail(o.baseUrl + "muscle-detail.webp").then(t => { U.uMusDetail.value = t; });
      ALL.add(ctl);
      ctl.loaded = loadBake(o.baseUrl + `muscles-${sex}.bake.bin`, n).then(planes => {
        if (!planes) { console.warn("[muscles] bake mismatch/missing — fallback (волокна по главной оси части)"); fallbackFibres(geo, parts); return false; }
        const at = geo.getAttribute("musA"), d = at.array;
        for (let i = 0; i < n; i++) { d[i * 4] = planes[i]; d[i * 4 + 1] = planes[n + i]; d[i * 4 + 2] = planes[2 * n + i]; d[i * 4 + 3] = planes[3 * n + i]; }
        at.needsUpdate = true; ctl.ready = true; ctl.stats.bakeMs = Math.round(performance.now() - t0); return true;
      });
      ctl.stats.attachMs = Math.round(performance.now() - t0);
      return ctl.loaded;
    },
    /** вызвать ПОСЛЕДНИМ в onBeforeCompile */
    extendShader(sh) { Object.assign(sh.uniforms, U); extend(sh); },
    /** включить/выключить реализм (для сравнения «до/после») */
    setEnabled(on) { U.uMusOn.value = on ? 1 : 0; },
    /** primary/secondary: индексы частей, имена частей (p.n) или группы (p.g, напр. "m_traps") */
    setHighlight(sel = {}) { writeHi(ctl, sel); },
    dispose() { ALL.delete(ctl); U.uMusCtr.value?.dispose(); },
  };
  return ctl;
}

/** setMuscleHighlight({primary, secondary}) — для всех подключённых моделей;
 *  setMuscleHighlight(ids, {primary:true}) / (ids, {secondary:true}) — короткая форма;
 *  setMuscleHighlight(ctlOrArray, {primary, secondary}) — для конкретных контроллеров. */
export function setMuscleHighlight(a, b) {
  let ctls = [...ALL], sel = a || {};
  if (a && (a.setHighlight || (Array.isArray(a) && a[0] && a[0].setHighlight))) { ctls = Array.isArray(a) ? a : [a]; sel = b || {}; }
  else if (Array.isArray(a) || a instanceof Set) sel = b && b.secondary === true ? { secondary: [...a] } : { primary: [...a], secondary: b && b.secondary !== true ? b.secondary : undefined };
  ctls.forEach(c => writeHi(c, sel));
}
function writeHi(ctl, { primary = [], secondary = [] } = {}) {
  if (!ctl.hiTex || !ctl.parts) return;
  const P = new Set(primary instanceof Set ? primary : [].concat(primary || [])), S = new Set(secondary instanceof Set ? secondary : [].concat(secondary || []));
  const d = ctl.hiTex.image.data; d.fill(0);
  ctl.parts.forEach((p, i) => { const hit = s => s.has(i) || s.has(p.n) || s.has(p.g); d[i * 4] = hit(P) ? 255 : hit(S) ? 95 : 0; });
  ctl.hiTex.needsUpdate = true;
}

let detailP = null;
function loadDetail(url) {
  return detailP ||= new Promise(res => new THREE.TextureLoader().load(url, t => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.NoColorSpace; t.anisotropy = 4; t.generateMipmaps = true; t.needsUpdate = true; res(t);
  }, undefined, () => res(null)));
}
async function loadBake(url, n) {
  try {
    let buf = null;
    if (typeof DecompressionStream !== "undefined") {
      try { const r = await fetch(url + ".gz"); if (r.ok) buf = await new Response(r.body.pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); } catch { buf = null; }
    }
    if (!buf) { const r = await fetch(url); if (!r.ok) return null; buf = await r.arrayBuffer(); }
    const u8 = new Uint8Array(buf), magic = String.fromCharCode(...u8.subarray(0, 4)), cnt = new DataView(buf).getUint32(4, true);
    if (magic !== "MUS2" || cnt !== n || u8.length < 8 + n * 4) return null;
    return u8.subarray(8);
  } catch (e) { console.warn("[muscles] bake load failed", e); return null; }
}
// запасной вариант (если модель пересобрали и bake не совпал по числу вершин): ось PCA каждой части
function fallbackFibres(geo, parts) {
  const pos = geo.getAttribute("position"), nor = geo.getAttribute("normal"), pid = geo.getAttribute("partId"), at = geo.getAttribute("musA"), d = at.array, n = pos.count, K = parts.length;
  const S = new Float64Array(K * 9), C = new Float64Array(K);
  for (let i = 0; i < n; i++) { const k = Math.round(pid.getX(i)), x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), b = k * 9;
    S[b] += x; S[b + 1] += y; S[b + 2] += z; S[b + 3] += x * x; S[b + 4] += y * y; S[b + 5] += z * z; S[b + 6] += x * y; S[b + 7] += y * z; S[b + 8] += x * z; C[k]++; }
  const ax = parts.map((_, k) => { const c = Math.max(C[k], 1), b = k * 9, mx = S[b] / c, my = S[b + 1] / c, mz = S[b + 2] / c;
    const m = [[S[b + 3] / c - mx * mx, S[b + 6] / c - mx * my, S[b + 8] / c - mx * mz], [0, S[b + 4] / c - my * my, S[b + 7] / c - my * mz], [0, 0, S[b + 5] / c - mz * mz]];
    m[1][0] = m[0][1]; m[2][0] = m[0][2]; m[2][1] = m[1][2];
    let v = [0.3, 1, 0.2]; for (let it = 0; it < 24; it++) { const w = [0, 1, 2].map(r => m[r][0] * v[0] + m[r][1] * v[1] + m[r][2] * v[2]); const l = Math.hypot(...w) || 1; v = w.map(q => q / l); }
    return v; });
  const tend = parts.map(p => /tendon|aponeuros|fascia|retinacul/i.test(p.n));
  for (let i = 0; i < n; i++) { const k = Math.round(pid.getX(i)); let [x, y, z] = ax[k]; const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i), dp = x * nx + y * ny + z * nz;
    x -= nx * dp; y -= ny * dp; z -= nz * dp; const l = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1; x /= l; y /= l; z /= l;
    let u = x, v = y; if (z < 0) { const ou = u; u = (1 - Math.abs(v)) * (ou >= 0 ? 1 : -1); v = (1 - Math.abs(ou)) * (v >= 0 ? 1 : -1); }
    d[i * 4] = Math.round((u * 0.5 + 0.5) * 255); d[i * 4 + 1] = Math.round((v * 0.5 + 0.5) * 255); d[i * 4 + 2] = tend[k] ? 255 : 0; d[i * 4 + 3] = 255; }
  at.needsUpdate = true;
}

// ───────────────────────────── шейдер ─────────────────────────────
const VERT_DECL = `
attribute vec4 musA; uniform sampler2D uMusCtr; varying vec3 vMusP, vMusN, vMusF; varying vec2 vMusM;
vec3 musOct(vec2 e) { e = e * 2.0 - 1.0; vec3 v = vec3(e, 1.0 - abs(e.x) - abs(e.y));
  if (v.z < 0.0) v.xy = (1.0 - abs(v.yx)) * (step(0.0, v.xy) * 2.0 - 1.0); return normalize(v); }`;
const VERT_MAIN = `
vMusP = position - texelFetch(uMusCtr, ivec2(int(partId + 0.5), 0), 0).xyz; vMusN = objectNormal; vMusF = musOct(musA.xy); vMusM = musA.zw;`;
const FRAG_DECL = `
varying vec3 vMusP, vMusN, vMusF; varying vec2 vMusM;
uniform sampler2D uMusDetail; uniform float uMusOn, uMusTile, uMusBump, uMusTime; uniform vec2 uMusStretch;
uniform vec3 uMusBelly[3], uMusTendon[2], uMusHiP[2], uMusHiS[2];
vec3 musTri(vec3 q, vec3 w) { return texture2D(uMusDetail, q.yz).rgb * w.x + texture2D(uMusDetail, q.zx + vec2(0.37, 0.11)).rgb * w.y + texture2D(uMusDetail, q.xy + vec2(0.71, 0.53)).rgb * w.z; }
float musHash(float x) { return fract(sin(x * 12.9898) * 43758.5453); }
vec3 musBumpN(vec3 sp, vec3 sn, float h) { vec3 sx = dFdx(sp), sy = dFdy(sp); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1);
  vec2 dh = vec2(dFdx(h), dFdy(h)); vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * sn - g); }`;
// после metalnessmap_fragment (т.е. после color_fragment приложения, где объявлены pc и hi)
const FRAG_COLOR = `
float musTen = 0.0, musAO = 1.0, musH = 0.0, musPri = 0.0, musSec = 0.0, musFw = 1.0; vec3 musHiC = vec3(0.0);
if (uMusOn > 0.5) {
  vec3 F = normalize(vMusF), Nn = normalize(vMusN);
  musTen = smoothstep(0.32, 0.68, vMusM.x); musAO = vMusM.y;
  float st = mix(uMusStretch.x, uMusStretch.y, musTen);
  vec3 q = vMusP + F * dot(vMusP, F) * (st - 1.0);                 // сжимаем вдоль волокна → шум превращается в исчерченность
  vec3 w = pow(abs(Nn), vec3(4.0)); w /= (w.x + w.y + w.z);
  vec3 dt = musTri(q * uMusTile, w);
  musFw = clamp(length(fwidth(vMusP)) * uMusTile * 60.0, 0.0, 1.0); // >~1 → деталь мельче пикселя: гасим рельеф
  float fib = dt.r, bun = dt.g, crs = dt.b;
  musH = mix(fib * 0.45 + bun * 0.55, fib * 0.8 + bun * 0.2, musTen);
  float pv = musHash(floor(vPart + 0.5) + 1.7) - 0.5;              // лёгкий разнобой оттенка соседних мышц
  float tone = clamp(0.5 + (bun - 0.5) * 1.5 + (fib - 0.5) * 0.7 * (1.0 - musFw) + (crs - 0.5) * 0.5 + pv * 0.25, 0.0, 1.0);
  vec3 belly = tone < 0.5 ? mix(uMusBelly[0], uMusBelly[1], tone * 2.0) : mix(uMusBelly[1], uMusBelly[2], tone * 2.0 - 1.0);
  vec3 tend = mix(uMusTendon[0], uMusTendon[1], clamp(0.35 + (fib - 0.5) * 1.2 + (crs - 0.5) * 0.4, 0.0, 1.0));
  vec3 c = mix(belly, tend, musTen);
  musPri = step(0.7, hi); musSec = step(0.2, hi) * (1.0 - musPri);
  if (musPri + musSec > 0.0) {
    vec3 hb = musPri > 0.5 ? uMusHiP[0] : uMusHiS[0], ht = musPri > 0.5 ? uMusHiP[1] : uMusHiS[1];
    musHiC = mix(hb, ht, musTen);
    c = musHiC * (0.78 + 0.44 * tone);
  }
  diffuseColor.rgb = c * mix(1.0, musAO, 0.45);
  roughnessFactor = mix(0.58 - 0.14 * fib, 0.30, musTen);
}`;
const FRAG_NORMAL = `
if (uMusOn > 0.5) { float k = uMusBump * (1.0 - musFw) * mix(0.0011, 0.0006, musTen); normal = musBumpN(-vViewPosition, normal, musH * k / max(uMusTile * 0.072, 1e-4)); }`;
// после lights_physical_fragment: свойства материала по маске
const FRAG_MAT = `
if (uMusOn > 0.5) {
#ifdef USE_CLEARCOAT
  material.clearcoat = mix(0.12, 0.55, musTen) * (1.0 - 0.6 * (musPri + musSec)); material.clearcoatRoughness = mix(0.5, 0.22, musTen);
#endif
#ifdef USE_SHEEN
  material.sheenColor = mix(vec3(0.95, 0.30, 0.24), vec3(0.80, 0.74, 0.66), musTen) * (musPri + musSec > 0.0 ? 0.6 : 0.5);
#endif
}`;
// эмиссия: заменяет «hi»-свечение приложения на мягкий glow + имитацию подповерхностного рассеяния
const FRAG_EMIS = `
if (uMusOn > 0.5) {
  vec3 vd = normalize(vViewPosition); float fr = pow(1.0 - clamp(dot(normal, vd), 0.0, 1.0), 2.2);
  vec3 sss = mix(vec3(0.28, 0.025, 0.015), vec3(0.06), musTen) * (0.10 + 0.35 * fr) * musAO;
  float pulse = 0.88 + 0.12 * sin(uMusTime * 3.0);
  vec3 glow = musHiC * ((musPri > 0.5 ? 0.22 : 0.10) + fr * (musPri > 0.5 ? 0.9 : 0.5)) * pulse;
  totalEmissiveRadiance = sss + glow;
}`;
const FRAG_AO = `
if (uMusOn > 0.5) { float a = musAO; reflectedLight.indirectDiffuse *= a; reflectedLight.indirectSpecular *= mix(1.0, a, 0.85);
  reflectedLight.directDiffuse *= mix(1.0, a, 0.35); reflectedLight.directSpecular *= mix(1.0, a, 0.6); }`;

function rep(src, anchor, add, where = "after") {
  if (!src.includes(anchor)) { console.warn("[muscles] anchor not found:", anchor); return src; }
  return src.replace(anchor, where === "after" ? anchor + "\n" + add : add + "\n" + anchor);
}
function extend(sh) {
  let v = sh.vertexShader, f = sh.fragmentShader;
  v = rep(v, "#include <common>", VERT_DECL);
  v = rep(v, "#include <begin_vertex>", VERT_MAIN);
  f = rep(f, "#include <common>", FRAG_DECL);
  f = rep(f, "#include <metalnessmap_fragment>", FRAG_COLOR);
  f = rep(f, "#include <normal_fragment_maps>", FRAG_NORMAL);
  f = rep(f, "#include <lights_physical_fragment>", FRAG_EMIS, "before");
  f = rep(f, "#include <lights_physical_fragment>", FRAG_MAT);
  f = rep(f, "#include <aomap_fragment>", FRAG_AO);
  sh.vertexShader = v; sh.fragmentShader = f;
}
