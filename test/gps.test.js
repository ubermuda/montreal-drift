import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { unpack, createRouter, createFollower, spot } from '../src/city/route.js';
import { createSearch } from '../src/city/places.js';

const data = unpack(JSON.parse(readFileSync('public/city/gps.json'))); const search = createSearch(data); const route = createRouter(data);
const first = (q) => search(q, 184, 99)[0]?.label;

test('finds an address however it is written', () => {
  for (const q of ['1455 peel', '1455 rue Peel', 'peel 1455', '1455 Peel Street', '1455 peel st', '1455, rue Peel, Montréal, QC H3A 1T5', '4-1455 peel', '1455 pel']) assert.equal(first(q), '1455 Rue Peel', q);
  for (const q of ['1000 ste-catherine o', '1000 st catherine w', '1000 Sainte Catherine West', '1000 rue ste. catherine ouest']) assert.equal(first(q), '1000 Rue Sainte-Catherine Ouest', q);
  assert.equal(first('275 notre-dame est'), '275 Rue Notre-Dame Est'); assert.equal(first('3600 saint lawrence'), '3600 Boulevard Saint-Laurent');
});
test('finds streets and places, in both languages and half typed', () => {
  assert.equal(first('sherbroke'), 'Rue Sherbrooke Ouest'); assert.equal(first('mountain st'), 'Rue de la Montagne'); assert.equal(first('pine ave'), 'Avenue des Pins Ouest'); assert.equal(first('robert-bou'), 'Boulevard Robert-Bourassa');
  assert.equal(first('city hall'), 'City Hall'); assert.equal(first('basilique not'), 'Basilique Notre-Dame'); assert.equal(first('place ville marie'), 'Place Ville Marie'); assert.equal(first('berri uqam'), 'Berri-UQAM');
});
test('the same address in two towns: both are offered, the nearest first', () => {
  const both = (x, z) => search('12 rue de l’eglise', x, z).filter((r) => r.label === "12 Rue de l'Église"); const r = both(184, 99); assert.ok(r.length >= 2 && r[0].away < r[1].away);
  const there = both(r[1].x, r[1].z)[0]; assert.deepEqual([there.x, there.z], [r[1].x, r[1].z]);
});
test('a number that does not exist gives the closest door, and nonsense gives nothing', () => {
  const r = search('99999 peel', 0, 0)[0]; assert.match(r.label, /^\d+ Rue Peel$/); assert.equal(r.note, 'Closest to 99999');
  for (const q of ['', '  ', '1455', 'qxqxq', '!?', ', ,']) assert.deepEqual(search(q, 0, 0), [], q);
});

/** A small town: a one-way pair and a cross street. Nodes 0-1-2 along z = 0 (one-way east), 3-4-5 along z = 100 (one-way west), joined at each end. */
const town = (oneway = 1) => createRouter(unpack({ kinds: ['residential'], names: ['A', 'B', 'C', 'D'], streets: [], places: [], nodes: [0, 0, 1000, 0, 1000, 0, -2000, 1000, 1000, 0, 1000, 0],
  edges: [[0, 0, oneway, 0, 1], [0, 0, oneway, 1, 2], [1, 0, oneway, 5, 4], [1, 0, oneway, 4, 3], [2, 0, 0, 0, 3], [3, 0, 0, 2, 5]] }));
test('one-way streets are obeyed, even when that is the long way round', () => {
  const way = town()({ x: 150, z: 0, fx: 1, fz: 0, to: { x: 50, z: 5, street: 0 } }); assert.ok(way.legal); assert.ok(Math.abs(way.total - 500) < 1, String(way.total));
  assert.deepEqual(way.turns, []); // no choice at any corner, so nothing to say
  assert.ok(town(0)({ x: 150, z: 0, fx: 1, fz: 0, to: { x: 50, z: 5, street: 0 } }).total < 101);
});
test('says which side the address is on', () => {
  assert.equal(town()({ x: 20, z: 0, fx: 1, fz: 0, to: { x: 150, z: 20, street: 0 } }).side, 1); assert.equal(town()({ x: 20, z: 0, fx: 1, fz: 0, to: { x: 150, z: -20, street: 0 } }).side, -1);
});

const legalAt = (x, z, dx, dz) => data.edges.some((e) => { const l = e.line; for (let i = 0; i + 3 < l.length; i += 2) {
  const ex = l[i + 2] - l[i]; const ez = l[i + 3] - l[i + 1]; const long = Math.hypot(ex, ez); if (!long) continue; const t = ((x - l[i]) * ex + (z - l[i + 1]) * ez) / long; if (t < -0.2 || t > long + 0.2) continue;
  const off = Math.abs((x - l[i]) * ez - (z - l[i + 1]) * ex) / long; const along = (ex * dx + ez * dz) / long; if (off < 0.2 && (e.oneway ? along > 0.99 : Math.abs(along) > 0.99)) return true; } return false; });
test('every street with addresses can be reached from downtown, legally almost everywhere, and routes end at the door', () => {
  let wrong = 0; let count = 0; const far = [];
  for (const [i, [label, name, n]] of data.streets.entries()) {
    if (i % 8) continue; // the whole island takes a minute
    const to = { x: n[2], z: n[3], street: name }; const way = route({ x: 184, z: 99, fx: -0.55, fz: 0.83, to }); assert.ok(way, label); count++; if (!way.legal) { wrong++; continue; }
    if (name >= 0 && Math.hypot(way.end.x - to.x, way.end.z - to.z) > 155) far.push(label);
    for (let i = 1; i < way.far.length; i++) assert.ok(way.far[i] > way.far[i - 1] && way.far[i] - way.far[i - 1] < 2500, `${label} has a gap`);
    if (count % 12 === 0) for (let d = 15; d < way.total - 1; d += 60) { const p = spot(way, d); assert.ok(legalAt(p.x, p.z, p.dx, p.dz), `${label}: wrong way or off the street after ${d} m`); }
    for (let i = 1; i < way.turns.length; i++) assert.ok(way.turns[i].at > way.turns[i - 1].at);
  }
  assert.ok(far.length < count * 0.01, `end far away: ${far}`); // a street that is new, or behind a gate
  assert.ok(wrong < count * 0.05, `${wrong} of ${count} need a one-way street driven backwards`);
});
test('follows the car, and asks for a new route only when it has left', () => {
  const to = search('350 st-paul est', 0, 0)[0]; const way = route({ x: 184, z: 99, fx: -0.55, fz: 0.83, to }); let f = createFollower(way);
  for (let d = 0; d < way.total; d += 0.5) { const p = spot(way, d); const s = f.update(p.x + p.dz * 6 * Math.sin(d / 20), p.z - p.dx * 6 * Math.sin(d / 20), 1 / 60); assert.ok(!s.lost, `lost at ${d}`); assert.ok(Math.abs(s.at - d) < 20, `${s.at} at ${d}`); }
  f = createFollower(way); let p = spot(way, 600); for (let d = 0; d < 600; d += 1) { const q = spot(way, d); f.update(q.x, q.z, 1 / 60); }
  let time = 0; while (time < 3 && !f.update(p.x + p.dz * 60, p.z - p.dx * 60, 1 / 60).lost) time += 1 / 60; assert.ok(time > 0.5 && time < 1);
});
