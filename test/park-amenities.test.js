import test from 'node:test';
import assert from 'node:assert/strict';
import { Group, MeshBasicMaterial } from 'three';
import { createSolids } from '../src/city/solid.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { toWorld, toModel } from '../src/city/plain.js';
import { createPark } from '../src/city/park.js';
import data from '../src/city/la-fontaine.json' with { type:'json' };
import { addParkAmenities } from '../src/city/park-amenities-hook.js';
import { loadOutdoorRows } from '../src/city/park-amenities.js';
import { map, open } from './help/city.js';
import { tileSites } from '../tools/registry-footprints.mjs';
import { readBuilding } from '../tools/buildings.mjs';

const info = map.tiles.find(t => t.file === '0_10.tile');
const tile = open(info);
const stage = readBuilding('theatre-de-verdure');

test('park amenities reuse both measured model and footprint identities', async () => {
  const sites = tileSites(info,tile,map,[],{});
  const rows = await loadOutdoorRows();
  assert.equal(new Set(rows.map(row => row.id)).size, 2);
  for (const row of rows) {
    const building = readBuilding(row.slug);
    assert.ok(row.sources.some(s => s.includes('OpenStreetMap')));
    assert.deepEqual(row.contributors, []);
    assert.equal(row.id,'model:'+row.slug);
    assert.equal(row.components[0].confidence,'Estimated');
    const site = sites.find(s => building.footprint === 'fp:0_10:'+s.key);
    assert.ok(site);
    building.outlines[0].forEach((p,i) => {
      const [x,z] = toWorld(building,p);
      assert.ok(Math.hypot(x-site.ring[i][0],z-site.ring[i][1]) < .02);
    });
  }
});

test('drive both ways between stage and seating, hit each face and unload the fan', () => {
  const root = new Group(), group = new Group(), solids = createSolids();
  root.add(group);
  const material = new MeshBasicMaterial();
  const park = createPark(() => 32,data);
  const add = t => addParkAmenities(group,t,park.ground,solids,material);
  add({file:'0_11.tile'});
  assert.equal(group.children.length,0);
  const own = add(info);
  const [mesh] = group.children;
  assert.deepEqual(own,[mesh.geometry]);
  assert.ok(mesh.geometry.attributes.position.count/3 < 3200);
  assert.ok(mesh.geometry.attributes.position.array.every(Number.isFinite));
  const parkTile = open(info);
  park.apply(parkTile,info);
  for (const p of parkTile.props) {
    if (p.type <= 2) assert.ok(!solids.indoors(info.x+p.x,info.z+p.z), 'tree in seating or steps');
  }
  solids.addTile(parkTile,info.x,info.z);
  const chalet = readBuilding('chalet-du-parc-la-fontaine');
  const stair = sign => toWorld(chalet,[17.5,sign < 0 ? -32 : 31]);
  for (const sign of [-1,1]) assert.ok(solids.indoors(...stair(sign)));
  const inside = x => solids.indoors(...toWorld(stage,[x,0]));
  assert.ok(inside(30) && !inside(23.14) && inside(8));
  const params = defaults();
  function drive(start, direction, building = stage, lateral = 0) {
    const [x,z] = toWorld(building,[start,lateral]);
    const heading = building.turn - direction*Math.PI/2;
    const car = {...createCar(),x,z,heading,travel:heading,speed:25}, prev = createCar();
    let limit = start;
    for (let i=0; i<180; i++) {
      copyCar(prev,car);
      step(car,{throttle:1,brake:0,steer:0,drift:false},params);
      solids.move(car,prev,STEP);
      const [r] = toModel(building,[car.x,car.z]);
      if (direction*(r-limit)>0) limit = r;
    }
    return limit;
  }
  const front = drive(15,1), back = drive(46,-1), apron = drive(23.14,-1);
  assert.ok(front > 22 && front < 26, front);
  assert.ok(back > 42.8 && back < 46, back);
  assert.ok(apron > 9 && apron < 13, apron);
  const entrance = drive(15,-1,chalet), rear = drive(-26,1,chalet);
  assert.ok(entrance > 4 && entrance < 8, entrance);
  assert.ok(rear < -17 && rear > -21, rear);
  for (const lateral of [-32.1,31]) {
    const approach = drive(25,-1,chalet,lateral);
    assert.ok(approach > 18 && approach < 24, approach);
  }
  root.remove(group);
  assert.ok(!inside(30) && inside(8));
  for (const sign of [-1,1]) assert.ok(!solids.indoors(...stair(sign)));
  own.forEach(g => g.dispose());
  material.dispose();
});
