import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PROP, readTile } from '../src/city/format.js';
import { createSolids } from '../src/city/solid.js';
import { createParking } from '../src/city/parking.js';
import points from '../src/city/parking.json' with { type: 'json' };

const car = (x, z) => ({ type: PROP.CAR, x, z, turn: 0, scale: 1 });
const empty = { stops: [], junctions: [] };
const cars = tile => tile.props.filter(p => p.type === PROP.CAR);

test('stop and junction clearances cross cell and tile boundaries in map metres', () => {
  const parking = createParking({ stops: [[-2, 0]], junctions: [[49, -100]] });
  const tile = { streets: [], props: [car(18, 0), car(19, 0), car(67, -100), car(68, -100)] };
  parking(tile, 0, 0);
  assert.deepEqual(tile.props, [car(19, 0), car(68, -100)]);
});

test('major streets include bends and segment ends, local streets retain rows', () => {
  const parking = createParking(empty);
  for (const kind of ['tertiary', 'secondary', 'primary', 'trunk', 'motorway', 'residential', 'unclassified']) {
    const props = [car(1, 4), car(24, 22), car(24, 48), car(42, 15)];
    const tile = { props, streets: [['Example', kind, 11, [0, 0, 20, 0, 20, 40]]] };
    parking(tile, 0, 0);
    assert.deepEqual(cars(tile), ['residential', 'unclassified'].includes(kind) ? props : props.slice(-1), kind);
  }
});

test('density is repeatable, monotonic and leaves other props alone', () => {
  const cone = { type: PROP.CONE };
  const props = [cone, ...Array.from({ length: 100 }, (_, i) => car(i * 6.4, 2))];
  function at(density) {
    const tile = { props, streets: [] };
    createParking(empty, density)(tile, -125, 375);
    return tile.props;
  }
  assert.deepEqual(at(0), [cone]);
  assert.deepEqual(at(1), props);
  const half = at(0.5);
  assert.deepEqual(at(0.5), half);
  assert.ok(half.length > 30 && half.length < 70);
  assert.ok(at(0.25).every(p => half.includes(p)));
});

test('Cedar keeps its residential rows and Sainte-Catherine Ouest clears its stops without phantom collisions', () => {
  const parking = createParking(points);
  const solids = createSolids(1.5);
  for (const [file, cx, cz, before, after] of [['-6_-2', -1375, 375, 44, 44], ['-5_-6', -1125, 1375, 71, 37]]) {
    const tile = readTile(new Uint8Array(readFileSync('public/city/' + file + '.tile')).buffer);
    assert.equal(cars(tile).length, before);
    const nearStop = p => Math.hypot(cx + p.x + 1112, cz + p.z - 1402.7) <= 20;
    if (file === '-5_-6') assert.ok(cars(tile).some(nearStop));
    parking(tile, cx, cz);
    const kept = cars(tile);
    assert.equal(kept.length, after);
    assert.ok(!kept.some(nearStop));
    const solid = solids.addTile(tile, cx, cz);
    assert.deepEqual(solid.parked.map(c => [c.x, c.z]), kept.map(p => [(cx+p.x)*1.5, (cz+p.z)*1.5]));
    solids.removeTile(solid);
    assert.equal(solids.cars.length, 0);
  }
});
