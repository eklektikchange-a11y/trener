import * as THREE from "three";
import { OrbitControls } from "./vendor/three/addons/OrbitControls.js";
import { RoomEnvironment } from "./vendor/three/addons/RoomEnvironment.js";
import { buildBody, makeMaterials, SPECS } from "./body.js";
import { buildLayers, makeLayerMaterials, LAYER_INFO, LAYER_ORDER } from "./layers.js";
import { UPPER } from "./data1.js";
import { LOWER } from "./data2.js";

const MUSCLES = [...UPPER, ...LOWER];
const BY_ID = Object.fromEntries(MUSCLES.map(m => [m.id, m]));
const EQ = { bw: "Свой вес", db: "Гантели", bb: "Штанга", mc: "Тренажёр", band: "Резинка" };
const LVL = ["", "Новичок", "Средний", "Продвинутый"];
const HOME = new Set(["bw", "band", "db"]);
const ZONES = { upper: "Верх тела", back: "Спина", core: "Корпус", legs: "Ноги" };
const $ = s => document.querySelector(s);

// ---------- сцена ----------
const canvas = $("#scene");
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
const scene = new THREE.Scene();
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.45;

const camera = new THREE.PerspectiveCamera(32, 1, 0.05, 50);
camera.position.set(0, 1.0, 3.7);
const controls = new OrbitControls(camera, canvas);
controls.target.set(0, 0.98, 0);
controls.enableDamping = true; controls.dampingFactor = 0.08;
controls.enablePan = false;
controls.minDistance = 1.3; controls.maxDistance = 6;
controls.minPolarAngle = 0.35; controls.maxPolarAngle = 2.3;
controls.rotateSpeed = 0.8;

scene.add(new THREE.HemisphereLight(0xbfdcff, 0x1a1020, 0.7));
const key = new THREE.DirectionalLight(0xfff1e0, 2.2); key.position.set(1.5, 3, 2.5); scene.add(key);
const fill = new THREE.DirectionalLight(0x8fdcff, 0.8); fill.position.set(-2.5, 1.5, 1); scene.add(fill);
const rim = new THREE.DirectionalLight(0x8fdcff, 1.6); rim.position.set(0, 2, -3); scene.add(rim);
const rim2 = new THREE.DirectionalLight(0xffb070, 0.9); rim2.position.set(2.5, 1, -2); scene.add(rim2);

// подиум
{
  const c = document.createElement("canvas"); c.width = c.height = 256;
  const g = c.getContext("2d"); const gr = g.createRadialGradient(128, 128, 0, 128, 128, 128);
  gr.addColorStop(0, "rgba(143,220,255,0.35)"); gr.addColorStop(0.45, "rgba(90,168,255,0.12)"); gr.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = gr; g.fillRect(0, 0, 256, 256);
  const disc = new THREE.Mesh(new THREE.PlaneGeometry(1.8, 1.8), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false }));
  disc.rotation.x = -Math.PI / 2; disc.position.y = 0.002; scene.add(disc);
  const ring = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.63, 96), new THREE.MeshBasicMaterial({ color: 0x8fdcff, transparent: true, opacity: 0.35 }));
  ring.rotation.x = -Math.PI / 2; ring.position.y = 0.003; scene.add(ring);
}

const MAT = makeMaterials();
const bodies = { male: buildBody("male", MAT), female: buildBody("female", MAT) };
const LMAT = makeLayerMaterials();
for (const [k, b] of Object.entries(bodies)) { b.layers = buildLayers(b, k, LMAT); b.layers.muscles = b.muscles; scene.add(b.root); }
const layerOn = { skin: false, muscles: true, vessels: false, organs: false, skeleton: false };
function applyLayers() {
  for (const b of Object.values(bodies)) for (const k of LAYER_ORDER) b.layers[k].visible = layerOn[k];
  document.querySelectorAll(".lchip[data-l]").forEach(c => c.classList.toggle("on", layerOn[c.dataset.l]));
  if (document.querySelector(".lcard")) document.querySelectorAll(".lcard .sw").forEach(s => s.classList.toggle("on", layerOn[s.dataset.l]));
}
const SHORT = { skin: "Ткани", muscles: "Мышцы", vessels: "Сосуды", organs: "Органы", skeleton: "Скелет" };
$("#layers").innerHTML = LAYER_ORDER.map(k => `<button class="lchip" data-l="${k}" style="--c:${LAYER_INFO[k].color}"><span class="dot"></span>${SHORT[k]}</button>`).join("") + `<button class="lchip info" id="layersInfo">ⓘ Слои</button>`;
document.querySelectorAll(".lchip[data-l]").forEach(c => c.onclick = () => { layerOn[c.dataset.l] = !layerOn[c.dataset.l]; applyLayers(); hideHint(); });
$("#layersInfo").onclick = () => openLayerSheet(null);
let sex = "male";
bodies.female.root.visible = false;

function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  // подгон кадра под узкий экран
  camera.fov = w / h < 0.6 ? 36 : 30;
  camera.updateProjectionMatrix();
}
addEventListener("resize", resize); resize();

// ---------- выбор мышцы ----------
let selected = null;
function highlight(id) {
  for (const b of Object.values(bodies)) for (const m of b.pick) {
    if (!m.userData.muscle) continue;
    m.material = m.userData.muscle === id ? MAT.hi : MAT.muscle;
  }
}
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
function pickAt(x, y) {
  ndc.set(x / innerWidth * 2 - 1, -(y / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  const b = bodies[sex], targets = [];
  if (layerOn.muscles) targets.push(...b.pick);
  for (const k of ["skeleton", "organs", "vessels"]) if (layerOn[k]) b.layers[k].traverse(o => o.isMesh && targets.push(o));
  if (layerOn.skin && !layerOn.muscles && !layerOn.skeleton && !layerOn.organs && !layerOn.vessels) b.layers.skin.traverse(o => o.isMesh && targets.push(o));
  const hit = ray.intersectObjects(targets, false)[0];
  if (!hit) return null;
  const u = hit.object.userData;
  return u.muscle || u.proxy || (u.layer ? "layer:" + u.layer : null);
}
let down = null;
canvas.addEventListener("pointerdown", e => { down = { x: e.clientX, y: e.clientY, t: performance.now() }; hideHint(); });
canvas.addEventListener("pointerup", e => {
  if (!down) return;
  const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
  if (moved < 8 && performance.now() - down.t < 600) {
    const id = pickAt(e.clientX, e.clientY);
    if (id) select(id); else closeSheet();
  }
  down = null;
});

// ---------- анимация камеры ----------
let camAnim = null;
function azimuth() { const v = camera.position.clone().sub(controls.target); return Math.atan2(v.x, v.z); }
function facingBack() { return Math.abs(azimuth()) > Math.PI / 2; }
function rotateTo(az) {
  const v = camera.position.clone().sub(controls.target);
  const r = Math.hypot(v.x, v.z);
  let a0 = azimuth(), d = az - a0;
  d = Math.atan2(Math.sin(d), Math.cos(d));
  camAnim = { a0, d, r, y: v.y, t0: performance.now(), dur: 650 };
}
function updateFlipLabel() { $("#flipLbl").textContent = facingBack() ? "Спереди" : "Сзади"; }
$("#flipBtn").onclick = () => { rotateTo(facingBack() ? 0 : Math.PI); hideHint(); };

// ---------- UI ----------
function hideHint() { $("#hint").classList.add("off"); }
setTimeout(hideHint, 6000);

let filter = "all";
function openSheet() {
  $("#sheet").classList.add("open"); $("#sheet").setAttribute("aria-hidden", "false");
  document.body.classList.add("sheet-open"); $("#sheetBody").scrollTop = 0;
}
function openLayerSheet(focus) {
  selected = null; highlight(null);
  const order = focus ? [focus, ...LAYER_ORDER.filter(k => k !== focus)] : LAYER_ORDER;
  $("#sheetBody").innerHTML = `<div class="m-zone">Анатомический атлас</div><div class="m-name" id="muscleTitle">${focus ? esc(LAYER_INFO[focus].name) : "Слои тела"}</div>
    <div class="m-func">Включайте и выключайте слои, чтобы заглянуть внутрь тела.</div>` +
    order.map(k => { const L = LAYER_INFO[k]; return `<div class="lcard ${k === focus ? "focus" : ""}">
      <div class="lcard-h"><div class="lcard-t">${L.icon} ${esc(L.name)}</div><button class="sw ${layerOn[k] ? "on" : ""}" data-l="${k}" aria-label="Показать слой"></button></div>
      <div class="lcard-c">${esc(L.count)}</div><p>${esc(L.lead)}</p>
      <h4>Что делает</h4><ul>${L.does.map(x => `<li>${esc(x)}</li>`).join("")}</ul>
      <h4>Интересные факты</h4><ul>${L.facts.map(x => `<li>${esc(x)}</li>`).join("")}</ul></div>`; }).join("");
  $("#sheetBody").querySelectorAll(".sw").forEach(s => s.onclick = () => { layerOn[s.dataset.l] = !layerOn[s.dataset.l]; applyLayers(); });
  openSheet();
}
function select(id, fromList = false) {
  if (id.startsWith("layer:")) return openLayerSheet(id.slice(6));
  const m = BY_ID[id]; if (!m) return;
  if (!layerOn.muscles) { layerOn.muscles = true; applyLayers(); }
  selected = id; highlight(id);
  if (fromList) {
    const wantBack = m.side === "back";
    if (wantBack !== facingBack()) rotateTo(wantBack ? Math.PI : 0);
  }
  renderSheet(); openSheet();
}
function closeSheet() {
  selected = null; highlight(null);
  $("#sheet").classList.remove("open"); $("#sheet").setAttribute("aria-hidden", "true");
  document.body.classList.remove("sheet-open");
}
$("#sheetClose").onclick = closeSheet;

const esc = s => s.replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
function renderSheet() {
  const m = BY_ID[selected];
  const list = m.ex.filter(e => filter === "all" || (filter === "home" ? HOME.has(e.eq) : !HOME.has(e.eq) || e.eq === "db"));
  $("#sheetBody").innerHTML = `
    <div class="m-zone">${ZONES[m.zone]}</div>
    <div class="m-name" id="muscleTitle">${esc(m.name)}</div>
    <div class="m-lat">${esc(m.latin)}</div>
    <div class="m-func">${esc(m.func)}</div>
    <div class="chips">
      ${[["all", "Все"], ["home", "Дома"], ["gym", "Зал"]].map(([k, t]) => `<button class="chip ${filter === k ? "on" : ""}" data-f="${k}">${t}</button>`).join("")}
    </div>
    ${list.map((e, i) => `
      <div class="ex" data-i="${i}">
        <button class="ex-h">
          <div class="ex-n"><span>${esc(e.name)}</span><span class="ar">›</span></div>
          <div class="tags"><span class="tag">${EQ[e.eq]}</span><span class="tag l${e.lvl}">${LVL[e.lvl]}</span><span class="tag sets">${esc(e.sets)}</span></div>
        </button>
        <div class="ex-b">
          <h4>Техника</h4><ol>${e.steps.map(s => `<li>${esc(s)}</li>`).join("")}</ol>
          <h4>Частые ошибки</h4><ul>${e.mistakes.map(s => `<li>${esc(s)}</li>`).join("")}</ul>
        </div>
      </div>`).join("")}
    <div class="note">Дома — свой вес, резинка и гантели. Зал — штанга, тренажёры и гантели. При боли или после болезни начинайте с лёгкой нагрузки и посоветуйтесь с врачом.</div>`;
  $("#sheetBody").querySelectorAll(".chip").forEach(b => b.onclick = () => { filter = b.dataset.f; renderSheet(); });
  $("#sheetBody").querySelectorAll(".ex-h").forEach(b => b.onclick = () => b.parentElement.classList.toggle("open"));
}

// пол
$("#sexSeg").querySelectorAll("button").forEach(b => b.onclick = () => setSex(b.dataset.sex));
function setSex(s) {
  sex = s;
  $("#sexSeg").querySelectorAll("button").forEach(x => x.classList.toggle("on", x.dataset.sex === s));
  bodies.male.root.visible = s === "male"; bodies.female.root.visible = s === "female";
  bodies[s].root.userData.pop = performance.now();
  $("#spec").textContent = `${SPECS[s].height} см · ${SPECS[s].weight} кг`;
}
setSex("male"); applyLayers();

// список
function renderList(q = "") {
  q = q.trim().toLowerCase();
  const html = Object.entries(ZONES).map(([z, title]) => {
    const items = MUSCLES.filter(m => m.zone === z && (!q || (m.name + " " + m.latin + " " + (m.aliases || "")).toLowerCase().includes(q)));
    if (!items.length) return "";
    return `<div class="grp">${title}</div>` + items.map(m => `<button class="li" data-id="${m.id}"><span>${esc(m.name)}<small>${esc(m.latin)}</small></span><span class="cnt">${m.ex.length} упр. ›</span></button>`).join("");
  }).join("");
  $("#listBody").innerHTML = html || `<div class="grp">Ничего не найдено</div>`;
  $("#listBody").querySelectorAll(".li").forEach(b => b.onclick = () => { closeList(); select(b.dataset.id, true); });
}
function openList() { renderList($("#search").value); $("#list").classList.add("open"); $("#list").setAttribute("aria-hidden", "false"); }
function closeList() { $("#list").classList.remove("open"); $("#list").setAttribute("aria-hidden", "true"); $("#search").blur(); }
$("#listBtn").onclick = openList; $("#listClose").onclick = closeList;
$("#search").oninput = e => renderList(e.target.value);

// ---------- цикл ----------
const ease = t => 1 - Math.pow(1 - t, 3);
function loop(now) {
  if (camAnim) {
    const t = Math.min(1, (now - camAnim.t0) / camAnim.dur), a = camAnim.a0 + camAnim.d * ease(t);
    camera.position.set(controls.target.x + Math.sin(a) * camAnim.r, controls.target.y + camAnim.y, controls.target.z + Math.cos(a) * camAnim.r);
    if (t >= 1) camAnim = null;
  }
  const r = bodies[sex].root, pop = r.userData.pop;
  if (pop) { const t = Math.min(1, (now - pop) / 450); r.position.y = (1 - ease(t)) * -0.08; if (t >= 1) r.userData.pop = 0; }
  // пульсация подсветки
  MAT.hi.emissiveIntensity = 0.45 + Math.sin(now / 260) * 0.15;
  controls.update();
  updateFlipLabel();
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

if ("serviceWorker" in navigator && location.protocol === "https:") navigator.serviceWorker.register("sw.js").catch(() => {});

// хук для автотестов
window.__trener = {
  setSex, select, rotateTo, closeSheet, layerOn, applyLayers, openLayerSheet,
  state: () => ({ sex, selected, layers: { ...layerOn }, title: document.querySelector('#muscleTitle')?.textContent, azimuth: azimuth(), meshes: bodies[sex].pick.length }),
  screenOf(id) {
    const v = new THREE.Vector3(), pts = [];
    for (const m of bodies[sex].pick) if (m.userData.muscle === id) {
      m.geometry.computeBoundingBox(); m.geometry.boundingBox.getCenter(v); v.applyMatrix4(m.matrixWorld).project(camera);
      pts.push({ x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight, z: v.z });
    }
    return pts;
  },
};
