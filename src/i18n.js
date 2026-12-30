// Keep the original preference so existing English players stay in English.
const preference = 'drift-welcome-language';
let french = true;
try { french = localStorage.getItem(preference) !== 'en'; } catch { /* private mode */ }

export const isFrench = () => french;
export const t = (en, fr) => french ? fr : en;
const listeners = new Set();
export function onLanguageChange(fn) {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

const original = new WeakMap();
const attributes = ['title', 'aria-label', 'placeholder'];
const selector = ['[data-fr]', ...attributes.map(a => '[data-fr-' + a + ']')].join(',');

// Only translate explicitly marked static UI. Leave icons, keycaps, player
// input, place names and source data intact. Dynamic components use t().
export function translate(root = document) {
  if (root.documentElement) root.documentElement.lang = t('en', 'fr-CA');
  const nodes = root.querySelectorAll(selector);
  if (root.matches?.(selector)) translateNode(root);
  for (const node of nodes) translateNode(node);
}

function translateNode(node) {
  let en = original.get(node);
  if (!en) {
    en = {};
    original.set(node, en);
  }
  if (node.hasAttribute('data-fr')) {
    const text = [...node.childNodes].find(n => n.nodeType === 3 && n.data.trim());
    if (text) {
      en.text ??= text.data;
      text.data = t(en.text, node.getAttribute('data-fr'));
    }
  }
  for (const attr of attributes) {
    const fr = node.getAttribute('data-fr-' + attr);
    if (fr === null) continue;
    en[attr] ??= node.getAttribute(attr) ?? '';
    node.setAttribute(attr, t(en[attr], fr));
  }
}

export function setLanguage(lang) {
  french = lang !== 'en';
  try { localStorage.setItem(preference, t('en', 'fr-CA')); } catch { /* private mode */ }
  if (typeof document !== 'undefined') translate();
  for (const render of listeners) render();
}

if (typeof document !== 'undefined' && document.querySelectorAll) translate();
