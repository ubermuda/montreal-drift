import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial } from 'three';
import { PROP } from '../src/city/format.js';
import { createSolids } from '../src/city/solid.js';
import { cycleStrips, indexCycles, reserveCycleLanes } from '../src/city/cycle-layout.js';
import { paint } from '../src/city/cycle-paint.js';
import { createCycleTracks, cycleGeometry } from '../src/city/cycle-tracks.js';
import { cyclePresence } from '../src/city/cycle-presence.js';
import { loadCycleNetwork } from '../src/city/cycle-network.js';

const info = { x:125, z:125 }, clear = () => false;
const road = ['Saint-Denis','secondary',11,[0,125,250,125]];
const track = { id:'cycle:test', kind:'protected', lanes:2, subtype:'40', rev:true, winter:true, points:[[0,125],[250,125]] };
const tile = () => ({ streets:[road], index:[], verts:[], props:[], corners:[], ringSizes:[] });
const layout = (row,t=tile(),blocked=clear) => cycleStrips(indexCycles([row])(info),t,info,blocked);

test('paired REV preserves the driving corridor and skips unsupported centreline placements', () => {
  const lanes = layout(track);
  assert.ok(lanes.length>10);
  assert.deepEqual(new Set(lanes.map(s=>Math.sign(s.side))),new Set([-1,1]));
  assert.ok(lanes.every(s=>s.style===paint.rev && Math.abs(s.side)-s.width/2>=3));
  for (const change of [{ lanes:1 },{ subtype:'44' },{ type:'6' },{ kind:'other' }]) {
    assert.equal(layout({...track,...change}).length,0);
  }
  assert.equal(layout(track,{...tile(),streets:[[road[0],road[1],8,road[3]]]}).length,0);
  assert.ok(layout({...track,kind:'shared'}).every(s=>s.style===paint.shared && !s.side));
  const lane = layout({...track,kind:'lane',rev:false,lanes:1,side:'right',name:road[0]});
  assert.ok(lane.length && lane.every(s=>s.side>0 && s.style===paint.lane));
});

test('crossings require a continuation, avoid decks, buildings and rack footprints', () => {
  const t = tile();
  t.streets.push(['Cross','secondary',10,[125,0,125,250]]);
  assert.ok(layout(track,t).some(s=>s.style===paint.crossing));
  assert.ok(!layout({...track,points:[[0,125],[125,125]]},t).some(s=>s.style===paint.crossing));
  assert.equal(layout(track,t,()=>true).length,0);
  const solids = createSolids();
  const rack = solids.addTile({ streets:[],ringSizes:[4],corners:[-5,3,5,3,5,6,-5,6].map(x=>x*64) },125,125);
  assert.ok(layout(track,t,solids.indoors).filter(s=>s.style===paint.crossing).every(s=>s.side<0));
  solids.removeTile(rack);
  assert.ok(layout(track,t,solids.indoors).some(s=>s.style===paint.crossing && s.side>0));
});

test('paired lane parking is filtered once for both instances and collisions', () => {
  const t = tile();
  t.props = [{type:PROP.CAR,x:5,z:4},{type:PROP.CAR,x:5,z:12},{type:PROP.LAMP,x:5,z:4}];
  reserveCycleLanes(indexCycles([track])(info),t,info);
  assert.deepEqual(t.props.map(p=>p.z),[12,4]);
  const solids = createSolids();
  assert.equal(solids.addTile(t,125,125).parked.length,1);
});

test('independent trails clip at the tile seam and follow both planes of a hill', () => {
  const row = {...track,kind:'path',subtype:'44',points:[[220,85],[278,85]]};
  const candidates = indexCycles([row]);
  const terrain = (x,z)=>Math.abs(x-250)*.23+Math.abs(x-z-150)*.1;
  for (const center of [125,375]) {
    const cell = {x:center,z:125};
    const strips = cycleStrips(candidates(cell),tile(),cell,clear);
    const geo = cycleGeometry(strips,cell,terrain);
    const p = geo.attributes.position;
    let seam = false;
    for (let i=0; i<p.count; i++) {
      const x = p.getX(i)+center, z=p.getZ(i)+125;
      assert.ok(Math.abs(p.getX(i))<=125);
      assert.ok(Math.abs(p.getY(i)-terrain(x,z)-.012)<.0001);
      if (x===250) seam=true;
    }
    assert.ok(seam);
    assert.deepEqual(geo.userData.ids,[row.id]);
    geo.dispose();
  }
  assert.equal(layout({...row,points:track.points}).length,0);
});

test('one mesh per tile, seasonal draw range, no stale season changes after eviction', () => {
  const path = {...track,id:'summer',kind:'path',points:[[0,70],[250,70]],winter:false};
  const layer = createCycleTracks([track,path],()=>0,clear,new MeshBasicMaterial());
  const group = new Group();
  const geo = layer.add(group,info,tile());
  assert.equal(group.children.length,1);
  const winter = geo.drawRange.count;
  assert.ok(winter>0 && winter<geo.index.count);
  layer.setSeason({snowCover:0});
  assert.equal(geo.drawRange.count,geo.index.count);
  geo.dispose();
  layer.setSeason({snowCover:1});
  assert.equal(geo.drawRange.count,geo.index.count);
  assert.equal(layer.add(new Group(),info,tile()).drawRange.count,winter);
});

test('packaged coverage includes each rendered class and the Saint-Denis REV', async () => {
  const rows = await loadCycleNetwork();
  const present = rows.filter(r=>cyclePresence(r)==='In game');
  assert.deepEqual(new Set(present.map(r=>r.kind)),new Set(['path','lane','protected','shared']));
  assert.ok(present.some(r=>r.name==='Rue Saint-Denis' && r.rev && r.winter));
  assert.equal(cyclePresence({id:'not-measured'}),'Unknown');
});

test('opposing REV branches across short medians keep both source IDs and clear both tyres', async () => {
  const network = await loadCycleNetwork();
  for (const id of [33629,33625,33621,33617]) {
    const rows = [id,id+1].map(n=>network.find(r=>r.id==='cycle:'+n));
    const a=rows[0].points[0], b=rows[0].points.at(-1);
    const centre = { x:(a[0]+b[0])/2, z:(a[1]+b[1])/2 };
    const length = Math.hypot(a[0]-b[0],a[1]-b[1]);
    const street = [rows[0].name,'secondary',11,[...a,...b]];
    for (const reverse of [false,true]) {
      const streets = [reverse ? [...street.slice(0,3),[...b,...a]] : street];
      const strips = cycleStrips(indexCycles(rows)(centre),{...tile(),streets},centre,clear);
      for (const [i,row] of rows.entries()) {
        const side = strips.filter(s=>s.row.id===row.id);
        assert.ok(Math.abs(side.reduce((n,s)=>n+s.t-s.s,0)-length)<1e-6,row.id);
        for (const s of side) {
          assert.equal(Math.sign(s.side), (reverse ? -1 : 1)*(i ? -1 : 1));
          assert.ok(Math.abs(s.side)-s.width/2 >= 2.55+1.1);
          assert.ok(Math.abs(s.side)+s.width/2 <= 5.5-.55);
        }
      }
    }
    const single = cycleStrips(indexCycles(rows.slice(0,1))(centre),{...tile(),streets:[street]},centre,clear);
    assert.ok(!single.some(s=>s.s<length/2 && s.t>length/2),'no bridge across an unmatched branch');
  }
});

test('a separate parallel carriageway at Rosemont does not get mirrored REV strips', () => {
  const r = {...track,streetDirection:1,orientation:1,name:road[0]};
  const t = tile();
  t.streets.push([road[0],'secondary',8,[0,134,250,134]]);
  assert.equal(layout(r,t).length,0);
  assert.ok(layout({...r,streetDirection:0},tile()).length);
});

test('REV taper keeps the paint clear of travel lanes as the street narrows', () => {
  const t = tile();
  t.streets = [[road[0],'secondary',14.3,[0,125,125,125]],[road[0],'secondary',11,[125,125,250,125]]];
  const geo = cycleGeometry(layout(track,t),info,()=>0);
  const p = geo.attributes.position;
  for (let i=0; i<p.count; i++) assert.ok(Math.abs(p.getZ(i))>=3.699);
  geo.dispose();
});
