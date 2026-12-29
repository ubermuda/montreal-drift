import test from 'node:test';
import assert from 'node:assert/strict';
import { drawBuilding } from '../src/city/kit.js';
import { outside } from '../src/city/plain.js';
import { transit, addStationWalls } from '../src/city/transit/network.js';
import stations from '../src/city/transit/stations.json' with { type: 'json' };

test('each operating station has an entrance and a unique preview', () => {
  const catalog = Object.values(stations);
  assert.equal(catalog.length, 91);
  assert.equal(catalog.filter(s => s.lines.includes(0)).length, 23);
  assert.equal(new Set(transit.map(b => b.slug)).size, transit.length);
  for (const s of catalog) {
    assert.ok(s.contribution || s.sites.some(site => site.doors.length), s.name);
    for (const site of s.sites) {
      for (const [x,z,nx,nz,w] of site.doors) {
        assert.ok(Number.isFinite(x+z) && Math.abs(Math.hypot(nx,nz)-1)<0.001 && w>0, s.name);
      }
    }
  }
});

test('transit meshes fit their footprints and triangle budget', async () => {
  for (const { slug, info, load } of transit) {
    const { p } = drawBuilding(await load(), info, {});
    assert.ok(p.length && p.length % 9 === 0 && p.length <= 4000*9, slug);
    for (let i = 0; i < p.length; i += 3) {
      const x = p[i], y = p[i+1], z = p[i+2];
      assert.ok(Number.isFinite(x+y+z) && y <= 1.5*info.height+4, slug);
      assert.ok(outside(info.outlines[0], x, z) <= (y < 2.5 ? 0.601 : 4), slug);
    }
  }
});

test('only freestanding additions introduce new collision walls', () => {
  const walls = [];
  addStationWalls({ addTile: (tile,x,z) => walls.push({ tile,x,z }) }, 100);
  const additions = transit.filter(b => b.info.mode === 'addition');
  assert.equal(walls.length, additions.length);
  for (const { tile,x,z } of walls) {
    const { info } = additions.find(b => b.info.x === x && b.info.z === z);
    assert.deepEqual(tile.ringSizes, info.outlines.map(r => r.length));
    assert.equal(tile.corners.length, info.outlines.flat().length*2);
    assert.ok(tile.corners.every(Number.isFinite));
  }
});
