import test from 'node:test';
import assert from 'node:assert/strict';
import { createView, nearbyRoads } from '../src/city/gps-view.js';

const bounds = { x0:-32000, z0:-22000, x1:16000, z1:12000 };

test('GPS map projects metres round-trip on landscape and portrait displays', () => {
  const map = createView(bounds);
  for (const [w,h] of [[810,480],[305,390]]) {
    map.resize(w,h);
    for (const at of [{x:-32000,z:-22000},{x:16000,z:12000},{x:891.24,z:-3167.43}]) {
      const [u,v] = map.pixel(at);
      assert.ok(u>=0 && u<=w && v>=0 && v<=h);
      const picked = map.point(u,v);
      assert.ok(Math.hypot(at.x-picked.x,at.z-picked.z)<1e-6);
    }
  }
});

test('wheel and moving pinch preserve the anchor, zoom limits and exact centre', () => {
  const map = createView(bounds);
  map.resize(800,460);
  const target = map.point(360,210);
  map.move(360,210,360,210,5);
  map.move(360,210,420,250,1.5);
  assert.deepEqual(map.pixel(target).map(Math.round),[420,250]);
  map.move(420,250,400,230,1e5);
  assert.equal(map.view.k,5);
  map.resize(370,500);
  const p = map.point(185,250);
  assert.ok(Math.hypot(p.x-target.x,p.z-target.z)<1e-6);
  map.reset();
  assert.deepEqual(map.point(185,250),{x:-8000,z:-5000});
});

test('local detail includes crossing streets, excludes distant streets, keeps the original names', () => {
  const edges = [[-10,0,10,0],[0,20,15,16],[10,18,0,0,11,12]].map((line,name)=>({name,line,kind:'primary'}));
  const visible = nearbyRoads({edges,names:['A','B','C']},{x0:-5,x1:5,z0:-5,z1:5});
  assert.deepEqual(visible.map(r=>r.name),['A','C']);
});
