// v5h: фигура основного вида «Кожа» — модель пользователя (models/figure-<sex>.glb, собирается tools/single_figure.sh).
// Атласная skin-<sex>.glb остаётся загруженной, но скрытой: на ней просвечивание и внутренние слои.
// Нажатия и подсветка работают и на фигуре: каждой её вершине присвоена область ближайшей вершины атласной кожи (bindAtlas).
import * as THREE from "three";
import { PERSONA } from "./persona.js";

export const FIGURE_DEFAULT = { female: "unity" };   // единственная женская фигура основного вида — Girl.unitypackage (карта лица/радужки/ресниц)
export const FIGURE_LOOK = {
  female: { hair: 0x2b1e17, suit: 0x3a4350, lashes: 0x1c1410, brows: 0x2b1e17, iris: 0x4a3226 },
};
const phys = (o) => new THREE.MeshPhysicalMaterial(o);

// тонкая «прядь» для карточек волос без текстуры: полосы вдоль V, сплошные у корня и у середины
let strandTex = null;
function strands() {
  if (strandTex) return strandTex;
  const W = 256, H = 64, c = document.createElement("canvas"); c.width = W; c.height = H;
  const g = c.getContext("2d"), img = g.createImageData(W, H);
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  const col = new Float32Array(W); for (let x = 0; x < W; x++) col[x] = 0.55 + 0.45 * rnd();
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const a = Math.min(1, col[x] * 1.35 + 0.15 * rnd()), i = (y * W + x) * 4;
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.round(a * 255); img.data[i + 3] = 255;
  }
  g.putImageData(img, 0, 0);
  strandTex = new THREE.CanvasTexture(c); strandTex.wrapS = strandTex.wrapT = THREE.RepeatWrapping; strandTex.repeat.set(6, 1);
  return strandTex;
}
function matFor(sex, name, src) {
  const map = src && src.map ? src.map : null;   // карты из GLB (лицо/радужка/ресницы, если модель пришла с текстурами)
  const P = PERSONA[sex], F = FIGURE_LOOK[sex] || {}, suit = P.suit || {};
  switch (name) {
    case "Fig_Hair": return phys({ color: F.hair ?? P.hair, roughness: 0.55, sheen: 0.7, sheenRoughness: 0.35, sheenColor: 0x8a6a55, specularIntensity: 0.35,
      side: THREE.DoubleSide, alphaMap: strands(), alphaTest: 0.5 });
    case "Fig_Face": if (map) return phys({ color: 0xffffff, map, roughness: 0.52, clearcoat: 0.05, clearcoatRoughness: 0.55, sheen: 0.45, sheenRoughness: 0.5, sheenColor: 0xd0806a, specularIntensity: 0.32 });
      break;   // без карты — обычная кожа (ниже)
    case "Fig_Lashes": if (map) return phys({ color: 0xffffff, map, alphaTest: 0.35, roughness: 0.8, side: THREE.DoubleSide });
      return phys({ color: F.lashes ?? P.lashes, roughness: 0.8, side: THREE.DoubleSide, transparent: true, opacity: 0.6, depthWrite: false });   // без текстуры карточки ресниц иначе выглядят как жирная подводка
    case "Fig_Lips": return phys({ color: F.lips ?? 0xa8645a, roughness: 0.42, clearcoat: 0.25, clearcoatRoughness: 0.4, sheen: 0.3, sheenColor: 0xd0806a });
    case "Fig_Mouth": return phys({ color: 0x3a1a18, roughness: 0.6 });
    case "Fig_Brows": return phys({ color: F.brows ?? P.brows, roughness: 0.8, side: THREE.DoubleSide });
    case "Fig_Nails": return phys({ color: 0xd9a08a, roughness: 0.35, clearcoat: 0.4, clearcoatRoughness: 0.3 });
    case "Fig_Suit": return phys({ color: F.suit ?? suit.color ?? 0x3a4350, roughness: 0.75, specularIntensity: 0.2 });   // без sheen: на краях белья давал светлые «зубцы»
    case "Fig_Band": return phys({ color: suit.band ?? 0x77c4e4, roughness: 0.55, specularIntensity: 0.3 });
    case "Fig_EyeWhite": if (map) return phys({ color: 0xffffff, map, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });   // текстура всего глаза (белок + радужка)
      return phys({ color: 0xf1ede7, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
    case "Fig_Iris": if (map) return phys({ color: 0xffffff, map, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
      return phys({ color: F.iris ?? P.iris, roughness: 0.3, clearcoat: 1, clearcoatRoughness: 0.05 });
    case "Fig_Pupil": return phys({ color: 0x120d0a, roughness: 0.2, clearcoat: 1, clearcoatRoughness: 0.05 });
  }
  // кожа: параметры материала слоя skin из app.js, цвет из persona.js
  {
    return phys({ color: P.skin, roughness: 0.52, clearcoat: 0.05, clearcoatRoughness: 0.55, sheen: 0.45, sheenRoughness: 0.5, sheenColor: 0xd0806a, specularIntensity: 0.32 });
  }
}
const HI_MATS = new Set(["Fig_Skin", "Fig_Face", "Fig_Lips", "Fig_Nails", "Fig_Suit", "Fig_Hair"]);

/** createFigure({ loader, root, sex, time }) → { holder, ready(), ensure(), bindAtlas(skinSt), pickMeshes() } */
export function createFigure({ loader, root, sex, time }) {
  // ?figure=unity разрешён (тот же файл); другие значения игнорируются
  const q = (() => { try { return new URLSearchParams(location.search).get("figure"); } catch { return null; } })();
  const variant = (q === "unity" ? "unity" : FIGURE_DEFAULT[sex]) || "unity";
  const url = `models/figure-${sex}-${variant}.glb`;
  const holder = new THREE.Group(); holder.name = "figure-" + sex; holder.visible = false; root.add(holder);
  const mats = new Map(), meshes = [];
  const hiU = { uPartHi: { value: null }, uN: { value: 1 }, uTime: time || { value: 0 } };
  const pick = (n, src) => {
    if (mats.has(n)) return mats.get(n);
    const m = matFor(sex, n, src);
    if (HI_MATS.has(n)) {   // оранжевая подсветка выбранной области, как в patch() у атласной кожи
      m.customProgramCacheKey = () => "trener-figure-hi-" + n;
      m.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, hiU);
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nattribute float partId; flat varying float vPart;")
          .replace("#include <begin_vertex>", "#include <begin_vertex>\nvPart = partId;");
        sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nflat varying float vPart; uniform sampler2D uPartHi; uniform float uN, uTime;")
          .replace("#include <color_fragment>", "#include <color_fragment>\nfloat hi = vPart < 0.0 ? 0.0 : texture2D(uPartHi, vec2((floor(vPart + 0.5) + 0.5) / uN, 0.5)).r; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.0, 0.78, 0.32), hi * 0.65);")
          .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += hi * vec3(1.0, 0.5, 0.08) * (0.45 + 0.2 * sin(uTime * 4.0));");
      };
    }
    mats.set(n, m); return m;
  };
  let p = null, bound = null;
  const api = {
    holder, url,
    ready: () => meshes.length > 0,
    pickMeshes: () => (bound ? meshes : []),
    ensure() {
      if (!p) p = new Promise((res, rej) => loader.load(url, res, undefined, rej)).then(gltf => {
        gltf.scene.traverse(o => {
          if (!o.isMesh) return;
          const n = o.material?.name || "";
          o.material = pick(n, o.material); o.userData.fig = n; o.frustumCulled = false;
          const g = o.geometry, cnt = g.getAttribute("position").count;
          if (!g.getAttribute("partId")) g.setAttribute("partId", new THREE.BufferAttribute(new Float32Array(cnt).fill(-1), 1));
          if (/Eye|Iris|Pupil|Lashes|Brows/.test(n)) o.raycast = () => {};   // сквозь глаза/ресницы — к коже лица
          meshes.push(o);
        });
        holder.add(gltf.scene); return holder;
      }).catch(e => { console.warn("figure load failed", sex, e); p = null; throw e; });
      return p;
    },
    /** Перенос областей атласной кожи на фигуру (ближайшая вершина, сетка 3 см). Один раз после загрузки обоих. */
    bindAtlas(st) {
      if (bound === st || !st || !meshes.length) return;
      bound = st; hiU.uPartHi.value = st.hiTex; hiU.uN.value = st.parts.length;
      const am = st.mesh, ap = am.geometry.getAttribute("position"), apid = am.geometry.getAttribute("partId");
      root.updateMatrixWorld(true);
      const C = 0.03, grid = new Map(), wp = new Float32Array(ap.count * 3), v = new THREE.Vector3();
      const key = (x, y, z) => x + "," + y + "," + z;
      for (let i = 0; i < ap.count; i++) {
        v.fromBufferAttribute(ap, i).applyMatrix4(am.matrixWorld); wp[i * 3] = v.x; wp[i * 3 + 1] = v.y; wp[i * 3 + 2] = v.z;
        const k = key(Math.floor(v.x / C), Math.floor(v.y / C), Math.floor(v.z / C)); (grid.get(k) || grid.set(k, []).get(k)).push(i);
      }
      for (const o of meshes) {
        const g = o.geometry, pos = g.getAttribute("position"), out = g.getAttribute("partId");
        for (let i = 0; i < pos.count; i++) {
          v.fromBufferAttribute(pos, i).applyMatrix4(o.matrixWorld);
          const cx = Math.floor(v.x / C), cy = Math.floor(v.y / C), cz = Math.floor(v.z / C);
          let best = -1, bd = Infinity;
          for (let r = 0; r <= 6 && best < 0; r++) {
            for (let dx = -r; dx <= r; dx++) for (let dy = -r; dy <= r; dy++) for (let dz = -r; dz <= r; dz++) {
              if (Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz)) !== r) continue;
              const l = grid.get(key(cx + dx, cy + dy, cz + dz)); if (!l) continue;
              for (const j of l) { const d = (wp[j * 3] - v.x) ** 2 + (wp[j * 3 + 1] - v.y) ** 2 + (wp[j * 3 + 2] - v.z) ** 2; if (d < bd) { bd = d; best = j; } }
            }
          }
          out.setX(i, best < 0 ? -1 : Math.round(apid.getX(best)));
        }
        out.needsUpdate = true;
      }
    },
  };
  return api;
}
