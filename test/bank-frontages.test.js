import { Group, MeshBasicMaterial } from 'three';
import { createSolids } from '../src/city/solid.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { BANK_FRONTAGES as banks, BANK_FRONTAGE_IDS as ids } from '../src/city/bank-frontages.js';
import { loadBanks } from '../src/city/bank-index.js';
import { PROCEDURAL_STOREFRONTS as stores } from '../src/city/procedural-storefronts.js';
import { CAFE_FRONTAGES as cafes } from '../src/city/cafe-frontages.js';
import { Blocks, reserveBankAccess, drawTileStore, fitsStorefront, buildTileStores } from '../src/city/stores.js';
import { readTile } from '../src/city/format.js';
import { spell } from '../src/city/puffy.js';
import { terrain } from '../src/city/elevation.js';

const map = JSON.parse(readFileSync('public/city/map.json'));
const custom = JSON.parse(readFileSync('public/city/stores.json')).flatMap((s) => s.faces);
const ground = terrain(new Uint16Array(Uint8Array.from(readFileSync('src/city/montreal.bin')).buffer));

test('10 mapped entrances match seven published bank brands, including the existing Monk shop', async () => {
  const index = new Map((await loadBanks()).map((b) => [b.id, b]));
  assert.deepEqual(
    ids,
    banks.map((f) => f.id),
  );
  assert.equal(new Set(ids).size, 10);
  assert.equal(new Set(banks.map((f) => f.entrance)).size, 10);
  assert.deepEqual(
    stores.filter((f) => ids.includes(f.id)).map((f) => f.id),
    ['store:osm:node:3013603653'],
  );
  const names = new Map();
  for (const [i, f] of banks.entries()) {
    const b = index.get(f.id);
    assert.ok(b && ['bank', 'caisse'].includes(b.kind), f.id);
    assert.ok(Math.hypot(f.x - f.door * Math.sin(f.turn) - b.x, f.z - f.door * Math.cos(f.turn) - b.z) < 4);
    assert.ok(f.sources[0].endsWith('/node/' + f.entrance));
    assert.ok(f.sources[1].includes('/way/'));
    assert.ok(f.sources[2].startsWith('https://'));
    assert.ok(!f.name.toLowerCase().includes(b.brand.toLowerCase()));
    assert.equal(spell(f.name).letters.length, f.name.replaceAll(' ', '').length);
    names.set(b.brand, f.name);
    for (const g of [...custom, ...stores, ...cafes, ...banks.slice(0, i)]) {
      if (g.id !== f.id) assert.ok(Math.hypot(f.x - g.x, f.z - g.z) > (f.width + g.width) / 2, f.id);
    }
  }
  assert.equal(names.size, 7);
  assert.equal(new Set(names.values()).size, 7);
});

test('bank relief, including seven lobby machines, stays inside sidewalk clearance', () => {
  assert.equal(banks.filter((f) => f.atm).length, 7);
  for (const f of banks) {
    const b = new Blocks();
    drawTileStore(b, f);
    assert.ok(b.p.length > 0 && b.p.length / 9 <= 1500, f.name);
    assert.ok(b.c.every(Number.isFinite) && b.g.every((g) => g >= 0 && g <= 1));
    const c = Math.cos(f.turn),
      s = Math.sin(f.turn);
    for (let i = 0; i < b.p.length; i += 3) {
      const x = b.p[i] - f.x,
        y = b.p[i + 1],
        z = b.p[i + 2] - f.z,
        d = x * c - z * s;
      assert.ok(Math.abs(x * s + z * c) <= f.width / 2 + 0.001 && y >= 0 && y <= f.top, f.name);
      assert.ok(d > 0 && d <= (y < 3 ? 0.4 : 0.5), f.name);
    }
  }
});

test('visible walls only, one bank per branch in the draped batch, both halves required at Marché Central', () => {
  let checked = 0;
  for (const bank of banks) {
    const { file } = bank,
      info = map.tiles.find((t) => t.file === file);
    const path = join(process.env.STOREFRONT_TILE_ROOT || 'public/city', file);
    if (!process.env.STOREFRONT_TILE_ROOT && file.startsWith('outer/') && !existsSync(path)) continue;
    const { verts, index } = readTile(Uint8Array.from(readFileSync(path)).buffer);
    const local = (f) => ({ ...f, x: f.x - info.x, z: f.z - info.z });
    const f = local(bank);
    assert.ok(fitsStorefront(verts, index, f), file);
    assert.ok(!fitsStorefront(verts, index, { ...f, turn: f.turn + Math.PI }));
    if (f.seam) assert.ok(!fitsStorefront(verts, index, { ...f, seam: false }));
    assert.equal(buildTileStores(info, verts, [], ground), null);
    const batch = new Blocks();
    for (const shop of new Map([...stores, ...cafes, ...banks].map((s) => [s.id, s])).values()) {
      if (shop.file === file) drawTileStore(batch, local(shop));
    }
    const geo = buildTileStores(info, verts, index, ground),
      p = geo.attributes.position;
    assert.equal(p.count, batch.p.length / 3, file);
    for (let i = 0; i < p.count; i++) {
      const h = ground(info.x + p.getX(i), info.z + p.getZ(i));
      assert.ok(Math.abs(p.getY(i) - h - batch.p[3 * i + 1]) < 0.0001);
    }
    geo.dispose();
    checked++;
  }
  assert.ok(checked >= 1);
  if (process.env.STOREFRONT_TILE_ROOT) assert.equal(checked, 10);
});

test('only visible raised doors get matching pedestrian landings, rails and collision, released with the batch', () => {
  const solids = createSolids();
  let count = 0;
  for (const f of banks.filter((shop) => shop.steps)) {
    const info = map.tiles.find((t) => t.file === f.file);
    const path = join(process.env.STOREFRONT_TILE_ROOT || 'public/city', f.file);
    if (!process.env.STOREFRONT_TILE_ROOT && f.file.startsWith('outer/') && !existsSync(path)) continue;
    const { verts, index } = readTile(Uint8Array.from(readFileSync(path)).buffer);
    const group = new Group(),
      scene = { group, solids, props: new MeshBasicMaterial() };
    const inside = (u, d) =>
      solids.indoors(f.x - u * Math.sin(f.turn) + d * Math.cos(f.turn), f.z - u * Math.cos(f.turn) - d * Math.sin(f.turn));
    assert.equal(buildTileStores(info, verts, [], ground, scene), null);
    assert.equal(group.children.length, 0);
    assert.equal(reserveBankAccess(info, { verts, index: [] }), undefined);
    const clear = reserveBankAccess(info, { verts, index });
    assert.ok(clear(f.x - info.x, f.z - info.z));
    assert.ok(!clear(f.x - info.x + 12, f.z - info.z));
    const geo = buildTileStores(info, verts, index, ground, scene);
    assert.equal(group.children.length, 1);
    const steps = group.children[0].geometry;
    assert.ok(steps.attributes.position.array.every(Number.isFinite));
    assert.ok((steps.attributes.position.count + geo.attributes.position.count) / 3 < 2000);
    assert.ok(inside(0, 0.6));
    assert.equal(inside(2, 0.7), f.finish === 'mount');
    assert.ok(!inside(0, 2.4));
    let disposed = false;
    steps.addEventListener('dispose', () => {
      disposed = true;
    });
    geo.dispose();
    assert.ok(disposed && !inside(0, 0.6) && !inside(2, 0.7));
    count++;
  }
  assert.ok(count >= 1);
  if (process.env.STOREFRONT_TILE_ROOT) assert.equal(count, 2);
});
