// Eklektik Body — заставка: органы в виде фруктов и овощей. Вся геометрия процедурная (three.js),
// без сторонних моделей и текстур. Координаты — мировые, в метрах, как у моделей атласа (рост ~1.75 м,
// лицо смотрит в +Z, левая сторона тела — +X). Центры органов сняты с models/organs-male.glb.
import * as THREE from "three";
import { mergeGeometries, mergeVertices } from "../vendor/three/utils/BufferGeometryUtils.js";

// ---------- шум ----------
function hash(x, y, z) { const h = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return h - Math.floor(h); }
const sm = t => t * t * (3 - 2 * t);
function vnoise(x, y, z) {
  const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z), xf = sm(x - xi), yf = sm(y - yi), zf = sm(z - zi);
  const l = (a, b, t) => a + (b - a) * t;
  const c = (i, j, k) => hash(xi + i, yi + j, zi + k);
  return l(l(l(c(0, 0, 0), c(1, 0, 0), xf), l(c(0, 1, 0), c(1, 1, 0), xf), yf), l(l(c(0, 0, 1), c(1, 0, 1), xf), l(c(0, 1, 1), c(1, 1, 1), xf), yf), zf);
}
const fbm = (x, y, z) => vnoise(x, y, z) * 0.5 + vnoise(x * 2.03, y * 2.03, z * 2.03) * 0.3 + vnoise(x * 4.1, y * 4.1, z * 4.1) * 0.2;
function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 16807) % 2147483647) / 2147483647); }

const C = (hex) => new THREE.Color(hex);
const tmpC = new THREE.Color();
// Сварить вершины, сместить по нормали fn(p,n)->смещение, пересчитать нормали, раскрасить col(p,n)->Color
function shape(geo, { disp, color, scale } = {}) {
  geo = geo.index ? geo : geo; geo.deleteAttribute("uv"); geo.deleteAttribute("normal");
  geo = mergeVertices(geo, 1e-5); geo.computeVertexNormals();
  const pos = geo.attributes.position, nor = geo.attributes.normal, p = new THREE.Vector3(), n = new THREE.Vector3();
  if (disp) { for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); n.fromBufferAttribute(nor, i); const d = disp(p, n); pos.setXYZ(i, p.x + n.x * d, p.y + n.y * d, p.z + n.z * d); } geo.computeVertexNormals(); }
  if (scale) { geo.scale(...scale); geo.computeVertexNormals(); }
  const col = new Float32Array(pos.count * 3);
  for (let i = 0; i < pos.count; i++) { p.fromBufferAttribute(pos, i); n.fromBufferAttribute(geo.attributes.normal, i); const c = color(p, n); col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  geo.setAttribute("color", new THREE.BufferAttribute(col, 3));
  return geo;
}
const flat = (geo, hex) => shape(geo, { color: () => C(hex) });
const lathe = (pts, seg = 36) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg);
const mix = (a, b, t) => tmpC.copy(a).lerp(b, THREE.MathUtils.clamp(t, 0, 1)).clone();

// ---------- фрукты ----------
function walnut() { // мозг: две половинки ядра грецкого ореха с извилинами
  const parts = [], A = C(0xb88550), B = C(0x5a3518), K = C(0xd2a56c);
  for (const s of [-1, 1]) {
    let g = new THREE.SphereGeometry(1, 72, 54);
    g = shape(g, {
      disp: (p) => { const q = fbm(p.x * 2.6 + s * 3, p.y * 3.1, p.z * 2.4), r = Math.abs(q - 0.5) * 2; return -0.16 * (1 - THREE.MathUtils.smoothstep(r, 0, 0.22)) + 0.03 * vnoise(p.x * 9, p.y * 9, p.z * 9); },
      color: (p) => { const q = fbm(p.x * 2.6 + s * 3, p.y * 3.1, p.z * 2.4), r = Math.abs(q - 0.5) * 2; return mix(B, mix(A, K, vnoise(p.x * 7, p.y * 7, p.z * 7)), THREE.MathUtils.smoothstep(r, 0.05, 0.3)); },
    });
    const pos = g.attributes.position; // внутренняя (медиальная) сторона приплюснута
    for (let i = 0; i < pos.count; i++) { let x = pos.getX(i); if (x * s < 0) x *= 0.3; pos.setXYZ(i, x * 0.034 + s * 0.036, pos.getY(i) * 0.06, pos.getZ(i) * 0.08); }
    g.computeVertexNormals(); parts.push(g);
  }
  return { geo: mergeGeometries(parts), mat: { roughness: 0.62, clearcoat: 0.15, sheen: 0.5, sheenColor: 0xffe2b0 } };
}
let carrotTex = null;
function carrotSlice() { // глаз: кружок моркови (рисунок как радужка)
  if (!carrotTex) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 128; const x = cv.getContext("2d");
    const g = x.createRadialGradient(64, 64, 4, 64, 64, 64);
    g.addColorStop(0, "#ffb24a"); g.addColorStop(0.42, "#ffa13a"); g.addColorStop(0.5, "#ffd08a"); g.addColorStop(0.56, "#f57a14"); g.addColorStop(0.95, "#e8650c"); g.addColorStop(1, "#c2500a");
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    x.strokeStyle = "rgba(255,230,170,.35)"; x.lineWidth = 1.2;
    for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; x.beginPath(); x.moveTo(64 + Math.cos(a) * 8, 64 + Math.sin(a) * 8); x.lineTo(64 + Math.cos(a) * 30, 64 + Math.sin(a) * 30); x.stroke(); }
    carrotTex = new THREE.CanvasTexture(cv); carrotTex.colorSpace = THREE.SRGBColorSpace;
  }
  const g = new THREE.CylinderGeometry(1, 1, 0.3, 40); g.rotateX(Math.PI / 2); g.scale(0.017, 0.017, 0.017);
  return { geo: g, multi: [{ color: 0xe8650c, roughness: 0.45 }, { map: carrotTex, roughness: 0.35, clearcoat: 0.6, emissive: 0xff8a2a, emissiveMap: carrotTex, emissiveIntensity: 0.55 }, { map: carrotTex, roughness: 0.35 }] };
}
function broccoli(s) { // лёгкое: соцветие брокколи «вверх ногами», стебель — бронх
  const R = rng(s > 0 ? 11 : 23), parts = [], G1 = C(0x123d17), G2 = C(0x3f7a2c), ST = C(0xb5d38a);
  const pts = [];
  let tries = 0;
  while (pts.length < 90 && tries++ < 20000) {
    const u = R() * 2 - 1, th = R() * Math.PI * 2, rr = Math.sqrt(1 - u * u), k = 0.82 + R() * 0.22;
    const p = new THREE.Vector3(rr * Math.cos(th) * 0.056 * k, u * 0.118 * k, rr * Math.sin(th) * 0.075 * k);
    if (p.y > 0.06 && p.x * s < 0.01) continue; // место входа стебля (сверху, у середины)
    if (pts.some(q => q.distanceTo(p) < 0.017)) continue;
    pts.push(p);
  }
  for (let i = 0; i < 8; i++) pts.push(new THREE.Vector3((R() - 0.5) * 0.05, (R() - 0.6) * 0.14, (R() - 0.5) * 0.06));
  for (const p of pts) {
    const r = 0.014 + R() * 0.006, sd = R() * 100;
    let g = new THREE.IcosahedronGeometry(1, 2);
    const bud = q => Math.pow(Math.abs(Math.sin(q.x * 13 + sd) * Math.sin(q.y * 13 + sd * 0.7) * Math.sin(q.z * 13)), 0.5);
    g = shape(g, { disp: (q) => 0.2 * (vnoise(q.x * 5 + sd, q.y * 5, q.z * 5) - 0.5) + 0.16 * bud(q),
      color: (q) => mix(mix(G1, G2, vnoise(q.x * 5 + sd, q.y * 5, q.z * 5) * 1.2), C(0x6f9f45), bud(q) * 0.55 - 0.1) });
    g.scale(r, r, r); g.translate(p.x, p.y, p.z); parts.push(g);
  }
  const hub = new THREE.Vector3(-s * 0.006, 0.08, 0), top = new THREE.Vector3(-s * 0.02, 0.15, 0);
  const cyl = (a, b, r0, r1) => { const d = b.clone().sub(a), L = d.length(); const g = new THREE.CylinderGeometry(r1, r0, L, 10, 1, true);
    g.translate(0, L / 2, 0); g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())); g.translate(a.x, a.y, a.z); return flat(g, 0xa8c978); };
  parts.push(cyl(hub, top, 0.014, 0.011));
  for (let i = 0; i < 9; i++) { const p = pts[Math.floor(R() * 60)].clone().multiplyScalar(0.7); parts.push(cyl(p, hub, 0.004, 0.008)); }
  const cap = shape(new THREE.SphereGeometry(0.011, 12, 8), { color: () => ST }); cap.translate(top.x, top.y, top.z); parts.push(cap);
  return { geo: mergeGeometries(parts), mat: { roughness: 0.85, sheen: 0.5, sheenColor: 0x7fae5a } };
}
function pomegranate() { // сердце: гранат с короной
  const A = C(0x8c0f26), B = C(0xc8323c), Y = C(0xd98b4c), parts = [];
  let g = new THREE.SphereGeometry(1, 56, 40);
  g = shape(g, { disp: (p) => { const ph = Math.atan2(p.z, p.x), st = Math.sqrt(1 - p.y * p.y); return 0.04 * Math.cos(6 * ph) * st + 0.025 * (vnoise(p.x * 4, p.y * 4, p.z * 4) - 0.5); },
    color: (p) => { const n = fbm(p.x * 2.2 + 5, p.y * 2.2, p.z * 2.2); return mix(mix(A, B, n * 1.4 - 0.2), Y, (n - 0.62) * 3 + (p.y - 0.6) * 0.6); } });
  g.scale(0.05, 0.046, 0.05); parts.push(g);
  const neck = flat(new THREE.CylinderGeometry(0.014, 0.012, 0.016, 18), 0x7a1323); neck.translate(0, 0.05, 0); parts.push(neck);
  for (let i = 0; i < 6; i++) {
    const c = flat(new THREE.ConeGeometry(0.0055, 0.022, 6), 0x6e1020); c.translate(0, 0.011, 0); c.rotateZ(0.55); c.rotateY(i / 6 * Math.PI * 2);
    c.translate(Math.cos(-i / 6 * Math.PI * 2) * 0.011, 0.056, Math.sin(-i / 6 * Math.PI * 2) * 0.011); parts.push(c);
  }
  return { geo: mergeGeometries(parts), mat: { roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 } };
}
function beet() { // печень: свёкла с хвостиком
  const A = C(0x430a20), B = C(0x7d1a45), parts = [];
  let g = lathe([[0, -0.115], [0.003, -0.095], [0.012, -0.065], [0.03, -0.038], [0.048, -0.012], [0.053, 0.012], [0.046, 0.034], [0.028, 0.05], [0.01, 0.056], [0, 0.057]], 40);
  g = shape(g, { disp: (p) => 0.003 * (vnoise(p.x * 60, p.y * 60, p.z * 60) - 0.5), color: (p) => mix(A, B, fbm(p.x * 30, p.y * 70, p.z * 30) * 1.5 - 0.3) });
  parts.push(g);
  for (let i = 0; i < 3; i++) { const c = shape(new THREE.CylinderGeometry(0.004, 0.005, 0.028, 8), { color: (p) => mix(C(0xc23a78), C(0x5b8a3c), (p.y + 0.014) / 0.028) });
    c.translate(0, 0.014, 0); c.rotateZ((i - 1) * 0.35); c.translate((i - 1) * 0.006, 0.052, 0); parts.push(c); }
  return { geo: mergeGeometries(parts), mat: { roughness: 0.45, clearcoat: 0.35 } };
}
function pear() { // желудок: груша
  const A = C(0xb9c040), B = C(0xd8d26a), R = C(0xc9683a), D = C(0x6f6a2a), parts = [];
  let g = lathe([[0, -0.06], [0.02, -0.058], [0.035, -0.047], [0.042, -0.028], [0.04, -0.008], [0.03, 0.012], [0.021, 0.028], [0.017, 0.042], [0.012, 0.054], [0.004, 0.06], [0, 0.06]], 40);
  g = shape(g, { disp: (p) => 0.0015 * (vnoise(p.x * 80, p.y * 80, p.z * 80) - 0.5),
    color: (p) => { let c = mix(A, B, vnoise(p.x * 30, p.y * 30, p.z * 30)); c = mix(c, R, (p.x / 0.04) * 0.8 - 0.1); return vnoise(p.x * 400, p.y * 400, p.z * 400) > 0.86 ? mix(c, D, 0.6) : c; } });
  parts.push(g);
  const st = flat(new THREE.CylinderGeometry(0.0022, 0.003, 0.022, 6), 0x5a3a1c); st.rotateZ(-0.3); st.translate(0.003, 0.068, 0); parts.push(st);
  return { geo: mergeGeometries(parts), mat: { roughness: 0.4, clearcoat: 0.45 } };
}
function sweetPotato() { // поджелудочная: батат
  const A = C(0x9a4a2a), B = C(0x6a2f1a);
  let g = lathe([[0, -0.08], [0.006, -0.07], [0.016, -0.05], [0.023, -0.02], [0.025, 0.008], [0.022, 0.034], [0.014, 0.058], [0.005, 0.074], [0, 0.08]], 32);
  g = shape(g, { disp: (p) => 0.004 * (fbm(p.x * 40, p.y * 25, p.z * 40) - 0.5), color: (p) => mix(A, B, fbm(p.x * 45 + 3, p.y * 30, p.z * 45) * 1.6 - 0.5) });
  return { geo: g, mat: { roughness: 0.7 } };
}
function kidneyBean(s) { // почка: фасоль
  const A = C(0x6a0d1c), B = C(0x9b2a36);
  let g = new THREE.SphereGeometry(1, 40, 28);
  g = shape(g, { color: (p) => mix(A, B, fbm(p.x * 3 + s * 9, p.y * 3, p.z * 3) * 1.6 - 0.5) });
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    let x = pos.getX(i) * 0.021, y = pos.getY(i) * 0.036, z = pos.getZ(i) * 0.016;
    x += -s * 0.013 * (y / 0.036) ** 2; // изгиб: концы к середине тела
    if (pos.getX(i) * s < 0) x += s * 0.007 * Math.exp(-((y / 0.012) ** 2)) * (-pos.getX(i) * s); // ворота почки
    pos.setXYZ(i, x, y, z);
  }
  g.computeVertexNormals();
  return { geo: g, mat: { roughness: 0.22, clearcoat: 0.9, clearcoatRoughness: 0.15 } };
}
function grapes() { // кишечник: гроздь зелёного винограда
  const R = rng(7), parts = [], A = C(0xb7d64a), B = C(0xe6ec8a), pts = [];
  let tries = 0;
  while (pts.length < 30 && tries++ < 5000) {
    const p = new THREE.Vector3((R() * 2 - 1) * 0.085, (R() * 2 - 1) * 0.088, (R() * 2 - 1) * 0.045);
    if ((p.x / 0.085) ** 2 + (p.y / 0.088) ** 2 + (p.z / 0.045) ** 2 > 1) continue;
    if (pts.some(q => q.distanceTo(p) < 0.036)) continue; pts.push(p);
  }
  for (const p of pts) {
    const r = 0.0185 + R() * 0.004, sd = R() * 50;
    let g = new THREE.SphereGeometry(1, 20, 14);
    g = shape(g, { color: (q) => mix(A, B, vnoise(q.x * 2 + sd, q.y * 2, q.z * 2) * 0.9 + q.y * 0.25) });
    g.scale(r, r * 1.1, r); g.translate(p.x, p.y, p.z); parts.push(g);
  }
  const tw = flat(new THREE.CylinderGeometry(0.003, 0.004, 0.05, 6), 0x6b5430); tw.translate(0, 0.1, 0.01); parts.push(tw);
  return { geo: mergeGeometries(parts), mat: { roughness: 0.18, clearcoat: 0.7, clearcoatRoughness: 0.1, sheen: 0.4, sheenColor: 0xeaffb0 }, count: pts.length };
}
function lemon() { // мочевой пузырь: лимон
  const A = C(0xf1cc25), B = C(0xffe26a);
  let g = lathe([[0, -0.042], [0.004, -0.038], [0.012, -0.031], [0.022, -0.02], [0.027, -0.005], [0.027, 0.008], [0.022, 0.022], [0.012, 0.033], [0.004, 0.039], [0, 0.043]], 36);
  g = shape(g, { disp: (p) => 0.0012 * (vnoise(p.x * 300, p.y * 300, p.z * 300) - 0.5), color: (p) => mix(A, B, vnoise(p.x * 40, p.y * 40, p.z * 40)) });
  return { geo: g, mat: { roughness: 0.38, clearcoat: 0.5 } };
}

// id, построитель, позиция, поворот (x,y,z), масштаб, цвет точки в подписи
export const FRUITS = [
  { id: "walnut", organ: "brain", make: walnut, pos: [0, 1.632, -0.016], rot: [0, 0, 0], scale: 1.22, color: "#c99d62" },
  { id: "carrotL", organ: "eyes", make: carrotSlice, pos: [0.033, 1.584, 0.074], rot: [0, 0.12, 0], scale: 1.45, glow: true, color: "#f57a14" },
  { id: "carrotR", organ: "eyes", make: carrotSlice, pos: [-0.033, 1.584, 0.074], rot: [0, -0.12, 0], scale: 1.45, glow: true, color: "#f57a14" },
  { id: "broccoliL", organ: "lungs", make: () => broccoli(1), pos: [0.07, 1.305, -0.004], rot: [0, 0, 0], color: "#3f7d2e" },
  { id: "broccoliR", organ: "lungs", make: () => broccoli(-1), pos: [-0.07, 1.305, -0.004], rot: [0, 0, 0], color: "#3f7d2e" },
  { id: "pomegranate", organ: "heart", make: pomegranate, pos: [0.02, 1.28, 0.068], rot: [0.15, 0, 0.38], color: "#b0202f" },
  { id: "beet", organ: "liver", make: beet, pos: [-0.05, 1.168, 0.04], rot: [0.1, 0, 1.25], scale: 1.12, color: "#6a1236" },
  { id: "pear", organ: "stomach", make: pear, pos: [0.075, 1.165, 0.05], rot: [0.1, 0, 0.5], color: "#b9c040" },
  { id: "sweetPotato", organ: "pancreas", make: sweetPotato, pos: [0.012, 1.11, 0.008], rot: [0, 0, 1.42], color: "#9a4a2a" },
  { id: "beanL", organ: "kidneys", make: () => kidneyBean(1), pos: [0.06, 1.085, -0.022], rot: [0, 0, -0.12], color: "#7a1420" },
  { id: "beanR", organ: "kidneys", make: () => kidneyBean(-1), pos: [-0.06, 1.085, -0.022], rot: [0, 0, 0.12], color: "#7a1420" },
  { id: "grapes", organ: "intestines", make: grapes, pos: [0, 0.975, 0.03], rot: [0, 0, 0], color: "#8dbd34" },
  { id: "lemon", organ: "bladder", make: lemon, pos: [0, 0.862, 0.035], rot: [0, 0, Math.PI / 2], color: "#f1cc25" },
];

let _glowTex = null;
function glowTex() {
  if (_glowTex) return _glowTex;
  const cv = document.createElement("canvas"); cv.width = cv.height = 64; const x = cv.getContext("2d");
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,220,150,1)"); g.addColorStop(0.25, "rgba(255,160,60,.55)"); g.addColorStop(0.6, "rgba(255,120,30,.15)"); g.addColorStop(1, "rgba(255,100,20,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  _glowTex = new THREE.CanvasTexture(cv); _glowTex.colorSpace = THREE.SRGBColorSpace; return _glowTex;
}
export function buildFruits() {
  const group = new THREE.Group(); group.name = "fruits";
  const items = [];
  for (const f of FRUITS) {
    const b = f.make();
    const base = { vertexColors: !b.multi, roughness: 0.5, metalness: 0, envMapIntensity: 1.1 };
    const mat = b.multi ? b.multi.map(m => new THREE.MeshPhysicalMaterial({ ...base, ...m, vertexColors: false })) : new THREE.MeshPhysicalMaterial({ ...base, ...b.mat });
    const m = new THREE.Mesh(b.geo, mat);
    m.position.fromArray(f.pos); m.rotation.set(...f.rot); const sc = f.scale || 1; m.scale.setScalar(sc);
    m.name = f.id; group.add(m);
    let glow = null;
    if (f.glow) { // свечение глаз: мягкий аддитивный ореол перед «радужкой», пульсирует в кадре
      glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: 0xffa040, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.7 }));
      glow.scale.setScalar(0.062); glow.position.z = 0.006; glow.renderOrder = 5; m.add(glow);
    }
    b.geo.computeBoundingSphere();
    items.push({ ...f, mesh: m, base: sc, gr: b.geo.boundingSphere.radius, gc: b.geo.boundingSphere.center.clone(),
      x: 0, v: 0, spin: 0, spinV: 0, kicks: [], glowSprite: glow });
  }
  return { group, items };
}
