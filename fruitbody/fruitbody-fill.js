// Eklektik Body — «Питание»: раскладка продуктов по телу. Из запечённой решётки «внутри кожи» (fruitbody-occ.js, шаг 1 см)
// получаем карту расстояния до поверхности, делим тело на области (голова, шея, торс, таз, плечо, предплечье, кисть,
// бедро, голень, стопа × лево/право), и в каждую область «насыпаем» продукты без пересечений.
import * as THREE from "three";
import { OCC } from "./fruitbody-occ.js";

function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

function decode(b64, n) {
  const bin = atob(b64), out = new Uint8Array(n); let pos = 0, cur = 0, i = 0;
  while (i < bin.length) { let v = 0, sh = 0, c; do { c = bin.charCodeAt(i++); v |= (c & 127) << sh; sh += 7; } while (c & 128); if (cur) out.fill(1, pos, pos + v); pos += v; cur ^= 1; }
  return out;
}
function distanceTransform(inside, nx, ny, nz, res) {
  const N = nx * ny * nz, d = new Float32Array(N), INF = 1e6;
  for (let i = 0; i < N; i++) d[i] = inside[i] ? INF : 0;
  const w1 = 1, w2 = Math.SQRT2, w3 = Math.sqrt(3), fw = [], bw = [];
  for (let dz = -1; dz <= 1; dz++) for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
    if (!dx && !dy && !dz) continue; const k = Math.abs(dx) + Math.abs(dy) + Math.abs(dz), w = k === 1 ? w1 : k === 2 ? w2 : w3;
    const before = dz < 0 || (dz === 0 && (dy < 0 || (dy === 0 && dx < 0))); (before ? fw : bw).push([dx, dy, dz, w]);
  }
  const pass = (list, rev) => {
    for (let a = 0; a < N; a++) { const idx = rev ? N - 1 - a : a; if (!d[idx]) continue;
      const x = idx % nx, y = ((idx / nx) | 0) % ny, z = (idx / (nx * ny)) | 0; let m = d[idx];
      for (const [dx, dy, dz, w] of list) { const X = x + dx, Y = y + dy, Z = z + dz; if (X < 0 || Y < 0 || Z < 0 || X >= nx || Y >= ny || Z >= nz) { if (w < m) m = w; continue; } const v = d[X + nx * (Y + ny * Z)] + w; if (v < m) m = v; }
      d[idx] = m; }
  };
  pass(fw, false); pass(bw, true);
  for (let i = 0; i < N; i++) d[i] *= res; // в метры
  for (let i = 0; i < N; i++) if (inside[i]) d[i] = Math.max(0, d[i] - res * 0.5);
  return d;
}

const SEGS = [["humerus", "aUp"], ["radius", "aFore"], ["hand", "hand"], ["femur", "tUp"], ["tibia", "tLow"], ["foot", "foot"]];
const V = (a) => new THREE.Vector3(...a);
function capDist(p, a, b, out) { const ab = b.clone().sub(a), t = THREE.MathUtils.clamp(p.clone().sub(a).dot(ab) / ab.lengthSq(), 0, 1); const c = a.clone().addScaledVector(ab, t); out.t = t; return p.distanceTo(c); }

export function buildBodyMap(sex) {
  const g = OCC.grid, D = OCC[sex], N = g.nx * g.ny * g.nz;
  const inside = decode(D.rle, N), dt = distanceTransform(inside, g.nx, g.ny, g.nz, g.res);
  const segs = []; // по сторонам
  for (const side of ["l", "r"]) for (const [bone, reg] of SEGS) { const s = D.seg[bone + "-" + side]; const a = V(s.a), b = V(s.b); segs.push({ reg, side, a, b, u: b.clone().sub(a).normalize(), len: a.distanceTo(b), key: reg + side }); }
  // воксели
  const vox = []; const tmp = {}, p = new THREE.Vector3();
  for (let k = 0; k < g.nz; k++) for (let j = 0; j < g.ny; j++) for (let i = 0; i < g.nx; i++) {
    const idx = i + g.nx * (j + g.ny * k); if (!inside[idx]) continue;
    p.set(g.x0 + (i + 0.5) * g.res, g.y0 + (j + 0.5) * g.res, g.z0 + (k + 0.5) * g.res);
    const ax = Math.abs(p.x), y = p.y; let reg, seg = null, t = 0.5;
    if (y > 1.5) reg = "head";
    else if (y > 1.435 && ax < 0.075) reg = "neck";
    else if (y >= 0.86 && ax < 0.158 && y <= 1.5) reg = y < 0.98 ? "pelvis" : "torso";
    else {
      const side = p.x > 0 ? "l" : "r"; let best = 1e9;
      for (const s of segs) if (s.side === side) { const d = capDist(p, s.a, s.b, tmp); if (d < best) { best = d; seg = s; t = tmp.t; } }
      reg = seg.reg;
    }
    vox.push({ x: p.x, y: p.y, z: p.z, dt: dt[idx], reg, side: seg ? seg.side : p.x > 0 ? "l" : "r", seg, t });
  }
  // нормировка глубины: максимум dt в (область, сторона, 8 участков по длине)
  const mx = {}; for (const v of vox) { const key = v.reg + v.side + (v.seg ? Math.min(7, (v.t * 8) | 0) : ""); v.key = key; mx[key] = Math.max(mx[key] || 0, v.dt); }
  for (const v of vox) v.zr = v.dt / (mx[v.key] || 1);
  return { vox, segs, res: g.res, dt };
}

// ---- таблица заполнения: тип, области, зона, сколько на сторону (или всего), размер (м), выравнивание ----
// zone: "core" (глубже), "shell" (у поверхности), "any"; t:[от,до] — участок вдоль кости; where(v) — доп. условие
export const FILLS = [
  // морковь (кожа/иммунитет) — вдоль плеча, ставится первой, чтобы хватило места
  { id: "carrot", reg: ["aUp"], per: 4, size: 0.09, fit: 0.011, zone: "any", t: [0.15, 0.8], minf: 0.8 },
  // fit — радиус «толщины» продукта (м), которому нужно место внутри конечности (у длинных предметов он меньше размера)
  { id: "salmon", reg: ["tUp"], per: 2, size: 0.12, fit: 0.026, zone: "any", align: "axis", where: v => v.z < -0.015, t: [0.1, 0.8], minf: 0.6 },
  { id: "banana", reg: ["tUp"], per: 3, size: 0.13, fit: 0.02, zone: "any", t: [0.1, 0.8], align: "axis", where: v => v.z > -0.005, minf: 0.7 },
  { id: "spinach", reg: ["tUp"], per: 12, size: 0.07, fit: 0.008, zone: "any", t: [0.1, 0.9], minf: 0.8 },
  { id: "banana", reg: ["tLow"], per: 4, size: 0.13, fit: 0.018, zone: "any", t: [0.05, 0.75], align: "axis", minf: 0.7 },
  { id: "egg", reg: ["aUp"], per: 10, size: 0.05, fit: 0.02, zone: "shell", t: [0.05, 0.9], minf: 0.6 },
  { id: "cheese", reg: ["tUp"], per: 20, size: 0.04, fit: 0.02, zone: "core", t: [0.0, 0.85], minf: 0.6 },
  { id: "orange", reg: ["tUp", "tLow"], per: 3, size: 0.055, fit: 0.027, zone: "any", where: v => (v.reg === "tUp" ? v.t > 0.86 : v.t < 0.14), minf: 0.55 },
  { id: "orange", reg: ["aUp", "aFore"], per: 2, size: 0.045, fit: 0.022, zone: "any", where: v => (v.reg === "aUp" ? v.t > 0.88 : v.t < 0.12), minf: 0.5 },
  { id: "kiwi", reg: ["foot", "tLow"], per: 14, size: 0.036, fit: 0.011, zone: "any", where: v => v.reg === "foot" || v.t > 0.82, minf: 0.45, margin: 0.002 },
  { id: "celery", reg: ["aFore"], per: 3, size: 0.15, fit: 0.008, zone: "core", t: [0.15, 0.85], align: "axis", minf: 0.8 },
  { id: "celery", reg: ["tLow"], per: 2, size: 0.17, fit: 0.008, zone: "core", t: [0.2, 0.85], align: "axis", minf: 0.8 },
  { id: "spinach", reg: ["tLow"], per: 18, size: 0.07, fit: 0.008, zone: "core", t: [0.12, 0.9], minf: 0.8 },
  { id: "almond", reg: ["aUp"], per: 36, size: 0.028, fit: 0.009, zone: "core", t: [0.1, 0.9], minf: 0.6 },
  { id: "beet", reg: ["aFore"], per: 26, size: 0.034, fit: 0.014, zone: "shell", t: [0.05, 1], minf: 0.5 },
  { id: "beet", reg: ["hand"], per: 18, size: 0.02, fit: 0.0075, zone: "any", t: [0, 0.7], minf: 0.4, margin: 0.0025 },
  { id: "tomato", reg: ["torso", "pelvis"], n: 18, size: 0.04, fit: 0.018, zone: "shell", where: v => v.zr < 0.5 && (v.z > 0.03 || Math.abs(v.x) > 0.1 || v.z < -0.05), minf: 0.6 },
  { id: "pepper", reg: ["torso", "pelvis"], n: 16, size: 0.045, fit: 0.02, zone: "shell", where: v => v.zr < 0.5 && (v.z > 0.03 || Math.abs(v.x) > 0.1 || v.z < -0.05), minf: 0.6 },
  { id: "pepper", reg: ["aUp"], per: 5, size: 0.04, fit: 0.018, zone: "shell", t: [0, 0.3], minf: 0.5 },
  { id: "oat", reg: ["torso", "pelvis", "neck"], n: 90, size: 0.026, fit: 0.007, zone: "any", where: v => Math.abs(v.x) < 0.022 && v.z < -0.025 && v.y > 0.9 && v.y < 1.5, minf: 0.5 },
  { id: "chickpea", reg: ["tUp"], per: 48, size: 0.02, fit: 0.01, zone: "shell", t: [0.0, 0.95], minf: 0.5 },
  { id: "chickpea", v: "pea", reg: ["tLow"], per: 90, size: 0.015, fit: 0.0072, zone: "any", t: [0.05, 1], minf: 0.5 },
  { id: "chickpea", v: "pea", reg: ["aFore"], per: 70, size: 0.013, fit: 0.0065, zone: "any", minf: 0.5 },
  { id: "chickpea", v: "pea", reg: ["hand"], per: 44, size: 0.011, fit: 0.0052, zone: "any", t: [0, 0.7], minf: 0.45, margin: 0.0025 },
  { id: "chickpea", v: "pea", reg: ["foot"], per: 60, size: 0.012, fit: 0.0055, zone: "any", t: [0, 0.85], minf: 0.45, margin: 0.0025 },
  { id: "chickpea", v: "pea", reg: ["aUp"], per: 24, size: 0.014, fit: 0.007, zone: "any", t: [0.1, 0.95], minf: 0.5 },
  { id: "chickpea", v: "pea", reg: ["torso", "pelvis"], n: 40, size: 0.014, fit: 0.007, zone: "shell", where: v => Math.abs(v.x) > 0.07, minf: 0.5 },
  // шея и голова: горошек и листья — вдоль шеи, мелкие горошины в челюсти/щеках (внутри стекла)
  { id: "spinach", reg: ["neck"], n: 5, size: 0.05, fit: 0.007, zone: "any", where: v => v.y < 1.5, minf: 0.7, margin: 0.004 },
  { id: "chickpea", v: "pea", reg: ["neck"], n: 14, size: 0.012, fit: 0.0055, zone: "any", minf: 0.6, margin: 0.004 },
  { id: "chickpea", v: "pea", reg: ["head"], n: 22, size: 0.012, fit: 0.0058, zone: "any", where: v => v.y < 1.56 && v.y > 1.505 && Math.abs(v.x) > 0.03, minf: 0.6, margin: 0.004 },
  { id: "chickpea", reg: ["pelvis", "torso"], n: 30, size: 0.02, fit: 0.01, zone: "shell", where: v => Math.abs(v.x) > 0.06 && v.y < 1.1, minf: 0.5 },
];

// anchors: органы (позиции сняты с organs-male.glb, как в заставке)
export const ANCHORS = [
  // грецкий орех — мозг: масштаб 0.9 заставочной модели ≈ 1.0× полости головы в стеклянном теле (muscles-*.glb: x ±0.073, y 1.52–1.68, z −0.07…+0.09 м); целиком внутри, ничего не выступает
  { id: "walnut", src: "walnut", pos: [0, 1.618, -0.012], rot: [0, 0, 0], scale: 1.0, r: 0.065 },
  // глаза — черника (без свечения)
  { id: "blueberry", pos: [0.031, 1.581, 0.083], rot: [0, 0, 0], size: 0.021, r: 0.011 },
  { id: "blueberry", pos: [-0.031, 1.581, 0.083], rot: [0, 0, 0], size: 0.021, r: 0.011 },
  { id: "broccoli", src: "broccoliL", pos: [0.07, 1.305, -0.004], rot: [0, 0, 0], r: 0.05 },
  { id: "broccoli", src: "broccoliR", pos: [-0.07, 1.305, -0.004], rot: [0, 0, 0], r: 0.05 },
  { id: "pomegranate", src: "pomegranate", pos: [0.02, 1.28, 0.068], rot: [0.15, 0, 0.38], r: 0.04 },
  { id: "ginger", pos: [0.075, 1.17, 0.05], rot: [0.1, 0.4, 0.55], size: 0.1, r: 0.045 },
  { id: "pear", src: "pear", pos: [0.03, 0.99, 0.04], rot: [0.1, 0.5, 0.35], scale: 0.85, r: 0.045 },
  { id: "pear", src: "pear", pos: [-0.04, 0.945, 0.03], rot: [0.0, 1.9, -0.6], scale: 0.85, r: 0.045 },
  { id: "sweetpotato", src: "sweetPotato", pos: [0.012, 1.11, 0.008], rot: [0, 0, 1.42], r: 0.04 },
  { id: "kidneybean", src: "beanL", pos: [0.06, 1.085, -0.022], rot: [0, 0, -0.12], r: 0.03 },
  { id: "kidneybean", src: "beanR", pos: [-0.06, 1.085, -0.022], rot: [0, 0, 0.12], r: 0.03 },
  { id: "lemon", src: "lemon", pos: [0, 0.862, 0.035], rot: [0, 0, Math.PI / 2], r: 0.035 },
  { id: "avocado", pos: [0.098, 1.36, 0.045], rot: [0.0, 0.35, 0.5], size: 0.085, r: 0.04 },
  { id: "avocado", pos: [-0.098, 1.36, 0.045], rot: [0.0, -0.35, -0.5], size: 0.085, r: 0.04 },
];
// оливки в печени (правая сторона тела — −X)
export const LIVER = { c: [-0.05, 1.168, 0.045], r: [0.055, 0.035, 0.04], n: 9, size: 0.03 };

const DENS = 0.62, GAP = 1.3; // плотность ×0.62 (≈ −40 %) и воздух между предметами
const qFromTo = (from, to) => new THREE.Quaternion().setFromUnitVectors(from, to);
const LONG = { carrot: "x", egg: "y", almond: "y", olive: "y", oat: "y", spinach: "y", celery: "x", banana: "x", salmon: "x", ginger: "x" };
const AX = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) };

// возвращает { inst: { typeId: [{p,q,s}] }, anchors:[...placements] }
export function planFill(sex, seed = 7) {
  const R = rng(seed + (sex === "female" ? 101 : 0)), map = buildBodyMap(sex), hash = new Map(), cell = 0.025;
  const key = (x, y, z) => ((x / cell) | 0) + "," + ((y / cell) | 0) + "," + ((z / cell) | 0);
  const spheres = [];
  const free = (p, r) => { const cx = Math.floor(p.x / cell), cy = Math.floor(p.y / cell), cz = Math.floor(p.z / cell), m = Math.ceil((r + 0.06) / cell);
    for (let dx = -m; dx <= m; dx++) for (let dy = -m; dy <= m; dy++) for (let dz = -m; dz <= m; dz++) { const l = hash.get((cx + dx) + "," + (cy + dy) + "," + (cz + dz)); if (l) for (const s of l) if (s.p.distanceTo(p) < (s.r + r) * GAP) return false; } return true; };
  const add = (p, r) => { const k = Math.floor(p.x / cell) + "," + Math.floor(p.y / cell) + "," + Math.floor(p.z / cell); const s = { p: p.clone(), r }; (hash.get(k) || hash.set(k, []).get(k)).push(s); spheres.push(s); };
  const inst = {}, put = (id, p, q, s, v) => { (inst[id] || (inst[id] = [])).push({ p: p.clone(), q: q.clone(), s, v }); };
  for (const a of ANCHORS) add(V(a.pos), a.r);
  // оливки
  for (let i = 0, tries = 0; i < LIVER.n && tries < 400; tries++) { const p = new THREE.Vector3(LIVER.c[0] + (R() * 2 - 1) * LIVER.r[0], LIVER.c[1] + (R() * 2 - 1) * LIVER.r[1], LIVER.c[2] + (R() * 2 - 1) * LIVER.r[2]);
    if ((((p.x - LIVER.c[0]) / LIVER.r[0]) ** 2 + ((p.y - LIVER.c[1]) / LIVER.r[1]) ** 2 + ((p.z - LIVER.c[2]) / LIVER.r[2]) ** 2) > 1) continue;
    if (!free(p, LIVER.size * 0.5)) continue; add(p, LIVER.size * 0.5); put("olive", p, new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28)), LIVER.size); i++; }
  const margin = 0.008, G = OCC.grid;
  const dtAt = (p) => { // трилинейная интерполяция расстояния до поверхности (м); вне решётки — 0
    const fx = (p.x - G.x0) / G.res - 0.5, fy = (p.y - G.y0) / G.res - 0.5, fz = (p.z - G.z0) / G.res - 0.5, i = Math.floor(fx), j = Math.floor(fy), k = Math.floor(fz);
    if (i < 0 || j < 0 || k < 0 || i >= G.nx - 1 || j >= G.ny - 1 || k >= G.nz - 1) return 0; const a = fx - i, b = fy - j, c = fz - k; let r = 0;
    for (let dz = 0; dz < 2; dz++) for (let dy = 0; dy < 2; dy++) for (let dx = 0; dx < 2; dx++) r += map.dt[(i + dx) + G.nx * ((j + dy) + G.ny * (k + dz))] * (dx ? a : 1 - a) * (dy ? b : 1 - b) * (dz ? c : 1 - c);
    return r; };
  for (const f of FILLS) {
    if (!f.size) continue; const sides = f.n != null ? [null] : ["l", "r"], per = Math.round((f.n != null ? f.n : f.per) * DENS); if (!per) continue;
    for (const side of sides) {
      const cand = map.vox.filter(v => f.reg.includes(v.reg) && (!side || v.side === side) && (!f.t || (v.seg && v.t >= f.t[0] && v.t <= f.t[1])) &&
        (f.zone === "core" ? v.zr > 0.55 : f.zone === "shell" ? v.zr <= 0.55 : true) && (!f.where || f.where(v)));
      for (let i = cand.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [cand[i], cand[j]] = [cand[j], cand[i]]; }
      let placed = 0;
      for (const v of cand) { if (placed >= per) break;
        const need = (f.fit || f.size * 0.5) * (0.85 + R() * 0.3), room = v.dt - (f.margin ?? margin); if (room < need * (f.minf || 0.5)) continue;
        const sc = Math.min(1, room / need), r = Math.max(need * 1.15, f.size * 0.26) * sc; // ужимаем, чтобы влезть
        const p = new THREE.Vector3(v.x + (R() - 0.5) * map.res * 0.6, v.y + (R() - 0.5) * map.res * 0.6, v.z + (R() - 0.5) * map.res * 0.6);
        const half = need * sc, tol = (f.margin ?? margin);
        if (dtAt(p) < half * 0.95 + tol) continue; // после сдвига — всё ещё внутри стекла
        if (!free(p, r)) continue;
        let q; const long = LONG[f.id], lenH = long ? f.size * sc * 0.5 * 0.85 : 0;
        if (long && v.seg) { const q1 = qFromTo(AX[long], v.seg.u), q2 = new THREE.Quaternion().setFromAxisAngle(v.seg.u, R() * 6.28); q = q2.multiply(q1);
          let ok = true; for (const sg of [-1, 1]) { const e = p.clone().addScaledVector(v.seg.u, sg * lenH); if (dtAt(e) < half * 0.8 + tol) ok = false; } if (!ok) continue; }
        else if (long && f.align === "axisx") { q = qFromTo(AX[long], new THREE.Vector3(1, 0, 0)).premultiply(new THREE.Quaternion().setFromAxisAngle(AX.y, (R() - 0.5) * 0.5));
          let ok = true; for (const sg of [-1, 1]) { const e = p.clone().addScaledVector(AX.x, sg * lenH); if (dtAt(e) < half * 0.8 + tol) ok = false; } if (!ok) continue; }
        else if (long && f.align === "axisy") { q = qFromTo(AX[long], AX.y).premultiply(new THREE.Quaternion().setFromAxisAngle(AX.y, R() * 6.28));
          let ok = true; for (const sg of [-1, 1]) { const e = p.clone().addScaledVector(AX.y, sg * lenH); if (dtAt(e) < half * 0.8 + tol) ok = false; } if (!ok) continue; }
        else if (long) { q = qFromTo(AX[long], AX.y).premultiply(new THREE.Quaternion().setFromAxisAngle(AX.y, R() * 6.28)); // торс и т.п.: вертикально, вдоль тела
          let ok = true; for (const sg of [-1, 1]) { const e = p.clone().addScaledVector(AX.y, sg * lenH); if (dtAt(e) < half * 0.8 + tol) ok = false; } if (!ok) continue; }
        else q = new THREE.Quaternion().setFromEuler(new THREE.Euler(R() * 6.28, R() * 6.28, R() * 6.28));
        add(p, r); put(f.id, p, q, f.size * (0.85 + R() * 0.3) * sc, f.v); placed++;
      }
    }
  }
  return { inst, count: Object.values(inst).reduce((s, a) => s + a.length, 0), map };
}
