import { t, onLanguageChange } from '../i18n.js';
// The minimap, drawn from the street lines and parks in the tiles. North is always up.
// Small: the streets around the car, on a canvas a bit larger than its window that slides along and is only redrawn
// every hundred metres or so. Enlarged (M): the main streets of a few kilometres around, and the whole island on a second press.
// Those come from overview.json; tiles come and go with the car.
import { MapPin, Navigation2 } from 'lucide';
import { icon } from '../icons.js';
import { UNIT } from './format.js';
import { NAMES } from './models.js';

const ACROSS = 400; // metres shown while small
const AREA = 7000; // metres shown when enlarged once
const SPARE = 1.7; // how much larger than its window the small canvas is
const C = { ground: '#191725', park: '#2f6156', ice: '#3b6c9c', lane: '#615a79', street: '#c5bfd1', main: '#faf6ed', here: '#ffbd85', edge: '#191725', name: '#ffffff', metro: '#4fc3ff' };
const WAY = '#4dff9e'; // the GPS route and its pin
const FILLS = { 3: C.park, 6: C.ice }; // by surface kind
const METRO = NAMES.indexOf('metro sign');
const RANK = { service: 0, living_street: 1, residential: 1, unclassified: 1, tertiary: 2, secondary: 3, primary: 3, trunk: 3, motorway: 3 };
const LEAST = [null, [0, 0.45, 1.2, 2.2], [0, 0, 0.4, 1]]; // thinnest lines when enlarged once and twice
const LOOK = [[C.lane, 1.5], [C.street, 4], [C.street, 5], [C.main, 7]]; // colour and thinnest line on the small map, by rank
const FONT = 'system-ui, sans-serif';
export const short = (name) => name.replace(/^(Rue|Avenue|Boulevard|Place|Chemin|Côte|Autoroute) (de la |du |des |de |d'|d’)?/, '').replace(/ (Ouest|Est)$/, '');

/** The part of a segment inside a rectangle, or null. */
export function clip(ax, ay, bx, by, x0, y0, x1, y1) {
  let from = 0; let to = 1; const dx = bx - ax; const dy = by - ay;
  for (const [d, gap] of [[-dx, ax - x0], [dx, x1 - ax], [-dy, ay - y0], [dy, y1 - ay]]) {
    if (d === 0) { if (gap < 0) return null; } else if (d < 0) from = Math.max(from, gap / d); else to = Math.min(to, gap / d);
  }
  return from < to ? [ax + dx * from, ay + dy * from, ax + dx * to, ay + dy * to] : null;
}

export function createMinimap(box, { bounds, scale = 1, labels = [] }) {
  const el = (tag, className) => { const e = document.createElement(tag); e.className = className; return e; };
  const canvas = el('canvas', 'picture'); const arrow = el('i', 'arrow'); const north = el('span', 'north'); north.textContent = 'N';
  arrow.append(icon(Navigation2, 34));
  box.append(canvas, arrow, north);
  const pin = el('i', 'arrow pin'); pin.append(icon(MapPin, 26)); pin.hidden = true; box.append(pin);
  let way = null; // the GPS route: { points: [x, z, ...], i: how far along the car is, end: { x, z } }
  const base = document.createElement('canvas'); // the enlarged map without the route, which changes all the time
  let c = canvas.getContext('2d'); let tiles = []; let overview = null; // each: { x0, z0, x1, z1, fills, streets, metro }
  const wide = bounds.x1 - bounds.x0; const deep = bounds.z1 - bounds.z0;
  let big = 0; let stale = true; let based = false; let width = 0; let height = 0; let here = null;
  let view = { x: 0, z: 0, k: 1, w: 0, h: 0 }; // north-west corner in metres, pixels per metre, canvas size

  function addTile(tile, cx, cz, size) {
    const { verts, index } = tile; const fills = [];
    for (const kind in FILLS) {
      const path = new Path2D(); let any = false;
      for (let i = 0; i < index.length; i += 3) {
        if (verts[index[i] * 4 + 3] >> 8 !== +kind) continue;
        for (let n = 0; n < 3; n++) { const v = index[i + n] * 4; path[n ? 'lineTo' : 'moveTo'](cx + verts[v] / UNIT, cz + verts[v + 2] / UNIT); }
        path.closePath(); any = true;
      }
      if (any) fills.push([FILLS[kind], path]);
    }
    const streets = tile.streets.map(([name, kind, metres, line]) => {
      const path = new Path2D(); for (let i = 0; i < line.length; i += 2) path[i ? 'lineTo' : 'moveTo'](line[i], line[i + 1]);
      return { name, rank: kind === 'service' && metres > 5 ? 1 : RANK[kind] ?? 1, metres, line, path };
    });
    tiles.push({ x0: cx - size / 2, z0: cz - size / 2, x1: cx + size / 2, z1: cz + size / 2, fills, streets, metro: tile.props.filter((p) => p.type === METRO).map((p) => [cx + p.x, cz + p.z]) });
    stale = true; if (big < 2) based = false;
  }
  function removeTile(cx, cz) { tiles = tiles.filter((t) => (t.x0 + t.x1) / 2 !== cx || (t.z0 + t.z1) / 2 !== cz); }

  /** data: overview.json. Kept in the same shape as one very large tile. */
  let ready;
  const overviewReady = new Promise(resolve => { ready = resolve; });
  function setOverview(data) {
    const trace = (path, line) => { for (let i = 0; i < line.length; i += 2) path[i ? 'lineTo' : 'moveTo'](line[i], line[i + 1]); return path; };
    const area = (rings) => { const path = new Path2D(); for (const r of rings) { trace(path, r); path.closePath(); } return path; };
    overview = { fills: [[C.ground, area(data.land)], [C.park, area(data.parks)]], metro: [], streets: data.streets.map(([name, kind, line]) => ({ name, rank: RANK[kind] ?? 1, metres: 0, line, path: trace(new Path2D(), line) })) };
    stale = true; based = false; ready();
  }

  function paint() {
    if (!big) { draw(); route(); names(); stale = false; return; }
    if (!based) { const screen = c; c = base.getContext('2d'); draw(); names(); c = screen; based = true; }
    fit(canvas); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(base, 0, 0); route(); stale = false;
  }
  const ratio = () => Math.min(devicePixelRatio, 2); const plain = () => c.setTransform(ratio(), 0, 0, ratio(), 0, 0);
  const metres = () => { const s = ratio() * view.k; c.setTransform(s, 0, 0, s, -view.x * s, -view.z * s); };
  function fit(to) {
    const { w, h } = view; const r = ratio(); if (to.width === Math.round(w * r) && to.height === Math.round(h * r)) return;
    to.width = Math.round(w * r); to.height = Math.round(h * r); to.style.width = `${w}px`; to.style.height = `${h}px`;
  }
  function route() {
    if (!way) return; const { k } = view; metres(); c.lineCap = c.lineJoin = 'round';
    c.beginPath(); for (let i = way.i * 2; i < way.points.length; i += 2) c[i > way.i * 2 ? 'lineTo' : 'moveTo'](way.points[i], way.points[i + 1]);
    c.strokeStyle = C.edge; c.lineWidth = (big ? 7 : 11) / k; c.stroke(); c.strokeStyle = WAY; c.lineWidth = (big ? 4 : 6) / k; c.stroke();
  }
  let shown = [];
  function draw() {
    const { x, z, k, w, h } = view; fit(c.canvas);
    plain(); c.fillStyle = big && !overview ? C.ground : C.ice; c.fillRect(0, 0, w, h); metres();
    const inView = big > 1 ? [] : tiles.filter((t) => t.x1 > x - 20 && t.z1 > z - 20 && t.x0 < x + w / k + 20 && t.z0 < z + h / k + 20);
    shown = big && overview ? [overview, ...inView] : inView;
    if (!big) { c.fillStyle = C.ground; for (const t of inView) c.fillRect(t.x0 - 0.5, t.z0 - 0.5, t.x1 - t.x0 + 1, t.z1 - t.z0 + 1); }
    for (const t of shown) for (const [colour, path] of t.fills) { c.fillStyle = c.strokeStyle = colour; c.lineWidth = 0.6 / k; c.fill(path); if (t !== overview) c.stroke(path); }
    c.lineCap = c.lineJoin = 'round';
    const line = (s, least) => Math.max(s.metres + (s.rank > 2 ? 3 : 0), (big ? LEAST[big][s.rank] : least) / k); // wide enough to join the two halves of a divided road
    // Smaller streets first, each rank with a dark edge so that crossings stay clear. Lanes would only be noise on the whole city.
    for (let rank = big ? 1 : 0; rank < 4; rank++) {
      const [colour, least] = LOOK[rank];
      const mine = shown.flatMap((t) => t.streets.filter((s) => s.rank === rank));
      if (!big) { c.strokeStyle = C.edge; for (const s of mine) { c.lineWidth = line(s, least) + 3 / k; c.stroke(s.path); } }
      c.strokeStyle = colour; for (const s of mine) { c.lineWidth = line(s, least); c.stroke(s.path); }
    }
    if (here && !big) { c.strokeStyle = C.here; for (const t of shown) for (const s of t.streets) if (s.name === here) { c.lineWidth = line(s, LOOK[s.rank][1]); c.stroke(s.path); } }
  }
  function names() {
    const { x, z, k } = view;
    plain();
    for (const t of shown) for (const [mx, mz] of t.metro) {
      const a = (mx - x) * k; const b = (mz - z) * k; const r = big ? 2.5 : 7;
      c.fillStyle = C.metro; c.beginPath(); c.arc(a, b, r, 0, 7); c.fill();
      if (!big) { c.fillStyle = C.ground; c.font = `800 10px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('M', a, b + 0.5); }
    }
    write();
  }

  /** Names along the longest straight of each street in view, main streets first, never on top of each other. */
  function write() {
    const { x, z, k, w, h } = view; const best = new Map(); const used = []; const size = big ? 12 : 11;
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.strokeStyle = C.edge; c.fillStyle = C.name;
    const rim = big ? 6 : (w - width) / 2 + 4; // on the small map, only what its window shows now
    const put = (text, px, py, angle, font, gap) => {
      c.font = font; const reach = c.measureText(text).width / 2; const dx = Math.cos(angle); const dy = Math.sin(angle);
      const dots = [-1, -0.5, 0, 0.5, 1].map((t) => [px + dx * reach * t, py + dy * reach * t]);
      if (dots.some(([a, b]) => a < rim || b < rim || a > w - rim || b > h - rim || used.some(([p, q]) => Math.hypot(a - p, b - q) < gap))) return;
      used.push(...dots); c.save(); c.translate(px, py); c.rotate(angle); c.lineWidth = 4; c.strokeText(text, 0, 0); c.fillText(text, 0, 0); c.restore();
    };
    if (big) for (const [text, lx, lz] of labels) put(text.toUpperCase(), (lx - x) * k, (lz - z) * k, 0, `800 13px ${FONT}`, 16);
    for (const t of shown) for (const s of t.streets) {
      if (!s.name || s.rank < (big ? 2 : 1) || big > 1 || s.name === here && !big) continue; // the street you are on is written above the map
      for (let i = 0; i + 3 < s.line.length; i += 2) {
        const p = clip(...s.line.slice(i, i + 4).map((v, n) => (v - (n % 2 ? z : x)) * k), rim, rim, w - rim, h - rim); if (!p) continue; const long = Math.hypot(p[2] - p[0], p[3] - p[1]);
        const worth = long + s.rank * 1000; if (long > 12 && worth > (best.get(s.name)?.worth ?? 0)) best.set(s.name, { worth, px: (p[0] + p[2]) / 2, py: (p[1] + p[3]) / 2, angle: Math.atan((p[3] - p[1]) / (p[2] - p[0] || 1e-6)) });
      }
    }
    for (const [name, s] of [...best].sort((a, b) => b[1].worth - a[1].worth)) put(short(name), s.px, s.py, s.angle, `700 ${size}px ${FONT}`, big ? 15 : 20);
  }

  const measure = () => { width = box.clientWidth; height = box.clientHeight; stale = true; based = false; };
  addEventListener('resize', measure); box.style.setProperty('--shape', wide / deep);
  const show = (level) => {
    big = level; box.classList.toggle('big', big > 0); box.setAttribute('aria-expanded', String(big > 0));
    box.setAttribute('aria-label', t(
      ['Enlarge the map (M)', 'Show the whole island (M)', 'Shrink the map (M)'],
      ['Agrandir la carte (M)', 'Afficher toute l’île (M)', 'Réduire la carte (M)'])[big]); measure();
  };
  const next = () => show(big === 1 && !overview ? 0 : (big + 1) % 3);
  box.onclick = () => { next(); box.blur(); };
  onLanguageChange(() => show(big));
  show(0);

  return {
    addTile, removeTile, setOverview,
    // The GPS picker shares these paths, independent of the HUD zoom level.
    bounds, labels, overviewReady, get overview() { return overview; },
    toggle: next, close: () => { if (big) show(0); },
    /** The name of the street the car is on, drawn in orange. */
    street(name) { if (name !== here) { here = name; if (!big) stale = true; } },
    /** The GPS route to draw, or null. The same object can be given again after its i has moved on. */
    route(line) { way = line; pin.hidden = !way; stale = true; },
    /** nose: where the car points, growing to the left. */
    update(px, pz, nose) {
      const x = px / scale; const z = pz / scale;
      if (big) {
        const all = big > 1; const k = width / (all ? wide : AREA); const off = all ? 0 : Math.max(Math.abs((x - view.x) * view.k - width / 2) / width, Math.abs((z - view.z) * view.k - height / 2) / height);
        if (!based || off > 0.3) { based = false; view = { x: all ? bounds.x0 : x - width / k / 2, z: all ? bounds.z0 : z - height / k / 2, k, w: width, h: height }; paint(); } else if (stale) paint();
      } else {
        const k = width / ACROSS; const room = (width * (SPARE - 1)) / 2 - 8; // how far the canvas can slide before its edge shows
        const off = Math.max(Math.abs((x - view.x) * view.k - view.w / 2), Math.abs((z - view.z) * view.k - view.h / 2));
        if (stale || off > room) { const w = width * SPARE; const h = height * SPARE; view = { x: x - w / k / 2, z: z - h / k / 2, k, w, h }; paint(); }
      }
      const ax = (x - view.x) * view.k; const az = (z - view.z) * view.k; const sx = big ? 0 : width / 2 - ax; const sz = big ? 0 : height / 2 - az;
      canvas.style.transform = `translate(${sx}px, ${sz}px)`; arrow.style.transform = `translate(${ax + sx}px, ${az + sz}px) rotate(${-nose}rad)`;
      if (way) { // off the small map, the pin waits at the edge
        const hold = (v, least, most) => Math.min(most, Math.max(least, v));
        pin.style.transform = `translate(${hold((way.end.x - view.x) * view.k + sx, 12, width - 12)}px, ${hold((way.end.z - view.z) * view.k + sz, 26, height - 6)}px)`;
      }
    },
  };
}
