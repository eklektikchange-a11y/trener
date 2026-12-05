// Персонализация кожи: цвет кожи и волос, плавки/купальник, татуировки (декали в пространстве тела),
// глаза, хвост и повязка у женской модели. Координаты — пространство сцены модели (метры, Y вверх,
// +Z вперёд, +X — анатомически левая сторона).
import * as THREE from "three";

// повязка пока выключена: посадка на голове требует доводки (садилась на лоб)
export const SHOW_HEADBAND = false;
export const PERSONA = {
  male: {
    skin: 0xc98c63, hair: 0xd6ba82, brows: 0x9a7650, lashes: 0x4a3a2c, stubble: [0xa77a52, 0.22], iris: 0x7598ad,
    // плавки-брифы: пояс (waist), низ спереди по центру (crotch), низ сбоку (side), низ сзади по центру (back)
    hairline: [1.672, 1.585], suit: { type: 1, waist: 0.935, crotch: 0.728, side: 0.858, back: 0.79, color: 0x15171c, band: 0x77c4e4, bandW: 0.016 },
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
    skin: 0xd49e78, hair: 0x4a3122, brows: 0x3d2a1e, lashes: 0x2a1d15, stubble: null, iris: 0x6b4a32,
    // спортивный слитный купальник: верх спереди/сзади, бретели
    suit: { type: 2, waist: 0, crotch: 0.735, side: 0.90, back: 0.80, topFront: 1.355, topBack: 1.27, strapTop: 1.52, strapX: [0.058, 0.092], color: 0x3a4350, band: 0x9fb2c6, bandW: 0.007 },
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
    uSuitCol: { value: new THREE.Color(S.color) }, uSuitBand: { value: new THREE.Color(S.band) },
    uNode: { value: new THREE.Matrix4() },
    uHairCol: { value: new THREE.Color(P.hair) }, uHairY: { value: new THREE.Vector2(...P.hairline) },
  };
}
export const PERSONA_VERT_DECL = "uniform mat4 uNode; varying vec3 vB; varying vec3 vBN;";
export const PERSONA_VERT = "vB = (uNode * vec4(transformed, 1.0)).xyz; vBN = normalize(mat3(uNode) * objectNormal);";
export const PERSONA_FRAG_DECL = `
uniform sampler2D uTat; uniform float uTatOn; uniform vec4 uDR[6]; uniform vec3 uDC[6]; uniform vec3 uDU[6]; uniform vec3 uDV[6]; uniform vec4 uDP[6]; uniform vec4 uDZ[6];
uniform vec3 uHairCol; uniform vec2 uHairY; uniform vec4 uSuit, uSuit2, uSuit3; uniform vec3 uSuitCol, uSuitBand; varying vec3 vB; varying vec3 vBN;
vec4 tatAt(vec4 r, vec2 q) { return texture2D(uTat, vec2(mix(r.x, r.z, q.x), 1.0 - mix(r.y, r.w, q.y))); }
vec3 personaApply(vec3 c, float zone) {
  vec3 n = normalize(vBN);
  if (abs(zone - 3.0) < 0.1) {
    float hl = mix(uHairY.y, uHairY.x, smoothstep(-0.05, 0.06, vB.z));
    float ear = step(0.066, abs(vB.x)) * step(abs(vB.z + 0.005), 0.04) * step(vB.y, 1.645);
    c = mix(c, uHairCol, 0.9 * smoothstep(hl - 0.006, hl + 0.006, vB.y) * (1.0 - ear));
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
        vec4 t = tatAt(uDR[i], q); c = mix(c, t.rgb, t.a * 0.93 * smoothstep(0.05, 0.35, facing));
      } else {
        float L = length(uDU[i]); vec3 D = uDU[i] / L; float tt = dot(d, D);
        vec3 rr = d - D * tt; if (length(rr) > P.z) continue;
        float v = tt / L; if (v < 0.0 || v > 1.0) continue;
        vec3 F = normalize(vec3(0.0, 0.0, 1.0) - D * D.z); vec3 S = cross(D, F);
        float phi = atan(dot(rr, S), dot(rr, F));
        if (abs(phi) > 1.5708) phi = sign(phi) * 3.14159 - phi;
        vec2 q = vec2(0.5 - phi / 3.14159, v);
        vec4 t = tatAt(uDR[i], q); c = mix(c, t.rgb, t.a * 0.93);
      }
    }
  }
  if (uSuit.x > 0.5 && (zone < 0.5 || abs(zone - 2.0) < 0.1 || (uSuit.x > 1.5 && abs(zone - 3.0) < 0.1 && vB.y < 1.5))) {
    float ax = abs(vB.x), back = smoothstep(0.02, -0.05, vB.z);
    float fb = uSuit.z + (uSuit.w - uSuit.z) * smoothstep(0.0, 0.17, ax);
    float bb = uSuit2.x + (uSuit.w - uSuit2.x) * smoothstep(0.0, 0.17, ax);
    float bottom = mix(fb, bb, back);
    float top = uSuit.y;
    if (uSuit.x > 1.5) {
      top = mix(uSuit2.y - 0.025 * (1.0 - smoothstep(0.0, 0.06, ax)), uSuit2.z, back);
      if (ax > uSuit3.x && ax < uSuit3.y) top = uSuit2.w;
    }
    float inside = smoothstep(bottom - 0.002, bottom + 0.002, vB.y) * (1.0 - smoothstep(top - 0.002, top + 0.002, vB.y)) * (1.0 - smoothstep(0.21, 0.215, ax));
    if (inside > 0.0) {
      float bandk = smoothstep(top - uSuit3.z - 0.002, top - uSuit3.z + 0.002, vB.y);
      vec3 sc = mix(uSuitCol, uSuitBand, bandk);
      if (uSuit.x > 1.5) sc = mix(sc, uSuitBand, (1.0 - smoothstep(bottom + 0.006, bottom + 0.010, vB.y)));
      c = mix(c, sc, inside);
    }
  }
  return c;
}`;

// глаза: склера + радужка + зрачок; центры — по области глазницы
export function makeEyes(iris) {
  const g = new THREE.Group();
  const scl = new THREE.MeshPhysicalMaterial({ color: 0xd9cdbf, roughness: 0.45, clearcoat: 0.2 });
  const irm = new THREE.MeshStandardMaterial({ color: iris, roughness: 0.5 });
  const pum = new THREE.MeshStandardMaterial({ color: 0x0b0b0d, roughness: 0.3 });
  for (const sx of [-1, 1]) {
    const e = new THREE.Group(); e.position.set(sx * 0.0305, 1.5965, 0.0705); e.rotation.y = sx * 0.12;
    e.add(new THREE.Mesh(new THREE.SphereGeometry(0.0118, 24, 16), scl));
    const ir = new THREE.Mesh(new THREE.CircleGeometry(0.0061, 28), irm); ir.position.z = 0.01135; e.add(ir);
    const pu = new THREE.Mesh(new THREE.CircleGeometry(0.0024, 20), pum); pu.position.z = 0.0115; e.add(pu);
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
  band.scale.set(0.088, 1, 0.108); band.position.set(0, 1.652, -0.02); band.rotation.x = 0.28; if (SHOW_HEADBAND) g.add(band);
  return g;
}
