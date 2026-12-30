// npm run new -- "3950 Boulevard Saint-Laurent" [--name "Bain Schubert"] [--author your-handle] [--folder bain-schubert] [--front north|east|south|west] [--dry: only look]
// Finds the building on the map and makes its folder in buildings/: measured outline and height, and a model to start from.
import { existsSync, mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { parseArgs } from 'node:util';
import { unpack } from '../src/city/route.js';
import { exactSite } from './registry-starter.mjs';
import { createSearch } from '../src/city/places.js';
import { findPlain, outside, toModel } from '../src/city/plain.js';
import { ROOT, buildings, footprints, readBuilding, readMap, tilesNear } from './buildings.mjs';

const stop = (words) => { console.error(words); process.exit(1); };
const { values: o, positionals } = parseArgs({ allowPositionals: true, options: { name: { type: 'string' }, folder: { type: 'string' }, front: { type: 'string' }, author: { type: 'string' }, dry: { type: 'boolean' } } });
const query = positionals.join(' ').trim(); if (!query) stop('Which building? For example: npm run new -- "Bain Schubert" --dry');
const WAYS = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] }; if (o.front && !WAYS[o.front]) stop('--front is north, east, south or west');

// 1. The place.
const exact = query.startsWith('fp:') ? await exactSite(query).catch(e => stop(e.message)) : null;
const data = exact ? null : unpack(JSON.parse(readFileSync(join(ROOT, 'public/city/gps.json'), 'utf8')));
const place = exact?.place ?? createSearch(data)(query, 0, 0)[0];
if (!place) stop(`"${query}" is not on the map. Try the address, or a name as OpenStreetMap has it`);
if (place.note.startsWith('Closest') || place.note.startsWith('Street')) stop(`That address is not on the map. The closest is ${place.label}`);
console.log(`Found: ${place.label} (${place.note.toLowerCase()})`);

// 2. The building there: the outline around that place, or the nearest within 25 m, with the other parts of the same building.
const near = exact?.near ?? await tilesNear(place.x, place.z, 120);
const rings = near.flatMap((t) => footprints(t).map((ring, index) => ({ t, index, ring, away: outside(ring, place.x, place.z) })))
  .filter(r => !exact || exact.eligible.has(r.index)).sort((a, b) => a.away - b.away);
const hit = exact ? rings.find(r => r.index === exact.index) : rings[0];
if (!hit || (!exact && hit.away > 25)) stop('There is no building there on the map');
if (readMap().landmarks.some((l) => outside(hit.ring, l.x, l.z) < 0)) stop('This building already has a model in the game, in src/city/');
const plain = (list) => findPlain(hit.t.tile.verts, hit.t.tile.index, hit.t.info.x, hit.t.info.z, list); const own = plain([hit.ring]); if (!own.first.length) stop('The map has no plain building there to replace');
const parts = [hit.ring]; for (let grew = true; grew;) { // walls it shares with parts of itself
  grew = false;
  for (const r of rings) if (r.t === hit.t && !parts.includes(r.ring) && parts.some((p) => r.ring.some(([x, z]) => outside(p, x, z) < 0.3)) && [...plain([r.ring]).seeds].some((s) => own.seeds.has(s))) { parts.push(r.ring); grew = true; }
}
const { top } = plain(parts);

// 3. Which way it faces: the long side towards the street of the address.
const wanted = place.street >= 0 ? data.names[place.street] : null; let road = null;
for (const strict of [true, false]) if (!road) for (const { tile } of near) for (const [name, kind, , line] of tile.streets) {
  if (strict ? !wanted || name !== wanted : kind === 'service') continue;
  for (let i = 0; i + 3 < line.length; i += 2) { const [ax, az, bx, bz] = line.slice(i, i + 4); const dx = bx - ax; const dz = bz - az; const t = Math.min(1, Math.max(0, ((place.x - ax) * dx + (place.z - az) * dz) / (dx * dx + dz * dz || 1))); const [x, z] = [ax + dx * t, az + dz * t]; const d = Math.hypot(x - place.x, z - place.z); if (!road || d < road.d) road = { d, x, z, name }; }
}
const ring = hit.ring; const middle = [0, 1].map((k) => (Math.min(...ring.map((p) => p[k])) + Math.max(...ring.map((p) => p[k]))) / 2);
const to = o.front ? WAYS[o.front] : road ? [road.x - middle[0], road.z - middle[1]] : [0, 1]; const far = Math.hypot(...to) || 1; const area = Math.sign(ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return s + x * q - p * z; }, 0));
let best = null; ring.forEach(([ax, az], i) => {
  const [bx, bz] = ring[(i + 1) % ring.length]; const long = Math.hypot(bx - ax, bz - az); if (long < 0.5) return; const n = [((bz - az) / long) * area, ((ax - bx) / long) * area]; const facing = (n[0] * to[0] + n[1] * to[1]) / far;
  const score = facing > 0.6 ? long * facing ** 2 : facing - 2; if (!best || score > best.score) best = { score, n };
});
const turn = Math.atan2(-best.n[1], best.n[0]); const loose = parts[0].map((p) => toModel({ x: 0, z: 0, turn }, p)); const mid = [0, 1].map((k) => (Math.min(...loose.map((p) => p[k])) + Math.max(...loose.map((p) => p[k]))) / 2);
const place3 = { x: mid[0] * Math.cos(turn) + mid[1] * Math.sin(turn), z: -mid[0] * Math.sin(turn) + mid[1] * Math.cos(turn), turn }; const cm = (v) => Math.round(v * 100) / 100;
const outlines = parts.map((r) => r.map((p) => toModel(place3, p).map(cm)));

// 4. The folder.
const name = o.name ?? place.label; const slug = o.folder ?? name.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''); const dir = join(ROOT, 'buildings', slug);
if (existsSync(dir)) stop(`buildings/${slug} is already there`); const same = buildings().find((b) => { const i = readBuilding(b); return Math.hypot(i.x - place3.x, i.z - place3.z) < 2; }); if (same) stop(`buildings/${same} is this building`);
const info = { name, ...(exact ? { footprint:query } : {}), address: place.note === 'Address' ? place.label : '', author: o.author ?? '', sources: [], x: cm(place3.x), z: cm(place3.z), turn: Math.round(turn * 1e4) / 1e4, height: Math.round(top * 10) / 10 };
if (o.dry) { console.log(`${outlines[0].length} corners, ${info.height} m high; no building created`); process.exit(); }
mkdirSync(dir, { recursive: true });
writeFileSync(join(dir, 'building.json'), `${JSON.stringify(info, null, 2).slice(0, -2)},\n  "outlines": [\n${outlines.map((r) => `    ${JSON.stringify(r)}`).join(',\n')}\n  ]\n}\n`);
writeFileSync(join(dir, 'model.js'), readFileSync(join(ROOT, 'tools/starter-model.js'), 'utf8').replace('NAME', () => name.replace(/[\r\n]/g, ' ')));
const [f, r] = [0, 1].map((k) => Math.max(...outlines[0].map((p) => p[k])) * 2);
console.log(`Made buildings/${slug}: ${f.toFixed(0)} m deep, ${r.toFixed(0)} m wide, ${info.height} m high${road ? `, looking at ${road.name || 'a street without a name'}` : ''}${parts.length > 1 ? `, in ${parts.length} parts` : ''}.
Check address, author and sources in building.json, model it in model.js, and look at it with npm run dev:
  /preview.html?building=${slug}
If it faces the wrong way, move your starter folder outside the checkout and run this again with --front north, east, south or west.`);
