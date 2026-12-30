import { t, onLanguageChange, translate } from './i18n.js';
import { groupsFr, settingsFr } from './params-fr.js';
import { ChevronRight, ClipboardPaste, Copy, RadioTower, RotateCcw, Snowflake, Sun } from 'lucide';
import { icon } from './icons.js';
import { LIVE_GROUP, PARAMS, available, defaults, clean } from './params.js';

const STORE = 'drift-tuning-v1';
const caps = [0, 60, 30];
const el = (tag, props) => Object.assign(document.createElement(tag), props);
function bilingual(node, fr) {
  node.dataset.fr = fr;
  return node;
}

const normalize = text => text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function button(textContent, onclick, glyph) {
  const control = el('button', { type: 'button', textContent, onclick });
  if (glyph) control.prepend(icon(glyph, 14));
  return control;
}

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
  const note = el('small');
  const saved = () => t('Changes save automatically.', 'Les réglages s’enregistrent automatiquement.');
  note.textContent = saved();
  note.setAttribute('role', 'status');
  function save() {
    // Save overrides only, so new defaults still reach existing players.
    const changes = Object.entries(values()).filter(([key, value]) => value !== (base[key] ?? 0));
    try { localStorage.setItem(STORE, JSON.stringify(Object.fromEntries(changes))); }
    catch { note.textContent = t('Storage blocked. Changes last until reload.', 'Stockage bloqué. Les réglages seront perdus au rechargement.'); }
  }
  const bar = el('div', { className: 'bar' });
  const copy = button('Copy values', async () => {
    const text = JSON.stringify(values(), null, 1);
    try { await navigator.clipboard.writeText(text); note.textContent = t('Values copied.', 'Valeurs copiées.'); }
    catch { prompt(t('Copy these values', 'Copie ces valeurs'), text); }
  }, Copy);
  const paste = button('Paste', () => {
    const text = prompt(t('Paste copied values', 'Colle les valeurs copiées'));
    if (!text) return;
    try {
      const data = JSON.parse(text);
      if (!data || !Object.keys(base).some(k => Number.isFinite(data[k]))) throw Error();
      // Pasting another player's tuning must never opt this browser into remote requests.
      for (const key of conditions) data[key] = params[key];
      apply(data);
    } catch { note.textContent = t('Check the pasted values and try again.', 'Vérifie les valeurs collées et réessaie.'); }
  }, ClipboardPaste);
  bar.append(bilingual(copy, 'Copier'), bilingual(paste, 'Coller'), bilingual(button('Reset all', () => apply(base), RotateCcw), 'Réinitialiser'));
  const search = el('input', { type: 'search', placeholder: 'Find a setting…' });
  search.setAttribute('aria-label', 'Find a setting');
  const top = el('div', { className: 'tools' });
  search.dataset.frPlaceholder = 'Chercher un réglage…';
  search.dataset.frAriaLabel = 'Chercher un réglage';
  top.append(bilingual(el('h2', { textContent: 'Tuning' }), 'Réglages'), bar, note, search);
  root.append(top);
  const fps = el('div', { className: 'caps' });
  fps.setAttribute('role', 'group');
  fps.setAttribute('aria-label', 'Frame rate cap');
  const choices = caps.map(cap => button(cap ? cap + ' fps' : 'Uncapped', () => {
    settings.cap = cap; showCap(); save();
  }));
  const showCap = () => choices.forEach((b,i) => b.setAttribute('aria-pressed', String(caps[i] === settings.cap)));
  fps.dataset.frAriaLabel = 'Limite d’images par seconde';
  choices.forEach((choice, i) => bilingual(choice, caps[i] ? caps[i] + ' ips' : 'Sans limite'));
  fps.append(...choices);
  root.append(fps);
  showCap();

  const conditions = Object.keys(PARAMS).filter(key => PARAMS[key][0] === LIVE_GROUP);
  const liveKeys = conditions.filter(key => key !== 'sunny');
  const preset = el('div', { className: 'caps presets' });
  const presetSearch = 'live montreal sunny montreal summer midday dry winter dusk montreal en direct montreal au soleil ete midi sec soir d’hiver crepuscule';
  function setPreset(mode) {
    params.sunny = Number(mode === 'sunny');
    for (const key of liveKeys) params[key] = Number(mode === 'live' && available(key));
    for (const key of liveKeys) rows.get(key).show();
    note.textContent = mode === 'live' ? t('Check each source below for availability.', 'Vérifie la disponibilité de chaque source ci-dessous.')
      : params.sunny ? t('Summer midday · Clear sky · Dry roads', 'Midi en été · Ciel dégagé · Chaussée sèche') : t('Winter dusk restored.', 'Soir d’hiver rétabli.');
    save();
  }
  const liveButton = button('Live Montréal', () => setPreset('live'), RadioTower);
  const sunButton = button(PARAMS.sunny[1], () => setPreset('sunny'), Sun);
  const winterButton = button('Winter dusk', () => setPreset('winter'), Snowflake);
  preset.append(bilingual(liveButton, 'Montréal en direct'), bilingual(sunButton, settingsFr.sunny[0]), bilingual(winterButton, 'Soir d’hiver'));
  function showPreset() {
    const offline = liveKeys.every(key => !params[key]);
    liveButton.setAttribute('aria-pressed', String(liveKeys.every(key => !!params[key] === available(key))));
    sunButton.setAttribute('aria-pressed', String(offline && !!params.sunny));
    winterButton.setAttribute('aria-pressed', String(offline && !params.sunny));
  }

  function apply(data) {
    read(data);
    rows.forEach(row => row.show());
    showCap();
    note.textContent = data === base ? t('Defaults restored.', 'Réglages par défaut rétablis.') : t('Values applied.', 'Valeurs appliquées.');
    save();
  }
  function refresh(key) {
    rows.get(key)?.show();
    note.textContent = key === 'parkedDensity' ? t('Reload to update curb parking.', 'Recharge la page pour actualiser le stationnement.') : saved();
    save();
  }
  for (const [key, [group, name, initial, min, max, step, hint]] of Object.entries(PARAMS)) {
    if (key === 'sunny') continue;
    if (!city && !['Grip', 'Drift', 'Steering', 'Speed', 'Camera', 'Effects'].includes(group)) continue;
    if (!groups.has(group)) {
      const details = el('details', { open: group === (city ? LIVE_GROUP : 'Grip') });
      const summary = el('summary');
      summary.append(el('span', { textContent: group }), icon(ChevronRight));
      details.append(summary);
      if (group === LIVE_GROUP) details.append(preset);
      root.append(details);
      groups.set(group, details);
    }
    const details = groups.get(group);
    const title = details.querySelector('summary span');
    const row = el('div', { className: 'setting' });
    const id = 'tune-' + key;
    const live = group === LIVE_GROUP;
    const input = live ? el('input', { id, type: 'checkbox' }) : el('input', { id, type: 'range', min, max, step });
    const output = el('output');
    output.htmlFor.add(id);
    const reset = button('', () => { params[key] = initial; refresh(key); input.focus(); }, RotateCcw);
    const [labelFr, hintFr] = settingsFr[key];
    row.append(bilingual(el('label', { htmlFor: id, textContent: name }), labelFr));
    if (live) {
      row.classList.add('live');
      input.setAttribute('role', 'switch');
      input.disabled = !available(key);
      input.onchange = () => { params[key] = Number(input.checked); refresh(key); };
      row.append(input);
    } else {
      reset.setAttribute('aria-label', 'Reset ' + name + ' to ' + initial);
      reset.title = 'Reset to ' + initial;
      reset.dataset.frAriaLabel = 'Rétablir « ' + labelFr + ' » à ' + initial;
      reset.dataset.frTitle = 'Rétablir à ' + initial;
      input.oninput = () => { params[key] = input.valueAsNumber; refresh(key); };
      input.onpointerup = () => input.blur();
      input.ondblclick = () => { reset.click(); input.blur(); };
      row.append(output, reset, input);
    }
    if (hint) {
      row.append(bilingual(el('small', { id: id + '-help', textContent: hint }), hintFr));
      input.setAttribute('aria-describedby', id + '-help');
    }
    if (key === 'liveWeather') {
      const source = el('small');
      source.append(bilingual(el('span', { textContent: 'Data Source: ' }), 'Source : '), bilingual(el('a', { href: 'https://eccc-msc.github.io/open-data/en/licence/',
        target: '_blank', rel: 'noopener noreferrer', textContent: 'Environment and Climate Change Canada' }), 'Environnement et Changement climatique Canada'));
      row.append(source);
    }
    if (live) row.append(output);
    details.append(row);
    const show = () => {
      if (live) {
        input.checked = !!params[key];
        showPreset();
        if (!input.checked) output.textContent = '';
      } else {
        input.value = params[key];
        output.textContent = +params[key].toFixed(3);
      }
      row.classList.toggle('changed', params[key] !== initial);
      reset.disabled = params[key] === initial;
      const changed = details.querySelectorAll('.changed').length;
      title.textContent = t(group, groupsFr[group]) + (changed ? ' · ' + changed + t(' changed', changed === 1 ? ' modifié' : ' modifiés') : '');
    };
    rows.set(key, { row, show, output, text: normalize([group, name, hint, key, groupsFr[group], labelFr, hintFr, live ? presetSearch : ''].join(' ')) });
    show();
  }
  const empty = el('p', { textContent: 'No settings found.', hidden: true });
  root.append(bilingual(empty, 'Aucun réglage trouvé.'));
  translate(root);
  onLanguageChange(() => {
    note.textContent = saved();
    rows.forEach(row => row.show());
  });
  let previous;
  search.oninput = () => {
    const q = normalize(search.value.trim());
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
    preset.hidden = !!q && !presetSearch.includes(q);
    fps.hidden = !!q && !'frame rate cap fps uncapped limite images par seconde ips sans limite'.includes(q);
    empty.hidden = matches > 0 || !fps.hidden;
    root.scrollTop = 0;
  };
  bindPanelControls(root, search);
  function status(key, text) {
    const output = rows.get(key)?.output;
    if (output && output.textContent !== text) output.textContent = text;
  }
  return { refresh, status };
}

export function bindPanelControls(root, search) {
  // A pointer click can leave focus on a button, summary or switch, or
  // move it to a slider after reset. Keyboard activation keeps its focus.
  root.addEventListener('click', e => {
    const focused = root.ownerDocument.activeElement;
    if (e.detail > 0 && focused !== search && root.contains(focused)) focused.blur();
  });
  root.addEventListener('keydown', e => {
    // WASD already drives from non-text controls. Return focus too, so the
    // next Space or arrow reaches the car instead of activating a setting.
    if (e.target !== search && !e.metaKey && !e.ctrlKey && !e.altKey &&
        ['KeyW', 'KeyA', 'KeyS', 'KeyD'].includes(e.code)) e.target.blur();
    // Let keyup through so that controls held before focusing the panel release normally.
    if (e.target === search || ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Enter'].includes(e.code)) e.stopPropagation();
    if (e.key === 'Escape' && !e.isComposing) {
      e.stopPropagation();
      if (e.target === search && search.value) { e.preventDefault(); search.value = ''; search.oninput(); }
      else { document.getElementById('toggle').click(); document.getElementById('toggle').focus(); }
    }
  });
}
