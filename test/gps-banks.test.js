import test from 'node:test';
import assert from 'node:assert/strict';
import { businessSearch } from '../src/city/gps-business.js';

const rows = [
  {id:'a', name:'Guichet', brand:'RBC', kind:'atm', x:1, z:0},
  {id:'b', name:'Banque Royale', kind:'bank', x:9, z:0, address:'12 Rue Saint-Denis'},
  {id:'c', name:'Caisse Desjardins', kind:'caisse', x:3, z:0},
  {id:'d', name:'BMO', kind:'bank', x:6, z:0},
  {id:'e', name:'Banque Nationale', kind:'bank', x:7, z:0},
];

test('bank searches load once, preserve addresses and rerank distinct locations as the car moves', async () => {
  let calls = 0;
  const search = businessSearch(q=>[{label:q}],[],{bank:async()=>{calls++; return [...rows,rows[0]];}});
  for (const q of ['1455 Peel','42 rue Desjardins','Rue de la Banque','Complexe Desjardins','Mont-Royal']) {
    assert.deepEqual(await search(q,0,0),[{label:q}]);
  }
  assert.equal(calls,0);
  const ids = async (q,x=0)=>(await search(q,x,0)).map(r=>r.id);
  for (const q of ['bank','banques','branches','succursales']) assert.deepEqual(await ids(q),['c','d','e','b']);
  for (const q of ['guichets automatiques','ATMs','RBC guichet','GAB']) assert.deepEqual(await ids(q),['a']);
  for (const q of ['caisses populaires','credit unions','Desjardins']) assert.deepEqual(await ids(q),['c']);
  for (const q of ['Royal Bank','RBC Banque Royale','R.B.C.','Banque Royale du Canada']) assert.deepEqual(await ids(q),['a','b']);
  assert.deepEqual(await ids('RBC',8),['b','a']);
  assert.deepEqual(await ids('RBC branch'),['b']);
  assert.deepEqual(await ids('Banque de Montréal'),['d']);
  assert.deepEqual(await ids('BNC'),['e']);
  assert.deepEqual(await ids('ATM BMO'),[]);
  assert.deepEqual(await search('RBC St-Denis',9,0),[
    {id:'b',label:'Banque Royale',note:'Bank branch · 12 Rue Saint-Denis',x:9,z:0,street:-1,away:0},
  ]);
  assert.equal(calls,1);
});

test('a failed supplement uses the local graph then retries without duplicating branches', async () => {
  let attempts = 0;
  const search = businessSearch(()=>[],[['RBC','bank',2,3],['HSBC','bank',0,1],['Western Union','bank',0,2]],{
    bank:async()=>{ if (!attempts++) throw Error('offline'); return rows; },
  });
  assert.deepEqual((await search('banks',0,0)).map(r=>r.id),['gps:bank:2:3']);
  assert.deepEqual((await search('RBC branch',0,0)).map(r=>r.id),['b']);
});

test('packaged bank destinations retain their IDs and map coordinates for GPS', async () => {
  const { loadBanks } = await import('../src/city/bank-index.js');
  const inventory = await loadBanks();
  const search = businessSearch(()=>[],[],{bank:loadBanks});
  for (const [query,kind] of [['banques','bank'],['guichets','atm'],['caisses','caisse']]) {
    const row = inventory.find(r=>r.kind === kind);
    assert.ok(row,kind);
    const matches = await search(query,row.x,row.z);
    assert.ok(matches.some(r=>r.id === row.id && r.away === 0 && r.street === -1));
    assert.equal(new Set(matches.map(r=>r.id)).size,matches.length);
  }
  for (const brand of new Set(inventory.map(r=>r.brand).filter(Boolean))) {
    const matches = await search(brand,0,0);
    assert.ok(matches.some(m=>inventory.some(r=>r.id === m.id && r.brand === brand)),brand);
  }
});

test('the former 5599 Laurendeau location stays out of nearby results even in fallback', async () => {
  const { readFile } = await import('node:fs/promises');
  const { places } = JSON.parse(await readFile(new URL('../public/city/gps.json',import.meta.url),'utf8'));
  const { loadBanks } = await import('../src/city/bank-index.js');
  for (const bank of [loadBanks,async()=>[]]) {
    const search = businessSearch(()=>[],places,{bank});
    for (const query of ['banks','caisses','ATM','Desjardins']) {
      const results = await search(query,-1326.9,4348.8);
      assert.ok(results.every(r=>r.away > 10 && !/5599 rue Laurendeau/i.test(r.note)));
    }
  }
});
