import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dressWalls, readFacades } from '../src/city/facade.js';
import { drape } from '../src/city/elevation.js';
import { map, tiles } from './help/city.js';

const bytes = readFileSync('src/city/facades.bin');
const finishes = readFacades(bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength));

test('the façade directory covers every island tile, including empty river tiles', () => {
  const materials = new Set();
  for (const { file, x, z } of map.tiles) {
    const record = finishes(x, z);
    assert.ok(record, file);
    for (const run of record.runs) {
      const code = run & 31;
      assert.ok(code < 18, file);
      materials.add(code % 9);
    }
  }
  assert.equal(materials.size, 9);
});

test('mapped finishes follow original wall order and keep each building seed', () => {
  for (const [tile, x, z] of tiles) {
    const record = finishes(x, z);
    const data = new Float32Array(tile.verts.length / 4 * 5);
    const sizes = dressWalls(tile, data, record);
    let at = 0;
    for (const run of record.runs) {
      for (let n = 0; n <= (run >> 5); n++) {
        while (at < sizes.length && !sizes[at + 1]) at += 2;
        assert.ok(at < sizes.length);
        assert.equal(data[at / 2 * 5 + 3], ((24 + (run & 31)) << 8) | (tile.verts[at * 2 + 3] & 255), `${x}, ${z}`);
        at += 2;
      }
    }
    for (; at < sizes.length; at += 2) assert.equal(sizes[at + 1], 0);
  }
});

test('a sloped wall keeps its local dimensions even when its neighbour is hidden or metadata is stale', () => {
  const tag = 18 * 256 + 37;
  const verts = new Int16Array([0, 0, 0, tag, 192, 0, 256, tag, 0, 768, 0, tag, 192, 768, 256, tag]);
  const index = [1, 3, 0, 3, 2, 0];
  const { data } = drape(verts, index, 0, 0, (x) => 40 + x / 3);
  const before = data.slice();
  const size = dressWalls({ verts, index }, data, { checksum: 0, runs: [0] });
  assert.deepEqual([...size], [320, 768, 0, 0, 0, 0, 0, 0]);
  assert.equal(data[3], 31 * 256 + 37); // glass from the old tag
  assert.equal(verts[3], tag);
  before[3] = data[3];
  assert.deepEqual(data, before);
});
