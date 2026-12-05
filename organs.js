import * as THREE from "three";
// Органы: реалистичные цвета по частям + процедурная детализация в шейдере (без UV):
// борозды мозга по кривизне, сосуды, крапчатость и дольки лёгких, жир на сердце, складки кишки, влажный блеск.
// Тип ткани кодируется в альфа-канале текстуры цветов частей: a = 0.3 + kind * 0.025 (вне диапазона потоков крови).
export const OK = { generic: 0, cortex: 1, cerebellum: 2, white: 3, lung: 4, airway: 5, heart: 6, coronary: 7, liver: 8, gall: 9, gut: 10, colon: 11, kidney: 12, sclera: 13, iris: 14, clear: 15, lens: 16 };
const RULES = [
  [/cornea|Anterior chamber/i, OK.clear, 0xd8d8d8],
  [/lens$|Suspensory ligament/i, OK.lens, 0x0c0b0b],
  [/iris/i, OK.iris, 0x7a5634],
  [/sclera/i, OK.sclera, 0xe4dbcf],
  [/choroid|vitreous/i, OK.generic, 0x3a1f1c],
  [/Cerebellum/, OK.cerebellum, 0xb3908a],
  [/Medulla|Pons|Midbrain|White matter|internal capsule|Hypothalamus|Tuber cinereum|colliculus|Habenula|ventricle|aqueduct/i, OK.white, 0xd9c4b6],
  [/Pineal/i, OK.generic, 0xb88f86],
  [/gyrus|lobe$|lobule|insula|hippocampus|occipital lobe/i, OK.cortex, 0xc9a7a0],
  [/lobe of (left|right) lung/i, OK.lung, 0xd9a3a0],
  [/Trachea|bronch/i, OK.airway, 0xd6aaa2],
  [/coronary|cardiac vein|conus artery|marginal vein|Coronary sinus|branch of/i, OK.coronary, 0x8e2a2a],
  [/valve|leaflet|cusp|chordae/i, OK.generic, 0xd9c3b0],
  [/papillary|Cavity of|atrium|ventricle|Heart|septum/i, OK.heart, 0x8a3a31],
  [/Gallbladder/i, OK.gall, 0x55703c],
  [/Bile duct|duct$/i, OK.generic, 0xb7a35a],
  [/liver/i, OK.liver, 0x6c2a22],
  [/colon|appendix|Caecum|Cecum|Rectum/i, OK.colon, 0xc29d97],
  [/Jejunum|Ileum|Duodenum|Stomach/i, OK.gut, 0xd8978a],
  [/Oesophagus/i, OK.gut, 0xc98b82],
  [/kidney/i, OK.kidney, 0x7b3429],
  [/Pancrea/i, OK.generic, 0xe1b48e],
  [/bladder/i, OK.generic, 0xdcb1a8],
  [/Ureter/i, OK.generic, 0xd7b9a6],
  [/Thyroid|parathyroid/i, OK.generic, 0x8c3b31],
  [/Suprarenal/i, OK.generic, 0xc8913f],
  [/Parotid|Submandibular|Sublingual/i, OK.generic, 0xd6b08e],
  [/hypophysis/i, OK.generic, 0xc49088],
  [/Tongue/i, OK.gut, 0xc06c66],
  [/pharynx|palate|Uvula|Epiglottis/i, OK.gut, 0xcf8f88],
];
export function organLook(p, fallback) {
  for (const [rx, k, c] of RULES) if (rx.test(p.n)) return { kind: k, color: c };
  return { kind: OK.generic, color: fallback };
}
export const organAlpha = kind => Math.round((0.3 + kind * 0.025) * 255);

// Униформы-«крючок» для лёгких: внешний модуль (lungs-state.js) может менять их или подменить материал целиком
export const LUNG_LOOK = {
  uLungBase: { value: new THREE.Color(0, 0, 0) }, uLungMottle: { value: 0.55 }, uLungSpeck: { value: 0.35 }, uLungOn: { value: 1 },
};

export const ORGAN_FRAG_DECL = /* glsl */`
uniform vec3 uLungBase; uniform float uLungMottle, uLungSpeck, uLungOn;
float oKind; float oHeight; float oRough;
float oh3(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float on3(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(oh3(i), oh3(i + vec3(1,0,0)), f.x), mix(oh3(i + vec3(0,1,0)), oh3(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(oh3(i + vec3(0,0,1)), oh3(i + vec3(1,0,1)), f.x), mix(oh3(i + vec3(0,1,1)), oh3(i + vec3(1,1,1)), f.x), f.y), f.z); }
float ofbm(vec3 p) { float a = 0.5, s = 0.0; for (int i = 0; i < 4; i++) { s += a * on3(p); p = p * 2.03 + 1.7; a *= 0.5; } return s; }
float oridge(vec3 p) { return 1.0 - abs(on3(p) * 2.0 - 1.0); }
vec2 ocell(vec3 p) { vec3 i = floor(p - 0.5), f = p - 0.5 - i; float d1 = 8.0, d2 = 8.0;   // 2×2×2 — дёшево для телефона
  for (int z = 0; z <= 1; z++) for (int y = 0; y <= 1; y++) for (int x = 0; x <= 1; x++) {
    vec3 g = vec3(float(x), float(y), float(z)); vec3 o = 0.5 + 0.5 * vec3(oh3(i + g), oh3(i + g + 11.3), oh3(i + g + 23.7)) - 0.25;
    float d = length(g + o - f); if (d < d1) { d2 = d1; d1 = d; } else if (d < d2) d2 = d; }
  return vec2(d1, d2); }
float oCurv(vec3 N, vec3 P) { vec3 dpx = dFdx(P), dpy = dFdy(P); return (dot(dFdx(N), dpx) + dot(dFdy(N), dpy)) / max(dot(dpx, dpx) + dot(dpy, dpy), 1e-12); }
vec3 organApply(vec3 c, float kind, vec3 W) {
  oKind = kind; oHeight = 0.0; oRough = -1.0;
  vec3 Nv = normalize(vNormal); float k = oCurv(Nv, -vViewPosition);
  float concave = smoothstep(8.0, 140.0, -k), convex = smoothstep(8.0, 140.0, k);
  if (kind < 0.5) {                                      // общий: лёгкая неоднородность
    float n = ofbm(W * 160.0); c *= 0.9 + 0.2 * n; oHeight = n * 0.4; oRough = 0.5;
  } else if (kind < 1.5) {                               // кора: борозды темнее, извилины светлее, поверхностные сосуды
    c *= mix(1.0, 0.6, concave); c *= 1.0 + 0.08 * convex;
    float v = smoothstep(0.93, 0.99, oridge(W * vec3(55.0, 40.0, 55.0) + ofbm(W * 30.0) * 2.0));
    c = mix(c, vec3(0.55, 0.16, 0.14), v * 0.55);
    c *= 0.94 + 0.12 * ofbm(W * 220.0); oHeight = ofbm(W * 260.0) * 0.6; oRough = 0.42;
  } else if (kind < 2.5) {                               // мозжечок: тонкие листки
    float fol = 0.5 + 0.5 * sin(W.y * 2400.0 + ofbm(W * 60.0) * 8.0);
    c *= mix(1.0, 0.7, concave) * (0.86 + 0.14 * fol); oHeight = fol * 0.8; oRough = 0.45;
  } else if (kind < 3.5) {                               // ствол и белое вещество — бледнее, гладкие
    c *= 0.95 + 0.08 * ofbm(W * 120.0); oRough = 0.4;
  } else if (kind < 4.5) {                               // лёгкие: дольки, пятна, мелкие точки, бледные края
    vec3 base = uLungOn > 0.5 && uLungBase != vec3(0.0) ? uLungBase : c;
    vec2 cl = ocell(W * 95.0); float edge = smoothstep(0.0, 0.07, cl.y - cl.x);
    float mot = ofbm(W * 22.0 + 3.1);
    c = base * (0.86 + 0.14 * edge);
    c = mix(c, vec3(0.55, 0.48, 0.55), uLungMottle * smoothstep(0.48, 0.75, mot) * 0.55);
    float sp = step(0.84, on3(W * 900.0)) * step(0.55, on3(W * 70.0 + 9.0));
    c = mix(c, vec3(0.16, 0.13, 0.15), sp * uLungSpeck * 0.6);
    c *= mix(1.0, 0.72, concave);                         // щели между долями темнее
    c = mix(c, c * 1.12 + 0.03, convex * 0.5);            // тонкие края светлее
    oHeight = (1.0 - edge) * 0.6 + mot * 0.2; oRough = 0.38;
  } else if (kind < 5.5) {                               // трахея/бронхи: бледные хрящевые кольца
    float ring = smoothstep(0.35, 0.9, 0.5 + 0.5 * sin((W.y + W.x * 0.3) * 1600.0));
    c = mix(c, vec3(0.92, 0.84, 0.8), ring * 0.4); oHeight = ring; oRough = 0.35;
  } else if (kind < 6.5) {                               // сердце: мышца + желтоватый эпикардиальный жир
    float fat = smoothstep(0.55, 0.72, ofbm(W * 28.0) + concave * 0.25);
    c = mix(c * (0.9 + 0.15 * ofbm(W * 300.0)), vec3(0.86, 0.72, 0.42), fat * 0.75);
    oHeight = fat * 0.6 + ofbm(W * 300.0) * 0.3; oRough = mix(0.4, 0.3, fat);
  } else if (kind < 7.5) { oRough = 0.35;
  } else if (kind < 8.5) {                               // печень: тёмная красно-коричневая, гладкая, влажная
    c *= 0.9 + 0.18 * ofbm(W * 90.0); oHeight = ofbm(W * 400.0) * 0.2; oRough = 0.28;
  } else if (kind < 9.5) { c *= 0.9 + 0.15 * ofbm(W * 80.0); oRough = 0.25;
  } else if (kind < 10.5) {                              // тонкая кишка/желудок: сосуды брыжейки, жир, складки
    float ves = smoothstep(0.94, 0.99, oridge(W * 70.0 + ofbm(W * 25.0) * 1.6));
    float fat = smoothstep(0.6, 0.8, ofbm(W * 35.0 + 5.0)) * concave;
    c *= mix(1.0, 0.72, concave);
    c = mix(c, vec3(0.62, 0.17, 0.16), ves * 0.6); c = mix(c, vec3(0.9, 0.78, 0.5), fat * 0.6);
    float rug = ofbm(W * vec3(60.0, 160.0, 60.0)); oHeight = rug * 0.6 + ves * 0.3; oRough = 0.24;
  } else if (kind < 11.5) {                              // толстая кишка: гаустры (тень в складках), светлые тении, жировые подвески
    c *= mix(1.0, 0.62, concave); c = mix(c, c * 1.15 + 0.04, convex * 0.6);
    float tae = smoothstep(0.9, 0.98, oridge(W * vec3(25.0, 8.0, 25.0)));
    c = mix(c, vec3(0.88, 0.8, 0.76), tae * 0.35);
    float epi = smoothstep(0.78, 0.88, ofbm(W * 45.0 + 2.0)); c = mix(c, vec3(0.9, 0.78, 0.48), epi * 0.55);
    oHeight = ofbm(W * 140.0) * 0.5 + epi * 0.5; oRough = 0.28;
  } else if (kind < 12.5) { c *= 0.9 + 0.15 * ofbm(W * 120.0); oRough = 0.33;
  } else if (kind < 13.5) {                              // склера: капилляры
    float v = smoothstep(0.95, 0.995, oridge(W * 900.0 + ofbm(W * 400.0) * 2.0));
    c = mix(c, vec3(0.75, 0.25, 0.22), v * 0.45); oRough = 0.15;
  } else if (kind < 14.5) {                              // радужка: волокна
    c *= 0.7 + 0.5 * on3(W * vec3(2600.0, 2600.0, 300.0)); oRough = 0.2;
  } else if (kind < 15.5) { oRough = 0.05;
  } else { oRough = 0.1; }
  return c * 0.8;   // живые ткани темнее и плотнее, без «пластика»
}`;
// цвет: после вычисления pc (цвет части)
export const ORGAN_COLOR = "oHeight = 0.0; oRough = -1.0; if (pc.a > 0.27 && pc.a < 0.73) { float okd = floor((pc.a - 0.3) / 0.025 + 0.5); if (okd > 14.5 && okd < 15.5) discard; pc.rgb = organApply(pc.rgb, okd, vWPos); }";
// рельеф: возмущаем нормаль по градиенту oHeight (экранные производные)
export const ORGAN_NORMAL = /* glsl */`
{ vec3 vp = -vViewPosition; vec3 dpx = dFdx(vp), dpy = dFdy(vp); float hx = dFdx(oHeight), hy = dFdy(oHeight);
  vec3 r1 = cross(dpy, normal), r2 = cross(normal, dpx); float det = dot(dpx, r1);
  vec3 grad = sign(det) * (hx * r1 + hy * r2) * 0.0006; normal = normalize(abs(det) * normal - grad * 1.0); }`;
export const ORGAN_ROUGH = "if (oRough >= 0.0) roughnessFactor = oRough;";
