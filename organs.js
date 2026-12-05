// organs.js — реалистичные материалы ВСЕХ органов слоя «Органы» (и сердца/магистральных сосудов слоя «Сосуды»).
// Та же архитектура, что lungs-state.js: трипланар в координатах модели + ветвление по partId внутри одного onBeforeCompile.
// Компонуется с lungs-state.js: createOrgans({ lungs }) → один extendShader(), один cacheKey; доли лёгких остаются за lungs-state.js
// (здоровые/курильщик), трахея/бронхи получают поверх кольца хрящей. Подробности — INTEGRATION.md.
import * as THREE from "three";

// ───────────────────────────── типы тканей ─────────────────────────────
// col/col2 — sRGB; m = [roughness, clearcoat, clearcoatRoughness, bump]; d = [lobules, vessels, folds, stipple]; s = [tileScale, fat, micro, cavityAO]
const T = {};
const TYPES = [
  ["myo", [0.62, 0.19, 0.16], [0.45, 0.10, 0.09], [0.46, 0.22, 0.30, 0.90], [0.10, 0.10, 0.00, 0.10], [1.00, 0.12, 0.40, 0.35]],
  ["atrium", [0.66, 0.24, 0.22], [0.48, 0.12, 0.12], [0.46, 0.22, 0.30, 0.80], [0.10, 0.10, 0.00, 0.10], [1.00, 0.12, 0.40, 0.35]],
  ["cor_art", [0.82, 0.20, 0.15], [0.62, 0.10, 0.08], [0.40, 0.30, 0.25, 0.30], [0.00, 0.00, 0.00, 0.00], [1.00, 0.00, 0.30, 0.20]],
  ["cor_vein", [0.38, 0.38, 0.64], [0.26, 0.26, 0.48], [0.40, 0.30, 0.25, 0.30], [0.00, 0.00, 0.00, 0.00], [1.00, 0.00, 0.30, 0.20]],
  ["valve", [0.90, 0.80, 0.66], [0.80, 0.68, 0.55], [0.45, 0.30, 0.30, 0.30], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.20]],
  ["gv_art", [0.84, 0.24, 0.20], [0.70, 0.16, 0.14], [0.42, 0.30, 0.25, 0.30], [0.00, 0.10, 0.00, 0.00], [1.00, 0.00, 0.30, 0.15]],
  ["gv_vein", [0.52, 0.42, 0.60], [0.40, 0.25, 0.40], [0.35, 0.50, 0.20, 0.30], [0.00, 0.15, 0.00, 0.00], [1.0, 0.0, 0.30, 0.15]],
  ["liver", [0.55, 0.21, 0.16], [0.40, 0.12, 0.09], [0.42, 0.24, 0.28, 0.30], [0.35, 0.08, 0.00, 0.20], [1.00, 0.00, 0.30, 0.20]],
  ["gall", [0.46, 0.64, 0.22], [0.34, 0.50, 0.14], [0.38, 0.35, 0.22, 0.30], [0.00, 0.20, 0.00, 0.00], [1.00, 0.00, 0.30, 0.20]],
  ["duct_bile", [0.62, 0.62, 0.30], [0.50, 0.50, 0.22], [0.35, 0.50, 0.20, 0.30], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.10]],
  ["kidney", [0.62, 0.24, 0.20], [0.55, 0.18, 0.18], [0.44, 0.25, 0.28, 0.40], [0.05, 0.12, 0.00, 0.10], [1.00, 0.00, 0.30, 0.20]],
  ["adrenal", [0.80, 0.56, 0.24], [0.70, 0.42, 0.18], [0.45, 0.40, 0.25, 0.90], [0.60, 0.00, 0.00, 0.30], [1.5, 0.0, 0.40, 0.30]],
  ["pancreas", [0.93, 0.76, 0.58], [0.80, 0.56, 0.42], [0.50, 0.15, 0.30, 1.30], [1.00, 0.10, 0.00, 0.20], [0.45, 0.00, 0.40, 0.40]],
  ["duct", [0.86, 0.80, 0.68], [0.75, 0.68, 0.55], [0.40, 0.40, 0.25, 0.20], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.10]],
  ["stomach", [0.93, 0.70, 0.62], [0.82, 0.46, 0.42], [0.48, 0.18, 0.30, 0.70], [0.05, 0.25, 0.35, 0.05], [1.00, 0.00, 0.45, 0.25]],
  ["duodenum", [0.93, 0.74, 0.66], [0.82, 0.48, 0.44], [0.48, 0.18, 0.30, 0.70], [0.05, 0.20, 0.30, 0.05], [1.00, 0.00, 0.45, 0.30]],
  ["oesoph", [0.88, 0.58, 0.52], [0.72, 0.34, 0.32], [0.46, 0.22, 0.28, 0.70], [0.00, 0.12, 0.40, 0.00], [1.00, 0.00, 0.45, 0.25]],
  ["small", [0.91, 0.68, 0.63], [0.80, 0.46, 0.42], [0.44, 0.24, 0.26, 0.80], [0.00, 0.20, 0.20, 0.05], [1.00, 0.00, 0.45, 0.60]],
  ["colon", [0.85, 0.45, 0.39], [0.70, 0.30, 0.28], [0.46, 0.20, 0.28, 1.10], [0.00, 0.20, 0.10, 0.05], [1.00, 0.04, 0.45, 0.50]],
  ["bladder", [0.92, 0.70, 0.62], [0.78, 0.40, 0.38], [0.46, 0.22, 0.30, 0.45], [0.00, 0.25, 0.10, 0.00], [1.00, 0.00, 0.40, 0.20]],
  ["ureter", [0.88, 0.76, 0.66], [0.70, 0.40, 0.40], [0.35, 0.50, 0.20, 0.30], [0.00, 0.10, 0.00, 0.00], [1.0, 0.0, 0.30, 0.10]],
  ["cortex", [0.74, 0.60, 0.56], [0.62, 0.13, 0.12], [0.55, 0.30, 0.30, 0.50], [0.00, 0.22, 0.25, 0.10], [1.4, 0.0, 0.50, 1.00]],
  ["cerebellum", [0.62, 0.47, 0.45], [0.60, 0.14, 0.13], [0.45, 0.45, 0.25, 0.60], [0.00, 0.25, 0.00, 0.05], [1.4, 0.0, 0.40, 1.00]],
  ["stem", [0.87, 0.78, 0.70], [0.66, 0.16, 0.14], [0.45, 0.40, 0.25, 0.40], [0.00, 0.25, 0.00, 0.05], [1.4, 0.0, 0.40, 0.60]],
  ["csf", [0.66, 0.56, 0.56], [0.55, 0.45, 0.45], [0.20, 0.80, 0.08, 0.10], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.20, 0.30]],
  ["white", [0.86, 0.80, 0.74], [0.80, 0.70, 0.62], [0.50, 0.30, 0.30, 0.20], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.40]],
  ["deepgrey", [0.70, 0.56, 0.54], [0.62, 0.20, 0.18], [0.45, 0.40, 0.25, 0.30], [0.00, 0.15, 0.00, 0.05], [1.4, 0.0, 0.40, 0.60]],
  ["sclera", [0.94, 0.92, 0.87], [0.78, 0.16, 0.15], [0.22, 1.00, 0.03, 0.15], [0.00, 0.00, 0.00, 0.00], [3.0, 0.0, 0.20, 0.10]],
  ["iris", [0.36, 0.21, 0.09], [0.62, 0.48, 0.20], [0.40, 1.00, 0.03, 0.30], [0.00, 0.00, 0.00, 0.00], [3.0, 0.0, 0.20, 0.00]],
  ["cornea", [0.10, 0.10, 0.10], [0.10, 0.10, 0.10], [0.10, 1.00, 0.03, 0.00], [0, 0, 0, 0], [1, 0, 0, 0]],
  ["eyeinner", [0.04, 0.03, 0.03], [0.04, 0.03, 0.03], [0.50, 0.50, 0.10, 0.00], [0, 0, 0, 0], [1, 0, 0, 0]],
  ["thyroid", [0.62, 0.26, 0.22], [0.66, 0.20, 0.18], [0.44, 0.25, 0.28, 0.70], [0.60, 0.15, 0.00, 0.10], [1.60, 0.00, 0.40, 0.20]],
  ["parathyroid", [0.72, 0.52, 0.30], [0.60, 0.40, 0.22], [0.40, 0.45, 0.20, 0.50], [0.40, 0.00, 0.00, 0.10], [1.6, 0.0, 0.40, 0.10]],
  ["salivary", [0.84, 0.66, 0.55], [0.70, 0.50, 0.42], [0.45, 0.35, 0.25, 1.10], [0.90, 0.10, 0.00, 0.10], [0.7, 0.0, 0.40, 0.30]],
  ["pituitary", [0.72, 0.55, 0.52], [0.62, 0.30, 0.30], [0.40, 0.45, 0.20, 0.30], [0.20, 0.10, 0.00, 0.05], [1.4, 0.0, 0.30, 0.20]],
  ["pineal", [0.62, 0.42, 0.40], [0.55, 0.25, 0.25], [0.40, 0.45, 0.20, 0.30], [0.30, 0.00, 0.00, 0.10], [1.4, 0.0, 0.30, 0.20]],
  ["tongue", [0.76, 0.44, 0.44], [0.60, 0.25, 0.28], [0.50, 0.50, 0.25, 0.90], [0.00, 0.10, 0.10, 0.80], [1.0, 0.0, 0.50, 0.30]],
  ["mucosa", [0.80, 0.48, 0.46], [0.60, 0.20, 0.25], [0.30, 0.65, 0.15, 0.50], [0.00, 0.25, 0.15, 0.10], [1.0, 0.0, 0.40, 0.40]],
  ["trachea", [0, 0, 0], [0, 0, 0], [0.42, 0.40, 0.20, 0.80], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.20]],
  ["bronchus", [0, 0, 0], [0, 0, 0], [0.42, 0.40, 0.20, 0.60], [0.00, 0.00, 0.00, 0.00], [1.0, 0.0, 0.30, 0.20]],
  ["spleen", [0.55, 0.20, 0.24], [0.42, 0.12, 0.16], [0.44, 0.22, 0.28, 0.45], [0.15, 0.15, 0.00, 0.20], [1.00, 0.00, 0.40, 0.25]],
  ["uterus", [0.90, 0.58, 0.54], [0.76, 0.36, 0.34], [0.44, 0.24, 0.28, 0.40], [0.00, 0.25, 0.00, 0.05], [1.00, 0.00, 0.40, 0.25]],
  ["ovary", [0.94, 0.80, 0.72], [0.82, 0.56, 0.52], [0.50, 0.18, 0.30, 1.10], [0.70, 0.15, 0.00, 0.30], [1.60, 0.00, 0.50, 0.30]],
  ["tube", [0.92, 0.64, 0.58], [0.78, 0.40, 0.38], [0.44, 0.24, 0.28, 0.55], [0.00, 0.20, 0.25, 0.05], [1.40, 0.00, 0.40, 0.40]],
  ["vagina", [0.88, 0.56, 0.54], [0.72, 0.34, 0.34], [0.44, 0.24, 0.28, 0.45], [0.00, 0.15, 0.30, 0.05], [1.00, 0.00, 0.40, 0.25]],
  ["mammary", [0.95, 0.80, 0.46], [0.86, 0.62, 0.30], [0.52, 0.15, 0.30, 1.40], [1.00, 0.08, 0.00, 0.20], [0.55, 0.00, 0.50, 0.55]],
  ["lactif", [0.96, 0.86, 0.62], [0.86, 0.70, 0.46], [0.46, 0.20, 0.28, 0.30], [0.00, 0.00, 0.00, 0.00], [1.00, 0.00, 0.30, 0.10]],
  ["prostate", [0.76, 0.34, 0.28], [0.62, 0.24, 0.20], [0.46, 0.22, 0.28, 0.70], [0.40, 0.12, 0.00, 0.10], [1.20, 0.00, 0.40, 0.25]],
  ["testis", [0.88, 0.76, 0.70], [0.72, 0.44, 0.42], [0.42, 0.26, 0.26, 0.35], [0.00, 0.25, 0.00, 0.05], [1.20, 0.00, 0.40, 0.20]],
  ["generic", [0.75, 0.55, 0.50], [0.60, 0.25, 0.25], [0.40, 0.45, 0.20, 0.40], [0.20, 0.15, 0.00, 0.05], [1.0, 0.0, 0.40, 0.30]],
];
TYPES.forEach((t, i) => { T[t[0]] = i + 1; });
export const ORGAN_TYPES = Object.fromEntries(TYPES.map((t, i) => [t[0], i + 1]));

/** Классификация части атласа (имя из organs-*.json / vessels-*.json) → ключ типа ткани или null (не трогать). */
export function classifyPart(p, { vessels = false } = {}) {
  const n = p.n, g = p.g;
  if (g === "o_heart" || g === "heart") {
    if (/cusp|leaflet/i.test(n)) return "valve";
    if (/vein|Coronary sinus/i.test(n)) return "cor_vein";
    if (/artery|branch of (left|right) coronary|coronary artery/i.test(n)) return "cor_art";
    if (/atri/i.test(n)) return "atrium";
    return "myo";
  }
  if (vessels) {
    if (g === "arteries" && /aorta|Pulmonary trunk|pulmonary trunk|Brachiocephalic trunk/i.test(n)) return "gv_art";
    if (g === "veins" && /vena cava|pulmonary vein/i.test(n)) return "gv_vein";
    return null;
  }
  if (g === "o_lungs") return n === "Trachea" ? "trachea" : /bronch/i.test(n) ? "bronchus" : null;   // доли — у lungs-state.js
  if (g === "o_liver") return /Gallbladder/.test(n) ? "gall" : /duct/i.test(n) ? "duct_bile" : "liver";
  if (g === "o_kidneys") return "kidney";
  if (g === "o_pancreas") return /duct/i.test(n) ? "duct" : "pancreas";
  if (g === "o_stomach") return /Duodenum/.test(n) ? "duodenum" : /Oesophagus|Esophagus/.test(n) ? "oesoph" : "stomach";
  if (g === "o_intestines") return /Jejunum|Ileum|Small intestine/i.test(n) ? "small" : "colon";
  if (g === "o_bladder") return /Ureter/.test(n) ? "ureter" : "bladder";
  if (g === "o_spleen") return "spleen";
  if (g === "o_breast") return /duct/i.test(n) ? "lactif" : "mammary";
  if (g === "o_repro") return /Uterus/.test(n) ? "uterus" : /Ovary/.test(n) ? "ovary" : /tube|deferens/i.test(n) ? "tube" : /Vagina/.test(n) ? "vagina"
    : /testis|epididymis/i.test(n) ? "testis" : "prostate";
  if (g === "o_brain") {
    if (/Cerebellum/.test(n)) return "cerebellum";
    if (/ventricle|aqueduct/i.test(n)) return "csf";
    if (/Midbrain|Pons|Medulla|colliculus/i.test(n)) return "stem";
    if (/White matter|internal capsule/i.test(n)) return "white";
    if (/Hypothalamus|Habenula|Tuber|Pineal|hippocamp/i.test(n)) return "deepgrey";
    return "cortex";
  }
  if (g === "o_eyes") return /sclera/i.test(n) ? "sclera" : /iris/i.test(n) ? "iris" : /cornea|Anterior chamber/i.test(n) ? "cornea" : "eyeinner";
  if (g === "o_glands") {
    if (/Suprarenal/.test(n)) return "adrenal";
    if (/parathyroid/i.test(n)) return "parathyroid";
    if (/Thyroid/.test(n)) return "thyroid";
    if (/duct/i.test(n)) return "duct";
    if (/hypophysis/i.test(n)) return "pituitary";
    if (/Pineal/.test(n)) return "pineal";
    return "salivary";
  }
  if (g === "o_throat") return /Tongue/.test(n) ? "tongue" : "mucosa";
  if (g && g.startsWith("o_")) return "generic";
  return null;
}

// ───────────────────────────── текстуры ─────────────────────────────
const cache = new Map();
const ph = (() => { const t = new THREE.DataTexture(new Uint8Array([128, 128, 128, 255]), 1, 1); t.needsUpdate = true; return t; })();
function loadTex(url, aniso) {
  if (cache.has(url)) return cache.get(url);
  const p = new Promise((res, rej) => new THREE.TextureLoader().load(url, t => { t.colorSpace = THREE.NoColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; res(t); }, undefined, rej));
  cache.set(url, p); return p;
}

// ───────────────────────────── GLSL ─────────────────────────────
const ROWS = 8;
const defs = () => Object.entries(T).map(([k, v]) => `#define OT_${k.toUpperCase()} ${v}.0`).join("\n");
const VERT_DECL = (own) => `
uniform sampler2D uOrgPart; uniform float uOrgN, uHideEyes; ${own ? "uniform mat4 uOrgNode; uniform mat3 uOrgNodeN; varying vec3 vOP, vON;" : ""}
attribute vec2 orgAux; varying vec2 vOA; varying float vOT, vOF;`;
const VERT_MAIN = (own) => `
{
  vec4 o0 = texture2D(uOrgPart, vec2((floor(partId + 0.5) + 0.5) / uOrgN, 0.5 / ${ROWS}.0));
  vOT = floor(o0.r * 255.0 + 0.5); vOF = floor(o0.g * 255.0 + 0.5); vOA = orgAux;
  ${own ? "vOP = (uOrgNode * vec4(position, 1.0)).xyz; vON = normalize(uOrgNodeN * normal);" : ""}
  if (abs(vOT - ${T.cornea}.0) < 0.5 || (uHideEyes > 0.5 && (abs(vOT - ${T.sclera}.0) < 0.5 || abs(vOT - ${T.iris}.0) < 0.5 || abs(vOT - ${T.eyeinner}.0) < 0.5))) transformed = vec3(0.0);   // глаза/роговица: схлопываем (вместо discard — сохраняем early-Z)
}`;
const FRAG_DECL = (own) => `
${defs()}
uniform sampler2D uOrgPart, uOrgD1, uOrgD2; uniform float uOrgN, uOrgTile, uOrgBump, uOrgSSS;
uniform vec3 uOrgFat, uHeartC, uHeartA, uOrgBoxMin, uOrgBoxMax; uniform vec3 uIrisC[2], uIrisN[2], uEyeC[2]; uniform vec2 uIrisR;
varying vec2 vOA; varying float vOT, vOF;
${own ? "varying vec3 vOP, vON;\n#define ORG_P vOP\n#define ORG_N vON" : "#define ORG_P vLP\n#define ORG_N vLN"}
float oh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float ovn(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(oh3(i), oh3(i + vec3(1,0,0)), f.x), mix(oh3(i + vec3(0,1,0)), oh3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(oh3(i + vec3(0,0,1)), oh3(i + vec3(1,0,1)), f.x), mix(oh3(i + vec3(0,1,1)), oh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
vec3 oTri(sampler2D t, vec3 p, vec3 w) { return texture2D(t, p.zy).rgb * w.x + texture2D(t, p.xz + vec2(0.37, 0.11)).rgb * w.y + texture2D(t, p.xy + vec2(0.71, 0.53)).rgb * w.z; }
#define oRow(r) texture2D(uOrgPart, vec2((floor(vPart + 0.5) + 0.5) / uOrgN, ((r) + 0.5) / ${ROWS}.0))
vec3 oLin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 oPerturb(vec3 sp, vec3 sn, vec2 dh, float fd) {
  vec3 sx = normalize(dFdx(sp)), sy = normalize(dFdy(sp)); vec3 r1 = cross(sy, sn), r2 = cross(sn, sx); float det = dot(sx, r1) * fd;
  vec3 g = sign(det) * (dh.x * r1 + dh.y * r2); return normalize(abs(det) * sn - g); }`;
// после metalnessmap_fragment: цвет, шероховатость, высота рельефа, AO
const FRAG_COLOR = (hi) => `
float oT = floor(vOT + 0.5); float orgH = 0.0, orgAO = 1.0, orgCC = -1.0, orgCCR = 0.3, orgBumpK = 0.0; vec3 orgSSS = vec3(0.0);
if (oT > 0.5) {
  vec4 rC = oRow(3.0), rC2 = oRow(4.0), M = oRow(5.0), D = oRow(6.0), S = oRow(7.0);
  bool oMod = (oT == OT_TRACHEA || oT == OT_BRONCHUS);
  vec3 base = oMod ? diffuseColor.rgb : oLin(rC.rgb), c2 = oLin(rC2.rgb);
  float sc = S.x * 4.0;
  vec3 oN = normalize(ORG_N), w = pow(abs(oN), vec3(4.0)); w /= (w.x + w.y + w.z);
  vec3 P = ORG_P * (uOrgTile * sc);
  vec3 d1 = oTri(uOrgD1, P, w), d2 = oTri(uOrgD2, P, w);
  float cav = vOA.x, aux = vOA.y;
  vec3 c = base * (1.0 + (d1.g - 0.6) * D.x * 0.55) * (1.0 + (d1.r - 0.5) * 0.08);
  float h = d1.r * S.z + d1.g * D.x * 0.6 + d2.r * D.z - d2.b * D.w * 0.3;
  float ves = smoothstep(0.35, 0.85, d1.b) * D.y; c = mix(c, c2, ves); h += ves * 0.3;
  c *= 1.0 - d2.b * D.w * 0.25; c *= 1.0 - (1.0 - d2.r) * D.z * 0.22;
  float rough = M.x;
  // жир: у сердца — вдоль коронарных сосудов (vOA.y), у кишечника — в «карманах» между петлями (vOA.x)
  float fatW = (oT == OT_MYO || oT == OT_ATRIUM) ? aux : smoothstep(0.30, 0.65, cav) * S.y;
  float fm = 0.0;
  if (fatW > 0.001) { fm = clamp(fatW * smoothstep(-0.15, 0.35, d2.g + fatW * 0.5), 0.0, 1.0); c = mix(c, uOrgFat * (0.93 + 0.12 * d2.g), fm); h += fm * (0.4 + 0.5 * d2.g); rough = mix(rough, 0.36, fm); }
  if (oT == OT_MYO || oT == OT_ATRIUM) {                                          // направление волокон миокарда (спираль вокруг длинной оси)
    vec3 hv = ORG_P - uHeartC; float hh = dot(hv, uHeartA); vec3 rad = hv - uHeartA * hh; float rr = max(length(rad), 0.008);
    vec3 ht = normalize(cross(uHeartA, vec3(0.0, 0.0, 1.0)) + 1e-4), hb = cross(uHeartA, ht);
    float th = atan(dot(rad, hb), dot(rad, ht)); float s = th * rr * 0.64 + hh * 0.77;
    float fa = 1.0 - smoothstep(0.0003, 0.0009, fwidth(s));
    float st = sin(s * 6.2832 / 0.0018 + d1.r * 2.5);
    c *= 1.0 + st * 0.018 * fa * (1.0 - fm); h += (st * 0.5 + 0.5) * 0.25 * fa * (1.0 - fm);
  } else if (oT == OT_COLON) {                                                    // гаустры, тении, жировые подвески
    vec3 ax = normalize(oRow(1.0).xyz * 2.0 - 1.0), cc = mix(uOrgBoxMin, uOrgBoxMax, oRow(2.0).xyz);
    float al = dot(ORG_P, ax); float hf = fract(al / 0.032 + d1.r * 0.15);
    float haus = smoothstep(0.0, 0.22, hf) * smoothstep(1.0, 0.78, hf); h += haus * 1.6; c *= mix(0.62, 1.0, haus);
    vec3 rv = ORG_P - cc; rv -= ax * dot(rv, ax); vec3 t1 = normalize(cross(ax, vec3(0.0, 1.0, 0.001))), t2 = cross(ax, t1);
    float th = atan(dot(rv, t2), dot(rv, t1)); float tn = abs(fract(th / 2.0944 + 0.1) - 0.5) * 2.0944 * length(rv);
    float tae = 1.0 - smoothstep(0.003, 0.0055, tn); c = mix(c, c * 1.12 + vec3(0.03, 0.025, 0.02), tae * 0.8); h += tae * 0.3;
    float app = smoothstep(0.90, 0.98, d2.g) * (1.0 - smoothstep(0.004, 0.010, tn)) * S.y * 4.0; c = mix(c, uOrgFat, clamp(app, 0.0, 1.0) * 0.6); h += app * 0.6;
  } else if (oMod) {                                                               // кольца хрящей трахеи/бронхов поверх цвета lungs-state
    vec3 ax = normalize(oRow(1.0).xyz * 2.0 - 1.0); float rf = fract(dot(ORG_P, ax) / (oT == OT_TRACHEA ? 0.0045 : 0.0032));
    float ring = smoothstep(0.08, 0.3, rf) * smoothstep(0.88, 0.62, rf); c = mix(oLin(vec3(0.74, 0.30, 0.26)), oLin(vec3(0.94, 0.89, 0.80)), ring); h += ring * 0.7;   // v2: кремовые кольца + красные промежутки
  } else if (oT == OT_CEREBELLUM) {                                                // фолии мозжечка
    float s = (ORG_P.y + ORG_P.z * 0.35) / 0.0022 + d1.r * 0.6 + d2.r * 0.4; float fa = 1.0 - smoothstep(0.25, 0.6, fwidth(s));
    float fo = sin(s * 6.2832); c *= 1.0 - 0.22 * smoothstep(0.3, 1.0, -fo) * fa; h += (fo * 0.5 + 0.5) * 0.8 * fa;
  } else if (oT == OT_IRIS) {                                                      // радужка: радиальные волокна, коллеретка, лимбальное кольцо, зрачок
    int sd = int(vOF); vec3 ec = uIrisC[sd], en = uIrisN[sd]; float R = sd == 0 ? uIrisR.x : uIrisR.y;
    vec3 v = ORG_P - ec; v -= en * dot(v, en); float r = length(v) / R;
    vec3 t1 = normalize(cross(en, vec3(0.0, 1.0, 0.0))), t2 = cross(en, t1); float th = atan(dot(v, t2), dot(v, t1)); vec2 cs = vec2(cos(th), sin(th));
    float fib = ovn(vec3(cs * 9.0, r * 1.6 + float(sd) * 5.0)) * 0.55 + ovn(vec3(cs * 26.0, r * 3.0 + 3.0)) * 0.45;
    vec3 col = mix(c2, base, smoothstep(0.42, 0.78, r)); col *= 0.7 + 0.6 * fib;
    col = mix(col, c2 * 1.4, exp(-pow((r - 0.52) / 0.05, 2.0)) * 0.55);
    col *= 1.0 - 0.3 * smoothstep(0.62, 0.85, ovn(vec3(cs * 12.0, r * 7.0 + 1.0)));
    col *= 1.0 - 0.65 * smoothstep(0.84, 1.0, r);
    c = mix(vec3(0.004), col, smoothstep(0.30, 0.36, r)); h = fib * 0.6; rough = mix(0.1, rough, smoothstep(0.3, 0.36, r));
  } else if (oT == OT_SCLERA) {                                                    // склера: капилляры к периферии, лимб
    int sd = int(vOF); float dd = dot(normalize(ORG_P - uEyeC[sd]), uIrisN[sd]);
    c = mix(base, c2, smoothstep(0.30, 0.80, d1.b) * (1.0 - smoothstep(0.35, 0.85, dd)) * 0.75);
    c *= 1.0 - 0.18 * smoothstep(0.82, 0.93, dd); c = mix(c, c * vec3(1.0, 0.93, 0.85), (1.0 - smoothstep(0.0, 0.6, dd)) * 0.35);
  }
  float ca = clamp(cav * S.w * 1.5, 0.0, 1.0); orgAO = 1.0 - ca * 0.8; c *= mix(1.0, 0.6, ca);
  diffuseColor.rgb = oMod ? mix(c, vec3(1.0, 0.78, 0.32), ${hi} * 0.3) : mix(c, vec3(1.0, 0.78, 0.32), ${hi} * 0.65);
  roughnessFactor = rough; orgCC = M.y; orgCCR = M.z; orgBumpK = M.w * 2.0; orgH = h;
  orgSSS = (oT == OT_SCLERA || oT == OT_IRIS || oT == OT_CORNEA || oT == OT_EYEINNER) ? vec3(0.0) : c * vec3(1.0, 0.62, 0.55) * orgAO;   // v2: подповерхностное рассеяние на тонких краях
}`;
const FRAG_NORMAL = `
{ vec2 oDh = clamp(vec2(dFdx(orgH), dFdy(orgH)) * uOrgBump * orgBumpK, -0.35, 0.35);
  if (oT > 0.5) normal = oPerturb(-vViewPosition, normal, oDh, faceDirection); }`;
const FRAG_CC = `
#ifdef USE_CLEARCOAT
if (orgCC >= 0.0) { material.clearcoat = orgCC; material.clearcoatRoughness = min(max(orgCCR, 0.0525) + geometryRoughness, 1.0); }
#endif`;
const FRAG_AO = `
if (oT > 0.5) { float oFr = pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5);
  reflectedLight.indirectDiffuse += orgSSS * (0.10 + 0.55 * oFr) * uOrgSSS; }
if (oT > 0.5) { reflectedLight.indirectDiffuse *= orgAO; reflectedLight.indirectSpecular *= mix(1.0, orgAO, 0.7); reflectedLight.directDiffuse *= mix(1.0, orgAO, 0.45); }`;

// ───────────────────────────── геометрия: AO-полость и жир по вершинам ─────────────────────────────
const hk = (x, y, z) => ((x + 1024) * 2048 + (y + 1024)) * 2048 + (z + 1024);
function hashGrid(P, ids, cell) {
  const m = new Map();
  for (const i of ids) { const k = hk(Math.floor(P[i * 3] / cell), Math.floor(P[i * 3 + 1] / cell), Math.floor(P[i * 3 + 2] / cell)); let a = m.get(k); if (!a) m.set(k, a = []); a.push(i); }
  return m;
}
function computeAux(P, Nn, vt, vtypes, mainCor) {
  const n = vt.length, aux = new Uint8Array(n * 2);
  const all = [], myo = [], cor = [];
  for (let i = 0; i < n; i++) { const t = vt[i]; if (!t || t === T.cornea) continue; all.push(i); if (t === T.myo || t === T.atrium) myo.push(i); if ((t === T.cor_art || t === T.cor_vein) && mainCor[i]) cor.push(i); }
  const R = 0.006, g = hashGrid(P, all, R), need = vtypes;
  for (const i of all) {
    if (!need.has(vt[i])) continue;
    const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], nx = Nn[i * 3], ny = Nn[i * 3 + 1], nz = Nn[i * 3 + 2];
    const cx = Math.floor(px / R), cy = Math.floor(py / R), cz = Math.floor(pz / R); let so = 0, sw = 0, cnt = 0;
    for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) {
      const a = g.get(hk(cx + dx, cy + dy, cz + dz)); if (!a) continue;
      for (let k = 0; k < a.length; k += (a.length > 40 ? 2 : 1)) { const j = a[k]; if (j === i) continue;
        const ex = P[j * 3] - px, ey = P[j * 3 + 1] - py, ez = P[j * 3 + 2] - pz, d = Math.hypot(ex, ey, ez); if (d > R || d < 1e-5) continue;
        const wgt = 1 - d / R; so += Math.max(0, (ex * nx + ey * ny + ez * nz) / d - 0.15) * wgt; sw += wgt; cnt++; }
    }
    aux[i * 2] = Math.min(255, Math.round(255 * Math.min(1, sw > 0 ? (so / sw) * 2.2 : 0)));
  }
  if (cor.length && myo.length) {                                    // эпикардиальный жир вдоль коронарных сосудов (борозды)
    const C = 0.008, gc = hashGrid(P, cor, C);
    for (const i of myo) { const px = P[i * 3], py = P[i * 3 + 1], pz = P[i * 3 + 2], cx = Math.floor(px / C), cy = Math.floor(py / C), cz = Math.floor(pz / C); let best = 1;
      for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) for (let dz = -1; dz <= 1; dz++) { const a = gc.get(hk(cx + dx, cy + dy, cz + dz)); if (!a) continue;
        for (const j of a) { const d = Math.hypot(P[j * 3] - px, P[j * 3 + 1] - py, P[j * 3 + 2] - pz); if (d < best) best = d; } }
      const f = 1 - Math.min(1, Math.max(0, (best - 0.0012) / 0.0035)); aux[i * 2 + 1] = Math.round(255 * f * f * (3 - 2 * f)); }
  }
  return aux;
}
function pca(sum, sq, cnt) {   // ковариация части → главная и наименьшая оси
  const m = sum.map(s => s / cnt), C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) C[a][b] = sq[a * 3 + b] / cnt - m[a] * m[b];
  const it = (M) => { let v = [0.57, 0.58, 0.59]; for (let k = 0; k < 40; k++) { const w = [0, 1, 2].map(r => M[r][0] * v[0] + M[r][1] * v[1] + M[r][2] * v[2]); const l = Math.hypot(...w) || 1; v = w.map(x => x / l); } return v; };
  const major = it(C), tr = C[0][0] + C[1][1] + C[2][2], Cm = C.map((r, i) => r.map((x, j) => (i === j ? tr : 0) - x)), minor = it(Cm);
  return { mean: m, major, minor };
}

// ───────────────────────────── контроллер ─────────────────────────────
export function createOrgans(opts = {}) {
  const o = { baseUrl: "./assets/organs/", lungs: null, vessels: false, tileMeters: 0.08, bump: 0.55, anisotropy: 4, highlightExpr: "hi", ...opts };
  const baseUrl = o.baseUrl.endsWith("/") ? o.baseUrl : o.baseUrl + "/";
  const own = !o.lungs;
  const U = {
    uOrgPart: { value: ph }, uOrgN: { value: 1 }, uOrgD1: { value: ph }, uOrgD2: { value: ph }, uOrgTile: { value: 1 / o.tileMeters }, uOrgBump: { value: o.bump }, uOrgSSS: { value: o.sss ?? 0.7 },
    uOrgFat: { value: new THREE.Color().setRGB(0.93, 0.76, 0.38, THREE.SRGBColorSpace) }, uHeartC: { value: new THREE.Vector3() }, uHeartA: { value: new THREE.Vector3(0, 1, 0) },
    uOrgBoxMin: { value: new THREE.Vector3() }, uOrgBoxMax: { value: new THREE.Vector3(1, 1, 1) },
    uIrisC: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uIrisN: { value: [new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, 1)] }, uEyeC: { value: [new THREE.Vector3(), new THREE.Vector3()] }, uIrisR: { value: new THREE.Vector2(0.006, 0.006) },
    uOrgNode: { value: new THREE.Matrix4() }, uOrgNodeN: { value: new THREE.Matrix3() },
    uHideEyes: { value: 0 },
  };
  const ctl = {
    uniforms: U, setHideEyes: on => { U.uHideEyes.value = on ? 1 : 0; }, lungs: o.lungs, cacheKey: o.lungs ? "trener-organs2+lungs" : (o.vessels ? "trener-organs2-vessels" : "trener-organs2"), stats: {},
    attach(mesh, parts, { root = null } = {}) {
      const t0 = performance.now();
      if (o.lungs) o.lungs.attach(mesh, parts, { root });   // один вызов подключает и лёгкие
      const m = new THREE.Matrix4().copy(mesh.matrix); for (let a = mesh.parent; a; a = a.parent) { m.premultiply(a.matrix); if (a === root) break; }
      U.uOrgNode.value.copy(m); U.uOrgNodeN.value.getNormalMatrix(m);
      const geo = mesh.geometry, pos = geo.getAttribute("position"), nor = geo.getAttribute("normal"), pid = geo.getAttribute("partId") || geo.getAttribute("_partid");
      const np = parts.length, ptype = parts.map(p => { const k = classifyPart(p, { vessels: o.vessels }); return k ? T[k] : 0; });
      const nv = pos.count, P = new Float32Array(nv * 3), Nn = new Float32Array(nv * 3), vt = new Uint8Array(nv), vp = new Uint16Array(nv), v = new THREE.Vector3(), nm = U.uOrgNodeN.value;
      const sum = new Float64Array(np * 3), sq = new Float64Array(np * 9), cnt = new Uint32Array(np), bmin = new THREE.Vector3(1e9, 1e9, 1e9), bmax = new THREE.Vector3(-1e9, -1e9, -1e9);
      for (let i = 0; i < nv; i++) {
        const id = Math.round(pid.getX(i)); vp[i] = id; vt[i] = ptype[id];
        v.fromBufferAttribute(pos, i).applyMatrix4(m); P[i * 3] = v.x; P[i * 3 + 1] = v.y; P[i * 3 + 2] = v.z;
        if (!ptype[id]) continue; bmin.min(v); bmax.max(v);
        sum[id * 3] += v.x; sum[id * 3 + 1] += v.y; sum[id * 3 + 2] += v.z; const a = [v.x, v.y, v.z]; for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) sq[id * 9 + r * 3 + c] += a[r] * a[c]; cnt[id]++;
        v.fromBufferAttribute(nor, i).applyMatrix3(nm).normalize(); Nn[i * 3] = v.x; Nn[i * 3 + 1] = v.y; Nn[i * 3 + 2] = v.z;
      }
      bmin.subScalar(0.01); bmax.addScalar(0.01); U.uOrgBoxMin.value.copy(bmin); U.uOrgBoxMax.value.copy(bmax);
      // таблица частей: 8 строк (тип/флаги, ось, центр, цвет, цвет2, материал, детали, масштаб)
      const d = new Uint8Array(np * ROWS * 4), set = (row, i, a) => { for (let k = 0; k < 4; k++) d[(row * np + i) * 4 + k] = Math.max(0, Math.min(255, Math.round(a[k] * 255))); };
      const groupPca = (ids) => { const s = [0, 0, 0], q = new Array(9).fill(0); let c = 0; for (const i of ids) { for (let k = 0; k < 3; k++) s[k] += sum[i * 3 + k]; for (let k = 0; k < 9; k++) q[k] += sq[i * 9 + k]; c += cnt[i]; } return c ? pca(s, q, c) : null; };
      const side = p => (/^Left|left/.test(p.n) || p.s === "l") ? 0 : 1;
      parts.forEach((p, i) => {
        const t = ptype[i]; if (!t) return; const TT = TYPES[t - 1];
        const pc = cnt[i] ? pca([sum[i * 3], sum[i * 3 + 1], sum[i * 3 + 2]], Array.from(sq.subarray(i * 9, i * 9 + 9)), cnt[i]) : { mean: [0, 0, 0], major: [0, 1, 0] };
        set(0, i, [t / 255, ((t === T.iris || t === T.sclera) ? side(p) : 0) / 255, 0, 1]);
        set(1, i, [...pc.major.map(x => x * 0.5 + 0.5), 1]);
        set(2, i, [(pc.mean[0] - bmin.x) / (bmax.x - bmin.x), (pc.mean[1] - bmin.y) / (bmax.y - bmin.y), (pc.mean[2] - bmin.z) / (bmax.z - bmin.z), 1]);
        set(3, i, [...TT[1], 1]); set(4, i, [...TT[2], 1]); set(5, i, [TT[3][0], TT[3][1], TT[3][2], TT[3][3] / 2]); set(6, i, [...TT[4]]); set(7, i, [TT[5][0] / 4, TT[5][1], TT[5][2], TT[5][3]]);
        if (t === T.iris || t === T.sclera) {
          const sd = side(p);
          if (t === T.iris) { const n = new THREE.Vector3(...pc.minor); if (n.z < 0) n.negate(); U.uIrisC.value[sd].set(...pc.mean); U.uIrisN.value[sd].copy(n); }
          else U.uEyeC.value[sd].set(...pc.mean);
        }
      });
      const tex = new THREE.DataTexture(d, np, ROWS, THREE.RGBAFormat); tex.magFilter = tex.minFilter = THREE.NearestFilter; tex.needsUpdate = true;
      U.uOrgPart.value = tex; U.uOrgN.value = np;
      // сердце: центр и длинная ось
      const heartIds = parts.map((p, i) => (ptype[i] === T.myo || ptype[i] === T.atrium) ? i : -1).filter(i => i >= 0), hp = groupPca(heartIds);
      if (hp) { U.uHeartC.value.set(...hp.mean); U.uHeartA.value.set(...hp.major).normalize(); }
      // радиус радужки
      const rmax = [0, 0];
      for (let i = 0; i < nv; i++) if (vt[i] === T.iris) { const sd = side(parts[vp[i]]), c = U.uIrisC.value[sd], n = U.uIrisN.value[sd]; v.set(P[i * 3] - c.x, P[i * 3 + 1] - c.y, P[i * 3 + 2] - c.z); v.addScaledVector(n, -v.dot(n)); rmax[sd] = Math.max(rmax[sd], v.length()); }
      U.uIrisR.value.set(rmax[0] || 0.006, rmax[1] || 0.006);
      // AO-полость + жир по вершинам
      const need = new Set(TYPES.map((t, i) => (t[5][3] > 0 || t[5][1] > 0) ? i + 1 : 0).filter(Boolean));
      const MAIN = /Trunk of|Circumflex|Posterior interventricular|Great cardiac vein|Coronary sinus|Small cardiac vein|Marginal branch of right/;
      const mainPart = parts.map(p => MAIN.test(p.n)), mainCor = new Uint8Array(nv); for (let i = 0; i < nv; i++) mainCor[i] = mainPart[vp[i]] ? 1 : 0;
      const t1 = performance.now(); const aux = computeAux(P, Nn, vt, need, mainCor);
      geo.setAttribute("orgAux", new THREE.BufferAttribute(aux, 2, true));
      ctl.stats = { attachMs: Math.round(performance.now() - t0), auxMs: Math.round(performance.now() - t1), vertices: nv, typedParts: ptype.filter(Boolean).length };
      ctl.load(); return ctl;
    },
    load() {
      if (ctl._loading) return ctl._loading;
      return ctl._loading = Promise.all([loadTex(baseUrl + "organ-d1.webp", o.anisotropy), loadTex(baseUrl + "organ-d2.webp", o.anisotropy)])
        .then(([a, b]) => { U.uOrgD1.value = a; U.uOrgD2.value = b; o.onFrame?.(); }).catch(e => { ctl._loading = null; console.warn("organs: texture load failed", e); });
    },
    /** вызвать ПОСЛЕДНИМ в onBeforeCompile; сам вызывает lungs.extendShader, если лёгкие подключены */
    extendShader(sh) {
      if (o.lungs) o.lungs.extendShader(sh);
      Object.assign(sh.uniforms, U);
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\n" + VERT_DECL(own)).replace("#include <begin_vertex>", "#include <begin_vertex>\n" + VERT_MAIN(own));
      sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\n" + FRAG_DECL(own))
        .replace("#include <metalnessmap_fragment>", "#include <metalnessmap_fragment>\n" + FRAG_COLOR(o.highlightExpr))
        .replace("#include <clearcoat_normal_fragment_begin>", FRAG_NORMAL + "\n#include <clearcoat_normal_fragment_begin>")
        .replace("#include <lights_fragment_begin>", FRAG_CC + "\n#include <lights_fragment_begin>")
        .replace("#include <lights_fragment_end>", "#include <lights_fragment_end>\n" + FRAG_AO);
    },
  };
  return ctl;
}
