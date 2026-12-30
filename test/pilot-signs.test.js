import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { roads, map } from './help/city.js';
import { loadPilotRows, readSigns } from '../src/city/pilot-signs.js';
import { createSigns } from '../src/city/pilot-sign-mesh.js';
import { offline } from '../src/city/bixi-feed.js';

const all = await readSigns(), placed = all.filter(s => !s.reason);
const { junctions, roads: network } = roads(12000);

test('MTL-51 panel identity, provenance and coverage', async () => {
  const rows = await loadPilotRows();
  assert.equal(new Set(rows.map(r=>r.id)).size,420);
  assert.equal(all.find(s=>s.id==='1986480').reason,'Cycle route clearance');
  assert.equal(all.filter(s=>s.code==='NR-U').length,272);
  assert.equal(placed.filter(s=>s.text).length,144);
  assert.equal(placed.filter(s=>!s.text).length,46);
  assert.equal(new Set(placed.map(s=>s.pole)).size,117);
  assert.ok(rows.some(r=>r.name==='Rue Bélanger' && r.presence==='In game'));
  assert.ok(rows.some(r=>r.name==='Rue Hélène-Baillargeon' && r.presence==='In game'));
  for (const r of rows) {
    assert.equal(r.id,'sign:'+r.provenance.id);
    assert.equal(r.kind,'object');
    assert.ok(r.sources.some(s=>s.includes('Ville de Montréal')));
    assert.equal(r.presence,r.provenance.reason ? 'Absent' : 'In game');
    assert.ok(r.components.every(c=>c.evidence.length && Array.isArray(c.contributors)));
    assert.equal(r.components[1].confidence,'Estimated');
    assert.ok(r.x>=-3460 && r.x<=390 && Math.abs(r.z+1933-.65*r.x)<190);
  }
});

test('blades follow named roads, stops face a right-hand approach away from signals', () => {
  for (const s of placed) {
    const r=network[s.road], j=junctions[s.junction];
    assert.equal(s.street,r.name);
    assert.ok(s.junction===r.from || s.junction===r.to);
    assert.ok(Math.hypot(j[0]-s.x,j[1]-s.z)<24);
    const incoming=r.to===s.junction;
    const [a,b,c,d]=incoming ? r.line.slice(-4) : r.line;
    const angle=Math.atan2(d-b,c-a)+(incoming ? 0 : Math.PI);
    if (s.text) {
      assert.ok(r.name.includes(s.text));
      assert.ok(Math.abs(Math.cos(angle-s.angle))<1e-6);
    } else {
      assert.ok(!j[2] && !s.support.startsWith('10-'));
      assert.ok(r.lanes.some(([dir])=>dir===(incoming ? 1 : -1)));
      assert.ok(Math.cos(angle-s.angle)<-.999999);
      assert.ok((s.z-j[1])*Math.cos(angle)-(s.x-j[0])*Math.sin(angle)>1);
    }
    assert.ok(!offline.stations.some(t=>t.dock && Math.hypot(t.dock[0]-s.x,t.dock[1]-s.z)<10));
    for (const t of placed) {
      if (t.pole!==s.pole) assert.ok(Math.hypot(t.x-s.x,t.z-s.z)>=1.4);
      else assert.deepEqual([s.x,s.z],[t.x,t.z]);
    }
  }
});

test('one sign mesh per occupied tile, one post per support, disposable on unload', async t => {
  const labels = new Set();
  const ctx = { fillText(text) { labels.add(text); }, beginPath(){}, closePath(){}, lineTo(){}, fill(){}, roundRect(){} };
  globalThis.document = { createElement:()=>({getContext:()=>ctx}) };
  t.after(()=>{delete globalThis.document;});
  const add=await createSigns(map.tileSize);
  let triangles=0;
  for (const info of map.tiles) {
    const group=new Group();
    const own=add(group,info,()=>3);
    if (!own) continue;
    assert.equal(group.children.length,1);
    const {geometry,material}=group.children[0];
    const pos=geometry.attributes.position;
    assert.ok(pos.array.every(Number.isFinite));
    triangles+=pos.count/3;
    let disposed=0;
    for (const obj of [material.map,material,geometry]) obj.addEventListener('dispose',()=>disposed++);
    own.dispose();
    assert.equal(disposed,3);
  }
  assert.equal(triangles,117*8+190*4);
  assert.ok(labels.has('ARRÊT') && labels.has('Rue Saint-Denis') && labels.has('Avenue du Mont-Royal Est'));
});
