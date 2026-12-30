import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadStores } from '../src/city/store-inventory.js';
import { STOREFRONTS } from '../src/city/brands.js';

const rows = await loadStores();
const map = JSON.parse(readFileSync('public/city/map.json'));
const tile = ({ x,z }) => Math.floor(x / map.tileSize) + '_' + Math.floor(-z / map.tileSize);
const playable = new Set(map.tiles.map(tile));

test('offline snapshot contains unique sourced locations inside playable tiles', () => {
  const keys = new Set(), urls = new Set();
  assert.ok(rows.length > 10000);
  for (const row of rows) {
    assert.equal(row.category, 'Storefronts');
    assert.ok(row.name && row.storeType && row.area && row.tenant);
    assert.ok(playable.has(tile(row)), row.id);
    assert.ok(!keys.has(row.id), row.id);
    keys.add(row.id);
    assert.equal(row.owner, '');
    assert.equal(row.slug, '');
    assert.equal(row.query, '');
    assert.equal(row.provenance.license, row.id.match(/^store:(food|mtl):/) ? 'CC BY 4.0' : 'ODbL 1.0');
    assert.ok(Number.isFinite(Date.parse(row.provenance.snapshot)));
    assert.equal(row.provenance.areaEstimated, true);
    assert.equal(!!row.address, !!row.provenance.addressSource);
    assert.ok(row.sources.every(s => typeof s === 'string' && s.length));
    for (const url of [row.provenance.url, ...row.provenance.duplicates]) {
      assert.match(url, /^https:\/\/(www\.openstreetmap\.org\/(node|way|relation)\/\d+|donnees\.montreal\.ca\/dataset\/[a-z-]+#.+)$/);
      assert.ok(!urls.has(url), url);
      urls.add(url);
      assert.ok(row.sources.includes(url));
    }
    for (const c of row.components) {
      assert.ok(c.id && c.name && c.evidence.length);
      assert.ok(['Estimated', 'Unknown'].includes(c.confidence));
      assert.ok(c.contributors.every(({ name,role }) => name && role));
    }
    if (!row.modeled) {
      assert.equal(row.status, 'Research');
      assert.equal(row.presence, 'Absent');
      assert.equal(row.fidelity, 'Unknown');
      assert.equal(row.id, (row.provenance.license === 'CC BY 4.0' ? 'store:' : 'store:osm:') + row.provenance.sourceId);
    }
  }
  assert.ok(urls.size > keys.size);
});

test('eight hand-modelled identities keep their sign, address and primary wall coordinates', () => {
  const modeled = rows.filter(row => row.modeled);
  assert.equal(modeled.length, STOREFRONTS.length);
  for (const shop of STOREFRONTS) {
    const row = modeled.find(r => r.id === 'store:' + shop.id);
    assert.equal(row.name, shop.name);
    assert.notEqual(row.name, row.tenant);
    assert.equal(row.address, shop.address);
    assert.equal(row.status, 'In game');
    assert.equal(row.presence, 'In game');
    assert.equal(row.fidelity, 'Hand-modelled');
    assert.deepEqual([row.x,row.z], [shop.x,shop.z]);
    assert.ok(row.components.some(c => c.id === 'front'));
  }
  const cinema = modeled.find(r => r.id === 'store:cinesieste');
  const department = modeled.find(r => r.id === 'store:tricottard');
  assert.equal(cinema.address, department.address);
  assert.equal(cinema.storeType, 'cinema');
  assert.equal(department.storeType, 'department_store');
});

test('independent businesses, multiple branches and incomplete addresses are represented', () => {
  const bagels = rows.filter(r => /fairmount bagel/i.test(r.tenant));
  assert.equal(bagels.filter(r => r.address.startsWith('74 ')).length, 1);
  assert.ok(bagels.some(r => r.address.startsWith('65 ')));
  const cafes = rows.filter(r => r.tenant === 'Tim Hortons');
  assert.ok(new Set(cafes.map(r => r.address)).size > 20);
  assert.equal(cafes.filter(r => r.modeled).length, 1);
  assert.ok(rows.some(r => !r.address));
  assert.ok(rows.some(r => r.provenance.position === 'estimated from geometry'));
});

test('municipal records, workplaces and reviewed entrances retain independent evidence', () => {
  for (const type of ['Office', 'Industrial', 'Workshop', 'Commercial site']) {
    assert.ok(rows.some(r => r.businessType === type));
  }
  for (const prefix of ['store:food:', 'store:mtl:', 'store:osm:']) {
    assert.ok(rows.some(r => r.id.startsWith(prefix)));
  }
  const doors = rows.filter(r => r.frontage);
  assert.equal(doors.length, 58);
  for (const { tenant, frontage, sources } of doors) {
    assert.equal(tenant, frontage.name);
    assert.ok(frontage.sources.every(url => sources.includes(url)));
    assert.ok(frontage.widthEstimated && frontage.distance <= 0.25);
    assert.equal(frontage.faces.length, 1);
  }
});
