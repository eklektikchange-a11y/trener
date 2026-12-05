// Процедурные стилизованные модели тела: каждая мышца — отдельный меш
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/three/addons/RoundedBoxGeometry.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

function fiberTexture() {
  const c = document.createElement("canvas"); c.width = 256; c.height = 64;
  const g = c.getContext("2d");
  g.fillStyle = "#808080"; g.fillRect(0, 0, 256, 64);
  for (let i = 0; i < 256; i += 2) {
    const v = 110 + Math.random() * 60 | 0;
    g.fillStyle = `rgb(${v},${v},${v})`; g.fillRect(i, 0, 1 + (Math.random() * 2 | 0), 64);
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 1);
  return t;
}

export function makeMaterials() {
  const bump = fiberTexture();
  return {
    muscle: new THREE.MeshPhysicalMaterial({ color: 0xb8414c, roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.4, sheen: 0.4, sheenColor: 0xff9a9a, bumpMap: bump, bumpScale: 0.6 }),
    hi: new THREE.MeshPhysicalMaterial({ color: 0xffc04d, emissive: 0xff7a00, emissiveIntensity: 0.55, roughness: 0.35, clearcoat: 0.6, bumpMap: bump, bumpScale: 0.6 }),
    base: new THREE.MeshPhysicalMaterial({ color: 0x2a3550, roughness: 0.55, metalness: 0.1, clearcoat: 0.5, clearcoatRoughness: 0.3 }),
    tendon: new THREE.MeshPhysicalMaterial({ color: 0x8a6a62, roughness: 0.5, clearcoat: 0.3 }),
  };
}

// веретено (брюшко мышцы) между точками a и b; normal — направление «наружу» для сплющивания
export function spindleGeo(a, b, r, { flat = 0.75, peak = 0.5, normal = V(0, 0, 1), w = 1 } = {}) {
  const k = Math.log(0.5) / Math.log(peak);
  const pts = [];
  const N = 22;
  for (let i = 0; i <= N; i++) {
    const t = i / N, tt = Math.pow(t, k);
    pts.push(new THREE.Vector2(Math.max(1e-4, Math.pow(Math.sin(Math.PI * tt), 0.62)), t));
  }
  const g = new THREE.LatheGeometry(pts, 28);
  const len = a.distanceTo(b);
  g.scale(r * w, len, r * flat);
  const Y = b.clone().sub(a).normalize();
  const Z = normal.clone().sub(Y.clone().multiplyScalar(normal.dot(Y))).normalize();
  const X = new THREE.Vector3().crossVectors(Y, Z);
  const m = new THREE.Matrix4().makeBasis(X, Y, Z).setPosition(a);
  g.applyMatrix4(m);
  return g;
}
export function ellGeo(c, s, rot = [0, 0, 0]) {
  const g = new THREE.SphereGeometry(1, 36, 24);
  g.scale(s[0], s[1], s[2]);
  g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(...rot)));
  g.translate(c.x, c.y, c.z);
  return g;
}
export function capsuleGeo(a, b, r) {
  const len = a.distanceTo(b);
  const g = new THREE.CapsuleGeometry(r, len, 8, 20);
  const dir = b.clone().sub(a).normalize();
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), dir));
  g.translate((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  return g;
}

// Рост/вес моделей — легко поменять здесь. Базовая модель построена под 180 см.
export const SPECS = {
  male:   { height: 180, weight: 85 },
  female: { height: 168, weight: 60 },
};
export const PARAMS = {
  male:   { sh: 0.205, hipX: 0.092, bulk: 1.0, waist: 0.135, chestR: 0.185, hipR: 0.165, depth: 0.64, thigh: 0.055 },
  female: { sh: 0.178, hipX: 0.1, bulk: 0.8, waist: 0.112, chestR: 0.158, hipR: 0.188, depth: 0.66, thigh: 0.062 },
};

export function buildBody(sex, M) {
  const P = PARAMS[sex];
  const root = new THREE.Group(); root.name = "muscles";
  const pick = [];
  const add = (geo, muscle, mat) => {
    const mesh = new THREE.Mesh(geo, mat || (muscle ? M.muscle : M.base));
    mesh.castShadow = false;
    if (muscle) { mesh.userData.muscle = muscle; pick.push(mesh); }
    root.add(mesh); return mesh;
  };
  const B = P.bulk;

  // --- торс (база) ---
  const prof = new THREE.SplineCurve([
    [0.0, 0.84], [0.09, 0.845], [P.hipR * 0.93, 0.89], [P.hipR, 0.95], [P.waist + 0.012, 1.03], [P.waist, 1.09],
    [P.chestR * 0.93, 1.2], [P.chestR, 1.3], [P.chestR * 0.97, 1.38], [P.chestR * 0.82, 1.44], [0.085, 1.48], [0.052, 1.5], [0.048, 1.58], [0.0, 1.6],
  ].map(([x, y]) => new THREE.Vector2(x, y))).getPoints(80);
  const torsoGeo = new THREE.LatheGeometry(prof, 64); torsoGeo.scale(1, 1, P.depth);
  add(torsoGeo, null);
  const R = (y) => { for (let i = 1; i < prof.length; i++) if (prof[i].y >= y) { const a = prof[i - 1], b = prof[i]; return a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y || 1); } return 0.05; };
  // точка на поверхности торса: th — угол от центра спереди (0) до центра сзади (PI), s — сторона
  const surf = (th, y, s = 1, out = 0.004) => {
    const r = R(y);
    const n = V(s * Math.sin(th) / r, 0, Math.cos(th) / (P.depth * r)).normalize();
    return V(s * r * Math.sin(th), y, P.depth * r * Math.cos(th)).add(n.clone().multiplyScalar(out));
  };
  const nrm = (th, s = 1) => V(s * Math.sin(th), 0, Math.cos(th) / P.depth).normalize();

  // --- голова ---
  add(ellGeo(V(0, 1.685, 0.01), [0.082, 0.105, 0.098]), null);
  add(ellGeo(V(0, 1.625, 0.04), [0.06, 0.05, 0.06]), null);
  if (sex === "female") {
    add(ellGeo(V(0, 1.71, -0.012), [0.09, 0.1, 0.1]), null, M.tendon);
    add(ellGeo(V(0, 1.66, -0.11), [0.04, 0.075, 0.04], [0.4, 0, 0]), null, M.tendon);
  }
  add(capsuleGeo(V(0, 1.47, -0.005), V(0, 1.62, 0), 0.047), null);

  for (const s of [1, -1]) {
    // шея (грудино-ключично-сосцевидная + ременная)
    add(spindleGeo(V(s * 0.048, 1.615, 0.0), V(s * 0.016, 1.47, 0.06), 0.017 * (0.8 + B * 0.2), { normal: V(s * 0.6, 0, 0.8), flat: 0.8 }), "neck");
    add(spindleGeo(V(s * 0.02, 1.625, -0.05), V(s * 0.035, 1.5, -0.045), 0.02, { normal: V(0, 0, -1), flat: 0.7 }), "neck");

    // трапеция (верх)
    add(spindleGeo(V(s * 0.03, 1.56, -0.035), V(s * (P.sh - 0.03), 1.44, -0.03), 0.04 * B + 0.006, { normal: V(0, 0.75, -0.65), flat: 0.55, peak: 0.4 }), "traps");
    // ключица
    add(capsuleGeo(V(s * 0.02, 1.465, 0.07), V(s * (P.sh - 0.02), 1.46, 0.02), 0.009), null, M.tendon);

    // грудные
    add(spindleGeo(surf(0.07, 1.375, s), surf(1.0, 1.42, s, 0.01), 0.034 * B + 0.008, { normal: nrm(0.4, s), flat: 0.55, peak: 0.45 }), "chest");
    add(spindleGeo(surf(0.06, 1.25, s), surf(1.0, 1.39, s, 0.01), 0.062 * B + 0.01, { normal: nrm(0.4, s), flat: 0.42, peak: 0.42, w: 1.0 }), "chest");
    if (sex === "female") {
      const c = surf(0.48, 1.285, s, 0.03);
      const br = add(ellGeo(c, [0.056, 0.052, 0.046], [0, s * 0.35, 0]), null, M.tendon);
      br.userData.proxy = "chest"; pick.push(br);
    }

    // косые
    add(spindleGeo(surf(1.15, 1.24, s), surf(0.92, 0.96, s), 0.05 * B + 0.008, { normal: nrm(1.05, s), flat: 0.4, peak: 0.45 }), "obliques");

    // широчайшие
    add(spindleGeo(surf(1.85, 1.36, s), surf(2.75, 1.08, s), 0.07 * B + 0.012, { normal: nrm(2.3, s), flat: 0.33, peak: 0.35 }), "lats");
    add(spindleGeo(surf(1.7, 1.25, s), surf(2.9, 0.99, s), 0.05 * B + 0.01, { normal: nrm(2.3, s), flat: 0.3, peak: 0.4 }), "lats");
    // ромбовидные
    add(spindleGeo(surf(2.92, 1.43, s, 0.008), surf(2.45, 1.27, s, 0.008), 0.034 * B + 0.006, { normal: nrm(2.7, s), flat: 0.42 }), "rhomboids");
    // разгибатели спины
    add(spindleGeo(surf(2.95, 0.92, s, 0.002), surf(2.97, 1.3, s, 0.002), 0.028 * B + 0.006, { normal: nrm(2.95, s), flat: 0.65, peak: 0.35 }), "erectors");
    // ягодицы
    {
      const c = surf(2.55, 0.89, s, -0.01);
      const sc = sex === "female" ? [0.088, 0.095, 0.066] : [0.08, 0.09, 0.058];
      add(ellGeo(c, sc, [0.15, s * 0.5, 0]), "glutes");
      add(ellGeo(surf(1.75, 0.93, s, -0.01), [0.045, 0.06, 0.05]), "glutes");
    }

    // --- руки ---
    const S = V(s * P.sh, 1.42, -0.005), Eb = V(s * (P.sh + 0.07), 1.155, -0.01), W = V(s * (P.sh + 0.12), 0.925, 0.02);
    const u = Eb.clone().sub(S).normalize(), f = V(0, 0, 1), l = new THREE.Vector3().crossVectors(u, f).multiplyScalar(-s).normalize();
    // l указывает наружу
    if (l.x * s < 0) l.negate();
    add(ellGeo(S, [0.046, 0.046, 0.046]), null);
    add(capsuleGeo(S, Eb, 0.031), null);
    add(ellGeo(Eb, [0.031, 0.031, 0.031]), null);
    const u2 = W.clone().sub(Eb).normalize();
    add(capsuleGeo(Eb, W, 0.024), null);
    const H = W.clone().add(u2.clone().multiplyScalar(0.075));
    add(ellGeo(H, [0.022, 0.07, 0.045], [0, 0, s * 0.2]), null);
    const ad = (p, ...vs) => vs.reduce((acc, [v, k]) => acc.add(v.clone().multiplyScalar(k)), p.clone());
    // дельты
    const I = ad(S, [u, 0.15], [l, 0.02]);
    add(spindleGeo(ad(S, [V(-s, 0, 0), 0.035], [V(0, 1, 0), 0.03], [f, 0.04]), ad(I, [f, 0.02]), 0.036 * B + 0.008, { normal: V(s * 0.4, 0.2, 1), flat: 0.6, peak: 0.4 }), "delt_front");
    add(spindleGeo(ad(S, [V(s, 0, 0), 0.0], [V(0, 1, 0), 0.05]), ad(I, [l, 0.012]), 0.042 * B + 0.008, { normal: V(s, 0.35, 0), flat: 0.6, peak: 0.38 }), "delt_side");
    add(spindleGeo(ad(S, [V(-s, 0, 0), 0.035], [V(0, 1, 0), 0.03], [f, -0.045]), ad(I, [f, -0.02]), 0.036 * B + 0.008, { normal: V(s * 0.4, 0.2, -1), flat: 0.6, peak: 0.4 }), "delt_rear");
    // бицепс, трицепс
    add(spindleGeo(ad(S, [u, 0.07], [f, 0.028]), ad(Eb, [u, -0.02], [f, 0.025]), 0.036 * B + 0.008, { normal: f, flat: 0.95, peak: 0.55 }), "biceps");
    add(spindleGeo(ad(S, [u, 0.05], [f, -0.028]), ad(Eb, [u, -0.01], [f, -0.03]), 0.038 * B + 0.008, { normal: f.clone().negate(), flat: 0.85, peak: 0.42 }), "triceps");
    add(spindleGeo(ad(S, [u, 0.07], [l, 0.022], [f, -0.012]), ad(Eb, [u, -0.07], [l, 0.016], [f, -0.018]), 0.026 * B + 0.006, { normal: l, flat: 0.8 }), "triceps");
    // предплечья
    add(spindleGeo(ad(Eb, [u2, -0.01], [f, 0.02], [l, -0.006]), ad(W, [u2, -0.02], [f, 0.008]), 0.032 * B + 0.006, { normal: f, flat: 0.85, peak: 0.28 }), "forearms");
    add(spindleGeo(ad(Eb, [u2, -0.02], [l, 0.02], [f, -0.01]), ad(W, [u2, -0.02], [f, -0.01]), 0.03 * B + 0.006, { normal: V(s * 0.6, 0, -0.8), flat: 0.85, peak: 0.28 }), "forearms");
    add(spindleGeo(ad(Eb, [u2, -0.05], [l, 0.022], [f, 0.018]), ad(W, [u2, -0.06], [l, 0.008], [f, 0.012]), 0.022 * B + 0.006, { normal: l, flat: 0.85, peak: 0.25 }), "forearms");

    // --- ноги ---
    const Hp = V(s * P.hipX, 0.9, 0), K = V(s * (P.hipX + 0.005), 0.5, 0.01), A = V(s * P.hipX * 0.95, 0.09, -0.01);
    const lu = K.clone().sub(Hp).normalize(), ll = V(s, 0, 0);
    add(capsuleGeo(Hp, K, P.thigh), null);
    add(ellGeo(K, [0.042, 0.045, 0.042]), null);
    add(ellGeo(ad(K, [f, 0.04], [lu, -0.005]), [0.026, 0.032, 0.014]), null, M.tendon);
    const su = A.clone().sub(K).normalize();
    add(capsuleGeo(K, A, 0.034), null);
    add(ellGeo(A, [0.03, 0.03, 0.03]), null);
    add(ellGeo(ad(A, [V(0, -1, 0), 0.055], [f, 0.055]), [0.042, 0.03, 0.115]), null);
    // передняя большеберцовая (база)
    add(spindleGeo(ad(K, [su, 0.06], [f, 0.025], [ll, 0.02]), ad(A, [su, -0.1], [f, 0.025]), 0.022, { normal: f, flat: 0.8, peak: 0.3 }), null, M.tendon);
    const q = B * 0.35 + 0.65;
    // квадрицепс
    add(spindleGeo(ad(Hp, [lu, 0.07], [f, 0.05]), ad(K, [lu, -0.06], [f, 0.045]), 0.045 * q, { normal: f, flat: 0.8, peak: 0.5 }), "quads");
    add(spindleGeo(ad(Hp, [lu, 0.05], [ll, 0.05], [f, 0.012]), ad(K, [lu, -0.05], [ll, 0.038], [f, 0.018]), 0.048 * q, { normal: V(s, 0, 0.55), flat: 0.7, peak: 0.45 }), "quads");
    add(spindleGeo(ad(Hp, [lu, 0.2], [ll, -0.035], [f, 0.03]), ad(K, [lu, -0.02], [ll, -0.035], [f, 0.028]), 0.042 * q, { normal: V(-s, 0, 0.8), flat: 0.8, peak: 0.72 }), "quads");
    // приводящие
    add(spindleGeo(V(s * 0.03, 0.85, 0.02), ad(K, [lu, -0.12], [ll, -0.045]), 0.044 * q, { normal: V(-s, 0, 0.4), flat: 0.7, peak: 0.3 }), "adductors");
    // бицепс бедра
    add(spindleGeo(V(s * 0.075, 0.83, -0.06), ad(K, [lu, -0.04], [f, -0.045], [ll, 0.032]), 0.043 * q, { normal: V(s * 0.3, 0, -1), flat: 0.8, peak: 0.45 }), "hamstrings");
    add(spindleGeo(V(s * 0.045, 0.83, -0.06), ad(K, [lu, -0.04], [f, -0.045], [ll, -0.028]), 0.041 * q, { normal: V(-s * 0.3, 0, -1), flat: 0.8, peak: 0.45 }), "hamstrings");
    // икры
    add(spindleGeo(ad(K, [f, -0.035], [ll, -0.02], [su, 0.02]), ad(K, [su, 0.23], [f, -0.03], [ll, -0.006]), 0.039 * q, { normal: V(-s * 0.3, 0, -1), flat: 0.85, peak: 0.35 }), "calves");
    add(spindleGeo(ad(K, [f, -0.035], [ll, 0.022], [su, 0.02]), ad(K, [su, 0.2], [f, -0.03], [ll, 0.01]), 0.034 * q, { normal: V(s * 0.3, 0, -1), flat: 0.85, peak: 0.35 }), "calves");
    add(spindleGeo(ad(K, [su, 0.12], [f, -0.02]), ad(A, [su, -0.06], [f, -0.03]), 0.034 * q, { normal: V(0, 0, -1), flat: 0.8, peak: 0.42 }), "calves");
  }

  // пресс: 4 ряда по 2 «кубика»
  const rows = [[1.215, 0.055], [1.15, 0.056], [1.085, 0.058], [1.005, 0.08]];
  for (const s of [1, -1]) for (const [y, h] of rows) {
    const x = 0.031, r = R(y), th = Math.asin(Math.min(0.95, x / r));
    const p = surf(th, y, s, 0.006);
    const g = new RoundedBoxGeometry(0.05, h, 0.024, 3, 0.011);
    const dz = (surf(th, y + 0.01, s).z - surf(th, y - 0.01, s).z) / 0.02;
    g.applyMatrix4(new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.atan(dz), s * th * 0.8, 0)));
    g.translate(p.x, p.y, p.z);
    add(g, "abs");
  }
  // нижняя/средняя трапеция (ромб по позвоночнику)
  add(spindleGeo(surf(Math.PI, 1.12, 1, 0.006), surf(Math.PI, 1.52, 1, 0.006), 0.05 * B + 0.01, { normal: V(0, 0, -1), flat: 0.22, peak: 0.62, w: 1.15 }), "traps");

  const wrap = new THREE.Group(); wrap.name = sex; wrap.add(root);
  wrap.scale.setScalar(SPECS[sex].height / 180);
  return { root: wrap, muscles: root, pick, P, R, surf };
}
