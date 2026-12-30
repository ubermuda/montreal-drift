import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildStores } from '../src/city/stores.js';
import { STOREFRONTS } from '../src/city/brands.js';
import { FRONTS } from '../src/city/storestyles.js';
import { spell } from '../src/city/puffy.js';
import { terrain, liftGeometry } from '../src/city/elevation.js';

const list = JSON.parse(readFileSync('public/city/stores.json'));
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

test('registry entries point to the primary wall of each mapped store', () => {
  const ids = list.map(({ brand }) => brand).sort();
  assert.deepEqual(STOREFRONTS.map(({ id }) => id).sort(), ids);
  assert.deepEqual(Object.keys(FRONTS).sort(), ids);
  assert.equal(new Set(Object.values(FRONTS)).size, ids.length);
  for (const { id, name, address, category, x, z, turn } of STOREFRONTS) {
    const wall = list.find(({ brand }) => brand === id).faces[0];
    assert.deepEqual([x, z, turn], [wall.x, wall.z, wall.turn]);
    assert.ok(address && category && name);
    for (const text of [name, name.toUpperCase()]) assert.equal(spell(text).letters.length, text.replaceAll(' ', '').length, text);
  }
});

test('storefront geometry is deterministic, batched and tolerant of unknown map entries', () => {
  const { solid, spill, halos } = buildStores(list);
  assert.equal(spill.attributes.position.count, list.flatMap((s) => s.faces).length * 6);
  assert.ok(halos.length && halos.every((p) => Number.isFinite(p.x + p.y + p.z)));
  const again = buildStores([{ brand: 'unknown' }, ...list]);
  for (const [key, attr] of Object.entries(solid.attributes)) {
    assert.deepEqual(attr.array, again.solid.attributes[key].array);
    assert.ok(attr.array.every(Number.isFinite));
  }
  assert.deepEqual(again.halos, halos);
});

for (const store of list) test(`${store.brand} fits its walls, follows the terrain and leaves car clearance`, () => {
  const { solid } = buildStores([store]);
  const p = solid.attributes.position;
  assert.ok(p.count > 0 && p.count / 3 <= 4000);
  const before = p.array.slice();
  liftGeometry(solid, ground);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = before[3 * i + 1];
    assert.ok(Math.abs(p.getY(i) - ground(x, z) - y) < 0.0001);
    assert.ok(store.faces.some((f) => {
      const c = Math.cos(f.turn), s = Math.sin(f.turn);
      const out = (x - f.x) * c - (z - f.z) * s;
      const along = -(x - f.x) * s - (z - f.z) * c;
      return out > -0.01 && out < (y < 3 ? 0.4 : 2) && Math.abs(along) <= f.width / 2 + 0.01 && y >= 0 && y <= f.top;
    }), `outside wall at ${x}, ${y}, ${z}`);
  }
});
