import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../src/city/traffic.js';
import { vehicleStats } from '../src/city/vehicle-stats.js';
import { vehicleRows } from '../src/city/vehicle-rows.js';
import { startPreview, vehicleFacts } from '../src/city/vehicle-details.js';
import { validateComponents } from '../src/city/compendium.js';
import { prepare, results } from '../src/city/registry-filters.js';

const rows = vehicleRows();
const data = prepare(rows);

test('one non-spatial record per traffic kind and player with default handling', () => {
  assert.deepEqual(rows.map(r=>r.kind).sort(),['player',...KINDS.map(k=>k.name)].sort());
  assert.equal(data.summary.categories.get('Vehicles').present,18);
  assert.equal(data.summary.models.game,0);
  assert.equal(data.summary.areas.length,0);
  for (const row of rows) {
    validateComponents(row);
    assert.equal(row.id,'vehicle:'+row.kind);
    assert.deepEqual(row.stats,vehicleStats(row.kind));
    assert.deepEqual([row.x,row.z,row.area,row.address],[null,null,'','']);
    assert.deepEqual(row.contributors,[]);
    assert.ok(row.name && row.french && row.role);
    assert.deepEqual(results(data,{q:row.id}).map(r=>r.kind),[row.kind]);
  }
});

test('vehicle searches include accents, roles, aliases and estimated handling', () => {
  for (const [q,kind] of [['sedan','car'],['berline','car'],['déneigement trottoir','tractor'],
    ['chasse neige','plow'],['fire truck','fire'],['urgence pompiers','fire'],['joueur','player'],['STM','bus']]) {
    const found = results(data,{category:'Vehicles',q,confidence:'Estimated'});
    assert.deepEqual(found.map(r=>r.kind),[kind]);
  }
  assert.equal(results(data,{q:'vehicle:sedan'}).length,0);
  assert.equal(results(data,{category:'Vehicles',area:'Lachine'}).length,0);
});

test('handling values show units and round converted player acceleration', () => {
  assert.deepEqual(vehicleFacts(vehicleStats('car')).map(([,v])=>v),
    ['155 km/h','1.15 t','2.4 m/s²','8 m/s²','1×','1×']);
  assert.equal(vehicleFacts(vehicleStats('player'))[2][1],'14.44 m/s²');
});

test('a closed dialog cannot mount a late preview and mounted resources release once', async () => {
  const container = {replaceChildren(){}};
  const calls = [];
  const load = async () => ({mountVehiclePreview(node,kind) {
    calls.push([node,kind]);
    return () => calls.push('disposed');
  }});
  startPreview(container,'taxi',load)();
  const stop = startPreview(container,'car',load);
  await Promise.resolve();
  stop();
  stop();
  assert.deepEqual(calls,[[container,'car'],'disposed']);
  startPreview(container,'bus',async()=>{ throw Error('offline'); });
  await new Promise(resolve=>setImmediate(resolve));
  assert.match(container.textContent,/Aperçu 3D indisponible/);
});
