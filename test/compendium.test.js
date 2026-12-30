import test from 'node:test';
import assert from 'node:assert/strict';
import { applyContributions, footprint, mapDetails, mergeInventory, optionalInventory } from '../src/city/compendium.js';

const contributor = { name:'Sample', role:'Survey' };
const door = { id:'door', name:'Door', fidelity:'Verified', confidence:'Confirmed',
  evidence:['Field measurement of clear width, 1.2 m'], contributors:[contributor] };

test('incremental evidence updates only one object and component and preserves previous roles', () => {
  const a = {id:'fp:a', ...footprint}, b = {id:'fp:b', ...footprint};
  const record = { id:a.id, sources:['Field notes'], contributors:[contributor], components:[door] };
  applyContributions([b,a], [record]);
  applyContributions([a,b], [{ ...record, components:[{ ...door, contributors:[{ ...contributor, role:'Modelling' }] }] }]);
  assert.deepEqual(a.contributors, [contributor]);
  assert.deepEqual(a.components.at(-1).contributors.map(c => c.role), ['Survey', 'Modelling']);
  assert.deepEqual(a.components.slice(0,-1), b.components);
  assert.equal(a.fidelity,'Procedural');
  assert.equal(a.sources.length,b.sources.length+1);
  assert.equal(b.components.some(c => c.id==='door'),false);
  assert.deepEqual(b.contributors,[]);
});

test('reject unknown objects, duplicate IDs, status edits and unsupported confirmations', () => {
  const row = { id:'fp:a', ...footprint };
  const edit = { id:row.id, components:[door] };
  for (const invalid of [
    [{ ...edit, id:'missing' }], [edit, edit], [{ ...edit, status:'In game' }],
    [{ ...edit, components:[door, door] }], [{ ...edit, contributors:[contributor, contributor] }],
    ...[{ evidence:[] }, { evidence:[' '] }, { confidence:'Estimated' }, { confidence:'Maybe' },
      { contributors:[{ name:'Missing role' }] }].map(change => [{ ...edit, components:[{...door,...change}] }]),
  ]) assert.throws(() => applyContributions([row],invalid));
});

test('inventory merges by shop ID, keeps co-located stores and distinguishes absent BIXI sites', () => {
  const original = { id:'store:a', name:'Original', status:'In game', x:1, z:2, ...mapDetails('store:a') };
  const rows = [original];
  const extra = { ...original, name:'Renamed', x:0, storeType:'Cafe', sources:['Reference'] };
  const station = { id:'bixi:42', status:'Site', x:3, z:4, owner:'Claimant' };
  mergeInventory(rows, [original], [extra,{ ...extra,id:'store:osm:node:123' },station,
    { ...station, id:'bixi:43', status:'In game' }], ()=>'Area');
  assert.equal(rows.length,4);
  assert.equal(original.name,'Original');
  assert.equal(original.x,1);
  assert.equal(original.storeType,'Cafe');
  assert.ok(original.sources.includes('Reference'));
  assert.equal(rows[2].presence,'Absent');
  assert.deepEqual(rows[2].contributors,[]);
  assert.equal(rows[3].presence,'In game');
  assert.throws(()=>mergeInventory([],[],[station,station],()=>''), /Invalid inventory ID/);
});

test('offline or absent inventory modules leave the core and other supplement available', async () => {
  assert.deepEqual(await optionalInventory({}), {inventory:[],notes:[],frontageIds:[],unavailable:[]});
  const result = await optionalInventory({
    './procedural-storefronts.js': async () => ({ PROCEDURAL_STOREFRONT_IDS:['store:a'] }),
    './store-inventory.js': async () => ({loadStores:async () => [{ id:'store:a' }]}),
    './bixi-inventory.js': async () => { throw Error('Offline'); },
  });
  assert.deepEqual(result.inventory,[{id:'store:a'}]);
  assert.match(result.notes[0],/bixi/);
  assert.deepEqual(result.unavailable,['bixi:']);
  assert.deepEqual(result.frontageIds,['store:a']);
});

test('supplemental location evidence survives a join to an existing sign', () => {
  const shop = { id:'store:a', ...mapDetails('store:a') };
  const location = { ...door, id:'location' };
  const source = { id:shop.id, status:'In game', components:[location], contributors:[contributor],
    sources:['Map record'], provenance:{snapshot:'2026-12-01'} };
  mergeInventory([shop],[shop],[source],()=>'');
  assert.deepEqual(shop.contributors,[contributor]);
  assert.deepEqual(shop.components.map(c=>c.id),['front','location']);
  assert.equal(shop.provenance.snapshot,source.provenance.snapshot);
});

// Include the independently shipped inventory modules as soon as each is in
// the checkout. Fail on import errors or broken assets in CI, even though the
// browser can still use the core inventory after a failed fetch.
test('packaged inventory supplements remain distinct and retain their provenance', async () => {
  const { existsSync } = await import('node:fs');
  const { STOREFRONTS } = await import('../src/city/brands.js');
  const shops = STOREFRONTS.map(({id})=>({id:'store:'+id,...mapDetails('store:'+id)}));
  const rows = [...shops];
  const stores = existsSync('src/city/store-inventory.js') ? await (await import('../src/city/store-inventory.js')).loadStores() : [];
  const bikes = existsSync('src/city/bixi-inventory.js') ? await (await import('../src/city/bixi-inventory.js')).loadBixi() : [];
  mergeInventory(rows,shops,[...stores,...bikes],()=>'');
  assert.equal(new Set(rows.map(r=>r.id)).size, (stores.length || shops.length) + bikes.length);
  if (stores.length) assert.ok(shops.every(shop=>shop.modeled && shop.provenance.url));
  for (const row of rows) {
    assert.ok(row.sources.length);
    if (row.category==='BIXI') {
      assert.equal(row.id,'bixi:'+row.provenance.station_id);
      const rack = row.components.find(c=>c.id===row.id+':rack');
      if (rack) {
        assert.ok(rack.evidence.some(url=>url.endsWith('/pull/46')));
        assert.deepEqual(rack.contributors,row.contributors);
      }
    }
  }
});

test('live BIXI is strictly opt-in and failure falls back to the packaged inventory', async () => {
  const calls = [];
  const data = [{id:'bixi:abc', status:'Site', contributors:[{name:'BIXI Montréal',role:'Station data'}]}];
  const modules = { './bixi-inventory.js':async () => ({
    async loadBixi({live}) {
      calls.push(live);
      if (live) throw Error('Offline');
      return data;
    },
  }) };
  await optionalInventory(modules);
  await optionalInventory(modules,{liveBixi:'false'});
  const result = await optionalInventory(modules,{liveBixi:true});
  assert.deepEqual(calls,[false,false,true,false]);
  assert.match(result.notes[0],/snapshot/);
  const rows = [];
  mergeInventory(rows,[],result.inventory,()=>'');
  assert.deepEqual(rows[0].contributors,[]);
  assert.ok(rows[0].sources.some(s=>s.includes('BIXI Montréal')));
});

test('only exact frontage IDs change presence, preserving work status and custom signs', () => {
  const shop = { id:'store:a', ...mapDetails('store:a') };
  const rows = [shop];
  const inventory = ['store:a','store:osm:node:1','store:osm:node:2'].map(id=>({
    id, address:'Shared address', status:'Research', tenant:'Tenant',
  }));
  mergeInventory(rows,[shop],inventory,()=>'',new Set([shop.id,inventory[1].id]));
  assert.equal(shop.fidelity,'Hand-modelled');
  assert.equal(rows[1].presence,'In game');
  assert.equal(rows[1].status,'Research');
  assert.equal(rows[1].fidelity,'Procedural');
  assert.equal(rows[1].components[0].confidence,'Estimated');
  assert.deepEqual(rows[1].contributors,[{name:'claude-force-one',role:'Storefront generator · PR #47'}]);
  assert.deepEqual(rows[1].components[0].contributors,rows[1].contributors);
  assert.deepEqual(rows[2].contributors,[]);
  assert.equal(rows[2].presence,'Absent');
});
