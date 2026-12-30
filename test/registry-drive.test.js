import test from 'node:test';
import assert from 'node:assert/strict';
import { driveLookup } from '../src/city/registry-drive.js';
import { destination, startDrive } from '../src/city/drive-arrival.js';
import { vehicleRows } from '../src/city/vehicle-rows.js';

const map = { tileSize:250, tiles:[{x:125,z:-125},{x:9125,z:-125}] };
const action = driveLookup(map);
const pin = { name:'Parc A & B / Montréal', x:0, z:-1.23 };
const parse = row => new URL(action(row).href,'https://example.org/compendium').searchParams;

test('all mapped statuses link to the root with intact map metres, labels and no raw spawn', () => {
  for (const status of ['In game','Research','Claimed','Ready','Site']) {
    const row = { ...pin,status };
    assert.match(action(row).href,/^\/\?drive=/);
    assert.deepEqual(destination(parse(row)),pin);
    for (const key of ['x','z','heading']) assert.equal(parse(row).has(key),false);
  }
  assert.match(driveLookup(map,'/city.html')(pin).href,/^\/city.html\?drive=/);
  assert.equal(destination(parse({ ...pin, x:120,z:0, tenant:'Banque Nationale' })).name,'Banque Nationale');
  assert.equal(parse({ ...pin, category:'Railway tracks' }).get('approach'),'road');
  assert.match(action({ ...pin,x:260 }).hint,/nearest safe road/);
  for (const x of [-5,4500,9800]) assert.equal(action({ ...pin,x }).label,'Outside map');
});

test('vehicles and previews have no destination, unlocated leads only offer GPS search', async () => {
  for (const row of [...vehicleRows(),{...pin,status:'Preview only'},{...pin,presence:'Preview only'}]) {
    assert.equal(action(row).href,undefined);
  }
  for (const [x,z] of [[0,0],[null,null],[undefined,1],[1,Infinity],[NaN,1]]) {
    const query = parse({x,z,address:'1065 rue de la Commune Ouest'});
    assert.equal(query.has('drive'),false);
    let search;
    await startDrive(query,null,{search:value=>{search=value;}});
    assert.equal(search,'1065 rue de la Commune Ouest');
  }
  for (const raw of ['0,0','0,',',0','1,2,3','NaN,4',' ,1','12,Infinity']) {
    assert.equal(destination(new URLSearchParams({drive:raw})),null);
  }
});
