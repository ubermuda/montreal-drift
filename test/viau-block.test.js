import { Shape } from '../src/city/shape.js';
import { drawViau } from '../src/city/viau-shells.js';
import { viauGround } from '../src/city/viau-grade.js';
import { paving } from '../src/city/viau-layout.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { gunzipSync } from 'node:zlib';
import { Group, MeshBasicMaterial } from 'three';
import { footprintKey, signature } from '../src/city/footprint-key.js';
import { readTile, UNIT } from '../src/city/format.js';
import { viauPlans, addViauBlock } from '../src/city/viau-block.js';
import { createSolids } from '../src/city/solid.js';
import { outside, hidePlain } from '../src/city/plain.js';
import { terrain } from '../src/city/elevation.js';
import sites from '../src/city/viau-sites.json' with { type:'json' };

const root = process.env.VIAU_TILES;
const area = [[2486.9,-6488.5],[2521.2,-6568.1],[2798.6,-6439.9],[2762.7,-6360.6]];

test('Viau site matches every footprint centre in the bounded block',()=>{
  const [, ...lines] = gunzipSync(readFileSync('src/city/footprints.bin')).toString().trim().split('\n');
  const found = new Set();
  for (const line of lines) {
    const [key,v] = JSON.parse(line);
    for (let i=0;i<v.length;i+=5) {
      if (outside(area,v[i+1]/10,v[i+2]/10)<0) found.add('fp:'+key+':'+v[i]);
    }
  }
  assert.equal(found.size,43);
  assert.equal(sites.length,43);
  assert.deepEqual(new Set(sites.map(s=>s.id)),found);
  assert.deepEqual(viauPlans({file:'0_0.tile'},{}),[]);
});

function verify(info,tile,plans,ground) {
  const group = new Group(), scene = new Group(), solids = createSolids();
  scene.add(group);
  const index = hidePlain(tile.verts,tile.index,info.x,info.z,plans.map(p=>[p.ring]));
  assert.ok(index.length<tile.index.length);
  const mesh = addViauBlock(group,info,plans,ground,solids,new MeshBasicMaterial());
  const vertices = mesh.geometry.attributes.position;
  assert.ok(vertices.count/3<plans.length*2000);
  assert.ok(vertices.array.every(Number.isFinite));
  for (const {front,door,reach,site} of plans) {
    const p = front.point(door,reach/2);
    if (site.steps) assert.ok(solids.indoors(...p));
  }
  scene.remove(group);
  for (const {landing} of plans) assert.ok(!solids.indoors(...landing));
  return vertices.count/3;
}

test('step collision and tile removal work without any outer download',()=>{
  const ring = [[0,0],[0,14],[14,14],[14,0]];
  const key = footprintKey(signature(ring));
  assert.equal(key,footprintKey(signature([...ring].reverse())));
  const tile = { ringSizes:[4], corners:ring.flat().map(x=>x*UNIT),
    verts:new Int16Array(ring.flatMap(([x,z])=>[x*UNIT,11*UNIT,z*UNIT,16<<8])),
    index:new Uint16Array([0,1,2,0,2,3]) };
  const info = {file:'outer/10_25.tile',x:0,z:0};
  assert.deepEqual(viauPlans(info,tile),[]);
  const point = (u,d)=>[-d,u];
  const front = {point,length:14,nx:-1,nz:0};
  const plan = {front,ring,site:sites[0],door:7,reach:1.68,landing:point(7,1.68),top:11,walls:[front]};
  verify(info,tile,[plan],(x,z)=>x*.04+z*.01);
});

test('all three live tiles keep separate stoops and intact walls',{skip:!root},()=>{
  const data = readFileSync('src/city/montreal.bin');
  const ground = terrain(new Uint16Array(data.buffer,data.byteOffset,data.length/2));
  const all = [];
  let triangles = 0;
  for(const info of JSON.parse(readFileSync('public/city/map.json')).tiles) {
    if (!/^outer\/(10_25|10_26|11_25)\.tile$/.test(info.file)) continue;
    const bytes = readFileSync(root+'/'+info.file);
    const tile = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
    const plans = viauPlans(info,tile);
    triangles += verify(info,tile,plans,ground);
    all.push(...plans);
  }
  assert.equal(all.length,43);
  assert.equal(all.filter(p=>p.site.steps).length,40);
  assert.ok(triangles<32000,String(triangles));
  for (const p of all) for (const q of all) {
    if (p!==q) assert.ok(outside(q.ring,...p.landing)>1,p.site.id);
  }
});

test('all Viau footprints have survey notes, including uncertain returns',()=>{
  const notes=readFileSync('docs/viau/survey.md','utf8');
  for (const {id} of sites) {
    const key=id.split(':').at(-1);
    const section=notes.split('### '+key+'\n')[1]?.split('###')[0];
    assert.match(section,/https:\/\/(www.google.com\/maps|actionclimatiqueurbaine.ca)/,id);
  }
  assert.equal(sites.filter(s=>s.ramp || s.garage).length,4);
  assert.equal(sites.filter(s=>s.flight && s.flight!=='none').length,7);
});

test('upper flights, second doors and the recessed garage meet local grade',{skip:!root},()=>{
  const ground=viauGround(()=>0);
  const walks=Object.values(paving).flat().filter(([kind])=>kind===4);
  let upper=0,second=0,garage=0;
  for (const info of JSON.parse(readFileSync('public/city/map.json')).tiles) {
    if (!/^outer\/(10_25|10_26|11_25)\.tile$/.test(info.file)) continue;
    const plans=viauPlans(info,readTile(Uint8Array.from(readFileSync(root+'/'+info.file)).buffer));
    for(const p of plans) {
      const s=new Shape(), bodies=[];
      drawViau(s,p,plans,ground,r=>bodies.push(r));
      assert.ok(s.p.length/9<=4000,p.site.id);
      if(p.upper) {
        upper++;
        assert.ok(bodies.length>=2,p.site.id);
      }
      if(p.second) second++;
      for(const q of [p.upper,p.second?.landing].filter(Boolean)){
        assert.ok(walks.some(([,r])=>outside(r,...q)<.001),p.site.id);
        assert.ok(bodies.some(r=>Math.abs(outside(r,...q))<.001),p.site.id);
      }
      if(p.garage) {
        garage++;
        assert.ok(ground(...p.garage)<-1.2);
        assert.ok(Math.min(...s.p.filter((_,i)=>i%3===1))<ground(...p.garage));
      }
    }
  }
  assert.deepEqual([upper,second,garage],[7,4,1]);
});
