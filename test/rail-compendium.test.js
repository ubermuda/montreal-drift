import test from 'node:test';
import assert from 'node:assert/strict';
import { railRows } from '../src/city/rail-inventory.js';
import { loadOutdoorInventory, mergeOutdoorRows } from '../src/city/outdoor-rows.js';
import { prepare, results } from '../src/city/registry-filters.js';

const sample = {
  id:'osm-way-42', sourceId:42, name:'Subdivision Montréal', operator:'Canadien National;VIA Rail', kind:'rail',
  bridge:true, tunnel:false, layer:1, points:[[0,0],[0,0],[0,2],[10,2]], sources:['Test source'],
};
const underground = { ...sample, id:'osm-way-420', sourceId:420, name:'', operator:'Société de transport de Montréal',
  kind:'subway', bridge:false, tunnel:true, layer:-1 };
const tracks = [sample, underground, { ...sample, id:'osm-way-421', sourceId:421, name:'', operator:'', kind:'light_rail', service:'yard', bridge:false, layer:0 }];
const rows = railRows(tracks, track => track === sample ? 'In game' : track.tunnel ? 'Absent' : 'Unknown');

test('railway rows retain source identity, length and an estimated midpoint on the line', () => {
  const [row] = rows;
  assert.deepEqual(rows.map(r => r.id), tracks.map(t => 'rail:'+t.id));
  assert.deepEqual([row.x,row.z,row.provenance.metres],[4,2,12]);
  assert.equal(row.provenance.operator,sample.operator);
  assert.equal(row.provenance.layer,1);
  assert.equal(rows[1].provenance.layer,-1);
  assert.equal(rows[2].provenance.layer,0);
  assert.ok(row.sources.includes(sample.sources[0]));
  assert.ok(rows.every(r => r.name && !r.contributors.length && !('points' in r.provenance)));
  assert.equal(row.components.find(c => c.id === 'placement').confidence,'Estimated');
  assert.throws(() => railRows([sample,sample]),/Invalid/);
  assert.throws(() => railRows([{...sample,points:[[0,0],[0,0]]}]),/geometry/);
});

test('railway searches preserve exact IDs, bilingual terms, accents and presence', () => {
  const { added } = mergeOutdoorRows([],new Map(),rows,() => 'Lachine');
  const data = prepare(added.filter(row => row.category === 'Railway tracks'));
  const find = (q, filters={}) => results(data,{q,...filters}).map(row=>row.id);
  assert.deepEqual(find('rail:osm-way-42'),['rail:osm-way-42']);
  assert.deepEqual(find('voie ferree via montreal pont'),['rail:osm-way-42']);
  assert.deepEqual(find('VIA Rail'),['rail:osm-way-42']);
  assert.deepEqual(find('CN'),['rail:osm-way-42']);
  assert.deepEqual(find('STM'),['rail:osm-way-420']);
  assert.deepEqual(find('bridge subdivision',{area:'Lachine',presence:'In game'}),['rail:osm-way-42']);
  assert.deepEqual(find('métro tunnel',{presence:'Absent'}),['rail:osm-way-420']);
  assert.deepEqual(find('train léger triage',{presence:'Unknown'}),['rail:osm-way-421']);
  const counts = data.summary.categories.get('Railway tracks');
  assert.deepEqual([counts.total,counts.present,counts.procedural],[3,1,1]);
  assert.ok(railRows(tracks).every(r => r.presence==='Unknown' && r.status==='Site' && r.fidelity==='Unknown'));
});

test('broken rail data cannot remove other outdoor entries or establish coverage', async () => {
  const other = { ...rows[0], id:'park:1', category:'Parks' };
  const result = await loadOutdoorInventory({
    './rail-inventory.js':async () => ({loadOutdoorRows:async () => railRows([sample,sample])}),
    './park-inventory.js':async () => ({loadOutdoorRows:async () => [other]}),
  });
  assert.deepEqual(result.rows,[other]);
  assert.ok(result.unavailable.includes('rail:'));
  assert.match(result.notes[0],/rail-inventory/);
});

test('the bundled railway supplement keeps mapped lines searchable without the renderer', async () => {
  const { loadRailTracks } = await import('../src/city/rail-tracks.js');
  const tracks = await loadRailTracks();
  const loader = { './rail-inventory.js':() => import('../src/city/rail-inventory.js') };
  const { rows,notes } = await loadOutdoorInventory({
    ...loader, './rail-presence.js':async () => { throw Error('unavailable'); },
  });
  assert.deepEqual(notes,[]);
  assert.ok(tracks.length > 0);
  assert.equal(rows.length,tracks.length);
  assert.ok(rows.every(r => r.sources.some(s => s.includes('ODbL')) && r.presence === 'Unknown'));
  const data = prepare(rows);
  for (const [q,match] of [
    ['VIA Rail', t => t.operator.includes('VIA Rail')],
    ['REM', t => t.name === 'REM'],
    ['STM', t => t.operator.includes('Société de transport de Montréal')],
  ]) {
    assert.deepEqual(results(data,{q}).map(r=>r.provenance.trackId),tracks.filter(match).map(t=>t.id));
  }
  const eligible = t => !t.bridge && !t.tunnel && t.layer===0;
  const coverage = await loadOutdoorInventory({
    ...loader, './rail-presence.js':async () => ({railPresence:t => eligible(t) ? 'In game' : 'Unknown'}),
  });
  assert.deepEqual(coverage.notes,[]);
  assert.deepEqual(coverage.rows.filter(r=>r.presence==='In game').map(r=>r.provenance.trackId),
    tracks.filter(eligible).map(t=>t.id));
});

test('Metro storefronts and métro tracks respect the selected category', () => {
  const shop = { ...rows[0], id:'shop:1', category:'Storefronts', name:'Metro', groceryBrand:'Metro' };
  const data = prepare([...rows,shop]);
  assert.deepEqual(results(data,{q:'Metro', category:'Storefronts'}).map(r=>r.id),[shop.id]);
  assert.deepEqual(results(data,{q:'métro', category:'Railway tracks'}).map(r=>r.id),[rows[1].id]);
  assert.deepEqual(results(data,{q:'Metro'}).map(r=>r.id),[shop.id,rows[1].id]);
});
