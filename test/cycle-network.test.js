import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import { gzipSync } from 'node:zlib';
import { loadCycleNetwork } from '../src/city/cycle-network.js';

const rows = await loadCycleNetwork();
const byId = new Map(rows.map(row => [row.id, row]));

test('the offline network decodes once and keeps municipal IDs across multipart geometry', async () => {
  assert.equal(await loadCycleNetwork(), rows);
  assert.equal(byId.size, 9248);
  assert.equal(byId.size, rows.length);
  assert.equal(new Set(rows.map(r => r.sourceId).filter(Boolean)).size, 9236);
  assert.equal(rows.filter(r => r.rev).length, 434);
  assert.deepEqual(byId.get('cycle:37961').points.at(-1), byId.get('cycle:37961:1').points[0]);
  assert.equal(byId.get('cycle:37961:1').sourceId, '37961');
  assert.ok(gzipSync(readFileSync('src/city/cycle-network.json')).length < 550000);
});

test('clipped geometry stays on playable tiles, including the west island and Longueuil', () => {
  const { tileSize, tiles } = JSON.parse(readFileSync('public/city/map.json'));
  const key = (x, z) => Math.floor(x / tileSize) + ',' + Math.floor(z / tileSize);
  const available = new Set(tiles.map(t => key(t.x, t.z)));
  const kinds = new Set();
  for (const r of rows) {
    assert.ok(r.points.length >= 2 && r.borough && r.name && r.typeLabel && r.source.startsWith('https://'));
    kinds.add(r.kind);
    for (const [x, z] of r.points) {
      assert.ok(available.has(key(x, z)) || [-0.1, 0.1].some(dx => [-0.1, 0.1].some(dz => available.has(key(x+dx, z+dz)))));
    }
    if (r.sourceId) {
      assert.equal(r.status, 'E');
      assert.equal(r.id, 'cycle:' + r.sourceId + (r.part ? ':' + r.part : ''));
    } else {
      assert.equal(r.borough, 'Longueuil');
      assert.equal(r.winter, null);
      assert.match(r.id, /^cycle:lg-[a-f0-9]{16}/);
    }
  }
  assert.deepEqual(kinds, new Set(['path', 'protected', 'shared', 'lane']));
  assert.equal(rows.filter(r => r.borough === 'Longueuil').length, 11);
  assert.ok(byId.get('cycle:37961').points[0][0] < -26000);
});

test('Viger aligns to the game road and preserves direction, type and winter evidence', () => {
  const r = byId.get('cycle:23149');
  assert.deepEqual(r.points[0], [1110.8, -976.2]);
  assert.equal(r.name, 'Avenue Viger Est');
  assert.equal(r.typeLabel, 'Piste cyclable sur rue');
  assert.equal(r.subtype, '40');
  assert.equal(r.kind, 'protected');
  assert.equal(r.streetDirection * r.orientation, -1);
  assert.ok(r.rev && r.winter && r.lanes === 1);
  assert.equal(r.side, null);
  assert.equal(r.offset, 0);
  assert.equal(byId.get('cycle:37963').winter, null);
  assert.ok(rows.some(x => x.winter === false && x.revStatus === 'SO' && !x.rev));
  const { roads } = JSON.parse(readFileSync('public/city/roads/1_1.json'));
  const [x, z] = r.points[1];
  assert.ok(Object.values(roads).some(({ name, line }) => {
    if (name !== r.name) return false;
    for (let i = 2; i < line.length; i += 2) {
      const a = line[i-2], b = line[i-1], u = line[i]-a, v = line[i+1]-b;
      const t = Math.max(0, Math.min(1, ((x-a)*u + (z-b)*v) / (u*u + v*v)));
      if (Math.hypot(x-a-u*t, z-b-v*t) < 4) return true;
    }
    return false;
  }));
});
