import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readTile } from '../src/city/format.js';
import { terrain } from '../src/city/elevation.js';
import { loadStores } from '../src/city/store-inventory.js';
import { spell } from '../src/city/puffy.js';
import { Blocks, drawTileStore, buildTileStores, fitsStorefront } from '../src/city/stores.js';
import { PROCEDURAL_STOREFRONTS as shops, PROCEDURAL_STOREFRONT_IDS as ids } from '../src/city/procedural-storefronts.js';
import { CAFE_FRONTAGES } from '../src/city/cafe-frontages.js';
import evidence from '../src/city/store-frontages.json' with { type: 'json' };

const map = JSON.parse(readFileSync('public/city/map.json'));
const custom = JSON.parse(readFileSync('public/city/stores.json')).flatMap(s => s.faces);
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

test('only reviewed doors have generated signs, with no duplicate or custom frontages', () => {
  assert.equal(ids.length, 55);
  for (const node of [12065389165, 13092918034, 8749658363]) {
    assert.ok(!ids.includes('store:osm:node:' + node));
  }
  assert.equal(new Set(ids).size, ids.length);
  for (const [i, f] of shops.entries()) {
    const source = evidence[f.id];
    assert.ok(source.evidence && source.sources.length && source.distance <= 0.25);
    assert.equal(source.widthEstimated, true);
    assert.ok(f.width <= source.faces[0].width);
    assert.notEqual(f.name.toLowerCase(), source.name.toLowerCase());
    assert.equal(spell(f.name).letters.length, f.name.replaceAll(' ', '').length, f.name);
    for (const g of [...custom, ...shops.slice(0, i)]) {
      assert.ok(Math.hypot(f.x-g.x, f.z-g.z) > (f.width+g.width)/2, f.id);
    }
  }
});

test('every exported ID joins the published entrance evidence', async () => {
  const inventory = new Map((await loadStores()).map(row => [row.id, row]));
  for (const id of ids) {
    const row = inventory.get(id);
    assert.deepEqual(row?.frontage, evidence[id], id);
    assert.equal(row.tenant, evidence[id].name);
  }
});

test('all relief fits its wall and preserves clearance above the pavement', () => {
  for (const f of shops) {
    const b = new Blocks();
    drawTileStore(b, f);
    assert.ok(b.p.length > 0 && b.p.length / 9 <= 2000, f.name);
    assert.ok(b.c.every(Number.isFinite));
    const c = Math.cos(f.turn), s = Math.sin(f.turn);
    for (let i = 0; i < b.p.length; i += 3) {
      const x = b.p[i]-f.x, y = b.p[i+1], z = b.p[i+2]-f.z;
      const out = x*c-z*s;
      assert.ok(Math.abs(x*s+z*c) <= f.width/2+0.001 && y >= 0 && y <= f.top, f.name);
      assert.ok(out > 0 && out <= (y < 3 ? 0.4 : 0.5), f.name);
    }
  }
});

test('only the owning tile draws a batch, following terrain and skipping hidden or stale walls', () => {
  assert.equal(buildTileStores({file:'unknown'}, [], [], ground), null);
  let verified = 0;
  for (const file of new Set(shops.map(f => f.file))) {
    const info = map.tiles.find(t => t.file === file);
    assert.ok(info, file);
    const path = join(process.env.STOREFRONT_TILE_ROOT || 'public/city', file);
    if (!process.env.STOREFRONT_TILE_ROOT && file.startsWith('outer/') && !existsSync(path)) continue;
    const { verts, index } = readTile(Uint8Array.from(readFileSync(path)).buffer);
    const batch = new Blocks();
    for (const shop of shops.filter(f => f.file === file)) {
      const f = { ...shop, x: shop.x-info.x, z: shop.z-info.z };
      assert.ok(fitsStorefront(verts, index, f), f.name);
      assert.ok(!fitsStorefront(verts, index, { ...f, turn:f.turn+Math.PI }));
      drawTileStore(batch, f);
      verified++;
    }
    assert.equal(buildTileStores(info, verts, [], ground), null);
    const geo = buildTileStores(info, verts, index, ground);
    const p = geo.attributes.position;
    for (const extra of CAFE_FRONTAGES.filter(f => f.file === file)) {
      drawTileStore(batch, { ...extra, x:extra.x-info.x, z:extra.z-info.z });
    }
    assert.equal(p.count, batch.p.length/3);
    for (let i = 0; i < p.count; i++) {
      const base = ground(info.x+p.getX(i), info.z+p.getZ(i));
      assert.ok(Math.abs(p.getY(i)-base-batch.p[i*3+1]) < 0.0001);
    }
    geo.dispose();
  }
  assert.ok(verified >= 4);
  if (process.env.STOREFRONT_TILE_ROOT) assert.equal(verified, shops.length);
});
