import { PARAMS, defaults, clean } from './params.js';
const STORE = 'drift-tuning-v1';

/** Builds the slider panel. `params` is edited in place, so changes apply at once. */
export function createPanel(root, params, settings) {
  try { Object.assign(params, clean(JSON.parse(localStorage.getItem(STORE)))); } catch { /* no saved values */ }
  const base = defaults();
  const rows = {};
  // Only what was changed, so better defaults still arrive later.
  const changed = () => Object.fromEntries(Object.entries(params).filter(([k, v]) => v !== base[k]));
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(changed())); } catch { /* storage blocked */ } };
  const show = (k) => {
    const { label, input, output } = rows[k];
    input.value = params[k]; output.textContent = +params[k].toFixed(3);
    label.classList.toggle('changed', params[k] !== base[k]);
  };
  const el = (tag, props) => Object.assign(document.createElement(tag), props);

  const bar = el('div', { className: 'bar' });
  const copy = el('button', { type: 'button', textContent: 'Copy values' });
  copy.onclick = async () => {
    const text = JSON.stringify(params, null, 1);
    try { await navigator.clipboard.writeText(text); copy.textContent = 'Copied'; } catch { prompt('Copy these values:', text); }
    setTimeout(() => { copy.textContent = 'Copy values'; }, 1500);
    copy.blur();
  };
  const paste = el('button', { type: 'button', textContent: 'Paste' });
  paste.onclick = () => {
    paste.blur();
    const text = prompt('Paste copied values:');
    if (!text) return;
    try { Object.assign(params, clean(JSON.parse(text))); } catch { alert('Those are not copied values.'); return; }
    Object.keys(PARAMS).forEach(show); save();
  };
  const reset = el('button', { type: 'button', textContent: 'Reset all' });
  reset.onclick = () => { Object.assign(params, base); Object.keys(PARAMS).forEach(show); save(); reset.blur(); };
  const cap = el('select', { title: 'Frame rate cap' });
  cap.setAttribute('aria-label', 'Frame rate cap');
  for (const [v, t] of [[0, 'No fps cap'], [60, '60 fps'], [30, '30 fps']]) cap.append(el('option', { value: v, textContent: t }));
  cap.onchange = () => { settings.cap = +cap.value; cap.blur(); };
  bar.append(copy, paste, reset, cap);
  root.append(bar, el('small', { textContent: 'Double-click a slider to reset it. Orange means changed.' }));

  let group = '';
  for (const [k, [g, name, , min, max, stepBy, hint]] of Object.entries(PARAMS)) {
    if (g !== group) { root.append(el('h2', { textContent: g })); group = g; }
    const label = el('label'); const output = el('output');
    const input = el('input', { type: 'range', min, max, step: stepBy });
    input.oninput = () => { params[k] = +input.value; show(k); save(); };
    input.onpointerup = () => input.blur(); // give the arrow keys back to the car
    input.ondblclick = () => { params[k] = base[k]; show(k); save(); };
    label.append(el('span', { textContent: name }), output, input);
    if (hint) label.append(el('small', { textContent: hint }));
    rows[k] = { label, input, output };
    root.append(label); show(k);
  }
  return { refresh: (k) => { show(k); save(); } };
}
