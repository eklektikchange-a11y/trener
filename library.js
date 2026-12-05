// Eklektik Body — полная библиотека упражнений (data/exlib.json) и программ (data/programs.json).
// Подключение: app.js вызывает loadLibrary() после старта; до загрузки работает стартовый набор из data1/2/3.js.
// Демо-ролики: demos/<sex>/<id>.mp4 + .jpg, список готовых — demos/<sex>/index.json. Нет ролика → аккуратная заглушка;
// как только ролик отрендерен и выложен (index.json обновлён), он подхватывается без правки кода (SW — «сначала сеть»).
const EQ = { barbell: "bb", dumbbell: "db", kettlebell: "db", plate: "db", bodyweight: "bw", mat: "bw", wall: "bw", towel: "bw", door: "bw", chair: "bench",
  machine: "mc", cable: "mc", fitball: "bw", "ab-wheel": "bw", "ankle-weights": "band", band: "band", bar: "bar", "low-bar": "bar", "monkey-bars": "bar", "wall-bars": "bar",
  bench: "bench", box: "bench", "dip-bars": "pbars", stairs: "stairs",
  rings: "bar", suspension: "bw", "medicine-ball": "db", "jump-rope": "bw", strongman: "mc" };
const LVL = { beginner: 1, intermediate: 2, advanced: 3 };
const GRIP_RU = { pron: "прямой (ладони от себя / вниз)", sup: "обратный (ладони к себе / вверх)", neutral: "нейтральный (ладони друг к другу)", hammer: "нейтральный «молот»", mixed: "разнохват (одна сверху, одна снизу)", semi: "полунейтральный" };
const WIDTH_RU = { wide: "широкий — заметно шире плеч", close: "узкий — уже плеч", medium: "средний — чуть шире плеч" };
const STANCE_RU = { wide: "широкая постановка", narrow: "узкая постановка", sumo: "сумо", high: "стопы высоко", low: "стопы низко", toes_in: "носки внутрь", toes_out: "носки наружу" };
const KIND_RU = { c: "Базовое", i: "Изолирующее", b: "Свой вес", m: "Мобильность", s: "Растяжка", h: "Удержание", d: "Динамика", r: "Восстановление" };
const SPLIT_RU = { fullbody: "Всё тело", glute_focus: "Акцент ягодицы", upper_lower: "Верх / низ", bro: "Сплит по группам", ppl: "Тяни / толкай / ноги" };
const GOAL_RU = { hypertrophy: "Рост мышц", glutes: "Ягодицы", general: "Общая форма", strength: "Сила" };
const LEVEL_RU = { beginner: "Новичок", intermediate: "Средний", advanced: "Продвинутый" };
const DAYS_RU = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"];
const esc = s => String(s ?? "").replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);
const ru = x => (x && typeof x === "object") ? (x.ru || x.en || "") : (x || "");

export const LIB = { ready: false, ex: {}, legacy: {}, programs: [], meta: null, demos: { male: null, female: null } };

function toAppEx(x) {
  const steps = (x.cues?.ru || []).map(s => s.replace(/^\s*\d+[.)]\s*/, ""));
  const sets = x.category === "stretch" ? (x.dose?.hypertrophy || (x.hold ? `${x.hold.sec.join("–")} с` : "")) : (x.dose?.hypertrophy || "3 × 10–12");
  return { id: x.id, name: ru(x.name), nameEn: x.name?.en || "", eq: EQ[x.equip] || "bw", eqName: LIB.meta?.equipment?.[x.equip]?.ru || "",
    lvl: x.level || 1, sets, steps, mistakes: x.mistakes?.ru || [], loc: x.loc || [], pm: x.pm || [x.group], sm: x.sm || [], hl: x.hl || x.pm || [x.group], /* hl — что светится в демо (DEMIC: только рабочие мышцы) */
    lib: x, legacyId: x.legacyId || null };
}
// Подмешивает библиотеку в группы мышц приложения. Старые id (chest-4 …) остаются доступны как алиасы.
export function mergeLibrary(MUSCLES, EX_BY_ID) {
  const byG = {};
  for (const x of Object.values(LIB.ex)) (byG[x.group] ||= []).push(x);
  for (const m of MUSCLES) {
    const list = (byG[m.id] || []).sort((a, b) => (b.sexPriority?.m || 0) - (a.sexPriority?.m || 0) || (a.level || 1) - (b.level || 1));
    if (!list.length) continue;
    const old = m.ex, keep = old.filter(e => !Object.values(LIB.legacy).includes(e.id) && !list.some(x => x.legacyId === e.id));
    m.ex = list.map(toAppEx).concat(keep); // старые упражнения без аналога в библиотеке не теряются
    for (const e of m.ex) EX_BY_ID[e.id] = e;
    for (const e of old) if (LIB.legacy[e.id]) EX_BY_ID[e.id] = EX_BY_ID[LIB.legacy[e.id]];
  }
}
export function sortForSex(list, sex) { const k = sex === "female" ? "f" : "m"; return list.slice().sort((a, b) => ((b.lib?.sexPriority?.[k] || 0) - (a.lib?.sexPriority?.[k] || 0)) || a.lvl - b.lvl); }

export async function loadLibrary() {
  const [ex, pr] = await Promise.all([fetch("data/exlib.json").then(r => r.json()), fetch("data/programs.json").then(r => r.json())]);
  LIB.meta = ex.meta;
  for (const x of ex.exercises) { LIB.ex[x.id] = x; if (x.legacyId) LIB.legacy[x.legacyId] = x.id; }
  LIB.programs = pr.programs; LIB.ready = true;
  refreshDemos();
  return LIB;
}
// ---------- демо-ролики ----------
export function refreshDemos() {
  for (const s of ["male", "female"]) fetch(`demos/${s}/index.json`, { cache: "no-cache" }).then(r => r.ok ? r.json() : []).catch(() => [])
    .then(a => { LIB.demos[s] = new Set((Array.isArray(a) ? a : a.items || []).map(i => typeof i === "string" ? i : i.id)); document.dispatchEvent(new Event("trener:demos")); });
}
const hasDemo = (id, sex) => LIB.demos[sex]?.has(id);
const DEMO_CAP = "Демонстрация появится в ближайшем обновлении";
export function demoSlot(slot, id, sex) {
  if (!slot) return false;
  const lid = LIB.ex[id] ? id : LIB.legacy[id];
  if (lid && hasDemo(lid, sex)) {
    slot.innerHTML = `<video class="demo-v" src="demos/${sex}/${lid}.mp4" poster="demos/${sex}/${lid}.jpg" autoplay loop muted playsinline preload="metadata"></video>`;
    slot.classList.add("ready", "has-v"); return true;
  }
  slot.classList.remove("has-v");
  if (!slot.querySelector(".demo-soon")) slot.innerHTML = `<div class="demo-ph demo-soon"><span class="play">◷</span><span>${DEMO_CAP}</span></div>`;
  slot.classList.add("ready"); return true;
}
// превью в плитках: постер, если есть ролик
export function tilePreviews(root, sex) {
  root.querySelectorAll("[data-preview]").forEach(el => {
    const id = LIB.ex[el.dataset.preview] ? el.dataset.preview : LIB.legacy[el.dataset.preview];
    if (id && hasDemo(id, sex) && !el.querySelector("img")) el.insertAdjacentHTML("afterbegin", `<img class="ext-img" loading="lazy" alt="" src="demos/${sex}/${id}.jpg">`);
  });
}
// ---------- текст хвата / варианта / ошибок под техникой ----------
export function exExtra(e, sex) {
  const x = e.lib; if (!x) return "";
  const v = { ...(x.variant || {}), ...(x.anim?.o || {}) }, out = [];
  if (x.kind && KIND_RU[x.kind]) out.push(`<span class="tag">${KIND_RU[x.kind]}</span>`);
  if (e.eqName) out.push(`<span class="tag">${esc(e.eqName)}</span>`);
  const lines = [];
  if (v.grip && GRIP_RU[v.grip]) lines.push(`<b>Хват:</b> ${GRIP_RU[v.grip]}`);
  if (v.width && WIDTH_RU[v.width]) lines.push(`<b>Ширина хвата:</b> ${WIDTH_RU[v.width]}`);
  if (v.stance && STANCE_RU[v.stance]) lines.push(`<b>Постановка:</b> ${STANCE_RU[v.stance]}`);
  if (v.angle) lines.push(`<b>Угол скамьи:</b> ${v.angle > 0 ? "+" : ""}${v.angle}°`);
  if (ru(x.emphasis)) lines.push(`<b>Акцент:</b> ${esc(ru(x.emphasis))}`);
  if (ru(x.target)) lines.push(`<b>Тянется:</b> ${esc(ru(x.target))}`);
  if (x.hold?.breath) lines.push(`<b>Дыхание:</b> ${esc(x.hold.breath)}`);
  const dose = x.dose && x.category !== "stretch" ? `<div class="lib-dose"><span><b>Сила</b>${esc(x.dose.strength)}</span><span><b>Масса</b>${esc(x.dose.hypertrophy)}</span><span><b>Выносливость</b>${esc(x.dose.endurance)}</span></div>` : "";
  const fam = Object.values(LIB.ex).filter(y => y.family === x.family && y.group === x.group && y.id !== x.id && (y.loc || []).some(l => (x.loc || []).includes(l)));
  const famH = fam.length ? `<h4>Варианты</h4><div class="chips lib-var">${fam.slice(0, 10).map(y => `<button class="chip" data-libex="${y.id}" title="${esc(ru(y.emphasis))}">${esc(ru(y.name))}</button>`).join("")}</div>` : "";
  const faults = (x.faults || []).length ? `<h4>Ошибки техники</h4><ul class="lib-faults">${x.faults.map(f => `<li><span class="bad">✕</span> ${esc(ru(f.caption))}</li>`).join("")}</ul>` : "";
  return `<div class="lib-x">${out.length ? `<div class="tags">${out.join("")}</div>` : ""}${lines.length ? `<div class="exm lib-grip">${lines.join("<br>")}</div>` : ""}${dose}${faults}${famH}</div>`;
}
// ---------- программы ----------
let progFilter = { level: "all" };
export function programsFor(loc, sex) {
  const s = sex === "female" ? "f" : "m";
  return LIB.programs.filter(p => p.loc === loc && (p.sex === "any" || p.sex === s) && (progFilter.level === "all" || p.level === progFilter.level))
    .sort((a, b) => a.daysPerWeek - b.daysPerWeek || (LVL[a.level] || 1) - (LVL[b.level] || 1));
}
export function programList(loc, sex) {
  if (!LIB.ready) return `<div class="note">Загрузка программ…</div>`;
  const list = programsFor(loc, sex);
  const lv = ["all", "beginner", "intermediate"].map(k => `<button class="chip ${progFilter.level === k ? "on" : ""}" data-plv="${k}">${k === "all" ? "Все уровни" : LEVEL_RU[k]}</button>`).join("");
  return `<div class="chips prog-lv">${lv}</div>` + (list.length ? `<div class="prog-list">${list.map(p => `
    <button class="prog-c" data-prog="${p.id}"><div class="prog-n">${esc(ru(p.name))}</div>
      <div class="tags"><span class="tag">${p.daysPerWeek} дн/нед</span><span class="tag l${LVL[p.level] || 1}">${LEVEL_RU[p.level] || ""}</span><span class="tag">${SPLIT_RU[p.split] || p.split}</span>${p.duration ? `<span class="tag">${p.duration.weeks} нед · ~${p.duration.sessionMin} мин</span>` : ""}</div>
      <div class="prog-d">${esc(ru(p.desc))}</div></button>`).join("")}</div>` : `<div class="note">Для этого места и уровня программ пока нет.</div>`);
}
const exName = id => ru(LIB.ex[id]?.name) || id;
export function programView(id, sex) {
  const p = LIB.programs.find(q => q.id === id); if (!p) return "";
  const week = `<div class="prog-week">${p.schedule.map((d, i) => `<span class="${d === "-" ? "rest" : "on"}"><small>${DAYS_RU[i]}</small>${d === "-" ? "отдых" : esc(d)}</span>`).join("")}</div>`;
  const row = (x, cls = "") => `<button class="prog-ex ${cls}" data-libex="${x.ex}"><span class="pe-prev" data-preview="${x.ex}">${hasDemo(x.ex, sex) ? `<img alt="" loading="lazy" src="demos/${sex}/${x.ex}.jpg">` : `<i>${(LIB.ex[x.ex]?.category === "stretch") ? "🧘" : "🏋️"}</i>`}</span>
    <span class="pe-t"><b>${esc(exName(x.ex))}</b><small>${esc(x.sets)}${x.rest ? ` · отдых ${x.rest >= 60 ? (x.rest / 60).toString().replace(".", ",") + " мин" : x.rest + " с"}` : ""}</small></span><span class="ar">›</span></button>`;
  const days = p.days.map(d => `<div class="prog-day"><div class="pd-h"><b>День ${esc(d.key)}</b> · ${esc(ru(d.name))}</div>
    ${d.warmup ? `<div class="pd-sub">Разминка${ru(d.warmup.note) ? ` — ${esc(ru(d.warmup.note))}` : ""}</div>${(d.warmup.exercises || []).map(x => row(x, "wu")).join("")}` : ""}
    <div class="pd-sub">Основная часть</div>${d.exercises.map(x => row(x)).join("")}
    ${d.cooldown ? `<div class="pd-sub">Заминка${ru(d.cooldown.note) ? ` — ${esc(ru(d.cooldown.note))}` : ""}</div>${(d.cooldown.exercises || []).map(x => row(x, "wu")).join("")}` : ""}</div>`).join("");
  return `<div class="m-name" id="muscleTitle">${esc(ru(p.name))}</div>
    <div class="tags"><span class="tag">${p.daysPerWeek} дн/нед</span><span class="tag l${LVL[p.level] || 1}">${LEVEL_RU[p.level] || ""}</span><span class="tag">${GOAL_RU[p.goal] || p.goal}</span>${p.duration ? `<span class="tag">${p.duration.weeks} нед</span>` : ""}</div>
    <div class="m-func">${esc(ru(p.desc))}</div>${p.warning ? `<div class="note warn">⚠️ ${esc(ru(p.warning))}</div>` : ""}
    ${week}${days}${p.progression ? `<h4>Прогрессия</h4><div class="m-func">${esc(ru(p.progression))}</div>` : ""}`;
}
export function bindPrograms(root, { open, openEx, rerender }) {
  root.querySelectorAll("[data-plv]").forEach(b => b.onclick = () => { progFilter.level = b.dataset.plv; rerender(); });
  root.querySelectorAll("[data-prog]").forEach(b => b.onclick = () => open(b.dataset.prog));
  root.querySelectorAll("[data-libex]").forEach(b => b.onclick = e => { e.stopPropagation(); openEx(b.dataset.libex); });
}
