import test from 'node:test';
import assert from 'node:assert/strict';
import { cycleRows } from '../src/city/cycle-inventory.js';
import { prepare, results } from '../src/city/registry-filters.js';

const sample = {
  id:'45', name:'Rue de la Côte', kind:'protected', points:[[0,0],[0,0],[0,2],[10,2]],
  rev:true, winter:true, source:'Municipal sample',
};
const network = [
  sample,
  { ...sample, id:'451', kind:'lane', rev:false, winter:false },
  { ...sample, id:'452', kind:'path', rev:false, winter:null },
  { ...sample, id:'453', kind:'shared', rev:false, winter:null },
  { ...sample, id:'454', kind:'other', rev:false, winter:null },
];
const area = () => 'Plateau';
const rows = cycleRows(network, area, segment => ({
  45:'full', 451:'partial', 452:'none',
})[segment.id] || 'unknown');

test('cycling entries retain individual source identities and use the midpoint along a bent line', () => {
  assert.equal(rows.length,network.length);
  assert.deepEqual(rows.map(r=>r.id), network.map(s=>'cycle:'+s.id));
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

test('partial coverage is reviewable, source records alone never establish game presence', () => {
  assert.equal(rows[0].status,'In game');
  assert.equal(rows[0].fidelity,'Procedural');
  assert.equal(rows[1].status,'Site');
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
  assert.deepEqual(search('chaussée partagée'),['cycle:453']);
  assert.deepEqual(search('cycle:45'),['cycle:45']);
  assert.deepEqual(search('cycle:454'),['cycle:454']);
  assert.equal(search('bike').length,5);
});
