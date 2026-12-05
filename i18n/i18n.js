// Локализация: язык интерфейса (ru — по умолчанию, uk, en), сохраняется в localStorage.
// UI — строки интерфейса (переведены полностью). NAMES — названия слоёв, групп, мышц.
// CONTENT — переводы содержимого карточек по стабильным ключам (см. README, раздел «Переводы»);
// если перевода нет, показывается русский текст.
import { UI } from "./ui.js";
import { NAMES } from "./names.js";
import { CONTENT_UK } from "./content-uk.js";
import { CONTENT_EN } from "./content-en.js";

export const LANGS = [["ru", "Русский", "RU"], ["uk", "Українська", "UA"], ["en", "English", "EN"]];
const KEY = "trener-lang";
const CONTENT = { ru: {}, uk: CONTENT_UK, en: CONTENT_EN };
export let lang = (() => { try { const l = localStorage.getItem(KEY); return LANGS.some(x => x[0] === l) ? l : "ru"; } catch { return "ru"; } })();
const listeners = [];
export function onLang(f) { listeners.push(f); }
export function setLang(l) {
  if (!LANGS.some(x => x[0] === l) || l === lang) return;
  lang = l; try { localStorage.setItem(KEY, l); } catch {}
  document.documentElement.lang = l;
  applyStatic(); listeners.forEach(f => f(l));
}
// строка интерфейса; {x} подставляется из vars
export function t(key, vars) {
  let s = UI[lang]?.[key] ?? UI.ru[key] ?? key;
  if (vars) for (const k in vars) s = s.replaceAll("{" + k + "}", vars[k]);
  return s;
}
// название (слой, группа, мышца, зона…): NAMES[kind][id] = { ru, uk, en }
export function nm(kind, id, fallback = "") { const e = NAMES[kind]?.[id]; return (e && (e[lang] ?? e.ru)) ?? fallback; }
// содержимое: ключ вида "layer.skeleton.lead", "muscle.chest.func", "ex.chest-1.name"; ru — исходный текст
export function tc(key, ru) { return lang === "ru" ? ru : (CONTENT[lang][key] ?? ru); }
export const hasContent = key => lang === "ru" || key in CONTENT[lang];
// статичный HTML: data-i18n="key" (текст), data-i18n-attr="attr:key;attr2:key2"
export function applyStatic(root = document) {
  root.querySelectorAll("[data-i18n]").forEach(el => { el.textContent = t(el.dataset.i18n); });
  root.querySelectorAll("[data-i18n-html]").forEach(el => { el.innerHTML = t(el.dataset.i18nHtml); });
  root.querySelectorAll("[data-i18n-attr]").forEach(el => el.dataset.i18nAttr.split(";").forEach(p => { const [a, k] = p.split(":"); el.setAttribute(a, t(k)); }));
  document.title = t("doc.title");
}
document.documentElement.lang = lang;
