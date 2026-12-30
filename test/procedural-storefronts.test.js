import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { readTile } from '../src/city/format.js';
import { terrain } from '../src/city/elevation.js';
import { loadGroceries } from '../src/city/grocery-index.js';
import { loadStores } from '../src/city/store-inventory.js';
import { spell } from '../src/city/puffy.js';
import { Blocks, drawTileStore, buildTileStores, fitsStorefront } from '../src/city/stores.js';
import { PROCEDURAL_STOREFRONTS as shops, PROCEDURAL_STOREFRONT_IDS as ids } from '../src/city/procedural-storefronts.js';
import { GROCERY_STOREFRONTS as groceries } from '../src/city/grocery-frontages.js';
import { optionalInventory, mergeInventory } from '../src/city/compendium.js';
import { BANK_FRONTAGES } from '../src/city/bank-frontages.js';
import { CAFE_FRONTAGES } from '../src/city/cafe-frontages.js';
import evidence from '../src/city/store-frontages.json' with { type: 'json' };

const map = JSON.parse(readFileSync('public/city/map.json'));
const custom = JSON.parse(readFileSync('public/city/stores.json')).flatMap(s => s.faces);
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

test('only reviewed doors have generated signs, with no duplicate or custom frontages', () => {
  assert.equal(ids.length, 55 + groceries.length);
  for (const node of [12065389165, 13092918034, 8749658363]) {
    assert.ok(!ids.includes('store:osm:node:' + node));
  }
  assert.equal(new Set(ids).size, ids.length);
  for (const [i, f] of shops.entries()) {
    const source = evidence[f.id] ?? groceries.find(g => g.id === f.id);
    assert.ok(source.evidence && source.sources.length && source.distance <= 0.25);
    if (source.faces) {
      assert.equal(source.widthEstimated, true);
      assert.ok(f.width <= source.faces[0].width);
      assert.notEqual(f.name.toLowerCase(), source.name.toLowerCase());
    } else {
      assert.ok(source.distance < 0.1 && source.width >= 1.4);
      assert.ok(source.sources.some(s => s.includes('etablissements-alimentaires#')));
    }
    assert.equal(spell(f.name).letters.length, f.name.replaceAll(' ', '').length, f.name);
    for (const g of [...custom, ...shops.slice(0, i)]) {
      assert.ok(Math.hypot(f.x-g.x, f.z-g.z) > (f.width+g.width)/2, f.id);
    }
  }
});

test('every exported ID joins the published entrance evidence', async () => {
  const {inventory,frontageIds,notes} = await optionalInventory({
    './store-inventory.js': () => ({ loadStores }),
    './procedural-storefronts.js': () => import('../src/city/procedural-storefronts.js'),
  });
  assert.deepEqual(notes,[]);
  const rows = [];
  mergeInventory(rows,[],inventory.filter(row => ids.includes(row.id)),()=>'',frontageIds);
  const byId = new Map(rows.map(row => [row.id,row]));
  for (const f of shops) {
    const row = byId.get(f.id);
    assert.equal(row?.presence,'In game',f.id);
    assert.equal(row.fidelity,'Procedural');
    assert.notEqual(f.name.toLowerCase(),row.tenant.toLowerCase());
    if (evidence[f.id]) {
      assert.deepEqual(row.frontage,evidence[f.id]);
      assert.equal(row.tenant,evidence[f.id].name);
    } else {
      const entrance = row.components.find(c => c.id === 'entrance');
      assert.ok(f.sources.every(s => row.sources.includes(s) && entrance.evidence.includes(s)));
      assert.ok(row.components.find(c => c.id === 'front').contributors.length);
    }
  }
  const gps = new Map((await loadGroceries()).map(r => [r.id,r]));
  for (const [style,brand,count] of [['rouge','Metro',4],['pantry','IGA',6],['basket','Provigo',2],['night','Couche-Tard',6],['corner','',8]]) {
    const selected = groceries.filter(f => f.style === style);
    assert.equal(selected.length,count);
    for (const f of selected) {
      const row = byId.get(f.id);
      const destination = gps.get(f.id);
      assert.equal(destination?.name,row.tenant,f.id);
      assert.equal(destination.kind,f.lintel > 5 ? 'supermarket' : 'depanneur');
      assert.equal(destination.brand,brand);
      if (brand) {
        assert.ok(row.tenant.startsWith(brand));
        assert.ok(!f.name.toLowerCase().includes(brand.toLowerCase()));
      }
    }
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
      if (f.lintel) assert.ok(!fitsStorefront(verts,index,{ ...f, lintel:f.top+1 }));
      assert.ok(!fitsStorefront(verts, index, { ...f, turn:f.turn+Math.PI }));
      drawTileStore(batch, f);
      verified++;
    }
    assert.equal(buildTileStores(info, verts, [], ground), null);
    const geo = buildTileStores(info, verts, index, ground);
    const p = geo.attributes.position;
    for (const extra of [...CAFE_FRONTAGES, ...BANK_FRONTAGES].filter(f => f.file === file && !ids.includes(f.id))) {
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
