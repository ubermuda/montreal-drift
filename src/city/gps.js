import { t, translate, onLanguageChange } from '../i18n.js';
// The GPS. G opens a search box; the chosen place gets a route on the maps, arrows on the road, a beam of light where it is,
// and a sign that says where to turn. Searching and route finding run in gps-worker.js; following the car is a few sums a frame.
import {
  ArrowUp, ArrowUpLeft, ArrowUpRight, Banknote, Coffee, CornerUpLeft, CornerUpRight, Flag, Fuel, Hamburger,
  Landmark, Map as MapIcon, MapPin, Navigation, ShoppingCart, Store, TrainFront, Undo2, X,
} from 'lucide';
import { icon } from '../icons.js';
import { gpsNote } from './gps-text.js';
import { align } from './elevation.js';
import * as THREE from 'three';
import { createFollower, spot } from './route.js';
import { createPicker } from './gps-picker.js';
import './city-dialog.css';
import './gps.css';

const MINT = 0x4dff9e;
const GAP = 9; const SHOWN = 16; // road arrows: metres apart, how many
const NEAR = 22; // this close along the route is there
const SIGNS = {
  ahead: ArrowUp, right: CornerUpRight, left: CornerUpLeft, 'bear-right': ArrowUpRight,
  'bear-left': ArrowUpLeft, back: Undo2, there: Flag,
};
const directions = () => ({ right: t('Turn right', 'Tourne à droite'), left: t('Turn left', 'Tourne à gauche'), 'bear-right': t('Keep right', 'Garde la droite'), 'bear-left': t('Keep left', 'Garde la gauche'), back: t('Turn back', 'Fais demi-tour') });
const metres = (m) => (m < 95 ? `${Math.max(0, Math.round(m / 10) * 10)} m` : m < 975 ? `${Math.round(m / 50) * 50} m` : `${(m / 1000).toFixed(1).replace('.', t('.', ','))} km`);
const el = (tag, props = {}, ...kids) => { const e = Object.assign(document.createElement(tag), props); e.append(...kids); return e; };

function createWorker() {
  const worker = new Worker(new URL('./gps-worker.js', import.meta.url), { type: 'module' }); const waiting = new Map(); let next = 1;
  const settle = (id, f) => { const w = waiting.get(id); waiting.delete(id); if (w) f(w); };
  worker.onmessage = ({ data }) => settle(data.id, (w) => (data.error ? w.no(new Error(data.error)) : w.yes(data.result)));
  worker.onerror = (e) => { for (const id of [...waiting.keys()]) settle(id, (w) => w.no(new Error(e.message || 'The GPS stopped'))); };
  return (message) => new Promise((yes, no) => { const id = next++; waiting.set(id, { yes, no }); worker.postMessage({ id, ...message }); });
}

/** Arrows lying on the road ahead, and a beam where the route ends. Two draw calls while guiding, none otherwise. */
function createMarks(scene, scale, height) {
  const v = (x, z) => [x, 0, z]; const shape = new THREE.BufferGeometry(); // a chevron pointing to -z
  const [a, b, c, d, e, f] = [v(0, -1.7), v(1.6, 0.1), v(1.6, 1.7), v(0, -0.1), v(-1.6, 1.7), v(-1.6, 0.1)];
  shape.setAttribute('position', new THREE.Float32BufferAttribute([a, d, b, b, d, c, a, f, d, f, e, d].flat(), 3));
  const paint = new THREE.MeshBasicMaterial({ color: MINT, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 });
  const arrows = new THREE.InstancedMesh(shape, paint, SHOWN); arrows.frustumCulled = false; arrows.renderOrder = 1;
  const tube = new THREE.CylinderGeometry(2.6, 2.6, 90, 20, 1, true).translate(0, 45, 0); const fade = new Float32Array(tube.attributes.position.count * 3); const tint = new THREE.Color(MINT);
  for (let i = 0; i < fade.length / 3; i++) tint.toArray(fade, i * 3), tube.attributes.position.getY(i) > 1 && fade.fill(0, i * 3, i * 3 + 3);
  tube.setAttribute('color', new THREE.BufferAttribute(fade, 3));
  const beam = new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.45, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); beam.frustumCulled = false;
  scene.add(arrows, beam); const o = new THREE.Object3D(); let first = -1; let warm = 2;
  // Drawn once at no size, so that the graphics card is ready for them before the first trip.
  o.scale.setScalar(0); o.updateMatrix(); for (let j = 0; j < SHOWN; j++) arrows.setMatrixAt(j, o.matrix); beam.scale.setScalar(0);
  return {
    idle() { if (warm && !--warm) { arrows.visible = beam.visible = false; beam.scale.setScalar(1); } },
    show(way) { warm = 0; beam.scale.setScalar(1); arrows.visible = beam.visible = !!way; first = -1; if (way) beam.position.set(way.end.x * scale, height(way.end.x * scale, way.end.z * scale), way.end.z * scale); },
    /** at: metres driven, i: the point of the route the car is at. The arrows stay put on the road; the ones passed go. */
    update(way, at, i, time) {
      paint.opacity = 0.75 + 0.15 * Math.sin(time * 5); const n = Math.ceil((at + 7) / GAP); if (n === first) return; first = n; let k = i;
      for (let j = 0; j < SHOWN; j++) {
        const far = (n + j) * GAP; const p = spot(way, far, k); k = p.i; const x = p.x * scale, z = p.z * scale;
        o.position.set(x, height(x, z) + 0.07, z); align(o, height, x, z, Math.atan2(-p.dx, -p.dz));
        o.scale.setScalar(far > way.total ? 0 : Math.min(1, (SHOWN - j) / 5)); o.updateMatrix(); arrows.setMatrixAt(j, o.matrix);
      }
      arrows.instanceMatrix.needsUpdate = true;
    },
  };
}

/** after: a promise to wait for before loading, so that the city comes first. credit: where to name the source of the addresses. more: places that are not in gps.json, [name, kind, x, z]. */
export function createGps({ scene, scale = 1, height, minimap, after, credit, more = [], resolveTeleport, teleport, cancelTeleport }) {
  const ask = createWorker(); const marks = createMarks(scene, scale, height); const car = { x: 0, z: 0, fx: 0, fz: -1 };
  let names = []; let loading = null; let to = null; let way = null; let follow = null; let busy = false; let asked = -9; let clock = 0; let trip = 0; let doneAt = Infinity;
  let say = directions();
  onLanguageChange(() => { say = directions(); });
  const load = () => (loading ??= ask({ load: new URL(`${import.meta.env.BASE_URL}city/gps.json`, location.href).href, more }).then((r) => {
    names = r.names;
    if (credit) {
      const source = el('span', {}, ' · ' + r.attribution);
      source.dataset.fr = ' · ' + r.attribution.replace(/^Addresses:/, 'Adresses :');
      translate(source);
      credit.append(source);
    }
    return true;
  }));
  Promise.resolve(after).then(load).catch(() => {});

  // --- The search box
  const input = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Address, street or place' }); const list = el('ul', { id: 'gps-list' }); const note = el('p');
  for (const [k, v] of Object.entries({ role: 'combobox', 'aria-label': 'Where to?', 'aria-controls': 'gps-list', 'aria-autocomplete': 'list', 'aria-expanded': 'false', autocorrect: 'off', autocapitalize: 'off' })) input.setAttribute(k, v);
  input.dataset.frPlaceholder = 'Adresse, rue ou lieu';
  input.dataset.frAriaLabel = 'Où vas-tu?';
  list.dataset.frAriaLabel = 'Lieux trouvés';
  input.setAttribute('aria-haspopup','grid');
  list.setAttribute('role','grid'); list.setAttribute('aria-label','Places found'); note.setAttribute('role','status');
  const action = (text, onclick, glyph) => {
    const control = el('button',{type:'button',textContent:text,onclick});
    if (glyph) control.prepend(icon(glyph, 15));
    return control;
  };
  const stop = action('Stop guiding me', () => { finish(); close(); }, X); stop.id = 'gps-stop';
  const map = action('Pick on map', () => picker.open(), MapIcon);
  const dismiss = action('', close, X);
  dismiss.setAttribute('aria-label', 'Close');
  const header = el('div',{className:'gps-bar'},el('strong',{},'Where to?'),map,dismiss);
  stop.dataset.fr = 'Arrêter le guidage';
  map.dataset.fr = 'Voir la carte';
  dismiss.dataset.frAriaLabel = 'Fermer';
  header.querySelector('strong').dataset.fr = 'Où vas-tu?';
  const nearby = el('div',{id:'gps-nearby'});
  nearby.setAttribute('role','group'); nearby.setAttribute('aria-label','Find nearby');
  nearby.dataset.frAriaLabel = 'À proximité';
  for (const [label,glyph,fr=label] of [
    ['Metro stores', ShoppingCart, 'Supermarchés Metro'], ['IGA', ShoppingCart], ['Provigo', ShoppingCart],
    ['Dépanneurs', Store], ['A&W', Hamburger], ['Second Cup', Coffee], ['Gas stations', Fuel, 'Stations-service'],
    ['Banks', Landmark, 'Banques'], ['Caisses', Landmark], ['ATMs', Banknote, 'Guichets'], ['Métro stations', TrainFront, 'Stations de métro'],
  ]) {
    const option = action(label, () => {
      input.value = t(label === 'Metro stores' ? 'Metro supermarket' : label, fr);
      input.focus(); input.select(); input.dispatchEvent(new Event('input'));
    }, glyph);
    option.dataset.fr = fr;
    if (label === 'Metro stores' || label === 'Métro stations') option.dataset.metro = '';
    nearby.append(option);
  }
  const search = el('section',{},header,input,nearby,list,note,stop);
  const box = el('dialog',{id:'gps-find',hidden:true},search);
  box.setAttribute('aria-label','GPS');
  const picker = resolveTeleport && teleport && createPicker({
    box, search, input, minimap, car, resolveTeleport, teleport, cancelTeleport, go, close,
    roads: async roads => { await load(); return ask({ roads }); },
    arrived: () => { finish(); close(); },
  });
  translate(box);
  map.hidden = !picker;
  box.oncancel = e => { e.preventDefault(); close(); };
  const button = el('button', { id: 'gps-open', type: 'button', ariaLabel: 'GPS' }, icon(Navigation, 18), el('kbd', { textContent: 'G' }), el('span', { textContent:'GPS' })); const hint = el('span', {}, button);
  document.getElementById('keys').append(hint);
  let items = []; let chosen = 0; let turn = 0; let enter = false; // enter: pressed before the answers to the last letters came

  function pick(i) { chosen = i; [...list.children].forEach((li, n) => { li.setAttribute('aria-selected', String(n === i)); if (n === i) li.scrollIntoView({ block: 'nearest' }); }); if (items.length) input.setAttribute('aria-activedescendant', `gps-${i}`); else input.removeAttribute('aria-activedescendant'); }
  function fill(found) {
    items = found; input.setAttribute('aria-expanded', String(!!found.length));
    list.replaceChildren(...found.map((r, i) => {
      const route = action('', () => go(r));
      route.append(el('b',{},r.label), el('small',{},gpsNote(r.note)+' · '+metres(r.away)), el('span',{},icon(Navigation, 15),t('Navigate', 'Itinéraire')));
      const cell = button => {
        const node = el('div',{},button); node.setAttribute('role','gridcell'); return node;
      };
      const li = el('li',{id:'gps-'+i},cell(route));
      if (r.id) li.dataset.place = r.id;
      li.setAttribute('role','row');
      if (picker) {
        const jump = action(t('Teleport', 'Téléporter'), () => picker.open(r), MapPin);
        jump.setAttribute('aria-label',t('Teleport to ', 'Se téléporter à ')+r.label+(r.id ? ' · '+gpsNote(r.note) : ''));
        li.append(cell(jump));
      }
      li.onpointermove = e => { if (e.pointerType === 'mouse' && chosen !== i) pick(i); };
      li.addEventListener('focusin', () => pick(i));
      return li;
    }));
    pick(0);
  }
  async function look() {
    const mine = ++turn; const query = input.value; enter = false; fill([]);
    const metro = /^m[eé]tro$/i.test(query.trim());
    nearby.hidden = !!query.trim() && !metro;
    if (!nearby.hidden) for (const option of nearby.children) {
      option.hidden = metro && !option.hasAttribute('data-metro');
    }
    if (!query.trim()) { note.textContent = t('Pick a nearby stop or try an address like 1455 Peel.', 'Choisis un lieu à proximité ou entre une adresse comme 1455 Peel.'); return; }
    note.textContent = t('Searching…', 'Recherche…');
    try {
      if (!names.length) { note.textContent = t('Loading addresses…', 'Chargement des adresses…'); await load(); }
      if (mine !== turn || box.hidden) return;
      const found = await ask({ search: { query, x: car.x, z: car.z } }); if (mine !== turn || box.hidden) return;
      fill(found); note.textContent = found.length ? '' : /^\s*\d+\s*$/.test(query) ? t('Now the street name', 'Ajoute le nom de la rue') : t('Nothing by that name on this map', 'Aucun résultat sur la carte');
      if (!search.hidden && enter && found.length) go(found[0]);
    } catch { if (mine === turn) { fill([]); note.textContent = t('The address list could not be loaded', 'Impossible de charger les adresses'); loading = null; } }
  }
  let findingStart = false;
  function open() {
    if (findingStart) { cancelTeleport?.(); sign.hidden = true; findingStart = false; }
    minimap.close(); box.hidden = false; stop.hidden = !to;
    input.value = ''; box.showModal(); input.focus(); look();
  }
  function close() {
    if (box.hidden || (picker?.moving && !cancelTeleport)) return;
    turn++; picker?.leave(); box.close(); box.hidden = true;
  }
  let opening = false; // G is still down from opening the box
  addEventListener('keydown', (e) => {
    if (e.code !== 'KeyG' || e.metaKey || e.ctrlKey || e.altKey || e.repeat || !box.hidden || e.target.matches?.('input[type=text], textarea')) return;
    e.preventDefault(); opening = true; open(); // or the g would be typed in the box
  });
  addEventListener('keyup', (e) => { if (e.code === 'KeyG') opening = false; });
  // What is typed here must not drive the car. Letting go of a key still gets through, for keys that were down before.
  box.addEventListener('keydown', (e) => {
    e.stopPropagation(); if (e.isComposing) return;
    if (opening && e.repeat && e.code === 'KeyG') { e.preventDefault(); return; }
    if (e.key === 'Escape') { e.preventDefault(); close(); return; }
    if (e.target !== input) return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); if (items.length) pick((chosen + (e.key === 'ArrowDown' ? 1 : items.length - 1)) % items.length); }
    if (e.key === 'Enter') { e.preventDefault(); if (fresh() && items[chosen]) go(items[chosen]); else enter = true; }
  });
  let answered = ''; const fresh = () => answered === input.value;
  input.oninput = () => { const v = input.value; look().then(() => { if (v === input.value) answered = v; }); };
  button.onclick = () => { if (box.hidden) open(); else close(); };
  box.addEventListener('pointerdown', e => {
    if (e.target !== box) return;
    const rect = box.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) close();
  });

  // --- The sign
  const turnIcon = el('div', { className: 'turn' }); const lines = [el('div', { className: 'line' }), el('div', { className: 'line' })]; const foot = el('small'); const sign = el('div', { id: 'gps-sign', hidden: true }, turnIcon, el('div', {}, ...lines), foot);
  document.body.append(sign, box); let drawn = '';
  function tell(kind, first, second, third, now = false) {
    if (kind !== drawn) {
      drawn = kind;
      const arrow = icon(SIGNS[kind], 34);
      if (kind === 'back') arrow.style.transform = 'rotate(-90deg)';
      turnIcon.replaceChildren(arrow);
    }
    if (lines[0].textContent !== first) lines[0].textContent = first;
    if (lines[1].textContent !== second) lines[1].textContent = second;
    if (foot.textContent !== third) foot.textContent = third;
    sign.classList.toggle('now', now); sign.hidden = false;
  }

  // --- Guiding
  function finish() { trip++; to = way = follow = null; busy = false; doneAt = Infinity; marks.show(null); minimap.route(null); sign.hidden = true; }
  function go(place) { close(); finish(); to = place; asked = -9; tell('ahead', t('Finding the way', 'Calcul de l’itinéraire…'), place.label, ''); }
  async function plan() {
    busy = true; asked = clock; const mine = trip;
    try {
      const found = await ask({ route: { x: car.x, z: car.z, fx: car.fx, fz: car.fz, to: { x: to.x, z: to.z, street: to.street } } }); if (mine !== trip) return;
      if (!found) { finish(); tell('ahead', t('No way there', 'Destination inaccessible'), t('by road', 'par la route'), ''); doneAt = clock + 4; return; }
      way = Object.assign(found, { i: 0 }); follow = createFollower(way); marks.show(way); minimap.route(way);
    } catch { if (mine === trip) { finish(); tell('ahead', t('No GPS', 'GPS indisponible'), t('Something went wrong', 'Une erreur est survenue'), ''); doneAt = clock + 4; } } finally { if (mine === trip) busy = false; }
  }

  const side = () => (way.side > 0 ? t('On your right', 'À ta droite') : way.side < 0 ? t('On your left', 'À ta gauche') : '');

  const gps = {
    search(query) {
      open();
      input.value = query;
      input.oninput();
    },
    notice(title, detail, seconds = 7) {
      if (to || !box.hidden) return;
      findingStart = seconds === Infinity;
      tell('there', title, detail, '');
      doneAt = performance.now()/1000 + seconds;
    },
    /** While true the game should stand still. */
    get typing() { return !box.hidden; },
    /** Once a frame, with the car's place in the game and where its nose points. */
    update(x, z, yaw, dt, time) {
      clock = time; Object.assign(car, { x: x / scale, z: z / scale, fx: -Math.sin(yaw), fz: -Math.cos(yaw) });
      if (clock > doneAt) { doneAt = Infinity; sign.hidden = true; }
      if (!to) { marks.idle(); return; }
      if (!way) { if (!busy) plan(); return; }
      const f = follow.update(car.x, car.z, dt); way.i = f.i; const left = way.total - f.at;
      if (left < NEAR && f.off < 26) {
        const { label } = to; const at = side(); const { gap } = way; finish();
        if (gap > 60) tell('there', t('End of the road', 'Fin de la route'), `${metres(gap)} ${at.toLowerCase()}`, label); else tell('there', t('You have arrived', 'Te voilà à destination'), at, label);
        doneAt = clock + 5; return;
      }
      if (f.lost && !busy && clock - asked > 1.5) plan();
      marks.update(way, f.at, f.i, time);
      const dest = `${to.label} · ${metres(left)}`; const here = spot(way, f.at, f.i);
      if (f.off < 26 && here.dx * car.fx + here.dz * car.fz < -0.5) { tell('back', t('Turn around', 'Fais demi-tour'), t('The other way', 'Dans l’autre sens'), dest); return; }
      const n = way.turns.findIndex((t) => t.at > f.at + 2); const next = way.turns[n];
      if (!next) { tell('ahead', metres(left), side() || t('Straight ahead', 'Tout droit'), dest); return; }
      const gap = next.at - f.at; const then = way.turns[n + 1]; const after = then && then.at - next.at < 90 ? t(' · then ', ' · puis ') + say[then.kind].toLowerCase() : '';
      tell(next.kind, metres(gap), names[next.name] ?? say[next.kind], dest + after, gap < 70);
    },
  };
  if (new URLSearchParams(location.search).has('measure')) window.__gps = { gps, state: () => ({ to, way, busy, typing: gps.typing }), go, finish, ask };
  return gps;
}
