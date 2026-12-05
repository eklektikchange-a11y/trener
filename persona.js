// Персонализация кожи: цвет кожи и волос, плавки/купальник, татуировки (декали в пространстве тела),
// глаза, хвост и повязка у женской модели. Координаты — пространство сцены модели (метры, Y вверх,
// +Z вперёд, +X — анатомически левая сторона).
import * as THREE from "three";

// спортивная повязка: эллипс по сечению головы на уровне линии волос (перед выше, затылок ниже)
export const SHOW_HEADBAND = true;
// татуировки мужчины: текстура и код сохранены, по умолчанию выключены (включить — true)
export const SHOW_TATTOOS = false;
export const PERSONA = {
  male: {
    skin: 0xc98c63, hair: 0xd6ba82, brows: 0x9a7650, lashes: 0x4a3a2c, stubble: null, iris: 0x7598ad,
    // плавки-брифы: пояс (waist), низ спереди по центру (crotch), низ сбоку (side), низ сзади по центру (back)
    hairline: [1.672, 1.585], suit: { type: 1, waist: 0.935, crotch: 0.728, side: 0.858, back: 0.79, legY: 0.60, color: 0x15171c, band: 0x77c4e4, bandW: 0.022 },
    tattoos: "textures/male-tattoos.webp",
    // kind 1 — плоская проекция (c — центр, u/v — оси, w/h — размер, depth — толщина слоя),
    // kind 2 — цилиндр вокруг оси a→b (рукав), rmax — радиус; zone: 0 торс, 1 рука, 2 нога, -1 любая
    decals: [
      { name: "torso", kind: 1, c: [0, 1.18, 0], u: [1, 0, 0], v: [0, 1, 0], w: 0.42, h: 0.60, depth: 0.25, zone: 0 },
      { name: "upper", kind: 2, a: [-0.192, 1.47, -0.03], b: [-0.215, 1.09, -0.02], rmax: 0.09, zone: 1 },
      { name: "fore", kind: 2, a: [-0.215, 1.09, -0.02], b: [-0.266, 0.83, 0.015], rmax: 0.07, zone: 1 },
      { name: "rose", kind: 1, c: [-0.118, 0.52, 0.03], u: [0.8, 0, 0.6], v: [0, 1, 0], w: 0.12, h: 0.16, depth: 0.09, zone: 2, nrm: [-0.6, 0, 0.8] },
      { name: "web", kind: 1, c: [0.088, 0.50, 0.05], u: [1, 0, -0.15], v: [0, 1, 0], w: 0.17, h: 0.22, depth: 0.09, zone: 2, nrm: [0.15, 0, 1] },
    ],
    rects: { torso: [0, 0, 0.5, 0.71435546875], upper: [0.5, 0, 0.75, 0.5], fore: [0.75, 0, 1, 0.5], rose: [0.5, 0.5, 0.6875, 0.75], web: [0.6875, 0.5, 0.875, 0.75] },
  },
  female: {
    skin: 0xbd8a5c, hair: 0x4a3122, brows: 0x3d2a1e, lashes: 0x2a1d15, stubble: null, iris: 0x6b4a32,
    // спортивный слитный купальник: верх спереди/сзади, бретели
    suit: { type: 2, waist: 0.902, crotch: 0.735, side: 0.862, back: 0.745, braBottom: 1.205, topFront: 1.36, topBack: 1.27, strapTop: 1.52, strapX: [0.058, 0.092], color: 0x3a4350, band: 0x9fb2c6, bandW: 0.008 },
    tattoos: null, decals: [], rects: {},
    ponytail: true, headband: 0xf4f4f2, hairline: [1.668, 1.545],
  },
};

// зона кожи по названию области: 0 торс, 1 рука, 2 нога, 3 голова/шея, 4 волосы/ногти
export function skinZone(p) {
  if (p.g === "hair" || p.g === "nails") return 4;
  const n = p.n;
  if (/foot|Sole|Heel|thigh|knee|of leg|ankle|malleol|Popliteal|Femoral triangle|Hallucial|Metatarsal|arch of foot|retromalleolar/i.test(n)) return 2;
  if (/Deltoid|arm|elbow|forearm|wrist|hand|Palm|Cubital|bicipital|Radial foveola|Perionyx|Nail/i.test(n)) return 1;
  if (/[Aa]uric|neck|Carotid|Muscular triangle|Submandibular|Submental|Sternocleidomastoid|supraclavicular|auric|Helix|Tragus|[Cc]oncha|Scapha|Lobule|Antihelix|Antitragus|Intertragic|Crura|Eminentia|Fossa antihelica|Triangular fossa|Eyebrow|Philtrum|Angle of mouth|Labial|upper lip|sulcus/.test(n)) return 3;
  if (/^(Frontal|Parietal|Temporal|Occipital|Orbital|Nasal|Oral|Buccal|Zygomatic|Mental|Infra-orbital|Parotideomasseteric|Mastoid) region/.test(n)) return 3;
  return 0;
}
export const STUBBLE = /Mental region|Buccal region|Submandibular|Submental|Mentolabial|Parotideomasseteric|Philtrum|Tubercle of upper lip/;

export function personaColor(sex, p, base) {
  const P = PERSONA[sex];
  if (p.g === "skin") {
    if (P.stubble && STUBBLE.test(p.n)) return new THREE.Color(P.skin).lerp(new THREE.Color(P.stubble[0]), P.stubble[1]).getHex();
    return P.skin;
  }
  if (p.g === "hair") return /eyebrow/i.test(p.n) ? P.brows : /lash/i.test(p.n) ? P.lashes : P.hair;
  return base;
}

// униформы и GLSL для шейдера кожи
export function personaUniforms(sex, tex) {
  const P = PERSONA[sex], N = 6, v3 = a => new THREE.Vector3(...(a || [0, 0, 0]));
  const DR = [], DC = [], DU = [], DV = [], DP = [], DZ = [];
  for (let i = 0; i < N; i++) {
    const d = P.decals[i];
    if (!d) { DR.push(new THREE.Vector4()); DC.push(v3()); DU.push(v3()); DV.push(v3()); DP.push(new THREE.Vector4()); DZ.push(new THREE.Vector4(-1, 0, 0, 0)); continue; }
    const r = P.rects[d.name]; DR.push(new THREE.Vector4(...r));
    if (d.kind === 1) {
      DC.push(v3(d.c)); DU.push(v3(d.u).normalize()); DV.push(v3(d.v).normalize());
      const n = d.nrm ? v3(d.nrm).normalize() : new THREE.Vector3().crossVectors(v3(d.u).normalize(), v3(d.v).normalize()).normalize();
      DP.push(new THREE.Vector4(d.w, d.h, d.depth, 1)); DZ.push(new THREE.Vector4(d.zone, n.x, n.y, n.z));
    } else {
      const a = v3(d.a), b = v3(d.b); DC.push(a); DU.push(b.clone().sub(a)); DV.push(new THREE.Vector3(0, 0, 1));
      DP.push(new THREE.Vector4(0, 0, d.rmax, 2)); DZ.push(new THREE.Vector4(d.zone, 0, 0, 0));
    }
  }
  const S = P.suit;
  return {
    uTat: { value: tex }, uTatOn: { value: tex ? 1 : 0 }, uDR: { value: DR }, uDC: { value: DC }, uDU: { value: DU }, uDV: { value: DV }, uDP: { value: DP }, uDZ: { value: DZ },
    uSuit: { value: new THREE.Vector4(S.type, S.waist, S.crotch, S.side) },
    uSuit2: { value: new THREE.Vector4(S.back, S.topFront || 0, S.topBack || 0, S.strapTop || 0) },
    uSuit3: { value: new THREE.Vector4(...(S.strapX || [0, 0]), S.bandW, 0) },
    uSuit4: { value: new THREE.Vector4(S.legY || 0, S.braBottom || 0, 0, 0) },
    uSuitCol: { value: new THREE.Color(S.color) }, uSuitBand: { value: new THREE.Color(S.band) },
    uNode: { value: new THREE.Matrix4() },
    uHairCol: { value: new THREE.Color(P.hair) }, uSkinCol: { value: new THREE.Color(P.skin) }, uHairY: { value: new THREE.Vector2(...P.hairline) },
  };
}
export const PERSONA_VERT_DECL = "uniform mat4 uNode; varying vec3 vB; varying vec3 vBN;";
export const PERSONA_VERT = "vB = (uNode * vec4(transformed, 1.0)).xyz; vBN = normalize(mat3(uNode) * objectNormal);";
export const PERSONA_FRAG_DECL = `
uniform sampler2D uTat; uniform float uTatOn; uniform vec4 uDR[6]; uniform vec3 uDC[6]; uniform vec3 uDU[6]; uniform vec3 uDV[6]; uniform vec4 uDP[6]; uniform vec4 uDZ[6];
uniform vec3 uHairCol, uSkinCol; uniform vec2 uHairY; uniform vec4 uSuit, uSuit2, uSuit3, uSuit4; uniform vec3 uSuitCol, uSuitBand; varying vec3 vB; varying vec3 vBN;
vec4 tatAt(vec4 r, vec2 q) { return texture2D(uTat, vec2(mix(r.x, r.z, q.x), 1.0 - mix(r.y, r.w, q.y))); }
float pHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float pNoise(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(pHash(i), pHash(i + vec2(1, 0)), f.x), mix(pHash(i + vec2(0, 1)), pHash(i + vec2(1, 1)), f.x), f.y); }
vec3 hairTex(vec3 c, vec3 n) {   // пряди вдоль меридианов от макушки
  vec3 q = vB - vec3(0.0, 1.62, -0.012);
  float ph = atan(q.x, q.z), th = acos(clamp(q.y / max(length(q), 1e-4), -1.0, 1.0));
  float s1 = pNoise(vec2(ph * 160.0, th * 6.0)), s2 = pNoise(vec2(ph * 420.0, th * 14.0));
  return c * (0.72 + 0.32 * s1 + 0.18 * s2) * (0.85 + 0.15 * smoothstep(0.0, 0.9, n.y));
}
vec3 personaApply(vec3 c, float zone) {
  vec3 n = normalize(vBN);
  if (abs(zone - 3.0) < 0.1) {
    float hl = mix(uHairY.y, uHairY.x, smoothstep(-0.05, 0.06, vB.z));
    float ear = step(0.066, abs(vB.x)) * step(abs(vB.z + 0.005), 0.04) * step(vB.y, 1.645);
    float hm = smoothstep(hl - 0.005, hl + 0.003, vB.y) * (1.0 - ear);
    c = mix(c, hairTex(uHairCol, n), hm);
  }
  if (abs(zone - 4.0) < 0.1) {
    float hl = mix(uHairY.y, uHairY.x, smoothstep(-0.05, 0.06, vB.z));
    if (vB.y > hl - 0.03) c = mix(uSkinCol, hairTex(c, n), smoothstep(hl - 0.005, hl + 0.003, vB.y));   // край шапки = кожа
  }
  if (uTatOn > 0.5 && zone < 3.5) {
    for (int i = 0; i < 6; i++) {
      vec4 P = uDP[i]; vec4 Z = uDZ[i];
      if (P.w < 0.5) continue;
      if (Z.x > -0.5 && abs(Z.x - zone) > 0.1) continue;
      vec3 d = vB - uDC[i];
      if (P.w < 1.5) {
        vec3 nn = Z.yzw; float facing = dot(n, nn);
        if (abs(dot(d, nn)) > P.z || facing < 0.05) continue;
        vec2 q = vec2(dot(d, uDU[i]) / P.x + 0.5, 0.5 - dot(d, uDV[i]) / P.y);
        if (q.x < 0.0 || q.x > 1.0 || q.y < 0.0 || q.y > 1.0) continue;
        vec4 t = tatAt(uDR[i], q); float edge = smoothstep(0.0, 0.035, q.x) * smoothstep(1.0, 0.965, q.x) * smoothstep(0.0, 0.035, q.y) * smoothstep(1.0, 0.965, q.y); c = mix(c, t.rgb, t.a * 0.93 * edge * smoothstep(0.05, 0.35, facing));
      } else {
        float L = length(uDU[i]); vec3 D = uDU[i] / L; float tt = dot(d, D);
        vec3 rr = d - D * tt; if (length(rr) > P.z) continue;
        float v = tt / L; if (v < 0.0 || v > 1.0) continue;
        vec3 F = normalize(vec3(0.0, 0.0, 1.0) - D * D.z); vec3 S = cross(D, F);
        float phi = atan(dot(rr, S), dot(rr, F));
        if (abs(phi) > 1.5708) phi = sign(phi) * 3.14159 - phi;
        vec2 q = vec2(0.5 - phi / 3.14159, v);
        vec4 t = tatAt(uDR[i], q); float edge = smoothstep(0.0, 0.04, v) * smoothstep(1.0, 0.96, v) * (1.0 - smoothstep(P.z * 0.85, P.z, length(rr))); c = mix(c, t.rgb, t.a * 0.93 * edge);
      }
    }
  }
  if (uSuit.x > 0.5 && (zone < 0.5 || abs(zone - 2.0) < 0.1 || (uSuit.x > 1.5 && abs(zone - 3.0) < 0.1 && vB.y < 1.5))) {
    float ax = abs(vB.x), back = smoothstep(0.02, -0.05, vB.z), y = vB.y;
    bool leg = abs(zone - 2.0) < 0.1;
    // низ: плавки/боксеры (uSuit4.x > 0 — боксеры до середины бедра) или низ бикини
    float fb = uSuit.z + (uSuit.w - uSuit.z) * smoothstep(0.0, 0.17, ax);
    float bb = uSuit2.x + (uSuit.w - uSuit2.x) * smoothstep(0.0, 0.17, ax);
    float bottom = mix(fb, bb, back);
    if (uSuit4.x > 0.0) bottom = leg ? uSuit4.x + 0.012 * smoothstep(0.06, 0.16, ax) : 0.0;
    float top = uSuit.y - (uSuit.x > 1.5 ? 0.012 * (1.0 - smoothstep(0.0, 0.08, ax)) * (1.0 - back) : 0.0);
    float inside = smoothstep(bottom - 0.002, bottom + 0.002, y) * (1.0 - smoothstep(top - 0.002, top + 0.002, y));
    vec3 col = mix(uSuitCol, uSuitBand, smoothstep(top - uSuit3.z - 0.002, top - uSuit3.z + 0.002, y));
    if (uSuit.x > 1.5) col = mix(col, uSuitBand, 1.0 - smoothstep(bottom + 0.004, bottom + 0.007, y));
    if (uSuit4.x > 0.0 && leg) col = mix(col, uSuitBand, 1.0 - smoothstep(bottom + 0.005, bottom + 0.008, y));
    // верх: спортивный топ (живот открыт)
    if (uSuit.x > 1.5 && !leg) {
      float btop = mix(uSuit2.y - 0.025 * (1.0 - smoothstep(0.0, 0.06, ax)), uSuit2.z, back);
      float bbot = uSuit4.y;
      float inBra = smoothstep(bbot - 0.002, bbot + 0.002, y) * (1.0 - smoothstep(btop - 0.002, btop + 0.002, y));
      float strap = step(uSuit3.x, ax) * step(ax, uSuit3.y) * step(btop - 0.01, y) * (1.0 - smoothstep(uSuit2.w - 0.002, uSuit2.w + 0.002, y));
      inBra = max(inBra, strap);
      if (inBra > inside) { inside = inBra; col = mix(uSuitCol, uSuitBand, 1.0 - smoothstep(bbot + 0.012, bbot + 0.016, y)); }
    }
    inside *= 1.0 - smoothstep(0.21, 0.215, ax);
    c = mix(c, col, inside);
  }
  return c;
}`;

// глаза: склера + радужка + зрачок; центры — по области глазницы
// глаз: одна сфера с процедурной текстурой (склера с капиллярами, радиальные волокна радужки, лимб, зрачок)
// и глянцевым «роговичным» лаком (clearcoat) — без свечения
function eyeTexture(iris) {
  const W = 512, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), im = g.createImageData(W, H), d = im.data;
  const ic = new THREE.Color(iris), R = 0.0118, thI = Math.asin(0.0061 / R) * 180 / Math.PI, thP = Math.asin(0.0023 / R) * 180 / Math.PI;
  const hash = (x) => { const s = Math.sin(x * 127.1) * 43758.5453; return s - Math.floor(s); };
  const fib = new Float32Array(W); for (let i = 0; i < W; i++) fib[i] = 0.55 * hash(i) + 0.45 * hash(Math.floor(i / 3) + 99);
  const vein = new Float32Array(W); for (let i = 0; i < W; i++) vein[i] = hash(Math.floor(i / 2) * 7.3);
  for (let y = 0; y < H; y++) {
    const th = (y + 0.5) / H * 180;
    for (let x = 0; x < W; x++) {
      let r, gg, b;
      if (th < thP) { r = gg = b = 8; }
      else if (th < thI) {
        const t = (th - thP) / (thI - thP), f = fib[(x + Math.round(t * 9)) % W];
        const k = 0.55 + 0.6 * f * (1 - 0.35 * t) + (t < 0.25 ? 0.25 * (1 - t / 0.25) : 0); // светлый «воротничок» у зрачка
        const limb = t > 0.82 ? 1 - (t - 0.82) / 0.18 * 0.75 : 1;
        r = ic.r * 255 * k * limb; gg = ic.g * 255 * k * limb; b = ic.b * 255 * k * limb;
        if (t < 0.22) { r = r * 0.8 + 40 * (1 - t / 0.22); gg = gg * 0.85 + 28 * (1 - t / 0.22); b *= 0.8; }
      } else {
        const t = Math.min(1, (th - thI) / 70);
        r = 226 - 30 * t; gg = 214 - 40 * t; b = 200 - 45 * t;          // к краям склера темнее и теплее
        const wig = Math.round(Math.sin(th * 0.35 + x * 0.02) * 2);
        const v = vein[(x + wig + W) % W];
        if (v > 0.93 && th > thI + 8) { const a = Math.min(1, (th - thI - 8) / 40) * 0.55; r = r * (1 - a) + 170 * a; gg = gg * (1 - a) + 70 * a; b = b * (1 - a) + 70 * a; }
      }
      const o = (y * W + x) * 4; d[o] = r; d[o + 1] = gg; d[o + 2] = b; d[o + 3] = 255;
    }
  }
  g.putImageData(im, 0, 0);
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; return tx;
}
export function makeEyes(iris) {
  const g = new THREE.Group();
  const mat = new THREE.MeshPhysicalMaterial({ map: eyeTexture(iris), roughness: 0.45, clearcoat: 1, clearcoatRoughness: 0.04, specularIntensity: 0.5, envMapIntensity: 0.6 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * 0.0305, 1.5965, 0.0675); e.rotation.y = sx * 0.12;
    const ball = new THREE.Mesh(new THREE.SphereGeometry(0.0118, 40, 24), mat); ball.rotation.x = Math.PI / 2; // полюс текстуры (зрачок) смотрит вперёд
    e.add(ball);
    g.add(e);
  }
  return g;
}
// хвост из волос и спортивная повязка
export function makeHairExtras(hairColor, bandColor) {
  const g = new THREE.Group();
  const hm = new THREE.MeshPhysicalMaterial({ color: hairColor, roughness: 0.55, sheen: 0.6, sheenColor: 0x8a6a50 });
  const pts = [[0, 1.635, -0.118], [0, 1.60, -0.150], [0, 1.53, -0.160], [0, 1.45, -0.150], [0, 1.37, -0.138]].map(p => new THREE.Vector3(...p));
  const curve = new THREE.CatmullRomCurve3(pts);
  const tube = new THREE.TubeGeometry(curve, 40, 1, 14, false);
  const pos = tube.attributes.position, tmp = new THREE.Vector3();
  for (let i = 0; i <= 40; i++) {
    const t = i / 40, c = curve.getPointAt(t), rad = 0.024 * (0.65 + 0.55 * Math.sin(Math.min(1, t * 1.25) * Math.PI * 0.9)) * (1 - 0.75 * t * t);
    for (let j = 0; j <= 14; j++) { const k = i * 15 + j; tmp.fromBufferAttribute(pos, k).sub(c).normalize().multiplyScalar(Math.max(rad, 0.003)); pos.setXYZ(k, c.x + tmp.x, c.y + tmp.y, c.z + tmp.z * 0.8); }
  }
  tube.computeVertexNormals();
  g.add(new THREE.Mesh(tube, hm));
  const tie = new THREE.Mesh(new THREE.TorusGeometry(0.016, 0.004, 8, 20), new THREE.MeshStandardMaterial({ color: 0x222226 }));
  tie.position.set(0, 1.618, -0.135); tie.rotation.x = 1.2; g.add(tie);
  const bm = new THREE.MeshStandardMaterial({ color: bandColor, roughness: 0.9, side: THREE.DoubleSide });
  const band = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 0.026, 40, 1, true), bm);
  band.scale.set(0.084, 1, 0.104); band.position.set(0, 1.655, -0.018); band.rotation.x = -0.28; if (SHOW_HEADBAND) g.add(band);
  return g;
}

// вставка ткани купальника в паху (атласная кожа там — бывшая мужская анатомия, сглаженная; закрываем швы)
export function makeSuitGusset(color, sex = "female") {
  const mat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.55, sheen: 0.45, sheenRoughness: 0.5, sheenColor: 0x6a6f7a, specularIntensity: 0.3 });
  const m = new THREE.Mesh(new THREE.SphereGeometry(1, 32, 20), mat);
  // мужчина (боксеры): мягкая «чаша» спереди, вровень с бёдрами — закрывает складку мембраны в паху
  if (sex === "male") { m.scale.set(0.047, 0.058, 0.04); m.position.set(0, 0.797, 0.032); }
  else { m.scale.set(0.042, 0.05, 0.062); m.position.set(0, 0.772, 0.006); }
  return m;
}

// v5: пах под купальником/боксерами — складки мембраны (и вывернутые грани) дают тёмные заломы и светлые контуры.
// В узкой зоне по центру подменяем нормаль гладкой «аналитической» (тело ≈ мировые координаты, камера облетает модель).
export const PERSONA_NORMAL = `
if (uSuit.x > 0.5) {
  float gx = abs(vB.x);
  float gw = (1.0 - smoothstep(0.03, 0.07, gx)) * smoothstep(0.725, 0.75, vB.y) * (1.0 - smoothstep(0.84, 0.87, vB.y));
  if (gw > 0.0) {
    vec3 nb = normalize(vec3(vB.x * 5.0, (vB.z < 0.0 ? -0.6 : -0.15), vB.z < -0.04 ? -1.0 : 1.0));
    vec3 nv = normalize((viewMatrix * vec4(nb, 0.0)).xyz);
    normal = normalize(mix(normal, nv, gw * 0.85));
  }
  // шире и слабее: низ живота / паховые складки под поясом (спереди)
  float gw2 = (1.0 - smoothstep(0.09, 0.13, gx)) * smoothstep(0.79, 0.82, vB.y) * (1.0 - smoothstep(uSuit.y - 0.03, uSuit.y, vB.y)) * smoothstep(0.0, 0.03, vB.z);
  if (gw2 > 0.0) {
    vec3 nv2 = normalize((viewMatrix * vec4(normalize(vec3(vB.x * 2.2, -0.12, 1.0)), 0.0)).xyz);
    normal = normalize(mix(normal, nv2, gw2 * 0.6));
  }
}`;
