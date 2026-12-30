import test from 'node:test';
import assert from 'node:assert/strict';
import { Group } from 'three';
import { loadRailTracks } from '../src/city/rail-tracks.js';
import { railPresence } from '../src/city/rail-presence.js';
import { PROP, UNIT } from '../src/city/format.js';
import { createRailway } from '../src/city/railway.js';

const track = { id:'track:1', layer:0, bridge:false, tunnel:false, points:[[-12,5],[-12,5],[12,5]] };
const material = { setSnow(snow) { this.snow = snow; } };

function tile(rails,kind=2,x=5) {
  const info = { x,z:5 };
  const data = new Float32Array([[-5,-5],[-5,5],[5,5],[5,-5]].flatMap(([u,v]) =>
    [u*UNIT,(20+.1*(u+x)+.2*v)*UNIT,v*UNIT,kind<<8,0]));
  const before = data.slice();
  const group = new Group();
  const geo = rails.add(group,info,data,[0,1,2,0,2,3]);
  assert.deepEqual(data,before);
  assert.equal(group.children.length,geo ? 1 : 0);
  if (!geo) return;
  assert.equal(group.children[0].name,'railway');
  assert.equal(group.children[0].material,material);
  const { position:p,uv } = geo.attributes;
  const vertices = Array.from({ length:p.count },(_,i) => ({
    x:p.getX(i)+x,z:p.getZ(i),u:uv.getX(i),v:uv.getY(i),
    h:p.getY(i)-20-.1*(p.getX(i)+x)-.2*p.getZ(i),
  }));
  let area=0;
  const idx=geo.index.array;
  for (let i=0; i<idx.length; i+=3) {
    const a=vertices[idx[i]],b=vertices[idx[i+1]],c=vertices[idx[i+2]];
    const face=((b.z-a.z)*(c.x-a.x)-(c.z-a.z)*(b.x-a.x))/2;
    assert.ok(face>=-1e-6);
    area+=face;
  }
  return { vertices,area,geo };
}

test('open ground follows the draped mesh and phase is continuous across the tile seam', () => {
  const rails = createRailway([track],10,material);
  for (const x of [-5,5]) {
    const { vertices,area,geo }=tile(rails,2,x);
    assert.deepEqual(geo.userData.ids,[track.id]);
    assert.ok(Math.abs(area-39.8)<.0001);
    assert.ok(vertices.every(p=>Math.abs(p.h-(p.u>.75 ? .032 : .008))<.00001));
    const seam=vertices.filter(p=>Math.abs(p.x)<.00001);
    assert.ok(seam.length>=6 && seam.every(p=>Math.abs(p.v-12/5.2)<.00001));
    geo.dispose();
  }
  rails.setSeason({ snowCover:0 });
  assert.equal(material.snow,false);
  rails.setSeason({ snowCover:1 });
  assert.equal(material.snow,true);
});

test('paved crossings carry two narrow grooves without ballast or sleepers', () => {
  const rails = createRailway([track],10,material);
  for (const kind of [0,1,4]) {
    const { vertices,area } = tile(rails,kind);
    assert.ok(Math.abs(area-3.8)<.0001);
    assert.ok(vertices.every(p=>p.u>.75 && Math.abs(p.h-.012)<.00001 && Math.abs(Math.abs(p.z)-.76)<.096));
  }
  for (const kind of [5,6,7,8,16]) assert.equal(tile(rails,kind),undefined);
});

test('omit bridges, tunnels, other levels, unoccupied tiles and empty supplements', () => {
  const rows = [{ bridge:true },{ tunnel:true },{ layer:1 },{ layer:-1 }].map(o=>({...track,...o}));
  assert.equal(tile(createRailway(rows,10,material)),undefined);
  assert.equal(tile(createRailway([],10,material)),undefined);
  assert.equal(tile(createRailway([track],10,material),3,55),undefined);
});

test('a bend keeps continuous shoulders with no extra area at the joint', () => {
  const bent = { ...track, points:[[1,5],[5,5],[8,6]] };
  const { area } = tile(createRailway([bent],10,material),3);
  assert.ok(Math.abs(area-(4+Math.sqrt(10))*3.98)<.0001);
});

test('long spans stay on the ground across distant tiles and clear only generated obstacles', () => {
  const rails = createRailway([{ ...track,points:[[-830,5],[830,5]] }],10,material);
  assert.ok(tile(rails,2,705));
  const props = [
    { type:PROP.CAR,x:0,z:1 },
    { type:PROP.CONIFER,x:0,z:0 },
    { type:PROP.CAR,x:0,z:4 },
    { type:PROP.BARE_TREE,x:0,z:0,tree:{} },
    { type:PROP.LAMP,x:0,z:0 },
    { type:PROP.CAR,x:3,z:0 },
  ];
  const t = { props };
  rails.reserve(t,{x:5,z:5},x=>x===8);
  assert.deepEqual(t.props,props.slice(2));
});

test('the Compendium uses the same surface rule as the renderer on the bundled extract', async () => {
  const rows = await loadRailTracks();
  const present = rows.filter(row => railPresence(row)==='In game');
  assert.equal(present.length,1750);
  assert.ok(present.every(row=>!row.bridge && !row.tunnel && row.layer===0));
  assert.ok(present.some(row=>row.id==='osm-way-1422571292'));
  assert.ok(present.some(row=>row.id==='osm-way-95213668'));
  assert.equal(railPresence(rows.find(row=>row.id==='osm-way-752898880')),'Unknown');
});
