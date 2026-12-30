import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, MeshBasicMaterial, Color } from 'three';
import { footprintKey, signature } from '../src/city/footprint-key.js';
import { readTile } from '../src/city/format.js';
import { panetPlans, addPanetBlock, nearPanetDoor } from '../src/city/panet-block.js';
import { createSolids } from '../src/city/solid.js';
import { outside, hidePlain } from '../src/city/plain.js';
import { across } from '../src/city/panet-grade.js';
import { terrain } from '../src/city/elevation.js';
import sites from '../src/city/panet-sites.json' with { type:'json' };

// Project each emitted ivy triangle back into frontage metres, independently
// of the routing code. Include the sill and surround, not just the glass.
function checkIvy({front,paths},mesh) {
  const {position,color,wall}=mesh.geometry.attributes;
  const stem=new Color(0x48313b),[x,z]=front.point(0,0);
  const door=paths[0].foot,L=front.length;
  const openings=[];
  for(const y of [.68,3.37,6.49]){
    openings.push([door-.71,door+.71,0,y+2.33]);
    for(const u of [L/2,door>L/2?1.29:L-1.29])
      openings.push([u-.765,u+.765,y+.07,y+2.19]);
  }
  let stems=0,leaves=0;
  for(let i=0;i<position.count;i+=3){
    if(wall.getZ(i)< -1.5)leaves++;
    else if(Math.abs(color.getX(i)-stem.r)+Math.abs(color.getY(i)-stem.g)+Math.abs(color.getZ(i)-stem.b)<1e-5)stems++;
    else continue;
    const u=[i,i+1,i+2].map(j=>(position.getX(j)-x)*front.nz-(position.getZ(j)-z)*front.nx);
    const y=[i,i+1,i+2].map(j=>position.getY(j));
    for(const [l,r,b,t] of openings)
      assert.ok(Math.min(...u)>r || Math.max(...u)<l || Math.min(...y)>t || Math.max(...y)<b,'ivy on opening');
  }
  assert.ok(stems>80 && leaves>600);
}

function verify(info,tile,plans,ground) {
  const group = new Group(), scene = new Group(), solids = createSolids();
  scene.add(group);
  const index = hidePlain(tile.verts,tile.index,info.x,info.z,plans.map(p=>[p.ring]));
  assert.ok(index.length<tile.index.length);
  const mesh = addPanetBlock(group,info,plans,ground,solids,new MeshBasicMaterial());
  const vertices = mesh.geometry.attributes.position;
  assert.ok(vertices.count/3<plans.length*2000);
  assert.ok(vertices.array.every(Number.isFinite));
  for (const {front,door,reach,site,paths} of plans) {
    if(paths){
      for(const f of paths) for(let i=0;i<f.count;i++){
        const [u,d]=f.path((i+.5)/f.count);
        // Upper ironwork leaves headroom above the ground-floor entry.
        if(f.count>10 && (i+1)*3.37/f.count>=2.25)continue;
        assert.ok(solids.indoors(...front.point(u,d)),site.id+' tread '+i);
      }
      continue;
    }
    const p = front.point(door,reach/2);
    if (site.steps) assert.ok(solids.indoors(...p));
  }
  scene.remove(group);
  for (const {landing} of plans) assert.ok(!solids.indoors(...landing));
  return vertices.count/3;
}

test('Panet reuses all 29 rings and collision follows the stoops',()=>{
  const data = readFileSync('src/city/montreal.bin');
  const ground = terrain(new Uint16Array(data.buffer,data.byteOffset,data.length/2));
  const all = [];
  let triangles = 0;
  for(const info of JSON.parse(readFileSync('public/city/map.json')).tiles) {
    if (!/^(5_7|5_8)\.tile$/.test(info.file)) continue;
    const bytes = readFileSync('public/city/'+info.file);
    const tile = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
    const plans = panetPlans(info,tile);
    triangles += verify(info,tile,plans,ground);
    for(const plan of plans){
      const mesh=addPanetBlock(new Group(),info,[plan],ground,createSolids(),new MeshBasicMaterial());
      assert.ok(mesh.geometry.attributes.position.count/3<=4000,plan.site.id);
      const leaf=mesh.geometry.attributes.wall?.array.some((n,i)=>i%4===2 && n< -1.5) ?? false;
      if(leaf){
        const flat=addPanetBlock(new Group(),info,[plan],()=>0,createSolids(),new MeshBasicMaterial());
        checkIvy(plan,flat);
      }
      assert.equal(leaf,['fp:5_8:1e7iis8','fp:5_8:1qb1ouk'].includes(plan.site.id));
    }
    all.push(...plans);
  }
  assert.equal(all.length,29);
  assert.deepEqual(new Set(all.map(p=>p.site.id)),new Set(sites.map(s=>s.id)));
  for (const p of all) {
    assert.equal(p.site.id.split(':')[2],footprintKey(signature(p.ring)));
    const [x,z]=p.landing;
    const lateral=across(x,z);
    assert.ok(Math.abs(lateral)>4.8,p.site.id);
    assert.ok(Number.isFinite(ground(x,z)));
    if(!p.paths) assert.equal(p.reach,p.site.steps ? .78+.3*p.site.steps : 0);
  }
  assert.ok(all.filter(p=>p.site.style!=='church').every(p=>nearPanetDoor(all,...p.landing)));
  assert.equal(all.filter(p=>p.site.steps).length,20);
  assert.ok(triangles<42000);
  for (const p of all) for (const q of all) {
    if (p!==q && p.site.style!=='church') assert.ok(outside(q.ring,...p.landing)>0,p.site.id);
  }
});
