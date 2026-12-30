import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStores } from '../src/city/store-inventory.js';
import { retailRows } from '../src/city/retail-rows.js';
import { mergeInventory } from '../src/city/compendium.js';
import { gameState, prepare, results } from '../src/city/registry-filters.js';

const stores = await loadStores();
const branch = stores.find(row=>row.id==='store:osm:node:3013603653');
const caisse = stores.find(row=>row.tenant==='Caisse Desjardins' && row.storeType==='bank');
const cinema = stores.find(row=>row.id==='store:cinesieste');
const alias = 'store:mtl:404488-00-100';
const bank = { ...branch, kind:'bank' };
const locations = [bank,{...caisse,kind:'caisse'}];
const modules = {
  './bank-index.js': async()=>({loadBanks:async()=>locations}),
  './procedural-storefronts.js':()=>import('../src/city/procedural-storefronts.js'),
  './bank-frontages.js':async()=>({BANK_FRONTAGE_IDS:[]}),
};
const sample = [branch,caisse,cinema,{...branch,id:alias,provenance:{url:branch.provenance.duplicates[0]}}];

test('reviewed aliases share one bank record, with both the real and fictional names',async()=>{
  const {inventory,notes} = await retailRows(sample,modules);
  assert.deepEqual(notes,[]);
  const rows = [];
  mergeInventory(rows,[],inventory,()=>'',(await modules['./procedural-storefronts.js']()).PROCEDURAL_STOREFRONT_IDS);
  const data = prepare(rows);
  assert.equal(rows.length,3);
  assert.equal(data.byId.get(alias),data.byId.get(branch.id));
  assert.equal(data.byId.get(branch.id).name,'Banque Matinale');
  assert.ok(branch.sources.every(s=>data.byId.get(alias).sources.includes(s)));
  assert.equal(data.byId.get(cinema.id).bankKind,undefined);
  const find = (q,filters={})=>results(data,{q,category:'Storefronts',...filters}).map(r=>r.id);
  for (const q of [alias,branch.id,'Banque Matinale','National Bank','Banque Nationale','BNC','banque monk']) {
    assert.deepEqual(find(q),[branch.id]);
  }
  for (const q of ['banks','banque','branches']) assert.deepEqual(find(q).sort(),[branch.id,caisse.id].sort());
  assert.deepEqual(find('credit union'),[caisse.id]);
  assert.deepEqual(find('caisses'),[caisse.id]);
  assert.deepEqual(find('',{business:'Banks and ATMs',presence:'In game'}),[branch.id]);
  assert.deepEqual(find('cinema banque scotia'),[cinema.id]);
});

test('bank data and coverage failures keep the remaining inventory usable',async()=>{
  const fail = async()=>{throw Error('offline')};
  for (const loader of [fail,async()=>({loadBanks:async()=>[bank,bank]})]) {
    const { inventory, notes }=await retailRows(sample,{...modules,'./bank-index.js':loader});
    assert.deepEqual(inventory,sample);
    assert.match(notes[0],/Bank index unavailable/);
  }
  const { inventory, notes }=await retailRows(sample,{...modules,'./bank-frontages.js':fail});
  assert.equal(inventory.find(r=>r.id===caisse.id).presence,'Unknown');
  assert.equal(inventory.find(r=>r.id===branch.id).presence,'In game');
  assert.match(notes[0],/coverage unavailable/);
});

test('the packaged bank lookup accounts for each source, branch, caisse and machine once', async()=>{
  const bankModule = () => import('../src/city/bank-index.js');
  const banks = await (await bankModule()).loadBanks();
  const {inventory,notes} = await retailRows(stores,{...modules,'./bank-index.js':bankModule});
  assert.deepEqual(notes,[]);
  const rows = inventory.filter(row=>row.bankKind);
  assert.equal(rows.length,banks.length);
  const keys = inventory.flatMap(row=>[row.id,...(row.aliases||[])]);
  const unique = new Set(keys);
  assert.equal(keys.length,unique.size);
  for (const store of stores) assert.ok(unique.has(store.id),store.id);
  const data = prepare(inventory);
  for (const bank of banks) {
    const row = data.byId.get(bank.id);
    assert.equal(row.tenant,bank.name);
    assert.ok(bank.sources.every(url=>row.sources.includes(url)));
    assert.ok(row.status && row.presence && row.sources.some(s=>s.includes('ODbL') || s.includes('CC BY')));
    for (const key of row.aliases) assert.equal(data.byId.get(key),row);
  }
  const directory = prepare(rows);
  for (const name of new Set(rows.map(row=>row.tenant))) {
    const matches = results(directory,{q:name,category:'Storefronts',business:'Banks and ATMs'});
    for (const row of rows.filter(r=>r.tenant===name)) assert.ok(matches.includes(row),name);
  }
  assert.equal(data.byId.get('store:osm:node:4478241626').id,'store:osm:node:9165820500');
  const former = data.byId.get('store:mtl:f5a2ddbe-5cb7-478a-b984-d4ce56444918');
  assert.equal(former.address,'5599 rue Laurendeau');
  assert.match(former.tenant,/Former tenant/);
  assert.equal(former.presence,'Absent');
  assert.equal(former.bankKind,undefined);
  assert.equal(results(data,{q:'Banks and ATMs'}).length,banks.length);
  const queries = [
    [['bank','banques'],r=>r.kind!=='atm'],
    [['ATM','guichet automatique','GAB'],r=>r.kind==='atm'],
    [['caisse','credit union'],r=>r.kind==='caisse'],
    [['BMO','Banque de Montréal','Bank of Montreal'],r=>r.brand==='BMO'],
    [['BNC','National Bank'],r=>r.brand==='Banque Nationale'],
    [['RBC','Royal Bank','Banque Royale du Canada'],r=>r.brand==='RBC'],
    [['TD','TD Canada Trust'],r=>r.brand==='TD'],
    [['ATM TD','Guichet TD'],r=>r.brand==='TD' && r.kind==='atm'],
    [['CIBC','C I B C'],r=>r.brand==='CIBC'],
  ];
  for (const [names,match] of queries) {
    const expected = banks.filter(match).map(r=>r.id).sort();
    for (const q of names) {
      const actual = results(data,{category:'Storefronts',q}).map(r=>r.id).sort();
      assert.equal(actual.length,expected.length,q);
      assert.deepEqual(actual,expected,q);
    }
  }
});

test('bank source attribution survives an unavailable store snapshot', async()=>{
  const {inventory,notes}=await retailRows([],{...modules,'./bank-index.js':()=>import('../src/city/bank-index.js')});
  assert.deepEqual(notes,[]);
  assert.ok(inventory.length);
  for (const row of inventory) {
    assert.ok(row.sources.some(s=>s.includes('ODbL') || s.includes('CC BY')));
    assert.equal(row.contributors.length,0);
  }
});

test('only reviewed signs appear as generated and each resolves under both names',async()=>{
  const faces = () => import('../src/city/bank-frontages.js');
  const { BANK_FRONTAGES, BANK_FRONTAGE_IDS } = await faces();
  const { PROCEDURAL_STOREFRONTS, PROCEDURAL_STOREFRONT_IDS } = await modules['./procedural-storefronts.js']();
  const {inventory,notes} = await retailRows(stores,{
    ...modules,'./bank-index.js':()=>import('../src/city/bank-index.js'),'./bank-frontages.js':faces,
  });
  assert.deepEqual(notes,[]);
  const rows = [];
  mergeInventory(rows,[],inventory.filter(row=>row.bankKind),()=>'',PROCEDURAL_STOREFRONT_IDS);
  const data = prepare(rows);
  const expected = new Set([...BANK_FRONTAGE_IDS,...PROCEDURAL_STOREFRONT_IDS.filter(id=>data.byId.has(id))]);
  const shown = results(data,{business:'Banks and ATMs',presence:'In game'});
  assert.deepEqual(new Set(shown.map(r=>r.id)),expected);
  for (const row of shown) {
    const face = [...BANK_FRONTAGES,...PROCEDURAL_STOREFRONTS].find(f=>f.id===row.id);
    assert.equal(gameState(row),BANK_FRONTAGE_IDS.includes(row.id) ? 'Modelled' : 'Procedural');
    assert.equal(row.name,face.name);
    assert.ok(face.sources.every(source=>row.sources.includes(source)));
    assert.equal(row.components.filter(c=>c.id==='bank-front' || c.id==='front').length,1);
    assert.notEqual(row.name,row.tenant);
    assert.equal(row.fidelity,'Procedural');
    assert.ok(row.components.some(c=>c.confidence==='Estimated' && c.fidelity==='Procedural'));
    for (const q of [row.tenant,row.name]) assert.ok(results(data,{q}).includes(row),q);
  }
  // Excluded during street review. A mapped bank point alone cannot verify a wall.
  for (const node of ['5279887046','5551302150','8033196756','12801550187']) {
    assert.equal(data.byId.get('store:osm:node:'+node).presence,'Absent');
  }
});
