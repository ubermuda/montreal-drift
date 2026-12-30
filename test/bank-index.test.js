import test from 'node:test';
import assert from 'node:assert/strict';
import { loadBanks } from '../src/city/bank-index.js';
import { loadStores } from '../src/city/store-inventory.js';

test('bank lookup keeps existing business identities and mapped locations', async () => {
  const banks = await loadBanks();
  const stores = new Map((await loadStores()).map(r => [r.id, r]));
  assert.equal(new Set(banks.map(r => r.id)).size, banks.length);
  const sources = new Set();
  for (const r of banks) {
    assert.ok(['caisse','bank','atm'].includes(r.kind));
    assert.ok(r.name && r.area && Number.isFinite(r.x) && Number.isFinite(r.z));
    assert.ok(r.sources.length);
    for (const source of r.sources) {
      assert.match(source, /^https:\/\/(www\.openstreetmap\.org\/(node|way)\/\d+|donnees\.montreal\.ca\/dataset\/locaux-commerciaux#.+)$/);
      assert.ok(!sources.has(source), source);
      sources.add(source);
    }
    if (r.kind === 'atm' && !stores.has(r.id)) {
      assert.equal(r.sources[0], 'https://www.openstreetmap.org/' + r.id.slice('store:osm:'.length).replace(':','/'));
      continue;
    }
    const store = stores.get(r.id);
    assert.ok(store, r.id);
    assert.deepEqual([r.name,r.x,r.z], [store.tenant,store.x,store.z]);
  }
});

test('major networks, caisses and explicit ATMs stay distinct', async () => {
  const rows = await loadBanks();
  for (const brand of ['RBC','TD','Banque Nationale','BMO','CIBC','Banque Scotia','Banque Laurentienne']) {
    assert.ok(rows.filter(r => r.brand === brand && r.kind === 'bank').length >= 10, brand);
  }
  assert.ok(rows.filter(r => r.brand === 'Desjardins' && r.kind === 'caisse').length > 50);
  assert.ok(rows.filter(r => r.kind === 'atm').length > 50);
  const lajeunesse = rows.filter(r => /^9109 rue lajeunesse$/i.test(r.address));
  assert.deepEqual(lajeunesse.map(r => r.kind), ['atm']);
  assert.ok(rows.find(r => r.id === 'store:osm:node:9165820500').sources.includes('https://www.openstreetmap.org/node/4478241626'));
  assert.ok(!rows.some(r => /bitcoin|instacoin|crypto|western union|hsbc/i.test(r.name)));
});

test('the former Laurendeau caisse is absent from bank and ATM destinations', async () => {
  const rows = await loadBanks();
  assert.ok(!rows.some(r => /5599 rue Laurendeau/i.test(r.address)
    || Math.hypot(r.x + 1326.9, r.z - 4348.8) < 10));
});
