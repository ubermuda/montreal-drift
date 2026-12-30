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
  for (const q of ['Royal Bank','R.B.C.','Banque Royale du Canada']) assert.deepEqual(await ids(q),['a','b']);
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
  const search = businessSearch(()=>[],[['RBC','bank',2,3]],{
    bank:async()=>{ if (!attempts++) throw Error('offline'); return rows; },
  });
  assert.deepEqual((await search('banks',0,0)).map(r=>r.id),['gps:bank:2:3']);
  assert.deepEqual((await search('RBC branch',0,0)).map(r=>r.id),['b']);
});
