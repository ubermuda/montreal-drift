import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { Group } from 'three';
import { buildSports, createSports } from '../src/city/sports.js';
import { layout } from '../src/city/sports-layout.js';
import { loadOutdoorRows } from '../src/city/sports-inventory.js';
import { createSolids } from '../src/city/solid.js';
import fields from '../src/city/sports.json' with { type: 'json' };
import map from '../public/city/map.json' with { type: 'json' };

const rows = Object.values(fields).flat();
const info = { x:375, z:-2875 };
const court = rows.find(r => r.id === 236077376);

test('one Compendium row per mapped pitch, with local evidence and separate estimates', async () => {
  const inventory = await loadOutdoorRows();
  assert.equal(inventory.length,1760);
  assert.equal(new Set(inventory.map(r => r.id)).size, inventory.length);
  assert.equal(rows.filter(layout).length,940);
  assert.equal(inventory.filter(r => r.address === 'Parc La Fontaine').length,20);
  assert.equal(rows.filter(r => r.park && layout(r) === 'tennis').length,14);
  assert.equal(layout(rows.find(r => r.id === 311018514)),null);
  assert.ok(inventory.every(r => r.sources[0].endsWith(r.id.split(':').at(-1))));
  assert.equal(inventory.filter(r => r.components[1]?.confidence === 'Estimated').length,940);
});

test('each overlay belongs to a playable tile and builds finite batched geometry', () => {
  const tiles = new Set(map.tiles.map(t => String([t.x,t.z])));
  for (const [key,features] of Object.entries(fields)) {
    assert.ok(tiles.has(key));
    const [x,z] = key.split(',').map(Number);
    const {geometry,corners} = buildSports(features,{x,z},()=>0);
    assert.ok(geometry.attributes.position.count > 0);
    assert.equal(corners.length % 8,0);
    assert.ok(corners.every(Number.isFinite));
    for (const attr of Object.values(geometry.attributes)) assert.ok(attr.array.every(Number.isFinite), key);
    geometry.dispose();
  }
});

test('cut vertices stay above the terrain even across 50 m slopes and diagonals', () => {
  const ground = (x,z) => Math.max(x,z)*.2;
  const {geometry} = buildSports([{sport:'boules',points:[30,30,70,30,70,70,30,70]}], {x:0,z:0},ground);
  const p = geometry.attributes.position;
  assert.ok(p.count > 6);
  for (let i=0;i<p.count;i++) assert.ok(Math.abs(p.getY(i)-ground(p.getX(i),p.getZ(i))-.035)<1e-5);
});

test('court interiors clear trees, net wall scales and disappears when tile drops', () => {
  const sports = createSports(()=>0, fields), group = new Group();
  const tile = { ringSizes:[], corners:[], streets:[], props:[{type:1,x:court.x-info.x,z:court.z-info.z},{type:0,x:120,z:120}] };
  sports.reserve(tile,info);
  assert.equal(tile.props.length,1);
  tile.props = [];
  sports.add(group,info,tile);
  assert.equal(group.children.length,1);
  const solids = createSolids(1.5);
  const handle = solids.addTile(tile,info.x,info.z);
  const onNet = () => solids.indoors(court.x*1.5,court.z*1.5);
  assert.ok(onNet());
  assert.ok(!solids.indoors((court.x+2)*1.5,court.z*1.5));
  solids.removeTile(handle);
  assert.ok(!onNet());
});

test('drive at the La Fontaine net from both baselines without crossing it', () => {
  const { corners } = buildSports([court],info,()=>0);
  const settings = defaults(), solids = createSolids();
  solids.addTile({corners,ringSizes:[4],streets:[]},info.x,info.z);
  for (const side of [-1,1]) {
    const dx = side*Math.cos(court.frame[2]), dz = side*Math.sin(court.frame[2]);
    const heading = Math.atan2(dx,dz);
    const car = { ...createCar(), x:court.x+8*dx, z:court.z+8*dz, heading, travel:heading, speed:60 };
    const prev = createCar();
    for (let i=0;i<90;i++) {
      copyCar(prev,car);
      step(car,{ throttle:1, brake:0, steer:0, drift:false },settings);
      solids.move(car,prev,STEP);
      assert.ok((car.x-court.x)*dx+(car.z-court.z)*dz > 1.5);
    }
    assert.ok(solids.takeHit());
  }
});
