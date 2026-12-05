// xray.js — режим «Просвечивание» (Eklektik Body, v6): полупрозрачная кожа поверх скелета, органов, сосудов и нервов.
// Стили: 'porcelain' — белая матовая фарфоровая оболочка (реф. 1, 23–25); 'natural' — живая кожа, но полупрозрачная (реф. 2/5).
// Прозрачность по Френелю: в центре силуэта кожа почти прозрачна, к краям (скользящий взгляд) — плотнее, как у стекла/воска.
// Половинный разрез (реф. 5): half = 'left' | 'right' — одна половина тела прозрачная, другая обычная непрозрачная кожа.
// Нервы: в атласе нет периферических нервов, поэтому они строятся процедурно — тонкие жёлтые тяжи вдоль крупных артерий
// конечностей и шеи (сосудисто-нервные пучки идут вместе). Это иллюстрация, не точная анатомия отдельных нервов.
//
// Подключение (см. INTEGRATION.md): createXray() → в patch() для кожи вызвать xr.extendSkinShader(sh) последним
// и вернуть xr.cacheKey из customProgramCacheKey; в applyLayers() вместо «opacity 0.3» — xr.applySkin(L[s].skin, inner).
import * as THREE from "three";

const STYLES = {
  // a: [alpha в центре, alpha на краю, степень Френеля]; tint: 1 — перекрасить в col; rough — шероховатость
  porcelain: { col: 0xf3f1ee, tint: 1, a: [0.10, 0.92, 2.2], rough: 0.62, sheen: 0, studio: true },
  natural: { col: 0xffffff, tint: 0, a: [0.16, 0.95, 2.0], rough: 0.5, sheen: 0.45, studio: false },
};
const HALF = { none: 0, left: 1, right: -1 };   // left = левая половина тела (у модели +X, справа на экране при взгляде спереди)

export function createXray(opts = {}) {
  const U = {
    uXrOn: { value: 0 }, uXrTint: { value: 1 }, uXrCol: { value: new THREE.Color(STYLES.porcelain.col) },
    uXrA: { value: new THREE.Vector3(...STYLES.porcelain.a) }, uXrHalf: { value: 0 }, uXrRough: { value: STYLES.porcelain.rough },
  };
  const ctl = {
    cacheKey: "trener-persona-xray", uniforms: U,
    state: { on: false, style: "porcelain", half: "none", layers: ["skeleton", "organs", "vessels"], nerves: true, studio: null },
    nerves: new Map(),   // sex → Mesh
    /** вызвать ПОСЛЕДНИМ в onBeforeCompile материала кожи (st.persona) */
    extendSkinShader(sh) {
      Object.assign(sh.uniforms, U);
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", "#include <common>\nuniform float uXrOn, uXrTint, uXrHalf, uXrRough; uniform vec3 uXrCol, uXrA;")
        .replace("#include <roughnessmap_fragment>", `#include <roughnessmap_fragment>
float xrSide = uXrOn * (abs(uXrHalf) < 0.5 ? 1.0 : step(0.0, vWPos.x * uXrHalf));
if (xrSide > 0.5 && uXrTint > 0.5) { diffuseColor.rgb = uXrCol * (0.94 + 0.06 * dot(diffuseColor.rgb, vec3(0.33))); roughnessFactor = uXrRough; }`)
        .replace("#include <opaque_fragment>", `if (xrSide > 0.5) { float xrF = pow(1.0 - abs(dot(normalize(normal), normalize(vViewPosition))), uXrA.z);
  diffuseColor.a = mix(uXrA.x, uXrA.y, xrF); outgoingLight *= mix(1.0, 1.06, uXrTint); }
#include <opaque_fragment>`);
    },
    /** применить к коже одного пола; inner — включены ли внутренние слои (иначе кожа обычная) */
    applySkin(sk, inner) {
      if (!sk) return;
      const on = ctl.state.on && inner, S = STYLES[ctl.state.style] || STYLES.porcelain, m = sk.mat;
      U.uXrOn.value = on ? 1 : 0;
      const want = { transparent: on, depthWrite: !on, side: on ? THREE.FrontSide : THREE.DoubleSide, sheen: on ? S.sheen : (m.userData.xrSheen ??= m.sheen) };
      let dirty = false;
      for (const k in want) if (m[k] !== want[k]) { m[k] = want[k]; dirty = true; }
      m.opacity = 1; sk.mesh.renderOrder = on ? 10 : 0;
      if (dirty) m.needsUpdate = true;
      // глаза/волосы: в фарфоровом стиле — прозрачные «призраки», в натуральном — полупрозрачные
      const eo = on ? (ctl.state.style === "porcelain" ? 0.07 : 0.45) : 1;
      for (const em of sk.extras || []) { const tr = eo < 1; if (em.transparent !== tr || em.depthWrite !== !tr) { em.transparent = tr; em.depthWrite = !tr; em.needsUpdate = true; } em.opacity = eo; }
    },
    setStyle(style = "porcelain", half = "none") {
      const S = STYLES[style] || STYLES.porcelain; ctl.state.style = STYLES[style] ? style : "porcelain"; ctl.state.half = HALF[half] !== undefined ? half : "none";
      U.uXrTint.value = S.tint; U.uXrCol.value.set(S.col); U.uXrA.value.set(...S.a); U.uXrRough.value = S.rough; U.uXrHalf.value = HALF[ctl.state.half];
    },
    studioWanted() { return ctl.state.on && (ctl.state.studio ?? STYLES[ctl.state.style].studio); },
    /** нервы для слоя «Сосуды» (строятся один раз на пол; показываются только в режиме просвечивания) */
    attachNerves(sex, vesselsMesh, parts) {
      if (ctl.nerves.has(sex)) return ctl.nerves.get(sex);
      const m = buildNerves(vesselsMesh, parts); if (!m) return null;
      vesselsMesh.add(m); ctl.nerves.set(sex, m); m.visible = ctl.state.on && ctl.state.nerves; return m;
    },
    syncNerves() { for (const m of ctl.nerves.values()) m.visible = ctl.state.on && ctl.state.nerves; },
  };
  ctl.setStyle(opts.style || "porcelain", opts.half || "none");
  return ctl;
}

// ───────── процедурные нервы: копия стенок крупных артерий конечностей/шеи, «сжатая» к оси и смещённая вбок ─────────
const NERVE_ART = /^(Axillary|Brachial|Radial|Ulnar|Femoral|Popliteal|Anterior tibial|Posterior tibial|Fibular|Common carotid|Subclavian|Deep artery of thigh|Internal carotid|External carotid|Intercostal|Posterior intercostal)/i;
function buildNerves(mesh, parts) {
  const g = mesh.geometry, pos = g.getAttribute("position"), nor = g.getAttribute("normal"), pid = g.getAttribute("partId"), idx = g.index;
  if (!pos || !nor || !pid || !idx) return null;
  const want = parts.map(p => p.g === "arteries" && NERVE_ART.test(p.n));
  if (!want.some(Boolean)) return null;
  const n = pos.count, map = new Int32Array(n).fill(-1), P = [], N = [];
  const v = new THREE.Vector3(), nn = new THREE.Vector3();
  // локальные единицы меша (узел glTF масштабирован): толщину берём относительно размера модели
  g.computeBoundingBox(); const H = g.boundingBox.max.y - g.boundingBox.min.y || 1, shrink = 0.0016 * H, shift = 0.006 * H;
  for (let i = 0; i < n; i++) {
    const k = Math.round(pid.getX(i)); if (!want[k]) continue;
    v.fromBufferAttribute(pos, i); nn.fromBufferAttribute(nor, i).normalize();
    v.addScaledVector(nn, -shrink);                                         // тоньше артерии (≈ нерв 3–5 мм)
    const side = Math.sign(v.x) || 1; v.x += side * shift * 0.7; v.z += shift * 0.45;   // рядом с артерией, чуть латеральнее и впереди
    map[i] = P.length / 3; P.push(v.x, v.y, v.z); N.push(nn.x, nn.y, nn.z);
  }
  const a = idx.array, I = [];
  for (let t = 0; t < a.length; t += 3) { const i0 = map[a[t]], i1 = map[a[t + 1]], i2 = map[a[t + 2]]; if (i0 >= 0 && i1 >= 0 && i2 >= 0) I.push(i0, i1, i2); }
  if (!I.length) return null;
  const ng = new THREE.BufferGeometry();
  ng.setAttribute("position", new THREE.Float32BufferAttribute(P, 3)); ng.setAttribute("normal", new THREE.Float32BufferAttribute(N, 3)); ng.setIndex(I);
  const mat = new THREE.MeshPhysicalMaterial({ color: 0xf1cf52, roughness: 0.42, clearcoat: 0.3, clearcoatRoughness: 0.35, sheen: 0.3, sheenColor: 0xfff0b0, emissive: 0x2a1e00 });
  const m = new THREE.Mesh(ng, mat); m.name = "nerves(procedural)"; m.raycast = () => {}; m.frustumCulled = false; m.userData.nerves = true;
  return m;
}
