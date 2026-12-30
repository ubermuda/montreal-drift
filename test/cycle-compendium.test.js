import test from 'node:test';
import assert from 'node:assert/strict';
import { cycleRows } from '../src/city/cycle-rows.js';
import { prepare, results } from '../src/city/registry-filters.js';

const sample = {
  id:'cycle:45', sourceId:'45', part:0, name:'Rue de la Côte', kind:'protected', points:[[0,0],[0,0],[0,2],[10,2]],
  rev:true, winter:true, source:'Municipal sample',
};
const network = [
  sample,
  { ...sample, id:'cycle:451', sourceId:'451', kind:'lane', typeLabel:'Bande cyclable', rev:false, winter:false },
  { ...sample, id:'cycle:452', sourceId:'452', kind:'path', rev:false, winter:null },
  { ...sample, id:'cycle:453', sourceId:'453', kind:'shared', typeLabel:'Chaussée désignée', rev:false, winter:null },
  { ...sample, id:'cycle:454', sourceId:'454', kind:'other', rev:false, winter:null },
];
const area = () => 'Plateau';
const rows = cycleRows(network, area, segment => ({
  45:'In game', 451:'In game', 452:'Absent',
})[segment.sourceId] || 'Unknown');

test('cycling entries retain individual source identities and use the midpoint along a bent line', () => {
  assert.equal(rows.length,network.length);
  assert.deepEqual(rows.map(r=>r.id), network.map(s=>s.id));
  assert.equal(rows[0].x,4);
  assert.equal(rows[0].z,2);
  assert.equal(rows[0].provenance.metres,12);
  assert.equal(rows[0].area,'Plateau');
  assert.ok(rows[0].sources.includes(sample.source));
  assert.ok(rows[0].sources.some(s=>s.includes('CC BY 4.0')));
  assert.ok(rows.every(row=>!row.contributors.length && row.components.every(c=>!c.contributors.length)));
  assert.throws(()=>cycleRows([sample,sample],area),/duplicate/);
  assert.throws(()=>cycleRows([{...sample,points:[[0,0],[0,0]]}],area),/geometry/);
});

test('source records alone never establish game presence', () => {
  assert.equal(rows[0].status,'In game');
  assert.equal(rows[0].fidelity,'Procedural');
  assert.equal(rows[2].status,'Site');
  assert.equal(rows[1].presence,'In game');
  assert.equal(rows[2].presence,'Absent');
  assert.equal(rows[3].presence,'Unknown');
  assert.equal(rows[3].fidelity,'Unknown');
  assert.equal(rows[0].components.find(c=>c.id==='placement').confidence,'Estimated');
  assert.equal(rows[0].components.find(c=>c.id==='classification').confidence,'Confirmed');
  const {summary}=prepare(rows);
  assert.equal(summary.categories.get('Cycling segments').total,5);
  assert.equal(summary.categories.get('Cycling segments').present,2);
  assert.equal(summary.models.game,0);
});

test('bike searches support facility, source ID, accent folding, REV and seasonal flags', () => {
  const data = prepare(rows);
  const search = q => results(data,{category:'Cycling segments', q}).map(r=>r.id);
  assert.deepEqual(search('velo cote protected REV winter'),['cycle:45']);
  assert.deepEqual(search('bande cyclable seasonal'),['cycle:451']);
  assert.deepEqual(search('off street path'),['cycle:452']);
  assert.deepEqual(search('chaussée désignée'),['cycle:453']);
  assert.deepEqual(search('cycle:45'),['cycle:45']);
  assert.deepEqual(search('cycle:454'),['cycle:454']);
  assert.equal(search('bike').length,5);
});

test('one municipal feature can have several clipped parts without connecting across unmapped gaps', () => {
  const start = { ...sample, points:[[0,0],[2,0]] };
  const end = { ...sample, id:'cycle:45:1', part:1, points:[[100,0],[110,0]] };
  const joined = cycleRows([end,start],area,s=>s.part ? 'In game' : 'Absent');
  assert.equal(joined.length,1);
  const [row] = joined;
  assert.equal(row.id,'cycle:45');
  assert.deepEqual(row.provenance.partIds,['cycle:45','cycle:45:1']);
  assert.equal(row.provenance.metres,12);
  assert.deepEqual(results(prepare(joined),{q:'cycle:45:1'}),joined);
  assert.equal(row.x,104);
  assert.equal(row.presence,'In game');
  assert.equal(cycleRows([start,end],area,s=>s.part ? 'Unknown' : 'Absent')[0].presence,'Unknown');
  assert.throws(()=>cycleRows([{...start,id:'cycle:954'}],area), /Inconsistent/);
});

test('the packaged Compendium keeps each source feature once with real labels and winter uncertainty', async () => {
  const { loadCycleNetwork } = await import('../src/city/cycle-network.js');
  const segments = await loadCycleNetwork();
  const rows = cycleRows(segments,area);
  const ids = new Set(segments.map(s=>s.sourceId ?? s.id));
  assert.equal(rows.length,ids.size);
  const data = prepare(rows);
  const category = 'Cycling segments';
  assert.equal(data.byId.size,ids.size);
  assert.equal(results(data,{category,q:'REV'}).length,rows.filter(r=>r.provenance.rev).length);
  assert.equal(results(data,{category,q:'hiver'}).length,rows.filter(r=>r.provenance.winter===true).length);
  const [west] = results(data,{category,q:'cycle:37961'});
  assert.equal(west.name,'Chemin Sainte-Marie');
  assert.equal(west.provenance.partIds.length,2);
  assert.equal(west.provenance.typeLabel,'Piste cyclable en site propre');
  const south = rows.filter(r=>r.id.startsWith('cycle:lg-'));
  assert.ok(south.length && south.every(r=>r.area==='Longueuil' && r.provenance.winter===null && r.sources[0].includes('Longueuil')));
  assert.ok(south.filter(r=>r.provenance.kind==='protected').every(r=>r.components[0].confidence==='Estimated'));
  assert.ok(rows.every(r=>Number.isFinite(r.x) && Number.isFinite(r.z) && r.sources.some(s=>s.startsWith('https://'))));
});
