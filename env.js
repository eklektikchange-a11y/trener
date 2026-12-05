// Окружение сцены: процедурный спортзал (без внешних текстур — весь «вес» ~10 КБ кода).
// Устроено как набор «локаций»: ENV.gym сейчас, ENV.home / ENV.outdoor — задел под подвкладки Зал/Дома/Улица.
import * as THREE from "three";

function canvasTex(w, h, draw, repeat) {
  const c = document.createElement("canvas"); c.width = w; c.height = h; draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); }
  return t;
}
function rnd(seed) { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; }

// резиновая плитка 1×1 м с крошкой и швами
function rubberTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#1b1e24"; g.fillRect(0, 0, w, h);
    const r = rnd(7);
    for (let i = 0; i < 9000; i++) { const v = 20 + r() * 40 | 0; g.fillStyle = r() < 0.06 ? `rgb(${v + 40},${v + 44},${v + 52})` : `rgb(${v},${v + 2},${v + 6})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2); }
    g.strokeStyle = "rgba(0,0,0,.75)"; g.lineWidth = 3;
    for (let k = 0; k <= 2; k++) { g.beginPath(); g.moveTo(k * w / 2, 0); g.lineTo(k * w / 2, h); g.stroke(); g.beginPath(); g.moveTo(0, k * h / 2); g.lineTo(w, k * h / 2); g.stroke(); }
  }, [5, 5]);
}
function wallTex() {
  return canvasTex(512, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#1a2232"); gr.addColorStop(0.62, "#232c3d"); gr.addColorStop(0.64, "#0f1420"); gr.addColorStop(1, "#141a26");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
    const r = rnd(3); for (let i = 0; i < 2500; i++) { g.fillStyle = `rgba(255,255,255,${r() * 0.025})`; g.fillRect(r() * w, r() * h * 0.62, 2, 2); }
    g.fillStyle = "rgba(143,220,255,.35)"; g.fillRect(0, h * 0.62, w, 2); // светящаяся полоса-отбойник
  }, [3, 1]);
}
// мягкая «контактная» тень под моделью
export function contactShadow(size = 1.5) {
  const t = canvasTex(256, 256, (g) => {
    const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    gr.addColorStop(0, "rgba(0,0,0,.72)"); gr.addColorStop(0.35, "rgba(0,0,0,.45)"); gr.addColorStop(1, "rgba(0,0,0,0)");
    g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  });
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size * 0.75, size), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004; m.renderOrder = -1; return m;
}

function makeGym() {
  const g = new THREE.Group(); g.name = "env-gym";
  const R = 4.6, H = 3.4;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ map: rubberTex(), roughness: 0.92, metalness: 0 }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const wm = new THREE.MeshStandardMaterial({ map: wallTex(), roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), wm);
    const a = i * Math.PI / 2; w.position.set(Math.sin(a) * -R, H / 2, Math.cos(a) * -R); w.rotation.y = a; g.add(w);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  // световые полосы на потолке
  const lm = new THREE.MeshBasicMaterial({ color: 0xcfe8ff });
  for (const x of [-1.6, 0, 1.6]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 5.5), lm); l.position.set(x, H - 0.02, 0); g.add(l); }
  // зеркальная стена за моделью
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(5.2, 2.1), new THREE.MeshStandardMaterial({ color: 0x6f86a8, metalness: 1, roughness: 0.12, envMapIntensity: 1.4 }));
  mir.position.set(0, 1.3, -R + 0.02); g.add(mir);
  const frame = new THREE.Mesh(new THREE.BoxGeometry(5.3, 0.04, 0.04), new THREE.MeshStandardMaterial({ color: 0x9aa6b8, metalness: 0.8, roughness: 0.3 }));
  for (const y of [0.25, 2.35]) { const f = frame.clone(); f.position.set(0, y, -R + 0.04); g.add(f); }

  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.7, roughness: 0.4 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x1f5a78, roughness: 0.5 });
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  const cyl = (r, l, m, x, y, z, rx = 0, rz = 0, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); g.add(c); return c; };

  // силовая рама слева сзади со штангой
  { const X = -1.95, Z = -3.7;
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.55, 0.55]) box(0.07, 2.3, 0.07, steel, X + dx, 1.15, Z + dz);
    for (const dz of [-0.55, 0.55]) box(1.27, 0.07, 0.07, steel, X, 2.28, Z + dz);
    for (const dx of [-0.6, 0.6]) box(0.07, 0.07, 1.17, steel, X + dx, 2.28, Z);
    cyl(0.014, 2.2, steel, X, 1.35, Z + 0.55, 0, Math.PI / 2);
    for (const s of [-1, 1]) { cyl(0.225, 0.05, black, X + s * 0.85, 1.35, Z + 0.55, 0, Math.PI / 2, 28); cyl(0.17, 0.04, black, X + s * 0.79, 1.35, Z + 0.55, 0, Math.PI / 2, 24); }
  }
  // стойка с гантелями справа
  { const X = 2.0, Z = -4.0;
    box(2.0, 0.05, 0.5, steel, X, 0.45, Z); box(2.0, 0.05, 0.5, steel, X, 0.85, Z + 0.05);
    for (const dx of [-0.95, 0.95]) box(0.05, 0.9, 0.5, steel, X + dx, 0.45, Z);
    for (let i = 0; i < 6; i++) for (const [y, z, r] of [[0.53, Z - 0.05, 0.06 + i * 0.006], [0.93, Z + 0.02, 0.05 + i * 0.005]]) {
      const x = X - 0.8 + i * 0.32; cyl(0.016, 0.26, steel, x, y, z, Math.PI / 2);
      for (const s of [-1, 1]) cyl(r, 0.06, black, x, y, z + s * 0.11, Math.PI / 2, 0, 16);
    }
  }
  // скамья
  { const X = 2.3, Z = -1.6; box(0.32, 0.06, 1.25, black, X, 0.45, Z); box(0.06, 0.42, 0.06, steel, X, 0.21, Z - 0.5); box(0.06, 0.42, 0.06, steel, X, 0.21, Z + 0.5); box(0.4, 0.04, 0.06, steel, X, 0.02, Z - 0.5); box(0.4, 0.04, 0.06, steel, X, 0.02, Z + 0.5); }
  // гири
  for (const [x, z, r] of [[-2.3, -1.2, 0.11], [-2.3, -1.6, 0.13], [-2.3, -2.05, 0.15]]) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), black); b.position.set(x, r * 0.9, z); g.add(b);
    const hnd = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.12, 8, 18, Math.PI), black); hnd.position.set(x, r * 1.75, z); hnd.rotation.y = Math.PI / 2; g.add(hnd);
  }
  // лого-полоса на правой стене
  box(0.02, 0.05, 3.5, accent, R - 0.03, 1.55, -1.0);
  g.userData.fog = new THREE.Fog(0x070b14, 6.5, 15);
  return g;
}

export const ENV = { gym: makeGym, home: makeGym, outdoor: makeGym }; // home/outdoor — пока тот же зал
export function makeEnv(kind = "gym") {
  const g = (ENV[kind] || makeGym)();
  g.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.raycast = () => {}; } });
  return g;
}
