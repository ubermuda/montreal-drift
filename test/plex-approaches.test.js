import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial } from 'three';
import { readFileSync } from 'node:fs';
import { terrain } from '../src/city/elevation.js';
import { createSolids } from '../src/city/solid.js';
import { toWorld } from '../src/city/plain.js';
import { addPlexApproach } from '../src/city/plex-approaches.js';
import { draw, readBuilding, readMap, openTile, LIMITS } from '../tools/buildings.mjs';

import { loadPilotRows } from '../src/city/pilot-plexes.js';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

const sites = [
  { slug:'triplex-berri', file:'-1_8.tile', levels:[0.35,0.55,3.65,7.12],
    stairPoints:[[13,3.1],[9.8,0.6],[-9.77,1.62],[-4.9,1]], clear:[16,18,22,-17,-22.65] },
  { slug:'quadruplex-drolet', file:'-1_7.tile', levels:[2.13,5.42,8.98],
    stairPoints:[[6.5,1],[-8.3,-1.2],[-8.2,0.45]], clear:[8,10,13.45,-12,-17.1] }
];

test('plex evidence targets existing models without duplicate inventory', async () => {
  const rows = await loadPilotRows();
  assert.deepEqual(rows.map(r => r.id),sites.map(s => 'plex:'+s.slug));
  for (const [i,{slug}] of sites.entries()) {
    const info = readBuilding(slug), row = rows[i];
    assert.equal(row.targetId,'model:'+slug);
    assert.equal(row.presence,'In game');
    assert.deepEqual([row.x,row.z],[info.x,info.z]);
    assert.ok(row.components[0].evidence.includes(info.sources[1]));
    assert.equal(row.components[0].confidence,'Estimated');
  }
});

for (const {slug,file,levels,stairPoints,clear} of sites) {
  test(slug+' stairs follow the measured site and unload with their tile', async () => {
    const info = readBuilding(slug);
    const tile = readMap().tiles.find(t => t.file === file);
    const city = new Group(), group = new Group(), solids = createSolids(1.5);
    const inside = (x,z) => solids.indoors(...toWorld(info,[x,z]).map(v => v*1.5));
    const material = new MeshBasicMaterial();
    city.add(group);
    addPlexApproach(group,{ file:'unrelated.tile' },ground,solids,material);
    assert.equal(group.children.length,0);
    solids.addTile(await openTile(tile),tile.x,tile.z);
    assert.ok(inside(0,0));
    for (const p of stairPoints) assert.ok(!inside(...p));
    addPlexApproach(group,tile,ground,solids,material);
    assert.equal(group.children.length,1);
    const mesh = group.children[0];
    assert.equal(mesh.position.y,ground(info.x,info.z));
    const positions = mesh.geometry.attributes.position;
    assert.ok(positions.array.every(Number.isFinite));
    const building = await draw(slug);
    assert.ok(positions.count/3 + building.p.length/9 < LIMITS.triangles);
    for (const y of levels) {
      assert.ok(building.p.some((v,i) => i%3===1 && Math.abs(v-y)<0.001));
      assert.ok(positions.array.some((v,i) => i%3===1 && Math.abs(v-y)<0.001));
    }
    for (const p of stairPoints) assert.ok(inside(...p));
    for (const x of clear) {
      for (let z=-4; z<=4; z+=0.5) assert.ok(!inside(x,z));
    }
    let disposed = false;
    mesh.geometry.addEventListener('dispose',() => { disposed = true; });
    city.remove(group);
    assert.ok(disposed);
    for (const p of stairPoints) assert.ok(!inside(...p));
    assert.ok(inside(0,0));
  });
}
