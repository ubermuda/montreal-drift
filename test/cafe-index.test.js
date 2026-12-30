import test from 'node:test';
import assert from 'node:assert/strict';
import { loadCafes } from '../src/city/cafe-index.js';
import { cafeBrand, cafeRows } from '../src/city/cafe-rows.js';
import { loadStores } from '../src/city/store-inventory.js';
import { retailRows } from '../src/city/retail-rows.js';
import { prepare, results } from '../src/city/registry-filters.js';

const stores = await loadStores();
const cafes = cafeRows(stores);

test('the small GPS directory matches the complete Compendium snapshot and covers every source ID once', async () => {
  const rows = await loadCafes();
  assert.deepEqual(rows,cafes.map(({id,brand,address,area,x,z}) => ({
    id,name:brand,brand,kind:brand === 'A&W' ? 'fast_food' : 'cafe',address,area,x,z,
  })));
  const keys = cafes.flatMap(r => [r.id,...(r.aliases || [])]);
  assert.equal(keys.length,new Set(keys).size);
  for (const row of stores.filter(cafeBrand)) assert.ok(keys.includes(row.id),row.id);
  assert.ok(rows.every(r=>Number.isFinite(r.x) && Number.isFinite(r.z)));
  assert.ok(rows.filter(r=>r.brand==='A&W').length>=45);
  assert.ok(rows.filter(r=>r.brand==='Second Cup').length>=20);
  assert.ok(rows.some(r=>r.address.includes('Penfield') && r.brand==='Second Cup'));
  assert.equal(rows.filter(r=>r.address.includes('Roméo-Vachon')).length,2);
});

test('brand queries handle punctuation, alternate addresses and aliases without matching unrelated words', () => {
  const data = prepare([...cafes,{ ...cafes[0],id:'store:test',name:'West Mall',tenant:'West Mall',brand:'' }]);
  for (const q of ['A&W','a & w','a et w','AW','a and w','SecondCup','second cup','2nd cup']) {
    const brand = /cup/i.test(q) ? 'Second Cup' : 'A&W';
    assert.deepEqual(results(data,{q}),cafes.filter(r=>r.brand===brand));
  }
  assert.equal(results(data,{q:'A&W 455 Guy'}).length,1);
  assert.equal(results(data,{q:'Second Cup Loyola'}).length,1);
  assert.equal(results(data,{q:'A&W 1408 Saint-Alexandre'})[0].address,'453 Rue Sainte-Catherine Ouest');
  const [row] = results(data,{q:'store:food:134524'});
  assert.equal(row.brand,'Second Cup');
  assert.ok(row.sources.some(source=>source.includes('#134524')));
});

test('a storefront linked by a secondary ID belongs to the canonical site and does not claim a surveyed entrance', async () => {
  const result = await retailRows(stores,{
    './cafe-frontages.js':async()=>({ CAFE_FRONTAGE_IDS:['store:food:134524'] }),
    './fuel-inventory.js':async()=>{throw Error('offline');},
  });
  const live = result.inventory.filter(row=>row.components.some(c=>c.id==='cafe-front'));
  assert.equal(live.length,1);
  assert.equal(live[0].presence,'In game');
  assert.equal(live[0].components.at(-1).confidence,'Estimated');
  assert.ok(result.notes.length);
  assert.ok(result.inventory.some(row=>row.storeType==='fuel'));
});

test('no named pin from the frozen GPS is lost when the directory loads', async () => {
  const { unpack } = await import('../src/city/route.js');
  const { readFileSync } = await import('node:fs');
  const places = unpack(JSON.parse(readFileSync('public/city/gps.json'))).places;
  const rows = await loadCafes();
  for (const [tenant,kind,x,z] of places) {
    if (!['fast_food','restaurant','cafe'].includes(kind)) continue;
    const brand = cafeBrand({tenant});
    if (brand) assert.ok(rows.some(r=>r.brand===brand && Math.hypot(r.x-x,r.z-z)<40),tenant+' '+x+','+z);
  }
});

test('installed fuel and café modules enrich real tenants, retaining signs, original IDs and evidence', async () => {
  const modules = {
    './fuel-inventory.js':()=>import('../src/city/fuel-inventory.js'),
    './fuel.json':()=>import('../src/city/fuel.json',{with:{type:'json'}}),
    './cafe-frontages.js':()=>import('../src/city/cafe-frontages.js'),
  };
  const {inventory,notes} = await retailRows(stores,modules);
  assert.deepEqual(notes,[]);
  const ids = new Set(inventory.flatMap(r=>[r.id,...(r.aliases || [])]));
  assert.equal(new Set(inventory.map(r=>r.id)).size,inventory.length);
  for (const r of stores) assert.ok(ids.has(r.id),r.id);
  const rows = inventory.filter(r=>r.kind==='fuel' || cafeBrand(r));
  const data = prepare(rows);
  const { CAFE_FRONTAGES } = await modules['./cafe-frontages.js']();
  for (const {id,name} of CAFE_FRONTAGES) {
    const row = data.byId.get(id);
    assert.equal(row.name,name);
    assert.notEqual(row.name,row.tenant);
    assert.equal(row.presence,'In game');
    assert.ok(results(data,{q:name}).includes(row));
  }
  const stations = await (await modules['./fuel-inventory.js']()).loadFuel(stores);
  assert.ok(stations.length>=214);
  for (const q of ['gas station','station-service','station d’essence','fuel']) {
    assert.equal(results(data,{q}).length,stations.length,q);
  }
  for (const station of stations) {
    const row = data.byId.get(station.id);
    assert.equal(row.tenant,station.tenant);
    assert.ok(station.sources.every(s=>row.sources.includes(s)));
    if (row.components.some(c=>c.id==='fuel-roof')) assert.notEqual(row.name,row.tenant);
  }
});
