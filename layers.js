// Слои атласа: скелет, ткани (кожа), органы, кровеносная система (+ мышцы из body.js)
import * as THREE from "three";
import { RoundedBoxGeometry } from "./vendor/three/addons/RoundedBoxGeometry.js";
import { spindleGeo, ellGeo, capsuleGeo } from "./body.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);

export const LAYER_INFO = {
  skeleton: {
    name: "Скелет", icon: "🦴", color: "#e8dcc4",
    count: "≈206 костей у взрослого",
    lead: "Скелет — опора тела и система рычагов для мышц. У новорождённого около 270–300 костей: с возрастом многие из них срастаются.",
    does: ["Опора и форма тела", "Защита органов: череп — мозга, рёбра — сердца и лёгких", "Движение: кости работают как рычаги для мышц", "Кроветворение в красном костном мозге", "Запас кальция и фосфора"],
    facts: ["Скелет — около 15% массы тела", "Самая длинная кость — бедренная, примерно ¼ роста", "Самая маленькая — стремечко в среднем ухе, около 3 мм", "Больше половины костей (106 из 206) — в кистях и стопах", "Кость полностью обновляется примерно за 10 лет"],
  },
  muscles: {
    name: "Мышцы", icon: "💪", color: "#c2464f",
    count: "Более 600 скелетных мышц",
    lead: "Мышцы приводят тело в движение. Скелетные мышцы — около 40% массы тела у мужчин и около 30–35% у женщин. Коснитесь мышцы, чтобы увидеть упражнения.",
    does: ["Движение и поддержание позы", "Защита суставов и позвоночника", "Выработка тепла (в том числе дрожь на холоде)", "Помощь кровотоку: мышцы ног проталкивают венозную кровь к сердцу"],
    facts: ["Три вида мышц: скелетные, гладкие (стенки органов и сосудов) и сердечная", "Самая большая — большая ягодичная", "Самая маленькая — стременная мышца в ухе, около 1 мм", "Сердце сокращается около 100 000 раз в сутки"],
  },
  skin: {
    name: "Ткани", icon: "🧴", color: "#f0c8a8",
    count: "Кожа — 1,5–2 м², самый большой орган",
    lead: "Кожа и мягкие ткани (подкожный жир, фасции, сухожилия и связки) покрывают и соединяют всё тело. Кожа весит около 3–4 кг.",
    does: ["Барьер от микробов, ультрафиолета и потери воды", "Терморегуляция: потоотделение и работа сосудов кожи", "Осязание, боль, температура — миллионы рецепторов", "Синтез витамина D на солнце", "Связки и сухожилия соединяют кости и мышцы"],
    facts: ["Три слоя кожи: эпидермис, дерма и подкожная клетчатка", "Толщина — от ~0,5 мм на веках до ~4 мм на пятках", "Верхний слой обновляется примерно за 4 недели", "Сухожилия выдерживают огромную нагрузку: ахиллово — в несколько раз больше веса тела"],
  },
  organs: {
    name: "Органы", icon: "🫀", color: "#e58a9a",
    count: "Около 80 органов",
    lead: "Внутренние органы обеспечивают дыхание, кровообращение, пищеварение, очищение крови и управление телом.",
    does: ["Мозг управляет всем телом", "Сердце перекачивает кровь", "Лёгкие насыщают кровь кислородом", "Печень и почки очищают кровь", "Желудок и кишечник переваривают пищу"],
    facts: ["Мозг весит около 1,3–1,4 кг и содержит ~86 млрд нейронов", "Сердце — 250–350 г, размером примерно с кулак", "Печень — самая большая железа, около 1,5 кг", "Площадь альвеол лёгких — около 70 м²", "Почки фильтруют около 180 л первичной мочи в сутки"],
  },
  vessels: {
    name: "Кровеносная система", icon: "🩸", color: "#e0303c",
    count: "Около 100 000 км сосудов",
    lead: "Сердце и сосуды доставляют кислород и питательные вещества ко всем клеткам и уносят продукты обмена. Красные — артерии (от сердца), синие — вены (к сердцу).",
    does: ["Доставка кислорода и питания", "Вывод углекислого газа и продуктов обмена", "Перенос гормонов", "Иммунная защита", "Распределение тепла по телу"],
    facts: ["Крови у взрослого около 5 л (7–8% массы тела)", "В покое сердце перекачивает ~5 л в минуту — более 7 000 л в сутки", "Если вытянуть все сосуды в линию, по классической оценке выйдет ~100 000 км", "Диаметр аорты — около 2,5–3 см, капилляра — 5–10 мкм", "Эритроцит живёт около 120 дней"],
  },
};
export const LAYER_ORDER = ["skin", "muscles", "vessels", "organs", "skeleton"];

export function makeLayerMaterials() {
  return {
    bone: new THREE.MeshPhysicalMaterial({ color: 0xe8dcc4, roughness: 0.55, clearcoat: 0.25 }),
    skin: new THREE.MeshPhysicalMaterial({ color: 0xf0c8a8, roughness: 0.5, transparent: true, opacity: 0.28, depthWrite: false, clearcoat: 0.4 }),
    artery: new THREE.MeshPhysicalMaterial({ color: 0xe0303c, roughness: 0.35, clearcoat: 0.6, emissive: 0x400008 }),
    vein: new THREE.MeshPhysicalMaterial({ color: 0x3b6bd6, roughness: 0.35, clearcoat: 0.6, emissive: 0x050f30 }),
    organ: (c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.45, clearcoat: 0.5 }),
  };
}

function joints(P, s) {
  const S = V(s * P.sh, 1.42, -0.005), E = V(s * (P.sh + 0.07), 1.155, -0.01), W = V(s * (P.sh + 0.12), 0.925, 0.02);
  const H = V(s * P.hipX, 0.9, 0), K = V(s * (P.hipX + 0.005), 0.5, 0.01), A = V(s * P.hipX * 0.95, 0.09, -0.01);
  const hand = W.clone().add(W.clone().sub(E).normalize().multiplyScalar(0.075));
  return { S, E, W, H, K, A, hand };
}
// конусообразный сегмент конечности с закруглениями (для кожи)
function limbGeo(a, b, r0, r1, bulge = 0.1) {
  const pts = [], N = 24;
  for (let i = 0; i <= N; i++) {
    const t = i / N; let r = r0 + (r1 - r0) * t + Math.sin(Math.PI * t) * bulge * r0;
    const cap = 0.12;
    if (t < cap) r *= Math.sqrt(1 - Math.pow(1 - t / cap, 2));
    if (t > 1 - cap) r *= Math.sqrt(1 - Math.pow((t - 1 + cap) / cap, 2));
    pts.push(new THREE.Vector2(Math.max(r, 1e-4), t));
  }
  const g = new THREE.LatheGeometry(pts, 32), len = a.distanceTo(b);
  g.scale(1, len, 1);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), b.clone().sub(a).normalize()));
  g.translate(a.x, a.y, a.z);
  return g;
}
const tube = (pts, r, seg = 64) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), seg, r, 10, false);

export function buildLayers(body, sex, L) {
  const { P, R } = body;
  const out = {};
  const grp = (name) => { const g = new THREE.Group(); g.name = name; body.root.add(g); out[name] = g; return g; };
  const add = (g, geo, mat, layer) => { const m = new THREE.Mesh(geo, mat); m.userData.layer = layer; g.add(m); return m; };

  // ---------- СКЕЛЕТ ----------
  {
    const g = grp("skeleton"), b = L.bone, a = (geo) => add(g, geo, b, "skeleton");
    a(ellGeo(V(0, 1.695, 0.0), [0.074, 0.09, 0.088]));
    a(ellGeo(V(0, 1.625, 0.035), [0.052, 0.035, 0.05]));
    for (const s of [1, -1]) add(g, ellGeo(V(s * 0.03, 1.68, 0.075), [0.017, 0.015, 0.01]), L.organ(0x2a1d1a), "skeleton");
    // позвоночник с S-изгибом
    for (let i = 0; i < 24; i++) {
      const y = 0.97 + i * 0.026, z = -0.075 + 0.02 * Math.sin((y - 0.97) / 0.66 * Math.PI * 1.5);
      const w = 0.028 + (i < 5 ? 0.008 : i > 18 ? -0.006 : 0);
      a(new RoundedBoxGeometry(w, 0.018, 0.03, 2, 0.006).translate(0, y, z));
    }
    // крестец
    a(ellGeo(V(0, 0.92, -0.06), [0.045, 0.06, 0.025], [-0.3, 0, 0]));
    // рёбра
    for (let i = 0; i < 10; i++) {
      const y = 1.42 - i * 0.032, r = R(y + 0.01) * 0.86;
      for (const s of [1, -1]) {
        const pts = [];
        for (let k = 0; k <= 12; k++) {
          const th = Math.PI * 0.95 - k / 12 * (Math.PI * (i > 7 ? 0.6 : 0.88));
          pts.push(V(s * r * Math.sin(th), y - Math.sin(k / 12 * Math.PI) * 0.025 - k * 0.003, P.depth * r * Math.cos(th)));
        }
        a(tube(pts, 0.0055, 40));
      }
    }
    a(new RoundedBoxGeometry(0.028, 0.17, 0.012, 2, 0.005).translate(0, 1.33, P.depth * R(1.33) * 0.86 + 0.002));
    // таз
    for (const s of [1, -1]) {
      a(ellGeo(V(s * 0.085, 0.97, -0.01), [0.075, 0.06, 0.018], [0, s * 0.75, s * -0.3]));
      a(tube([V(s * 0.11, 0.93, 0.02), V(s * 0.07, 0.87, 0.045), V(s * 0.015, 0.86, 0.055)], 0.012, 16));
    }
    for (const s of [1, -1]) {
      const J = joints(P, s);
      // ключица, лопатка
      a(capsuleGeo(V(s * 0.02, 1.462, 0.068), V(s * (P.sh - 0.02), 1.455, 0.0), 0.008));
      a(ellGeo(V(s * (P.sh - 0.07), 1.36, -P.depth * R(1.36) * 0.9), [0.05, 0.07, 0.01], [0, s * 0.35, 0]));
      // руки
      a(ellGeo(J.S, [0.026, 0.026, 0.026]));
      a(capsuleGeo(J.S, J.E, 0.014));
      a(ellGeo(J.E, [0.022, 0.018, 0.02]));
      const f = V(0, 0, 0.012);
      a(capsuleGeo(J.E.clone().add(f), J.W.clone().add(f), 0.009));
      a(capsuleGeo(J.E.clone().sub(f), J.W.clone().sub(f), 0.008));
      const u2 = J.W.clone().sub(J.E).normalize();
      a(ellGeo(J.W.clone().add(u2.clone().multiplyScalar(0.025)), [0.02, 0.02, 0.03]));
      for (let k = 0; k < 5; k++) {
        const off = V(0, 0, -0.026 + k * 0.013), p0 = J.W.clone().add(u2.clone().multiplyScalar(0.045)).add(off);
        a(capsuleGeo(p0, p0.clone().add(u2.clone().multiplyScalar(k === 4 ? 0.045 : 0.075)).add(V(0, 0, k === 4 ? 0.02 : 0)), 0.004));
      }
      // ноги
      a(ellGeo(J.H.clone().add(V(-s * 0.012, 0.0, 0)), [0.024, 0.024, 0.024]));
      a(capsuleGeo(J.H.clone().add(V(s * 0.02, -0.03, 0)), J.K, 0.017));
      a(ellGeo(J.K, [0.03, 0.022, 0.028]));
      a(ellGeo(J.K.clone().add(V(0, 0, 0.032)), [0.018, 0.024, 0.008]));
      a(capsuleGeo(J.K.clone().add(V(-s * 0.005, -0.02, 0.008)), J.A, 0.014));
      a(capsuleGeo(J.K.clone().add(V(s * 0.025, -0.04, -0.01)), J.A.clone().add(V(s * 0.022, 0, -0.01)), 0.006));
      a(ellGeo(J.A.clone().add(V(0, -0.05, 0.05)), [0.032, 0.018, 0.1]));
    }
  }

  // ---------- ТКАНИ (КОЖА) ----------
  {
    const g = grp("skin"), m = L.skin, a = (geo) => add(g, geo, m, "skin");
    const prof = [];
    for (let y = 0.83; y <= 1.62; y += 0.01) {
      let r = R(y) + 0.028; if (y > 1.47) r = Math.max(0.062, R(y) + 0.015);
      if (y < 0.86) r *= Math.sqrt(Math.max(0, (y - 0.83) / 0.03));
      prof.push(new THREE.Vector2(r, y));
    }
    const tg = new THREE.LatheGeometry(prof, 48); tg.scale(1, 1, P.depth * 1.08); a(tg);
    a(ellGeo(V(0, 1.68, 0.01), [0.09, 0.115, 0.105]));
    for (const s of [1, -1]) {
      const J = joints(P, s);
      a(ellGeo(J.S.clone().add(V(s * 0.005, 0.005, 0)), [0.065, 0.06, 0.06]));
      a(limbGeo(J.S, J.E, 0.058 * (0.8 + P.bulk * 0.2), 0.045, 0.15));
      a(limbGeo(J.E, J.W, 0.047, 0.03, 0.12));
      a(ellGeo(J.hand, [0.028, 0.078, 0.052]));
      a(limbGeo(J.H.clone().add(V(0, 0.04, -0.01)), J.K, P.thigh * 1.65, 0.06, 0.05));
      a(limbGeo(J.K, J.A, 0.058, 0.035, 0.2));
      a(ellGeo(J.A.clone().add(V(0, -0.05, 0.05)), [0.048, 0.036, 0.122]));
    }
  }

  // ---------- ОРГАНЫ ----------
  {
    const g = grp("organs"), a = (geo, c) => add(g, geo, L.organ(c), "organs");
    a(ellGeo(V(0, 1.715, -0.005), [0.065, 0.06, 0.08]), 0xe7a0a8);
    a(ellGeo(V(0, 1.665, -0.055), [0.035, 0.02, 0.03]), 0xd88892);
    for (const s of [1, -1]) a(ellGeo(V(s * 0.07, 1.31, -0.005), [0.065, 0.12, 0.065], [0, 0, s * 0.1]), 0xe58a9a);
    a(ellGeo(V(0.018, 1.27, 0.035), [0.042, 0.055, 0.04], [0, 0, -0.5]), 0xb3202c);
    a(ellGeo(V(-0.055, 1.135, 0.02), [0.1, 0.05, 0.065], [0, 0, -0.25]), 0x8a2f2a);
    a(ellGeo(V(0.06, 1.125, 0.035), [0.06, 0.04, 0.04], [0, 0, 0.5]), 0xd98a6a);
    for (const s of [1, -1]) a(ellGeo(V(s * 0.06, 1.08, -0.05), [0.022, 0.04, 0.02], [0, 0, s * 0.2]), 0x9b3b36);
    // кишечник — свёрнутая трубка
    const pts = [];
    for (let i = 0; i <= 160; i++) { const t = i / 160, a2 = t * Math.PI * 14; pts.push(V(Math.cos(a2) * (0.06 + 0.02 * Math.sin(t * 9)), 1.06 - t * 0.12, 0.035 + Math.sin(a2) * 0.03)); }
    add(g, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 400, 0.011, 8, false), L.organ(0xe0a48a), "organs");
    add(g, tube([V(-0.07, 0.95, 0.03), V(-0.08, 1.06, 0.03), V(-0.06, 1.08, 0.04), V(0.06, 1.08, 0.04), V(0.08, 1.06, 0.03), V(0.07, 0.95, 0.03), V(0.02, 0.93, 0.02)], 0.016), L.organ(0xc98a72), "organs");
    a(ellGeo(V(0, 0.9, 0.035), [0.03, 0.025, 0.025]), 0xd9a070);
  }

  // ---------- КРОВЕНОСНАЯ СИСТЕМА ----------
  {
    const g = grp("vessels");
    const art = (pts, r) => add(g, tube(pts, r), L.artery, "vessels");
    const vein = (pts, r) => add(g, tube(pts.map(p => p.clone().add(V(Math.sign(p.x || 1) * 0.012, 0, -0.008))), r), L.vein, "vessels");
    const both = (pts, r) => { art(pts, r); vein(pts, r * 1.05); };
    // аорта и полые вены
    art([V(0.015, 1.27, 0.04), V(0.0, 1.36, 0.03), V(-0.01, 1.39, 0.0), V(0.0, 1.35, -0.04), V(0.0, 1.2, -0.045), V(0.0, 1.0, -0.035)], 0.011);
    add(g, tube([V(-0.03, 1.27, 0.03), V(-0.03, 1.4, 0.01), V(-0.03, 1.5, 0.0)], 0.011), L.vein, "vessels");
    add(g, tube([V(-0.03, 1.25, 0.02), V(-0.03, 1.1, -0.02), V(-0.025, 1.0, -0.02)], 0.011), L.vein, "vessels");
    for (const s of [1, -1]) {
      const J = joints(P, s);
      // сонные артерии и яремные вены → голова
      both([V(s * 0.012, 1.38, 0.01), V(s * 0.025, 1.5, 0.02), V(s * 0.035, 1.62, 0.02), V(s * 0.055, 1.7, 0.0), V(s * 0.04, 1.78, -0.02)], 0.006);
      // руки
      const u2 = J.W.clone().sub(J.E).normalize();
      both([V(s * 0.01, 1.38, 0.0), V(s * 0.09, 1.43, 0.0), J.S.clone().add(V(-s * 0.02, -0.03, 0.02)), J.E.clone().add(V(-s * 0.012, 0, 0.025)), J.W.clone().add(V(-s * 0.01, 0, 0.02)), J.hand.clone().add(u2.clone().multiplyScalar(0.03))], 0.005);
      // ноги
      both([V(0.0, 1.0, -0.035), V(s * 0.05, 0.93, 0.0), J.H.clone().add(V(-s * 0.02, -0.05, 0.05)), J.K.clone().add(V(-s * 0.025, 0.12, 0.02)), J.K.clone().add(V(0, 0, -0.035)), J.A.clone().add(V(0, 0.08, -0.025)), J.A.clone().add(V(0, -0.04, 0.09))], 0.0065);
      // ветви: почечные, межрёберные
      art([V(0, 1.08, -0.042), V(s * 0.05, 1.08, -0.05)], 0.004);
    }
  }
  out.skin.renderOrder = 5;
  return out;
}
