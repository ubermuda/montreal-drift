import test from 'node:test';
import assert from 'node:assert/strict';
import { loadStores } from '../src/city/store-inventory.js';
import { retailRows } from '../src/city/retail-rows.js';
import { mergeInventory } from '../src/city/compendium.js';
import { prepare, results } from '../src/city/registry-filters.js';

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
  assert.match(notes[0],/coverage incomplete/);
});
