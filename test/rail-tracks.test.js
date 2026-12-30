import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadRailTracks } from '../src/city/rail-tracks.js';

const [tracks, shared] = await Promise.all([loadRailTracks(), loadRailTracks()]);
const byWay = new Map(tracks.map(t => [t.sourceId, t]));

test('renderer and Compendium share one railway network with stable source identities', async () => {
  assert.equal(shared, tracks);
  assert.equal(await loadRailTracks(), tracks);
  assert.equal(byWay.size, 2316);
  assert.equal(tracks.length, byWay.size);
  for (const t of tracks) {
    assert.ok(Number.isSafeInteger(t.sourceId));
    assert.equal(t.id, 'osm-way-' + t.sourceId);
    assert.deepEqual(t.sources, ['https://www.openstreetmap.org/way/' + t.sourceId]);
    for (const s of [t.name, t.operator, t.service, t.usage]) assert.equal(typeof s, 'string');
    assert.ok(Number.isInteger(t.layer));
    assert.equal(t.bridge, ['yes', 'viaduct', 'trestle'].includes(t.bridgeType));
    assert.equal(t.tunnel, ['yes', 'building_passage'].includes(t.tunnelType));
  }
});

test('physical tracks retain switches, yard service, relative layers and structure tags', () => {
  for (const [kind, count, bridges, tunnels] of [['rail',2037,242,94], ['light_rail',155,58,18], ['subway',124,0,116]]) {
    const lines = tracks.filter(t => t.kind === kind);
    assert.equal(lines.length, count);
    assert.equal(lines.filter(t => t.bridge).length, bridges);
    assert.equal(lines.filter(t => t.tunnel).length, tunnels);
  }
  assert.equal(tracks.filter(t => t.service === 'yard').length, 904);
  const viaduct = byWay.get(37924623);
  assert.equal(viaduct.name, 'Embranchement Outremont');
  assert.equal(viaduct.bridgeType, 'viaduct');
  assert.equal(viaduct.layer, 1);
  assert.deepEqual(viaduct.points, [[-3139.33, -2768.65], [-3114.06, -2788.21]]);
  assert.equal(byWay.get(20233474).layer, -5);
  assert.equal(byWay.get(752898880).operator, 'Pulsar');
  assert.equal(byWay.get(752898880).tunnel, true);
  assert.equal(byWay.get(541775180).tunnelType, 'building_passage');
  assert.equal(byWay.get(541775180).name, '');
});

test('delta decoding spans the playable island without gaps across missing tiles or duplicate segments', () => {
  const { tiles, tileSize } = JSON.parse(readFileSync('public/city/map.json'));
  const keys = new Set(tiles.map(t => [Math.floor(t.x/tileSize), Math.floor(t.z/tileSize)].join()));
  function covered(x, z) {
    // Clipped ends can lie on either side of a shared tile boundary.
    for (const dx of [-.01,.01]) for (const dz of [-.01,.01])
      if (keys.has([Math.floor((x+dx)/tileSize), Math.floor((z+dz)/tileSize)].join())) return true;
    return false;
  }
  const seen = new Set();
  let metres = 0;
  for (const { id, points } of tracks) {
    assert.ok(points.length >= 2, id);
    for (const [i, p] of points.entries()) {
      assert.ok(p.length === 2 && p.every(Number.isFinite) && covered(...p), id);
      if (!i) continue;
      const a = points[i-1], dx = p[0]-a[0], dz = p[1]-a[1], length = Math.hypot(dx, dz);
      assert.ok(length > 0, id);
      const key = [a.join(), p.join()].sort().join('/');
      assert.ok(!seen.has(key), id);
      seen.add(key);
      metres += length;
      for (let d = 25; d < length; d += 25) assert.ok(covered(a[0]+dx*d/length, a[1]+dz*d/length), id);
    }
  }
  assert.equal(seen.size, 29439);
  assert.equal(Math.round(metres), 1152074);
  assert.deepEqual(byWay.get(208149429).points.at(-1), [-30365.18, 11000]);
  assert.deepEqual(byWay.get(18825086).points[0], [6680.47, -22500]);
});
