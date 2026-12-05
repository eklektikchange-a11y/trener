// Eklektik Body — «Питание»: процедурные продукты для водяного манекена (низкополигональные, под инстансинг).
// Все геометрии нормированы: наибольший размер ≈ 1 (потом масштабируются до реального размера в метрах).
// Цвет — в атрибуте color (вершинный); вариации оттенка на экземпляр — через instanceColor.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "../vendor/three/utils/BufferGeometryUtils.js";
import { FRUITS } from "../splash/fruits.js";

function hash(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
const sm = t => t * t * (3 - 2 * t);
export function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t, c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf), l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
const C = h => new THREE.Color(h), tc = new THREE.Color();
const mixc = (a, b, t) => tc.copy(a).lerp(b, Math.min(1, Math.max(0, t))).clone();
const clamp = THREE.MathUtils.clamp, sstep = THREE.MathUtils.smoothstep;

// сварить, сместить по нормали, раскрасить; затем нормировать так, чтобы большая сторона = 1
function finish(geo, { disp, color, keepScale } = {}) {
  geo.deleteAttribute("uv"); geo.deleteAttribute("normal"); if (geo.index) geo = mergeVertices(geo, 1e-5); geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal, p = new THREE.Vector3(), n = new THREE.Vector3();
  if (disp) { for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i); const d = disp(p, n); pos.setXYZ(i, p.x + n.x * d, p.y + n.y * d, p.z + n.z * d); } geo.computeVertexNormals(); }
  if (!keepScale) { geo.computeBoundingBox(); const s = new THREE.Vector3(); geo.boundingBox.getSize(s); const k = 1 / Math.max(s.x, s.y, s.z); const c = new THREE.Vector3(); geo.boundingBox.getCenter(c); geo.translate(-c.x, -c.y, -c.z); geo.scale(k, k, k); geo.computeVertexNormals(); }
  const col = new Float32Array(pos.count * 3), nn = geo.attributes.normal;
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nn, i); const c = color ? color(p, n) : C(0xffffff); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3)); geo.computeBoundingSphere(); return geo;
}
const sph = (w, h, d = 8, sx = 1, sy = 1, sz = 1) => new THREE.SphereGeometry(0.5, w, h).scale(sx, sy, sz);

// ---- sweep: труба по кривой с профилем радиуса (банан, сельдерей, имбирь, сёмга) ----
function sweep(pts, radFn, ring = 6, { flat = 1, capStart = true, capEnd = true } = {}) {
  const N = pts.length, pos = [], idx = [], T = new THREE.Vector3(), up = new THREE.Vector3(0, 0, 1), B = new THREE.Vector3(), Nn = new THREE.Vector3();
  for (let i = 0; i < N; i++) {
    T.copy(pts[Math.min(N - 1, i + 1)]).sub(pts[Math.max(0, i - 1)]).normalize();
    B.crossVectors(T, Math.abs(T.z) > 0.9 ? new THREE.Vector3(1, 0, 0) : up).normalize(); Nn.crossVectors(B, T).normalize();
    const r = radFn(i / (N - 1), i);
    for (let k = 0; k < ring; k++) { const a = k / ring * Math.PI * 2, rr = typeof r === "number" ? [r, r * flat] : r;
      pos.push(pts[i].x + (B.x * Math.cos(a) * rr[0] + Nn.x * Math.sin(a) * rr[1]), pts[i].y + (B.y * Math.cos(a) * rr[0] + Nn.y * Math.sin(a) * rr[1]), pts[i].z + (B.z * Math.cos(a) * rr[0] + Nn.z * Math.sin(a) * rr[1])); }
  }
  for (let i = 0; i < N - 1; i++) for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring, c = (i + 1) * ring + k, d = (i + 1) * ring + (k + 1) % ring; idx.push(a, c, b, b, c, d); }
  const cap = (i, rev) => { const ci = pos.length / 3; const p = pts[i]; pos.push(p.x, p.y, p.z); for (let k = 0; k < ring; k++) { const a = i * ring + k, b = i * ring + (k + 1) % ring; rev ? idx.push(ci, b, a) : idx.push(ci, a, b); } };
  if (capStart) cap(0, false); if (capEnd) cap(N - 1, true);
  const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); return g;
}
const arc = (n, len, bend) => Array.from({ length: n }, (_, i) => { const t = i / (n - 1) - 0.5; return new THREE.Vector3(t * len, -bend * (0.25 - t * t) * 4 * 0.5, 0); });

// ================= продукты =================
export const BUILD = {
  egg() {
    const A = C(0xe8cfa8), B = C(0xf4e6cf);
    const pts = []; for (let i = 0; i <= 12; i++) { const a = i / 12 * Math.PI; const r = Math.sin(a) * (0.5 - 0.06 * Math.cos(a)); pts.push(new THREE.Vector2(Math.max(1e-4, r), -Math.cos(a) * 0.5 * 1.0)); }
    return finish(new THREE.LatheGeometry(pts, 14), { color: (p) => mixc(A, B, vnoise(p.x * 30, p.y * 30, p.z * 30)), disp: (p) => 0.002 * vnoise(p.x * 80, p.y * 80, p.z * 80) });
  },
  almond() {
    const A = C(0xa9703a), B = C(0xcd9a5f);
    const g = sph(10, 8, 0, 0.5, 1, 0.34); const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) { const y = pos.getY(i); const t = (y + 0.5); pos.setX(i, pos.getX(i) * (1.15 - 0.9 * t * t)); }
    return finish(g, { color: (p) => mixc(A, B, vnoise(p.x * 25, p.y * 25, p.z * 25)), disp: (p) => 0.012 * (vnoise(p.x * 30, p.y * 22, p.z * 30) - 0.5) });
  },
  chickpea() {
    const A = C(0xe8e8e8), B = C(0xffffff);
    return finish(new THREE.IcosahedronGeometry(0.5, 1), { color: (p) => mixc(A, B, vnoise(p.x * 18, p.y * 18, p.z * 18)), disp: (p) => 0.045 * (vnoise(p.x * 9, p.y * 9, p.z * 9) - 0.5) + (p.y > 0.35 && p.x > 0.1 ? 0.04 : 0) });
  },
  blueberry() {
    const A = C(0x2b3786), B = C(0x5e74b8), K = C(0x1c2250);
    return finish(sph(10, 8), { color: (p) => (p.y > 0.4 && Math.hypot(p.x, p.z) < 0.12) ? K : mixc(A, B, 0.15 + 0.55 * vnoise(p.x * 14, p.y * 14, p.z * 14)), disp: (p) => 0.008 * (vnoise(p.x * 30, p.y * 30, p.z * 30) - 0.5) - (p.y > 0.4 && Math.hypot(p.x, p.z) < 0.12 ? 0.04 : 0) });
  },
  olive() {
    return finish(sph(12, 8, 0, 0.72, 1, 0.72), { color: (p) => { const k = vnoise(p.x * 14, p.y * 14, p.z * 14); return new THREE.Color(0.8 + 0.2 * k, 0.8 + 0.2 * k, 0.8 + 0.2 * k); } });
  },
  celery() {
    const pts = Array.from({ length: 10 }, (_, i) => new THREE.Vector3((i / 9 - 0.5) * 1, 0.02 * Math.sin(i * 0.7), 0));
    const g = sweep(pts, (t) => { const k = 0.045 * (1.15 - 0.45 * t); return [k, k * 0.6]; }, 7);
    return finish(g, { color: (p) => mixc(C(0xd8e6a6), C(0x7db04a), 0.25 + 0.7 * (0.5 - p.x) * 0.9 + 0.25 * vnoise(p.x * 40, p.y * 40, p.z * 40)) });
  },
  cheese() {
    const g = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3); const pos = g.attributes.position, v = new THREE.Vector3();
    for (let i = 0; i < pos.count; i++) { v.fromBufferAttribute(pos, i); const l = v.length(); v.multiplyScalar(1 - 0.22 + 0.22 * 0.866 * 2 * 0.5 / Math.max(l, 0.5) * 1.0); pos.setXYZ(i, v.x, v.y, v.z); }
    const A = C(0xf0a928), B = C(0xf8cb55), H = C(0xc47a12);
    return finish(g, { color: (p) => { const h = vnoise(p.x * 12, p.y * 12, p.z * 12); return h > 0.8 ? H : mixc(A, B, vnoise(p.x * 6, p.y * 6, p.z * 6)); } });
  },
  orange() {
    const A = C(0xef8a14), B = C(0xf9a93a);
    return finish(sph(14, 10, 0, 1, 0.94, 1), { color: (p) => (p.y > 0.42 && Math.hypot(p.x, p.z) < 0.07) ? C(0x5d7a2a) : mixc(A, B, vnoise(p.x * 12, p.y * 12, p.z * 12)), disp: (p) => 0.012 * (vnoise(p.x * 70, p.y * 70, p.z * 70) - 0.5) });
  },
  kiwi() { // половинка киви срезом наружу: зелёная мякоть, светлая сердцевина, тёмные семена кольцом
    const g = sph(18, 10, 0, 1, 1, 1); const pos = g.attributes.position; // срез при z=0 (лицо смотрит в +z)
    for (let i = 0; i < pos.count; i++) { if (pos.getZ(i) < 0) pos.setZ(i, 0); else pos.setZ(i, pos.getZ(i) * 0.55); pos.setX(i, pos.getX(i) * 1.0); pos.setY(i, pos.getY(i) * 0.78); }
    const SK = C(0x8a6a3c), SK2 = C(0xa68552), G1 = C(0x8cc43a), G2 = C(0x5fa22a), CR = C(0xf1efc2), SD = C(0x1c1a14);
    return finish(g, { keepScale: false, color: (p, n) => { if (n.z > 0.85 && p.z > -0.02 && p.z < 0.03 + 0.0) { const r = Math.hypot(p.x, p.y / 0.78) / 0.5, a = Math.atan2(p.y, p.x);
      if (r < 0.2) return CR; if (r > 0.27 && r < 0.38 && Math.sin(a * 9) > 0.35) return SD; return mixc(G1, G2, r * 1.1 + 0.25 * Math.sin(a * 18)); } return mixc(SK, SK2, vnoise(p.x * 40, p.y * 40, p.z * 40)); } });
  },
  banana() {
    const pts = arc(14, 1, 0.55).map(p => { p.y += 0; return p; });
    const g = sweep(pts, (t) => { const k = 0.075 * Math.sin(Math.PI * Math.pow(t, 0.7)) ** 0.5 * (t < 0.04 ? 0.5 : 1) + 0.012; return [k, k]; }, 5);
    return finish(g, { color: (p, n) => { const t = p.x + 0.5; return t < 0.05 || t > 0.95 ? C(0x4d3a1e) : mixc(C(0xf3d14a), C(0xe6bb28), 0.4 * vnoise(p.x * 30, p.y * 30, p.z * 30)); } });
  },
  spinach() { // плоский лист на черешке
    const nu = 8, nv = 5, pos = [], idx = [], col = [];
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nv; j++) { const u = i / nu, v = j / nv * 2 - 1, w = Math.sin(Math.PI * Math.pow(Math.min(1, 0.12 + u * 0.95), 0.75)) * 0.34 * (u < 0.1 ? 0.15 : 1);
      pos.push(v * w, u - 0.5, 0.06 * v * v - 0.05 * Math.sin(u * 3.0) + 0.012 * Math.sin(v * 9)); const vein = Math.abs(v) < 0.12 ? 1 : 0; const c = mixc(C(0x2f6a22), C(0x4f8f33), 0.5 * vnoise(u * 12, v * 8, 0) + 0.5 * vein); col.push(c.r, c.g, c.b); }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + 1, c = a + nv + 1, d = c + 1; idx.push(a, b, c, b, d, c); }
    const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); g.computeBoundingSphere(); return g;
  },
  salmon() { // стейк/филе: розовое с белыми прожилками и серебристой кожей снизу
    const pts = Array.from({ length: 10 }, (_, i) => new THREE.Vector3(i / 9 - 0.5, 0, 0));
    const g = sweep(pts, (t) => { const k = 0.2 * Math.pow(Math.sin(Math.PI * (0.06 + 0.88 * t)), 0.45) * (1 - 0.35 * t); return [k * 0.95, k * 0.6]; }, 10);
    return finish(g, { color: (p, n) => { if (n.y < -0.55 || n.z < -0.62) return mixc(C(0x8d9aa6), C(0xc3ccd3), vnoise(p.x * 30, p.y * 30, p.z * 30)); const s = Math.sin((p.x * 1.0 + p.y * 2.2) * 38); const stripe = sstep(s, 0.55, 0.85);
      return mixc(mixc(C(0xf06a4d), C(0xfb8a66), vnoise(p.x * 15, p.y * 15, p.z * 15)), C(0xffe6d6), stripe * 0.75); } });
  },
  tomato() {
    const R = C(0xd2321f), R2 = C(0xe9553a), Gc = C(0x4a7d2a);
    return finish(sph(12, 9, 0, 1, 0.86, 1), { color: (p) => (p.y > 0.3 && Math.hypot(p.x, p.z) < 0.2 * (1 + Math.sin(Math.atan2(p.z, p.x) * 5) * 0.4)) ? Gc : mixc(R, R2, vnoise(p.x * 10, p.y * 10, p.z * 10)), disp: (p) => (p.y > 0.3 && Math.hypot(p.x, p.z) < 0.14) ? -0.04 : 0 });
  },
  pepper() {
    const R = C(0xd2261b), R2 = C(0xef4a2b), Gc = C(0x3f7a2a);
    return finish(sph(14, 10, 0, 1, 1.05, 1), { color: (p) => (p.y > 0.46) ? Gc : mixc(R, R2, vnoise(p.x * 8, p.y * 8, p.z * 8)),
      disp: (p, n) => { const a = Math.atan2(p.z, p.x), lobe = 0.07 * Math.cos(a * 3) * (1 - Math.abs(p.y) * 1.2); return lobe - (p.y < -0.38 ? 0.05 : 0) - (p.y > 0.4 ? 0.035 : 0); } });
  },
  beet() { // малая свёкла (низкополигональная) с хвостиком
    const prof = [[0, -0.5], [0.04, -0.46], [0.2, -0.3], [0.34, -0.1], [0.36, 0.08], [0.28, 0.28], [0.12, 0.4], [0.04, 0.45]].map(([x, y]) => new THREE.Vector2(x, y));
    const body = new THREE.LatheGeometry(prof, 10); body.deleteAttribute("uv");
    const tail = new THREE.CylinderGeometry(0.012, 0.02, 0.22, 5).translate(0, -0.58, 0); tail.deleteAttribute("uv");
    const st = new THREE.CylinderGeometry(0.03, 0.04, 0.2, 5).translate(0, 0.52, 0); st.deleteAttribute("uv");
    const colorBody = (p) => mixc(C(0x4a0c24), C(0x8a1f4d), 0.2 + 0.7 * vnoise(p.x * 12, p.y * 22, p.z * 12)); const b = finish(body, { keepScale: true, color: colorBody });
    const t = finish(tail, { keepScale: true, color: () => C(0xb5527a) }), s2 = finish(st, { keepScale: true, color: (p) => mixc(C(0xb83a6e), C(0x4f8a3a), clamp((p.y - 0.42) / 0.2, 0, 1)) });
    const m = mergeGeometries([b, t, s2]); m.computeBoundingBox(); const sz = new THREE.Vector3(); m.boundingBox.getSize(sz); const k = 1 / Math.max(sz.x, sz.y, sz.z); m.scale(k, k, k); m.computeBoundingSphere(); return m;
  },
  carrot() { // целая морковь: конус вдоль x, ребристая, с зелёным хвостиком
    const pts = Array.from({ length: 9 }, (_, i) => new THREE.Vector3(i / 8 - 0.5, 0, 0));
    const body = sweep(pts, (t) => { const k = 0.1 * Math.pow(1 - t, 0.9) + 0.008; return [k, k]; }, 7);
    return finish(body, { color: (p) => mixc(C(0xe8761a), C(0xf59b3a), 0.6 * vnoise(p.x * 30, p.y * 60, p.z * 60) + 0.2 + (p.x < -0.45 ? 0 : 0)), disp: (p) => 0.003 * (vnoise(p.x * 20, p.y * 80, p.z * 80) - 0.5) });
  },
  oat() {
    const pts = []; for (let i = 0; i <= 8; i++) { const a = i / 8 * Math.PI; pts.push(new THREE.Vector2(Math.max(1e-4, Math.sin(a) * 0.2 * (1 - 0.3 * Math.cos(a))), -Math.cos(a) * 0.5)); }
    return finish(new THREE.LatheGeometry(pts, 6), { color: (p) => mixc(C(0xd9c37f), C(0xeedca0), vnoise(p.x * 40, p.y * 40, p.z * 40)) });
  },
  avocado() { // половинка: тёмная кожура, жёлто-зелёная мякоть, коричневая косточка
    const prof = [[0, -0.5], [0.12, -0.47], [0.27, -0.36], [0.36, -0.2], [0.34, -0.04], [0.26, 0.12], [0.17, 0.3], [0.09, 0.43], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y));
    const g = new THREE.LatheGeometry(prof, 18).rotateX(Math.PI / 2); const pos = g.attributes.position; // ось теперь вдоль z -> повернём: хотим ось y, срез по z
    g.rotateX(-Math.PI / 2); const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { if (q.getZ(i) > 0) q.setZ(i, 0); else q.setZ(i, q.getZ(i) * 0.8); }
    const body = finish(g, { keepScale: true, color: (p, n) => { if (p.z > -0.015) { const r = Math.hypot(p.x, p.y + 0.12) ; return r < 0.2 ? C(0xcfd97a) : mixc(C(0xe4e98c), C(0xb5cf5c), clamp(r * 2.5 - 0.3, 0, 1)); } return mixc(C(0x1f2e14), C(0x2f4a1d), vnoise(p.x * 30, p.y * 30, p.z * 30)); } });
    const pit = finish(new THREE.SphereGeometry(0.15, 12, 8), { keepScale: true, color: () => mixc(C(0x6a3f1e), C(0x8a5a2e), 0.4), disp: () => 0 }); pit.translate(0, -0.12, -0.0);
    const m = mergeGeometries([body, pit]); m.computeBoundingBox(); const s = new THREE.Vector3(); m.boundingBox.getSize(s); const k = 1 / Math.max(s.x, s.y, s.z); m.scale(k, k, k); m.computeBoundingSphere(); return m;
  },
  ginger() {
    const parts = []; const rnd = (i) => hash(i, 3.3, 9.1);
    const mk = (a, b, r0, seed) => { const pts = Array.from({ length: 6 }, (_, i) => new THREE.Vector3().lerpVectors(a, b, i / 5)); const g = sweep(pts, (t) => { const r = r0 * (0.8 + 0.35 * Math.sin(t * 9 + seed) * Math.sin(t * 4 + seed * 2)) * (1 - 0.35 * t); return [r, r * 0.8]; }, 6); return g; };
    parts.push(mk(new THREE.Vector3(-0.5, 0, 0), new THREE.Vector3(0.3, 0.03, 0), 0.13, 1));
    parts.push(mk(new THREE.Vector3(-0.15, 0.02, 0), new THREE.Vector3(0.0, 0.42, 0.05), 0.09, 2));
    parts.push(mk(new THREE.Vector3(0.1, 0.0, 0), new THREE.Vector3(0.45, -0.3, 0.05), 0.085, 3));
    parts.push(mk(new THREE.Vector3(-0.3, 0, 0), new THREE.Vector3(-0.45, 0.3, -0.04), 0.07, 4));
    const g = mergeGeometries(parts.map(p => { p.deleteAttribute("uv"); return p; }));
    return finish(g, { color: (p) => mixc(C(0xb89457), C(0xd7b87a), vnoise(p.x * 14, p.y * 14, p.z * 14)), disp: (p) => 0.01 * (vnoise(p.x * 40, p.y * 40, p.z * 40) - 0.5) });
  },
};

// ---- готовые из заставки (splash/fruits.js): перенормируем в «реальные метры», как они там и построены ----
const FR = Object.fromEntries(FRUITS.map(f => [f.id, f]));
export const SPLASH_MAKE = (id) => FR[id];
export function makeAnchor(id) { const f = FR[id]; const b = f.make(); return b; } // {geo, mat|multi}
