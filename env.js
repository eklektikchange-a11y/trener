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
  const R = 7.5, H = 4.0;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ map: rubberTex(), roughness: 0.92, metalness: 0 }));
  floor.material.map.repeat.set(2 * R / 2, 2 * R / 2); floor.rotation.x = -Math.PI / 2; g.add(floor);
  const wt = wallTex(); wt.repeat.set(5, 1);
  const wm = new THREE.MeshStandardMaterial({ map: wt, roughness: 0.95 });
  for (let i = 0; i < 4; i++) {
    const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), wm);
    const a = i * Math.PI / 2; w.position.set(Math.sin(a) * -R, H / 2, Math.cos(a) * -R); w.rotation.y = a; g.add(w);
  }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ color: 0x0b0f18, roughness: 1 }));
  ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const lm = new THREE.MeshBasicMaterial({ color: 0xcfe8ff });
  for (let x = -6; x <= 6; x += 2) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.03, 2 * R - 1.5), lm); l.position.set(x, H - 0.02, 0); g.add(l); }
  const mirM = new THREE.MeshStandardMaterial({ color: 0x6f86a8, metalness: 1, roughness: 0.12, envMapIntensity: 1.4 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x9aa6b8, metalness: 0.8, roughness: 0.3 });
  const mir = new THREE.Mesh(new THREE.PlaneGeometry(10, 2.2), mirM); mir.position.set(0, 1.35, -R + 0.02); g.add(mir);
  for (const y of [0.24, 2.46]) { const f = new THREE.Mesh(new THREE.BoxGeometry(10.1, 0.04, 0.04), frameM); f.position.set(0, y, -R + 0.04); g.add(f); }

  const steel = new THREE.MeshStandardMaterial({ color: 0x2a2f38, metalness: 0.7, roughness: 0.4 });
  const black = new THREE.MeshStandardMaterial({ color: 0x0e0f12, roughness: 0.7 });
  const accent = new THREE.MeshStandardMaterial({ color: 0x8fdcff, emissive: 0x1f5a78, roughness: 0.5 });
  const pad = new THREE.MeshStandardMaterial({ color: 0x1b2230, roughness: 0.8 });
  let T = g;
  const box = (w, h, d, m, x, y, z) => { const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); o.position.set(x, y, z); T.add(o); return o; };
  const cyl = (r, l, m, x, y, z, rx = 0, rz = 0, seg = 20) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, seg), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); T.add(c); return c; };
  const place = (x, z, ry, build) => { const sub = new THREE.Group(); T = sub; build(); T = g; sub.position.set(x, 0, z); sub.rotation.y = ry; g.add(sub); };
  const rack = () => {
    for (const dx of [-0.6, 0.6]) for (const dz of [-0.55, 0.55]) box(0.07, 2.3, 0.07, steel, dx, 1.15, dz);
    for (const dz of [-0.55, 0.55]) box(1.27, 0.07, 0.07, steel, 0, 2.28, dz);
    for (const dx of [-0.6, 0.6]) box(0.07, 0.07, 1.17, steel, dx, 2.28, 0);
    cyl(0.014, 2.2, steel, 0, 1.35, 0.55, 0, Math.PI / 2);
    for (const sg of [-1, 1]) { cyl(0.225, 0.05, black, sg * 0.85, 1.35, 0.55, 0, Math.PI / 2, 28); cyl(0.17, 0.04, black, sg * 0.79, 1.35, 0.55, 0, Math.PI / 2, 24); }
  };
  const drack = () => {
    box(2.0, 0.05, 0.5, steel, 0, 0.45, 0); box(2.0, 0.05, 0.5, steel, 0, 0.85, 0.05);
    for (const dx of [-0.95, 0.95]) box(0.05, 0.9, 0.5, steel, dx, 0.45, 0);
    for (let i = 0; i < 6; i++) for (const [y, z, r] of [[0.53, -0.05, 0.06 + i * 0.006], [0.93, 0.02, 0.05 + i * 0.005]]) {
      const x = -0.8 + i * 0.32; cyl(0.016, 0.26, steel, x, y, z, Math.PI / 2);
      for (const sg of [-1, 1]) cyl(r, 0.06, black, x, y, z + sg * 0.11, Math.PI / 2, 0, 16);
    }
  };
  const bench = () => { box(0.32, 0.06, 1.25, pad, 0, 0.45, 0); for (const dz of [-0.5, 0.5]) { box(0.06, 0.42, 0.06, steel, 0, 0.21, dz); box(0.4, 0.04, 0.06, steel, 0, 0.02, dz); } };
  const tread = () => { box(0.8, 0.18, 1.8, black, 0, 0.09, 0); box(0.62, 0.02, 1.5, pad, 0, 0.19, 0.05); for (const dx of [-0.36, 0.36]) box(0.05, 1.1, 0.05, steel, dx, 0.6, -0.8); box(0.8, 0.3, 0.12, black, 0, 1.2, -0.8); };
  const kb = (x, z, r) => { const b = new THREE.Mesh(new THREE.SphereGeometry(r, 18, 14), black); b.position.set(x, r * 0.9, z); T.add(b);
    const h = new THREE.Mesh(new THREE.TorusGeometry(r * 0.55, r * 0.12, 8, 18, Math.PI), black); h.position.set(x, r * 1.75, z); h.rotation.y = Math.PI / 2; T.add(h); };
  // ближний к модели набор (виден за спиной)
  place(-1.35, -3.9, 0, rack); place(1.45, -4.2, 0, drack); place(2.3, -1.6, 0, bench);
  kb(-2.3, -1.2, 0.11); kb(-2.3, -1.6, 0.13); kb(-2.3, -2.05, 0.15);
  // остальной зал — виден при отдалении
  place(-4.3, -5.6, 0, rack); place(4.6, -5.8, 0, rack);
  place(-6.9, -1.5, Math.PI / 2, drack); place(-6.9, 1.2, Math.PI / 2, drack);
  place(-4.5, 1.8, 0.3, bench); place(4.2, 1.6, -0.2, bench); place(4.6, -2.6, 0, bench);
  for (let i = 0; i < 5; i++) place(-4 + i * 2, 6.3, Math.PI, tread);
  place(6.9, 2.5, -Math.PI / 2, () => { for (let i = 0; i < 6; i++) { const r = 0.18 + i * 0.03; cyl(r, 0.04, black, -0.6 + 0, 0.05 + i * 0.045, 0, 0, 0, 28); cyl(r, 0.04, black, 0.6, 0.05 + i * 0.045, 0, 0, 0, 28); } });
  // ковры для растяжки и полоса-лого
  { const m = new THREE.Mesh(new THREE.BoxGeometry(3.5, 0.01, 2.2), new THREE.MeshStandardMaterial({ color: 0x1d3540, roughness: 0.95 })); m.position.set(5.2, 0.005, -0.6); g.add(m); }
  box(0.02, 0.05, 8, accent, R - 0.03, 1.55, 0); box(0.02, 0.05, 8, accent, -R + 0.03, 1.55, 0);
  g.userData.fog = new THREE.Fog(0x0a1020, 4.4, 15);
  g.userData.bounds = { r: R - 0.35, yMin: 0.15, yMax: H - 0.25, maxDist: 7.2 };
  return g;
}
// ---------- Дома: комната с ковриком ----------
function woodTex() {
  return canvasTex(512, 512, (g, w, h) => {
    const r = rnd(11); const pw = h / 8;
    for (let i = 0; i < 8; i++) {
      const base = 70 + r() * 25 | 0; g.fillStyle = `rgb(${base + 20},${base},${base - 22})`; g.fillRect(0, i * pw, w, pw);
      for (let k = 0; k < 40; k++) { g.strokeStyle = `rgba(40,25,15,${0.05 + r() * 0.08})`; g.beginPath(); const y = i * pw + r() * pw; g.moveTo(0, y); g.bezierCurveTo(w * .3, y + r() * 6 - 3, w * .6, y + r() * 6 - 3, w, y); g.stroke(); }
      g.fillStyle = "rgba(0,0,0,.45)"; g.fillRect(0, i * pw, w, 2); g.fillRect((r() * w) | 0, i * pw, 2, pw);
    }
  }, [4, 4]);
}
function homeWallTex() {
  return canvasTex(256, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, "#3a3430"); gr.addColorStop(0.85, "#463e37"); gr.addColorStop(0.86, "#2a2420"); gr.addColorStop(1, "#2a2420");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  }, [3, 1]);
}
function makeHome() {
  const g = new THREE.Group(); g.name = "env-home";
  const R = 5.0, H = 2.9;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ map: woodTex(), roughness: 0.75 }));
  floor.rotation.x = -Math.PI / 2; g.add(floor);
  const wm = new THREE.MeshStandardMaterial({ map: homeWallTex(), roughness: 1 });
  for (let i = 0; i < 4; i++) { const w = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, H), wm); const a = i * Math.PI / 2; w.position.set(Math.sin(a) * -R, H / 2, Math.cos(a) * -R); w.rotation.y = a; g.add(w); }
  const ceil = new THREE.Mesh(new THREE.PlaneGeometry(2 * R, 2 * R), new THREE.MeshStandardMaterial({ color: 0x1d1a18, roughness: 1 })); ceil.rotation.x = Math.PI / 2; ceil.position.y = H; g.add(ceil);
  const box = (w, h, d, m, x, y, z) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); g.add(b); return b; };
  // коврик для фитнеса под моделью
  const mat = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.008, 1.85), new THREE.MeshStandardMaterial({ color: 0x2c4f5a, roughness: 0.9 }));
  mat.position.set(0, 0.004, 0.05); g.add(mat);
  // окно с тёплым светом на задней стене
  const win = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.3), new THREE.MeshBasicMaterial({ color: 0xb8936a })); win.position.set(-1.2, 1.55, -R + 0.01); g.add(win);
  const fm = new THREE.MeshStandardMaterial({ color: 0x1b1714, roughness: 0.8 });
  box(1.7, 0.06, 0.06, fm, -1.2, 2.22, -R + 0.03); box(1.7, 0.06, 0.06, fm, -1.2, 0.88, -R + 0.03); box(0.05, 1.36, 0.05, fm, -1.2, 1.55, -R + 0.03);
  // диван
  const sof = new THREE.MeshStandardMaterial({ color: 0x4b4f5c, roughness: 0.95 });
  box(2.0, 0.42, 0.85, sof, 1.6, 0.21, -R + 0.5); box(2.0, 0.5, 0.2, sof, 1.6, 0.62, -R + 0.15); box(0.2, 0.3, 0.85, sof, 0.65, 0.55, -R + 0.5); box(0.2, 0.3, 0.85, sof, 2.55, 0.55, -R + 0.5);
  // растение
  const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.11, 0.3, 16), new THREE.MeshStandardMaterial({ color: 0xc9b8a4, roughness: 0.9 })); pot.position.set(-2.6, 0.15, -R + 0.5); g.add(pot);
  const leaf = new THREE.MeshStandardMaterial({ color: 0x2f5a35, roughness: 0.8 });
  for (let i = 0; i < 7; i++) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 8), leaf); const a = i * 0.9; l.position.set(-2.6 + Math.cos(a) * 0.12, 0.45 + i * 0.07, -R + 0.5 + Math.sin(a) * 0.12); l.scale.set(1, 1.4, 1); g.add(l); }
  // гантели и мяч у стены
  const blk = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.6 });
  for (const x of [2.3, 2.55]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.22, 14), blk); c.rotation.z = Math.PI / 2; c.position.set(x, 0.05, -1.2); g.add(c); }
  const ball = new THREE.Mesh(new THREE.SphereGeometry(0.32, 24, 18), new THREE.MeshStandardMaterial({ color: 0x5a7fb0, roughness: 0.6 })); ball.position.set(-2.3, 0.32, -1.6); g.add(ball);
  // ковёр, книжный шкаф и ТВ на противоположной стене (видны при отдалении)
  { const rug = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 0.01, 40), new THREE.MeshStandardMaterial({ color: 0x5b4a3e, roughness: 1 })); rug.position.set(0, 0.002, 2.2); g.add(rug);
    const wood = new THREE.MeshStandardMaterial({ color: 0x3b2b20, roughness: 0.8 });
    box(1.4, 2.0, 0.35, wood, -3.2, 1.0, R - 0.25); for (let i = 0; i < 4; i++) box(1.3, 0.03, 0.3, fm, -3.2, 0.4 + i * 0.45, R - 0.28);
    const tv = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.92, 0.05), new THREE.MeshStandardMaterial({ color: 0x0a0a0c, roughness: 0.2, metalness: 0.4 })); tv.position.set(1.2, 1.35, R - 0.05); g.add(tv);
    box(1.8, 0.45, 0.4, wood, 1.2, 0.22, R - 0.25);
    const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 16, 12), new THREE.MeshBasicMaterial({ color: 0xffd7a0 })); lamp.position.set(R - 0.5, 1.7, 2.6); g.add(lamp);
    box(0.04, 1.5, 0.04, fm, R - 0.5, 0.75, 2.6); }
  g.userData.fog = new THREE.Fog(0x14110f, 4.6, 14);
  g.userData.bounds = { r: R - 0.3, yMin: 0.15, yMax: H - 0.2, maxDist: 4.6 };
  return g;
}
// ---------- Улица: спортплощадка с турником и брусьями ----------
function grassTex() {
  return canvasTex(512, 512, (g, w, h) => {
    g.fillStyle = "#23361f"; g.fillRect(0, 0, w, h); const r = rnd(5);
    for (let i = 0; i < 14000; i++) { const v = r(); g.fillStyle = `rgba(${40 + v * 50 | 0},${70 + v * 60 | 0},${30 + v * 30 | 0},.55)`; g.fillRect(r() * w, r() * h, 1, 2 + r() * 3); }
  }, [40, 40]);
}
function rubberPadTex() {
  return canvasTex(256, 256, (g, w, h) => {
    g.fillStyle = "#6b2f28"; g.fillRect(0, 0, w, h); const r = rnd(9);
    for (let i = 0; i < 6000; i++) { const v = 70 + r() * 60 | 0; g.fillStyle = `rgb(${v + 30},${v / 2.2 | 0},${v / 2.6 | 0})`; g.fillRect(r() * w, r() * h, 1.5, 1.5); }
  }, [3, 3]);
}
function skyTex() {
  return canvasTex(16, 256, (g, w, h) => {
    const gr = g.createLinearGradient(0, 0, 0, h);
    gr.addColorStop(0, "#0c1f40"); gr.addColorStop(0.45, "#2c4f78"); gr.addColorStop(0.5, "#5f7f98"); gr.addColorStop(0.52, "#2a3b2a"); gr.addColorStop(1, "#1a2418");
    g.fillStyle = gr; g.fillRect(0, 0, w, h);
  });
}
function makeOutdoor() {
  const g = new THREE.Group(); g.name = "env-outdoor";
  const sky = new THREE.Mesh(new THREE.SphereGeometry(45, 32, 16), new THREE.MeshBasicMaterial({ map: skyTex(), side: THREE.BackSide, fog: false }));
  g.add(sky);
  const ground = new THREE.Mesh(new THREE.CircleGeometry(46, 64), new THREE.MeshStandardMaterial({ map: grassTex(), roughness: 1 }));
  ground.rotation.x = -Math.PI / 2; g.add(ground);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(9, 7), new THREE.MeshStandardMaterial({ map: rubberPadTex(), roughness: 0.95 }));
  pad.rotation.x = -Math.PI / 2; pad.position.set(0, 0.003, -1.2); g.add(pad);
  const steel = new THREE.MeshStandardMaterial({ color: 0x3b4656, metalness: 0.6, roughness: 0.45 });
  const yellow = new THREE.MeshStandardMaterial({ color: 0xd9a531, metalness: 0.3, roughness: 0.5 });
  const cyl = (r, l, m, x, y, z, rz = 0, rx = 0) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, l, 14), m); c.position.set(x, y, z); c.rotation.set(rx, 0, rz); g.add(c); return c; };
  // турник
  { const X = -1.25, Z = -3.6; cyl(0.04, 2.5, steel, X - 0.65, 1.25, Z); cyl(0.04, 2.5, steel, X + 0.65, 1.25, Z); cyl(0.016, 1.34, yellow, X, 2.35, Z, Math.PI / 2); }
  // брусья
  { const X = 1.35, Z = -2.9; for (const dz of [-0.26, 0.26]) { cyl(0.025, 2.2, yellow, X, 1.25, Z + dz, Math.PI / 2); for (const dx of [-0.8, 0.8]) cyl(0.035, 1.25, steel, X + dx, 0.62, Z + dz); } }
  // шведская стенка
  { const X = 3.0, Z = -3.2; for (const dx of [-0.5, 0.5]) cyl(0.035, 2.6, steel, X + dx, 1.3, Z); for (let i = 0; i < 9; i++) cyl(0.014, 1.0, yellow, X, 0.25 + i * 0.27, Z, Math.PI / 2); }
  // деревья по кругу
  const trunk = new THREE.MeshStandardMaterial({ color: 0x3a2a1e, roughness: 1 }), crown = new THREE.MeshStandardMaterial({ color: 0x1f3a24, roughness: 1 });
  const r = rnd(21);
  for (let i = 0; i < 44; i++) {
    const a = i / 44 * Math.PI * 2 + r() * 0.15, d = (i % 2 ? 14 : 19) + r() * 5, x = Math.sin(a) * d, z = Math.cos(a) * d, s = 0.8 + r() * 0.6;
    cyl(0.12 * s, 2.2 * s, trunk, x, 1.1 * s, z);
    const c = new THREE.Mesh(new THREE.SphereGeometry(1.2 * s, 12, 10), crown); c.position.set(x, 2.6 * s, z); c.scale.set(1, 1.25, 1); g.add(c);
  }
  // забор-сетка площадки
  const fence = new THREE.MeshStandardMaterial({ color: 0x55606e, metalness: 0.4, roughness: 0.6, transparent: true, opacity: 0.35 });
  for (const [x, z, w, ry] of [[0, -4.7, 9, 0], [-4.5, -1.2, 7, Math.PI / 2], [4.5, -1.2, 7, Math.PI / 2]]) { const f = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.2), fence); f.position.set(x, 0.6, z); f.rotation.y = ry; g.add(f); }
  // скамейки вокруг площадки
  const wood = new THREE.MeshStandardMaterial({ color: 0x6b4a2e, roughness: 0.9 });
  for (const [x, z, ry] of [[-5.6, 0.5, Math.PI / 2], [5.6, 0.5, -Math.PI / 2], [0, 3.6, Math.PI]]) {
    const b = new THREE.Group(); const seat = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.06, 0.42), wood); seat.position.y = 0.45; b.add(seat);
    const backr = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.35, 0.05), wood); backr.position.set(0, 0.75, -0.2); b.add(backr);
    for (const dx of [-0.8, 0.8]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.4), steel); l.position.set(dx, 0.22, 0); b.add(l); }
    b.position.set(x, 0, z); b.rotation.y = ry; g.add(b);
  }
  g.userData.fog = new THREE.Fog(0x22303d, 4.6, 34);
  g.userData.bounds = { r: 30, yMin: 0.3, yMax: 14, maxDist: 12 };
  g.userData.open = true;
  return g;
}

export const ENV = { gym: makeGym, home: makeHome, outdoor: makeOutdoor };
export const ENV_OF_LOC = { gym: "gym", home: "home", out: "outdoor" };
export function makeEnv(kind = "gym") {
  const g = (ENV[kind] || makeGym)();
  g.traverse(o => { if (o.isMesh) { o.matrixAutoUpdate = false; o.updateMatrix(); o.raycast = () => {}; } });
  return g;
}
