import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { businessSearch } from '../src/city/gps-business.js';

const shop = (id,name,x,kind='supermarket',brand=name) => ({
  id, name, x, z:0, kind, brand, address:'50 Rue Sainte-Catherine', area:'Montréal',
});
const groceries = [
  shop('store:1','Marché du Nord',100,'supermarket','IGA'),
  shop('store:2','IGA Extra',-5,'supermarket','IGA'),
  shop('store:2','IGA Extra',-5,'supermarket','IGA'),
  shop('store:3','Metro Plus',35,'supermarket','Metro'),
  shop('store:4','Dépanneur des Pins',2,'depanneur'),
  shop('store:5','Provigo Le Marché',22,'supermarket','Provigo'),
  shop('store:6','Les fruits',-37,'fruiterie'),
];
const places = [['Peel','metro',7,1],['Station Peel · 2','landmark',6,2],
  ['IGA Extra','supermarket',-5,0],['Station Mont-Royal','landmark',8,2]];
const ordinary = [{label:'1455 Rue Peel',note:'Address',street:41,x:5,z:2}];
function setup() {
  const calls = [];
  const lookup = businessSearch(()=>ordinary, places, {
    grocery:async()=>{ calls.push('grocery'); return groceries; },
    cafe:async()=>{ calls.push('cafe'); return [shop('aw','A&W',2,'fast_food'),shop('cup','Second Cup',4,'cafe')]; },
    fuel:async()=>{ calls.push('fuel'); return [shop('fuel:1','Esso',9,'fuel'),shop('fuel:2','Petro-Canada',-1,'fuel')]; },
  });
  const ids = async (q,x=0)=>(await lookup(q,x,0)).map(r=>r.id);
  return {lookup,ids,calls};
}

test('lazy GPS inventory retains addresses, IDs, branch locations and nearby order after moving', async () => {
  const {lookup,ids,calls} = setup();
  assert.equal(await lookup('1455 Peel',0,0),ordinary);
  assert.deepEqual(calls,[]);
  assert.deepEqual(await ids('IGA'),['store:2','store:1']);
  assert.deepEqual(await ids('I.G.A.',90),['store:1','store:2']);
  assert.deepEqual(await ids('Provigo ste-catherine'),['store:5']);
  assert.deepEqual(await ids('provigo le marché'),['store:5']);
  assert.deepEqual(await ids('supermarchés'),['store:2','store:5','store:3','store:1']);
  assert.deepEqual(await ids('fruiterie'),['store:6']);
  assert.deepEqual(await ids('épiceries'),['store:2','store:5','store:3','store:6','store:1']);
  assert.equal((await ids('marché du nord'))[0],'store:1');
  for (const q of ['dépanneur','depanneurs','dép','convenience store','dep pins']) {
    assert.deepEqual(await ids(q),['store:4']);
  }
  const [r] = await lookup('iga extra',0,0);
  assert.equal(r.street,-1);
  assert.equal(r.x,-5);
  assert.match(r.note,/Supermarket · 50 Rue Sainte-Catherine/);
  assert.deepEqual(calls,['grocery']);
});

test('the Metro grocery banner and métro stops stay distinguishable', async () => {
  const {lookup,ids,calls} = setup();
  assert.deepEqual(await ids('station de métro Peel'),['metro:peel']);
  assert.deepEqual(await ids('métro stations'),['metro:peel','metro:mont royal']);
  assert.deepEqual(calls,[]);
  assert.deepEqual(await ids('metro peel'),['metro:peel']);
  assert.deepEqual(await ids('Metro supermarket'),['store:3']);
  assert.deepEqual(await ids('métro plus'),['store:3']);
  const withSimilar = businessSearch(()=>[],[],{grocery:async()=>[
    ...groceries, shop('other','Dépanneur Metropolis',1,'depanneur'),
    shop('street','Corner shop',2,'depanneur',''),
  ]});
  assert.deepEqual((await withSimilar('Metro',0,0)).map(r=>r.id),['store:3']);
  const mixed = await lookup('Metro',0,0);
  assert.match(mixed[0].note,/Supermarket/);
  assert.match(mixed[1].note,/Métro station/);
});

test('A&W, Second Cup and fuel variants each load only their own inventory', async () => {
  const {ids,calls} = setup();
  for (const q of ['A&W','a w','A et W','AW']) assert.deepEqual(await ids(q),['aw']);
  assert.deepEqual(await ids('Second Cup'),['cup']);
  assert.deepEqual(calls,['cafe']);
  for (const q of ['essence','station-service',"station d’essence",'gas stations','gasoline','fuel']) {
    assert.deepEqual(await ids(q),['fuel:2','fuel:1']);
  }
  assert.deepEqual(await ids('Petro Canada'),['fuel:2']);
  assert.deepEqual(calls,['cafe','fuel']);
});

test('a missing snapshot falls back, then recovers on a subsequent search', async () => {
  let calls = 0;
  const lookup = businessSearch(()=>ordinary, places,{grocery:async()=>++calls===1 ? [] : groceries});
  assert.match((await lookup('IGA',0,0))[0].id,/^gps:/);
  assert.equal((await lookup('IGA',0,0))[0].id,'store:2');
  assert.equal(calls,2);
});

test('an unavailable optional list falls back to local GPS data without disrupting other searches', async () => {
  const lookup = businessSearch(()=>ordinary, places,{grocery:async()=>{ throw Error('offline'); }});
  assert.equal((await lookup('IGA',0,0))[0].label,'IGA Extra');
  assert.equal(await lookup('1455 Rue Peel',0,0),ordinary);
});

test('base GPS café results remain available if the extra snapshot is missing', async () => {
  const search = businessSearch(()=>[],[['A&W','fast_food',10,0],['Second Cup','cafe',10,1]],{});
  assert.equal((await search('A&W',0,0))[0].label,'A&W');
  assert.equal((await search('Second Cup',0,0))[0].label,'Second Cup');
});

test('packaged GPS results retain inventory identity and coordinates, nearest first', async () => {
  const { loadGroceries } = await import('../src/city/grocery-index.js');
  // The café snapshot can land independently of GPS. Until then the
  // existing fast food and café POIs must remain searchable.
  const cafe = new URL('../src/city/cafe-index.js',import.meta.url);
  const loadCafes = existsSync(cafe) ? (await import(cafe)).loadCafes : null;
  const { loadFuelSearch } = await import('../src/city/fuel-search.js');
  const loaders = { grocery:loadGroceries, cafe:loadCafes, fuel:loadFuelSearch };
  const search = businessSearch(()=>[],[],loaders);
  for (const [source,queries] of Object.entries({
    grocery:['Metro supermarket','IGA','Provigo','épicerie','dépanneur','fruiterie'],
    cafe:loadCafes ? ['A&W','Second Cup'] : [], fuel:['essence','station-service','gas stations'],
  })) {
    if (!queries.length) continue;
    const rows = new Map((await loaders[source]()).map(r=>[r.id,r]));
    for (const query of queries) {
      const hits = await search(query,184,99);
      assert.ok(hits.length > 0 && hits.length <= 6,query);
      assert.equal(new Set(hits.map(r=>r.id)).size,hits.length);
      let last = 0;
      for (const hit of hits) {
        const row = rows.get(hit.id);
        assert.ok(row,hit.id);
        assert.deepEqual([hit.label,hit.x,hit.z],[row.name,row.x,row.z]);
        assert.equal(hit.away,Math.hypot(row.x-184,row.z-99));
        assert.ok(hit.away >= last,query);
        last = hit.away;
      }
    }
  }
});
