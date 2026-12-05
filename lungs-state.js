// lungs-state.js — «Здоровые / Курильщик»: реалистичные процедурно-запечённые материалы лёгких, плавный кроссфейд,
// UI-переключатель и справочный текст (ru/uk/en). Зависит только от three (importmap "three").
// Подробности подключения — INTEGRATION.md.
import * as THREE from "three";

export const LUNG_STATES = ["healthy", "smoker"];
const DEFAULTS = { baseUrl: "./assets/lungs/", fade: 900, inflate: 0.003, tileMeters: 0.36, normalStrength: 1.5, anisotropy: 4, highlightExpr: "hi" };

// ───────────────────────────── текстуры (общие для всех контроллеров) ─────────────────────────────
const texCache = new Map();
function placeholder(rgba) { const t = new THREE.DataTexture(new Uint8Array(rgba), 1, 1, THREE.RGBAFormat); t.needsUpdate = true; return t; }
const PH = { albedo: placeholder([200, 150, 140, 255]), normal: placeholder([128, 128, 255, 255]), orm: placeholder([255, 160, 0, 255]), bulla: placeholder([128, 128, 0, 255]) };
function loadTex(url, srgb, aniso) {
  if (texCache.has(url)) return texCache.get(url);
  const p = new Promise((res, rej) => new THREE.TextureLoader().load(url, t => {
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso;
    t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; res(t);
  }, undefined, rej));
  texCache.set(url, p); return p;
}
const SETS = {
  healthy: { A: ["lung-h-albedo.webp", true], N: ["lung-h-normal.webp", false], O: ["lung-h-orm.webp", false] },
  smoker: { A: ["lung-s-albedo.webp", true], N: ["lung-s-normal.webp", false], O: ["lung-s-orm.webp", false], B: ["lung-s-bulla.webp", false] },
};

// ───────────────────────────── шейдеры ─────────────────────────────
const VERT_DECL = /* glsl */`
uniform mat4 uLungNode; uniform mat3 uLungNodeN, uLungNodeI; uniform float uLungMix, uLungInflate, uLungN; uniform vec4 uLungBox; uniform sampler2D uLungKind;
varying vec3 vLP, vLN, vLX, vLY, vLZ; varying float vLK;`;
const VERT_MAIN = /* glsl */`
{
  vec4 lkP = texture2D(uLungKind, vec2((floor(partId + 0.5) + 0.5) / uLungN, 0.5));
  vLK = lkP.r;
  vec3 lpm = (uLungNode * vec4(position, 1.0)).xyz; vec3 lnm = normalize(uLungNodeN * normal);
  vLP = lpm; vLN = lnm;
  mat3 lmv = mat3(modelViewMatrix) * uLungNodeI; vLX = lmv[0]; vLY = lmv[1]; vLZ = lmv[2];
  float lt0 = clamp((lpm.y - uLungBox.x) / (uLungBox.y - uLungBox.x), 0.0, 1.0);
  if (lkP.r > 0.75 && uLungInflate > 0.0) transformed += uLungNodeI * (lnm * (uLungMix * uLungInflate * smoothstep(0.45, 1.0, lt0)));
}`;
const FRAG_DECL = /* glsl */`
uniform sampler2D uLhA, uLhN, uLhO, uLsA, uLsN, uLsO, uLsB;
uniform float uLungMix, uLungScale, uLungNS;
uniform vec4 uLungBox;
varying vec3 vLP, vLN, vLX, vLY, vLZ; varying float vLK;
float lh(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float lvn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(lh(i), lh(i + vec3(1,0,0)), f.x), mix(lh(i + vec3(0,1,0)), lh(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(lh(i + vec3(0,0,1)), lh(i + vec3(1,0,1)), f.x), mix(lh(i + vec3(0,1,1)), lh(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec4 lTri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy) * w.x + texture2D(t, p.xz + vec2(0.37, 0.11)) * w.y + texture2D(t, p.xy + vec2(0.71, 0.53)) * w.z; }
vec3 lDec(vec4 c, float k) { vec2 xy = (c.xy * 2.0 - 1.0) * k; return vec3(xy, sqrt(max(1.0 - dot(xy, xy), 0.05))); }
// трипланарная «whiteout»-смесь тангенциальных нормалей → нормаль в пространстве модели
vec3 lTriN(sampler2D t, vec3 p, vec3 n, vec3 w, float k) {
  vec3 tx = lDec(texture2D(t, p.zy), k), ty = lDec(texture2D(t, p.xz + vec2(0.37, 0.11)), k), tz = lDec(texture2D(t, p.xy + vec2(0.71, 0.53)), k);
  tx = vec3(tx.xy + n.zy, abs(tx.z) * n.x); ty = vec3(ty.xy + n.xz, abs(ty.z) * n.y); tz = vec3(tz.xy + n.xy, abs(tz.z) * n.z);
  return normalize(tx.zyx * w.x + ty.xzy * w.y + tz.xyz * w.z);
}`;
// выполняется сразу после roughnessmap_fragment (diffuseColor уже посчитан приложением, переменная hi — подсветка выбранной части)
const FRAG_COLOR = (hi) => /* glsl */`
float lkL = step(0.75, vLK), lkA = step(0.25, vLK) * (1.0 - lkL), lkAny = lkL + lkA;
float lungAO = 1.0, lungPres = 0.0, lungLt = 0.0;
vec3 lN = normalize(vLN), lP = vLP * uLungScale, lW = pow(abs(lN), vec3(4.0)); lW /= (lW.x + lW.y + lW.z);
vec3 lWb = pow(abs(lN), vec3(16.0)); lWb /= (lWb.x + lWb.y + lWb.z);
bool lNeedH = uLungMix < 0.999, lNeedS = uLungMix > 0.001;
if (lkAny > 0.5) {
  lungLt = clamp((vLP.y - uLungBox.x) / (uLungBox.y - uLungBox.x), 0.0, 1.0);
  float lnz = 0.6 * lvn(vLP * 24.0) + 0.4 * lvn(vLP * 61.0 + 7.0);
  float sev = clamp(mix(0.50, 1.0, smoothstep(0.15, 0.95, lungLt)) + 0.55 * (lnz - 0.5), 0.0, 1.0);           // тяжесть: сильнее в верхних долях
  float bw = smoothstep(0.55, 0.90, lungLt + 0.20 * (lnz - 0.5));                                               // вес булл: верхушки
  vec3 colH = vec3(0.0), colS = vec3(0.0); float roH = 0.4, roS = 0.75, aoH = 1.0, aoS = 1.0;
  if (lNeedH) { colH = lTri(uLhA, lP, lW).rgb * vec3(1.04, 0.90, 0.92); vec3 o = lTri(uLhO, lP, lW).rgb; aoH = o.r; roH = max(o.g, 0.5);
    float lvv = 1.0 - abs(lvn(vLP * 38.0 + 3.0) * 2.0 - 1.0), lvv2 = 1.0 - abs(lvn(vLP * 90.0 + 11.0) * 2.0 - 1.0);           // v2: тонкие красные капилляры (реф. 23)
    colH = mix(colH, vec3(0.42, 0.05, 0.05), smoothstep(0.955, 0.995, lvv) * 0.55 + smoothstep(0.965, 0.995, lvv2) * 0.3); }
  if (lNeedS) {
    vec3 a = lTri(uLsA, lP, lW).rgb; vec3 o = lTri(uLsO, lP, lW).rgb;
    float pig = clamp(o.b * (0.35 + 0.95 * sev) * (lkL > 0.5 ? 1.0 : 0.25), 0.0, 1.0);
    colS = mix(a, vec3(0.0065, 0.006, 0.007), pig * 0.97); aoS = o.r * (1.0 - 0.25 * pig); roS = o.g;
    if (lkL > 0.5) {
      vec4 b = lTri(uLsB, lP, lWb); float pr = smoothstep(0.0, 0.12, bw * 1.02 - (1.0 - b.b)) * step(0.05, b.b); lungPres = pr;
      colS = mix(colS, mix(colS, vec3(0.30, 0.29, 0.30), 0.35) * 1.12 + 0.006, pr * 0.65);                       // тонкостенные пузыри: светлее и серее
      roS = mix(roS, 0.38, pr);
    }
  }
  vec3 lc = mix(colH, colS, uLungMix); float lr = mix(roH, roS, uLungMix); lungAO = mix(aoH, aoS, uLungMix);
  float fres = pow(1.0 - clamp(dot(normalize(vNormal), normalize(vViewPosition)), 0.0, 1.0), 3.0);
  lc = mix(lc, mix(vec3(0.80, 0.50, 0.44), vec3(0.50, 0.38, 0.28), uLungMix), fres * (0.20 - 0.08 * uLungMix));  // тонкие светлые края
  if (lkA > 0.5) {                                                                                               // бронхи/трахея
    float lum = dot(lc, vec3(0.33));
    lc = mix(vec3(0.62, 0.38, 0.32), vec3(0.34, 0.25, 0.20), uLungMix) * (0.55 + 1.1 * lum); lr = mix(0.42, 0.62, uLungMix);
  }
  diffuseColor.rgb = mix(lc, vec3(1.0, 0.78, 0.32), ${hi} * 0.65);
  roughnessFactor = lr;
}`;
const FRAG_NORMAL = /* glsl */`
if (lkAny > 0.5) {
  vec3 nd = vec3(0.0);
  if (lNeedH) nd += (1.0 - uLungMix) * (lTriN(uLhN, lP, lN, lW, uLungNS) - lN);
  if (lNeedS) {
    nd += uLungMix * (lTriN(uLsN, lP, lN, lW, uLungNS * 1.15) - lN);
    if (lungPres > 0.001) nd += uLungMix * lungPres * (lTriN(uLsB, lP, lN, lWb, 1.0) - lN) * 1.4;
  }
  vec3 no = normalize(lN + nd);
  normal = normalize(vLX * no.x + vLY * no.y + vLZ * no.z) * faceDirection;
}`;
const FRAG_CC = /* glsl */`
#ifdef USE_CLEARCOAT
if (lkL > 0.5) { material.clearcoat = mix(0.14, 0.04, uLungMix) + 0.14 * lungPres * uLungMix; material.clearcoatRoughness = min(mix(0.35, 0.55, uLungMix) * (1.0 - 0.5 * lungPres) + geometryRoughness, 1.0); }
else if (lkA > 0.5) { material.clearcoat = 0.18; }
#endif`;
const FRAG_AO = /* glsl */`
if (lkAny > 0.5) { reflectedLight.indirectDiffuse *= lungAO; reflectedLight.indirectSpecular *= mix(1.0, lungAO, 0.6); reflectedLight.directDiffuse *= mix(1.0, lungAO, 0.5); }`;

// ───────────────────────────── контроллер ─────────────────────────────
const registry = new Set(); const listeners = new Set();
let globalState = "healthy";

export function createLungs(opts = {}) {
  const o = { ...DEFAULTS, ...opts };
  const baseUrl = o.baseUrl.endsWith("/") ? o.baseUrl : o.baseUrl + "/";
  const uniforms = {
    uLungMix: { value: 0 }, uLungInflate: { value: o.inflate }, uLungScale: { value: 1 / o.tileMeters }, uLungNS: { value: o.normalStrength },
    uLungNode: { value: new THREE.Matrix4() }, uLungNodeN: { value: new THREE.Matrix3() }, uLungNodeI: { value: new THREE.Matrix3() },
    uLungBox: { value: new THREE.Vector4(0.9, 1.5, 0, 0) }, uLungKind: { value: PH.albedo }, uLungN: { value: 1 },
    uLhA: { value: PH.albedo }, uLhN: { value: PH.normal }, uLhO: { value: PH.orm },
    uLsA: { value: PH.albedo }, uLsN: { value: PH.normal }, uLsO: { value: PH.orm }, uLsB: { value: PH.bulla },
  };
  const ctl = {
    uniforms, state: "healthy", target: "healthy", get mix() { return uniforms.uLungMix.value; },
    cacheKey: "trener-lungs", ready: { healthy: false, smoker: false }, loading: {}, _anim: null, onFrame: o.onFrame || null,
    /** связать с мешем слоя «Органы». mesh — THREE.Mesh из GLB; parts — organs-*.json; root — корень GLTF-сцены (по умолчанию вся цепочка предков) */
    attach(mesh, parts, { root = null } = {}) {
      let m = new THREE.Matrix4(); m.copy(mesh.matrix);
      for (let a = mesh.parent; a; a = a.parent) { m.premultiply(a.matrix); if (a === root) break; }
      uniforms.uLungNode.value.copy(m); uniforms.uLungNodeN.value.getNormalMatrix(m);
      uniforms.uLungNodeI.value.setFromMatrix4(m).invert();
      const n = parts.length, d = new Uint8Array(n * 4); const lobeIds = [];
      parts.forEach((p, i) => { if (p.g !== "o_lungs") return; const lobe = /^(Superior|Middle|Inferior) lobe of (left|right) lung$/.test(p.n); d[i * 4] = lobe ? 255 : 128; d[i * 4 + 3] = 255; if (lobe) lobeIds.push(i); });
      const kt = new THREE.DataTexture(d, n, 1, THREE.RGBAFormat); kt.magFilter = kt.minFilter = THREE.NearestFilter; kt.needsUpdate = true;
      uniforms.uLungKind.value = kt; uniforms.uLungN.value = n;
      const pos = mesh.geometry.getAttribute("position"), pid = mesh.geometry.getAttribute("partId") || mesh.geometry.getAttribute("_partid"), lobeSet = new Set(lobeIds), v = new THREE.Vector3();
      let y0 = Infinity, y1 = -Infinity;
      for (let i = 0; i < pos.count; i++) if (lobeSet.has(Math.round(pid.getX(i)))) { v.fromBufferAttribute(pos, i).applyMatrix4(m); y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); }
      if (isFinite(y0)) uniforms.uLungBox.value.set(y0, y1, 0, 0);
      registry.add(ctl); ctl.setState(globalState, { animate: false }); return ctl;
    },
    /** вызвать внутри onBeforeCompile ПОСЛЕ замен приложения; mat.customProgramCacheKey = () => ctl.cacheKey (+ ваш префикс) */
    extendShader(sh) {
      Object.assign(sh.uniforms, uniforms);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + VERT_DECL).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT_MAIN);
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + FRAG_DECL)
        .replace("#include <roughnessmap_fragment>", "#include <roughnessmap_fragment>\n" + FRAG_COLOR(o.highlightExpr))
        .replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\n" + FRAG_NORMAL)
        .replace("#include <lights_physical_fragment>", "#include <lights_physical_fragment>\n" + FRAG_CC)
        .replace("#include <aomap_fragment>", "#include <aomap_fragment>\n" + FRAG_AO);
    },
    /** загрузить текстуры набора ('healthy' | 'smoker'); вызывается автоматически */
    load(state) {
      if (ctl.loading[state]) return ctl.loading[state];
      const S = SETS[state], keys = Object.keys(S), slot = { healthy: { A: "uLhA", N: "uLhN", O: "uLhO" }, smoker: { A: "uLsA", N: "uLsN", O: "uLsO", B: "uLsB" } }[state];
      return ctl.loading[state] = Promise.all(keys.map(k => loadTex(baseUrl + S[k][0], S[k][1], o.anisotropy).then(t => { uniforms[slot[k]].value = t; })))
        .then(() => { ctl.ready[state] = true; ctl.onFrame?.(); }).catch(e => { delete ctl.loading[state]; console.warn("lungs: texture load failed", state, e); });
    },
    /** переключить состояние; плавный кроссфейд (animate:false — мгновенно) */
    setState(state, { animate = true, duration = o.fade } = {}) {
      if (!LUNG_STATES.includes(state)) return Promise.resolve();
      ctl.target = state; const goal = state === "smoker" ? 1 : 0;
      const need = [ctl.load("healthy")]; if (state === "smoker") need.push(ctl.load("smoker"));
      return Promise.all(need).then(() => {
        if (ctl.target !== state) return;
        cancelAnimationFrame(ctl._anim); const from = uniforms.uLungMix.value;
        const done = () => { uniforms.uLungMix.value = goal; ctl.state = state; ctl.onFrame?.(); };
        if (!animate || from === goal || !duration) return done();
        const t0 = performance.now(), dur = duration * Math.abs(goal - from);
        const tick = now => { const k = Math.min(1, (now - t0) / dur), e = k * k * (3 - 2 * k); uniforms.uLungMix.value = from + (goal - from) * e; ctl.onFrame?.(); if (k < 1) ctl._anim = requestAnimationFrame(tick); else done(); };
        ctl._anim = requestAnimationFrame(tick);
      });
    },
    dispose() { cancelAnimationFrame(ctl._anim); registry.delete(ctl); },
  };
  ctl.load("healthy");
  return ctl;
}
/** Глобально: setLungState('healthy'|'smoker') для всех подключённых контроллеров (male/female). */
export function setLungState(state, opts) {
  if (!LUNG_STATES.includes(state)) return Promise.resolve();
  globalState = state; const ps = [...registry].map(c => c.setState(state, opts)); listeners.forEach(f => f(state)); return Promise.all(ps);
}
export const getLungState = () => globalState;
export const onLungState = f => { listeners.add(f); return () => listeners.delete(f); };

// ───────────────────────────── тексты (ru / uk / en) ─────────────────────────────
export const LUNG_SOURCES = [
  ["CDC — Benefits of Quitting Smoking", "https://www.cdc.gov/tobacco/about/benefits-of-quitting.html"],
  ["MedlinePlus — Benefits of quitting tobacco", "https://medlineplus.gov/ency/article/007532.htm"],
  ["WHO EMRO — Quit benefits (timeline)", "https://www.emro.who.int/timeliner/index.html"],
  ["Smokefree.gov (NCI) — Benefits of quitting", "https://smokefree.gov/quit-smoking/why-you-should-quit/benefits-of-quitting"],
  ["StatPearls — Emphysema", "https://www.ncbi.nlm.nih.gov/books/NBK482217/"],
  ["Pathology of the Lungs, ch. 7 (anthracosis: pigment along septa, upper zones)", "https://ncbi.nlm.nih.gov/pmc/articles/PMC7170212/"],
];
export const LUNG_TEXT = {
  ru: {
    title: "Лёгкие", healthy: "Здоровые", smoker: "Курильщик", aria: "Состояние лёгких",
    healthyLead: "Лёгкие некурящего взрослого: бледно-розовые, мягкого оттенка, с тонкой сеткой долек и лёгкой серо-фиолетовой пятнистостью. Редкие светлые серые крапинки — нормально: немного угольной пыли есть почти у всех горожан.",
    smokerLead: "Так лёгкие могут выглядеть после многих лет курения: угольный пигмент собирается вдоль долек и пятнами (сильнее в верхних долях), поверхность тускнеет и желтеет от смол, а на верхушках могут появляться раздутые воздушные «пузыри» — буллы.",
    doesT: "Что делает курение",
    does: [
      "Дым угнетает реснички бронхов — «метёлки», которые выводят слизь и частицы, поэтому чаще бывают кашель и инфекции.",
      "Частицы сажи захватываются клетками-макрофагами и откладываются вдоль долек — отсюда тёмная сеть (в лёгкой степени она есть и у горожан-некурящих).",
      "Хроническое воспаление разрушает стенки альвеол: воздушные полости расширяются (эмфизема), чаще вверху, и газообмен снижается.",
      "Курение — главная причина ХОБЛ: среди людей с ХОБЛ курильщиками оказываются 80–90 %. Но ХОБЛ развивается не у каждого курильщика, а картина у разных людей разная.",
    ],
    recT: "Как лёгкие восстанавливаются после отказа",
    rec: [
      ["2 недели – 3 мес.", "улучшаются кровообращение и функция лёгких, легче ходить и подниматься по лестнице"],
      ["1 – 9 мес.", "реснички восстанавливают работу: меньше кашля, заложенности и одышки, лучше очищение лёгких"],
      ["1 – 2 года", "риск инфаркта резко снижается"],
      ["10 – 15 лет", "добавочный риск рака лёгкого снижается примерно вдвое"],
    ],
    recNote: "Рубцы и разрушенные альвеолы не возвращаются, но после отказа потеря функции замедляется, и польза есть в любом возрасте и при любом стаже.",
    help: "Что помогает: отказ от курения и вейпов, аэробные тренировки, дыхательные упражнения, проветривание. Кашель дольше 3 недель, кровь в мокроте или одышка — повод обратиться к врачу.",
    note: "Иллюстративная модель, не диагностика. Не заменяет консультацию врача.", srcT: "Источники",
  },
  uk: {
    title: "Легені", healthy: "Здорові", smoker: "Курець", aria: "Стан легень",
    healthyLead: "Легені некурця-дорослого: блідо-рожеві, м'якого відтінку, з тонкою сіткою часточок і легкою сіро-фіолетовою плямистістю. Рідкі світлі сірі цяточки — норма: трохи вугільного пилу є майже в усіх містян.",
    smokerLead: "Так легені можуть виглядати після багатьох років куріння: вугільний пігмент збирається вздовж часточок і плямами (сильніше у верхніх частках), поверхня тьмяніє й жовтіє від смол, а на верхівках можуть з'являтися роздуті повітряні «бульби» — булли.",
    doesT: "Що робить куріння",
    does: [
      "Дим пригнічує війки бронхів — «мітелки», що виводять слиз і частинки, тому частіше бувають кашель та інфекції.",
      "Частинки сажі захоплюються клітинами-макрофагами й відкладаються вздовж часточок — звідси темна сітка (у легкому ступені вона є й у містян-некурців).",
      "Хронічне запалення руйнує стінки альвеол: повітряні порожнини розширюються (емфізема), частіше вгорі, і газообмін знижується.",
      "Куріння — головна причина ХОЗЛ: серед людей із ХОЗЛ курцями виявляються 80–90 %. Але ХОЗЛ розвивається не в кожного курця, а картина в різних людей різна.",
    ],
    recT: "Як легені відновлюються після відмови",
    rec: [
      ["2 тижні – 3 міс.", "покращуються кровообіг і функція легень, легше ходити й підніматися сходами"],
      ["1 – 9 міс.", "війки відновлюють роботу: менше кашлю, закладеності й задишки, краще очищення легень"],
      ["1 – 2 роки", "ризик інфаркту різко знижується"],
      ["10 – 15 років", "додатковий ризик раку легень знижується приблизно вдвічі"],
    ],
    recNote: "Рубці та зруйновані альвеоли не повертаються, але після відмови втрата функції сповільнюється, і користь є в будь-якому віці та за будь-якого стажу.",
    help: "Що допомагає: відмова від куріння та вейпів, аеробні тренування, дихальні вправи, провітрювання. Кашель довше 3 тижнів, кров у мокротинні чи задишка — привід звернутися до лікаря.",
    note: "Ілюстративна модель, не діагностика. Не замінює консультацію лікаря.", srcT: "Джерела",
  },
  en: {
    title: "Lungs", healthy: "Healthy", smoker: "Smoker", aria: "Lung condition",
    healthyLead: "The lungs of a non-smoking adult: pale pink, soft in tone, with a fine net of lobules and light grey-violet mottling. A few faint grey specks are normal — almost every city dweller has a little carbon dust.",
    smokerLead: "How lungs can look after many years of smoking: carbon pigment gathers along the lobules and in patches (heavier in the upper lobes), the surface turns dull and tar-yellow, and swollen air “bubbles” (bullae) can appear at the apices.",
    doesT: "What smoking does",
    does: [
      "Smoke slows the cilia of the airways — the tiny “brooms” that sweep out mucus and particles — so coughs and infections become more frequent.",
      "Soot particles are taken up by macrophage cells and settle along the lobule walls — hence the dark net (a mild degree is common in non-smoking city dwellers too).",
      "Long-term inflammation damages the walls of the air sacs: the air spaces enlarge (emphysema), more often in the upper lobes, and gas exchange falls.",
      "Smoking is the main cause of COPD — 80–90 % of people with COPD are identified as smokers. Yet only some smokers develop COPD, and the picture differs from person to person.",
    ],
    recT: "How the lungs recover after quitting",
    rec: [
      ["2 weeks – 3 months", "circulation and lung function improve; walking and stairs get easier"],
      ["1 – 9 months", "cilia regain normal function: less cough, congestion and breathlessness, better lung cleaning"],
      ["1 – 2 years", "the risk of heart attack drops sharply"],
      ["10 – 15 years", "the added risk of lung cancer falls by about half"],
    ],
    recNote: "Scarring and destroyed air sacs do not come back, but quitting slows the loss of lung function, and there is a benefit at any age and after any number of years of smoking.",
    help: "What helps: quitting smoking and vaping, aerobic exercise, breathing exercises, fresh air. A cough lasting over 3 weeks, blood in sputum or shortness of breath is a reason to see a doctor.",
    note: "An illustrative model, not a diagnosis. It does not replace medical advice.", srcT: "Sources",
  },
};

// ───────────────────────────── UI-переключатель ─────────────────────────────
const CSS = `
.lungsw{margin:12px 0;padding:12px;border:1px solid var(--line,rgba(143,220,255,.16));border-radius:16px;background:rgba(255,255,255,.04)}
.lungsw-h{display:flex;align-items:center;gap:8px;font-weight:700;font-size:16px;margin-bottom:10px}
.lungsw-seg{display:flex;background:rgba(255,255,255,.07);border:1px solid var(--line,rgba(143,220,255,.16));border-radius:999px;padding:3px}
.lungsw-seg button{flex:1;padding:9px 10px;border-radius:999px;font-size:14px;font-weight:600;color:var(--mut,#9fb0cc);transition:.25s;font:inherit;border:0;background:none;cursor:pointer}
.lungsw-seg button[aria-pressed=true]{background:var(--acc,#8fdcff);color:#06121f}
.lungsw-seg button[data-s=smoker][aria-pressed=true]{background:#c9b79a}
.lungsw-lead{margin:10px 0 0;font-size:14px;line-height:1.45;color:var(--txt,#e8f0ff)}
.lungsw h4{margin:14px 0 6px;font-size:14px;color:var(--gold,#ffc04d)}
.lungsw ul{margin:0;padding-left:18px;font-size:13.5px;line-height:1.45;color:var(--txt,#e8f0ff)}
.lungsw li{margin:3px 0}
.lungsw .rec b{color:var(--acc,#8fdcff);font-weight:600}
.lungsw .note{margin:10px 0 0;font-size:12.5px;color:var(--mut,#9fb0cc)}
.lungsw a{color:var(--acc,#8fdcff)}
.lungsw .src{font-size:12px;color:var(--mut,#9fb0cc);margin-top:8px}.lungsw .src a{display:block;margin:2px 0}
.lungpill{display:inline-flex;align-items:center;gap:2px;background:rgba(10,18,38,.86);border:1px solid var(--line,rgba(143,220,255,.16));border-radius:999px;padding:3px;backdrop-filter:blur(12px);-webkit-backdrop-filter:blur(12px)}
.lungpill button{padding:6px 11px;border-radius:999px;font-size:13px;font-weight:600;color:var(--mut,#9fb0cc);border:0;background:none;cursor:pointer;font-family:inherit}
.lungpill button[aria-pressed=true]{background:var(--acc,#8fdcff);color:#06121f}
.lungpill button[data-s=smoker][aria-pressed=true]{background:#c9b79a}`;
function injectCss() { if (document.getElementById("lungsw-css")) return; const s = document.createElement("style"); s.id = "lungsw-css"; s.textContent = CSS; document.head.appendChild(s); }
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

/** Полный блок для карточки лёгких: переключатель + описание состояния + «что делает курение» + восстановление + источники. */
export function mountLungToggle(host, { lang = "ru", sound = null, onChange = null, full = true } = {}) {
  injectCss(); let L = lang; const el = document.createElement("section"); el.className = "lungsw"; host.appendChild(el);
  const T = () => LUNG_TEXT[L] || LUNG_TEXT.ru;
  function render() {
    const t = T(), st = getLungState();
    el.innerHTML = `<div class="lungsw-h"><span>🫁</span><span>${esc(t.title)}</span></div>
      <div class="lungsw-seg" role="group" aria-label="${esc(t.aria)}">${LUNG_STATES.map(s => `<button data-s="${s}" aria-pressed="${s === st}">${esc(t[s])}</button>`).join("")}</div>
      <p class="lungsw-lead">${esc(st === "smoker" ? t.smokerLead : t.healthyLead)}</p>` +
      (full ? `<h4>${esc(t.doesT)}</h4><ul>${t.does.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <h4>${esc(t.recT)}</h4><ul class="rec">${t.rec.map(([a, b]) => `<li><b>${esc(a)}</b> — ${esc(b)}</li>`).join("")}</ul>
      <p class="note">${esc(t.recNote)}</p><p class="lungsw-lead">${esc(t.help)}</p>
      <div class="src"><b>${esc(t.srcT)}</b>${LUNG_SOURCES.map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)}</a>`).join("")}</div>
` : "");   // дисклеймер (t.note) показывается только в разделе ⓘ приложения
    el.querySelectorAll("button[data-s]").forEach(b => b.onclick = () => { const s = b.dataset.s; if (s === getLungState()) return; sound?.(s === "smoker" ? "on" : "off"); setLungState(s); onChange?.(s); });
  }
  const off = onLungState(render); render();
  return { el, setLang(l) { L = l; render(); }, destroy() { off(); el.remove(); } };
}
/** Компактная «таблетка» поверх сцены (показывать, пока включён слой «Органы»). */
export function mountLungPill(host, { lang = "ru", sound = null, onChange = null } = {}) {
  injectCss(); let L = lang; const el = document.createElement("div"); el.className = "lungpill"; el.setAttribute("role", "group"); host.appendChild(el);
  function render() {
    const t = LUNG_TEXT[L] || LUNG_TEXT.ru, st = getLungState(); el.setAttribute("aria-label", t.aria);
    el.innerHTML = LUNG_STATES.map(s => `<button data-s="${s}" aria-pressed="${s === st}">${esc(t[s])}</button>`).join("");
    el.querySelectorAll("button").forEach(b => b.onclick = () => { const s = b.dataset.s; if (s === getLungState()) return; sound?.(s === "smoker" ? "on" : "off"); setLungState(s); onChange?.(s); });
  }
  const off = onLungState(render); render();
  return { el, setLang(l) { L = l; render(); }, show(v) { el.hidden = !v; }, destroy() { off(); el.remove(); } };
}
