import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
import { loadStores } from '../src/city/store-inventory.js';
import { loadGroceries } from '../src/city/grocery-index.js';
import { classifyGrocery } from '../src/city/grocery-classification.js';
import { prepare, results } from '../src/city/registry-filters.js';

const stores = await loadStores();
const destinations = await loadGroceries();
const byId = new Map(destinations.map(r => [r.id,r]));

test('compact offline grocery index agrees with canonical public source records', async () => {
  assert.ok(statSync('src/city/groceries.bin').size < 120000);
  assert.equal(await loadGroceries(),destinations);
  assert.equal(destinations.length,2405);
  assert.equal(byId.size,destinations.length);
  assert.deepEqual(destinations,stores.filter(r=>r.groceryKind).map(r=>({
    id:r.id,name:r.tenant,kind:r.groceryKind,brand:r.groceryBrand,address:r.address,area:r.area,x:r.x,z:r.z,
  })));
  for (const row of stores) {
    if (row.groceryDuplicateOf) {
      assert.ok(byId.has(row.groceryDuplicateOf));
      assert.ok(!byId.has(row.id));
    }
    if (!row.groceryKind) continue;
    assert.ok(row.sources.includes(row.provenance.url));
    if (row.address) assert.ok(row.sources.includes(row.provenance.addressSource));
    assert.equal(row.components.find(c=>c.id==='grocery').confidence,'Estimated');
    assert.ok(['depanneur','grocer','supermarket','fruiterie'].includes(row.groceryKind));
    assert.ok(!row.modeled);
    assert.ok(Number.isFinite(row.x) && Number.isFinite(row.z));
  }
});

test('reviewed branches separate the two Salaberry stores and keep the converted Maxi', () => {
  for (const [brand,n] of [['Metro',35],['IGA',42],['Provigo',9]]) {
    const group = destinations.filter(r=>r.brand===brand);
    assert.equal(group.length,n);
    assert.equal(new Set(group.map(r=>r.address)).size,n);
    assert.ok(group.every(r=>r.address && r.kind==='supermarket'));
  }
  assert.match(byId.get('store:osm:node:1433206466').address,/^2820 /);
  assert.match(byId.get('store:osm:node:716066236').address,/^11800 /);
  assert.equal(byId.get('store:osm:node:6923703130').brand,'Maxi');
  assert.ok(!byId.has('store:mtl:8ea105d1-dd4b-4bb3-a1bf-77bff1000df3'));
  assert.ok(!byId.has('store:osm:node:477053618'));
  assert.ok(destinations.some(r=>r.name==='Marché Dunn'));
  assert.ok(destinations.some(r=>r.kind==='depanneur' && !r.brand));
});

test('public name alone cannot turn transit, fuel, offices or food counters into supermarkets', () => {
  for (const [tenant,storeType] of [['Métro','station'],['Provigo','office/company'],['Couche-Tard','fuel'],
    ['Tabagie Métro Namur','Épicerie'],['MITO SUSHI (IGA)','Épicerie'],['A&W','restaurant'],['Second Cup','cafe']]) {
    assert.equal(classifyGrocery({tenant,storeType,brand:'',provenance:{}}),undefined);
  }
});

test('Compendium understands bilingual searches and retains direct source lookups', () => {
  const db = prepare(stores);
  const find = q => results(db,{q,category:'Storefronts'});
  for (const [a,b,n] of [['Métro','metro',35],['I.G.A.','iga',42],['Provigo','provigo',9],
    ['dépanneur','corner store',1441],['fruiterie','greengrocer',97],['supermarché','supermarket',413]]) {
    const ids = q => find(q).map(r=>r.id);
    assert.equal(ids(a).length,n);
    assert.deepEqual(ids(a),ids(b));
  }
  const old = stores.find(r=>r.groceryDuplicateOf);
  assert.ok(find(old.id).includes(old));
  assert.ok(find('épicerie').some(r=>r.groceryKind==='grocer'));
  assert.ok(find('IGA Salaberry').some(r=>r.address.startsWith('11800')));
});
