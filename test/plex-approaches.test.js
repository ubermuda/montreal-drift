import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial } from 'three';
import { readFileSync } from 'node:fs';
import { terrain } from '../src/city/elevation.js';
import { createSolids } from '../src/city/solid.js';
import { toWorld } from '../src/city/plain.js';
import { addPlexApproach } from '../src/city/plex-approaches.js';
import { draw, readBuilding, readMap, openTile, LIMITS } from '../tools/buildings.mjs';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

test('Berri private stairs follow the measured site and unload with their tile', async () => {
  const info = readBuilding('triplex-berri');
  const tile = readMap().tiles.find(t => t.file === '-1_8.tile');
  const city = new Group(), group = new Group(), solids = createSolids(1.5);
  const inside = (x,z) => solids.indoors(...toWorld(info,[x,z]).map(v => v*1.5));
  const material = new MeshBasicMaterial();
  city.add(group);
  addPlexApproach(group,{ file:'unrelated.tile' },ground,solids,material);
  assert.equal(group.children.length,0);
  solids.addTile(await openTile(tile),tile.x,tile.z);
  assert.ok(inside(0,0));
  const stairPoints = [[13,3.1],[9.8,0.6],[-9.77,1.62],[-4.9,1]];
  for (const p of stairPoints) assert.ok(!inside(...p));
  addPlexApproach(group,tile,ground,solids,material);
  assert.equal(group.children.length,1);
  const mesh = group.children[0];
  assert.equal(mesh.position.y,ground(info.x,info.z));
  const positions = mesh.geometry.attributes.position;
  assert.ok(positions.array.every(Number.isFinite));
  const building = await draw('triplex-berri');
  assert.ok(positions.count/3 + building.p.length/9 < LIMITS.triangles);
  for (const y of [0.35,0.55,3.65,7.12]) {
    assert.ok(building.p.some((v,i) => i%3===1 && Math.abs(v-y)<0.001));
    assert.ok(positions.array.some((v,i) => i%3===1 && Math.abs(v-y)<0.001));
  }
  for (const p of stairPoints) assert.ok(inside(...p));
  for (const x of [16,18,22,-17,-22.65]) {
    for (let z=-4; z<=4; z+=0.5) assert.ok(!inside(x,z));
  }
  let disposed = false;
  mesh.geometry.addEventListener('dispose',() => { disposed = true; });
  city.remove(group);
  assert.ok(disposed);
  for (const p of stairPoints) assert.ok(!inside(...p));
  assert.ok(inside(0,0));
});
