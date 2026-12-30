import test from 'node:test';
import assert from 'node:assert/strict';
import { footprint, loadPilots, mergePilot } from '../src/city/compendium.js';
import { prepare, results } from '../src/city/registry-filters.js';

const credits = [{ name:'Sample', role:'Survey' }];
const sign = {
  id:'sign:1', kind:'object', name:'Test sign', category:'Signs', status:'Site',
  presence:'Absent', fidelity:'Unknown', sources:['Survey 2026-12-01'], contributors:credits,
  components:[{ id:'plate', name:'Plaque', fidelity:'Verified', confidence:'Confirmed',
    evidence:['Survey 2026-12-01'], contributors:credits }],
};
const load = (...rows) => async () => ({ loadPilotRows:async () => rows });

test('corridor records preserve co-located objects and distinguish segments from placed objects', async () => {
  const { rows, notes } = await loadPilots({
    './pilot-signs.js':load(sign,{ ...sign, id:'sign:2',kind:'segment' }),
    './pilot-furniture.js':load({ ...sign, id:'furniture:1',category:'Furniture',status:'In game',presence:'In game' }),
  });
  assert.deepEqual(notes,[]);
  const data = prepare([...rows,{...sign,id:'store:a',category:'Storefronts'},{...sign,id:'bixi:1',category:'BIXI'}]);
  assert.deepEqual(data.summary.pilot,{ object:2,segment:1 });
  assert.equal(data.summary.categories.get('BIXI').total,1);
  assert.equal(data.summary.categories.get('Storefronts').total,1);
  assert.equal(results(data,{pilot:'all'}).length,3);
  assert.deepEqual(results(data,{pilot:'segment',q:'saint denis plaque survey'}),[rows[1]]);
  assert.deepEqual(results(data,{pilot:'object',presence:'Absent'}),[rows[0]]);
  assert.equal(results(data,{q:'sign:2'})[0].id,'sign:2');
  const more = prepare([...rows,{...rows[0],id:'sign:10'}]);
  assert.deepEqual(results(more,{q:'sign:1'}),[rows[0]]);
});

test('a plex linked by footprint adds evidence and credits without another building', async () => {
  const base = { ...footprint,id:'fp:a',category:'Footprints',name:'Home',status:'Ready' };
  const rows = [base];
  const pilot = await loadPilots({ './pilot-plexes.js':load({...sign,id:'plex:a',targetId:base.id}) });
  mergePilot(rows,pilot.rows);
  assert.equal(rows.length,1);
  assert.equal(base.status,'Ready');
  assert.equal(base.presence,'In game');
  assert.deepEqual(base.components.at(-1),sign.components[0]);
  assert.deepEqual(base.contributors,credits);
  assert.equal(base.pilot,'MTL-51');
  assert.equal(base.kind,'object');
  const data = prepare(rows);
  assert.equal(data.byId.get('plex:a'),base);
  assert.deepEqual(results(data,{q:'plex:'}),[base]);
  assert.deepEqual(results(data,{q:'plex:a'}),[base]);
  assert.equal(mergePilot([],pilot.rows).length,1);
  assert.ok(!footprint.components.some(c=>c.id==='plate'));
});

test('a failed or duplicate supplement cannot hide the remaining pilot rows', async () => {
  const result = await loadPilots({
    './pilot-signs.js':load(sign,sign),
    './pilot-plexes.js':async () => { throw Error('offline'); },
    './pilot-furniture.js':load({ ...sign, id:'furniture:2' }),
  });
  assert.deepEqual(result.rows.map(row=>row.id),['furniture:2']);
  assert.equal(result.notes.length,2);
  assert.deepEqual(result.unavailable.sort(),['plex:','sign:']);
});
