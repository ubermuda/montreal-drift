import { PARAMS, defaults, clean } from './params.js';

const STORE = 'drift-tuning-v1';
const caps = [0, 60, 30];
const el = (tag, props) => Object.assign(document.createElement(tag), props);
const button = (textContent, onclick) => el('button', { type: 'button', textContent, onclick });

/** The same live object is shared with simulation and rendering, including after a reset. */
export function createPanel(root, params, settings, city = false) {
  const base = defaults();
  const rows = new Map(), groups = new Map();
  const read = (data) => {
    Object.assign(params, clean(data));
    settings.cap = caps.includes(data?.cap) ? data.cap : 0;
  };
  try { read(JSON.parse(localStorage.getItem(STORE))); } catch { /* storage blocked or corrupt */ }
  const values = () => ({ ...params, cap: settings.cap });
  const note = el('small', { textContent: 'Changes save automatically.' });
  note.setAttribute('role', 'status');
  function save() {
    // Save overrides only, so new defaults still reach existing players.
    const changes = Object.entries(values()).filter(([key, value]) => value !== (base[key] ?? 0));
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(changes))); }
    catch { note.textContent = 'Storage blocked. Changes last until reload.'; }
  }
  const bar = el('div', { className: 'bar' });
  const copy = button('Copy values', async () => {
    const text = JSON.stringify(values(), null, 1);
    try { await navigator.clipboard.writeText(text); note.textContent = 'Values copied.'; }
    catch { prompt('Copy these values', text); }
  });
  const paste = button('Paste', () => {
    const text = prompt('Paste copied values');
    if (!text) return;
    try {
      const data = JSON.parse(text);
      if (!data || !Object.keys(base).some(k => Number.isFinite(data[k]))) throw Error();
      apply(data);
    } catch { note.textContent = 'Check the pasted values and try again.'; }
  });
  bar.append(copy, paste, button('Reset all', () => apply(base)));
  const search = el('input', { type: 'search', placeholder: 'Find a setting…' });
  search.setAttribute('aria-label', 'Find a setting');
  const top = el('div', { className: 'tools' });
  top.append(el('h2', { textContent: 'Tuning' }), bar, note, search);
  root.append(top);
  const fps = el('div', { className: 'caps' });
  fps.setAttribute('role', 'group');
  fps.setAttribute('aria-label', 'Frame rate cap');
  const choices = caps.map(cap => button(cap ? cap + ' fps' : 'Uncapped', () => {
    settings.cap = cap; showCap(); save();
  }));
  const showCap = () => choices.forEach((b,i) => b.setAttribute('aria-pressed', String(caps[i] === settings.cap)));
  fps.append(...choices);
  root.append(fps);
  showCap();

  function apply(data) {
    read(data);
    rows.forEach(row => row.show());
    showCap();
    note.textContent = data === base ? 'Defaults restored.' : 'Values applied.';
    save();
  }
  function refresh(key) {
    rows.get(key)?.show();
    note.textContent = key === 'parkedDensity' ? 'Reload to update curb parking.' : 'Changes save automatically.';
    save();
  }
  for (const [key, [group, name, initial, min, max, step, hint]] of Object.entries(PARAMS)) {
    if (!city && !['Grip', 'Drift', 'Steering', 'Speed', 'Camera', 'Effects'].includes(group)) continue;
    if (!groups.has(group)) {
      const details = el('details', { open: group === 'Grip' });
      const summary = el('summary', { textContent: group });
      details.append(summary);
      root.append(details);
      groups.set(group, details);
    }
    const details = groups.get(group);
    const row = el('div', { className: 'setting' });
    const id = 'tune-' + key;
    const input = el('input', { id, type: 'range', min, max, step });
    const output = el('output');
    output.htmlFor.add(id);
    const reset = button('↺', () => { params[key] = initial; refresh(key); input.focus(); });
    reset.setAttribute('aria-label', 'Reset ' + name + ' to ' + initial);
    reset.title = 'Reset to ' + initial;
    input.oninput = () => { params[key] = input.valueAsNumber; refresh(key); };
    input.onpointerup = () => input.blur();
    input.ondblclick = () => reset.click();
    row.append(el('label', { htmlFor: id, textContent: name }), output, reset, input);
    if (hint) {
      row.append(el('small', { id: id + '-help', textContent: hint }));
      input.setAttribute('aria-describedby', id + '-help');
    }
    details.append(row);
    const show = () => {
      input.value = params[key];
      output.textContent = +params[key].toFixed(3);
      row.classList.toggle('changed', params[key] !== initial);
      reset.disabled = params[key] === initial;
      const changed = details.querySelectorAll('.changed').length;
      details.firstChild.textContent = changed ? group + ' · ' + changed + ' changed' : group;
    };
    rows.set(key, { row, show, text: [group, name, hint, key].join(' ').toLowerCase() });
    show();
  }
  const empty = el('p', { textContent: 'No settings found.', hidden: true });
  root.append(empty);
  let previous;
  search.oninput = () => {
    const q = search.value.trim().toLowerCase();
    if (q && !previous) previous = new Set([...groups.values()].filter(d => d.open));
    let matches = 0;
    for (const { row, text } of rows.values()) {
      row.hidden = !text.includes(q);
      if (!row.hidden) matches++;
    }
    for (const details of groups.values()) {
      details.hidden = !details.querySelector('.setting:not([hidden])');
      if (q || previous) details.open = q ? !details.hidden : previous.has(details);
    }
    if (!q) previous = null;
    fps.hidden = !!q && !'frame rate cap fps uncapped'.includes(q);
    empty.hidden = matches > 0 || !fps.hidden;
    root.scrollTop = 0;
  };
  root.addEventListener('keydown', e => {
    // Let keyup through so that controls held before focusing the panel release normally.
    if (e.target === search || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) e.stopPropagation();
    if (e.key === 'Escape' && !e.isComposing) {
      e.stopPropagation();
      if (e.target === search && search.value) { e.preventDefault(); search.value = ''; search.oninput(); }
      else { document.getElementById('toggle').click(); document.getElementById('toggle').focus(); }
    }
  });
  return { refresh };
}
