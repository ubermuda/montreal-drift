import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Box3 } from 'three';
import { readTile, UNIT } from '../src/city/format.js';
import { createSolids } from '../src/city/solid.js';
import { plow, garbage, tractor } from '../src/city/fleet.js';
import { streetPlow, garbageTruck, sidewalkTractor } from '../src/city/fleet-models.js';
import { sidewalkRuns } from '../src/city/sidewalks.js';
import { createTractors } from '../src/city/tractors.js';
import { createCar, STEP } from '../src/physics.js';

test('municipal collision sizes include the blade, hopper and wheels', () => {
  for (const [kind, make] of [[plow, streetPlow], [garbage, garbageTruck], [tractor, sidewalkTractor]]) {
    const box = new Box3();
    for (const part of make()) { part.computeBoundingBox(); box.union(part.boundingBox); }
    assert.ok(Math.abs(box.min.y) < 0.001);
    for (const p of [box.min, box.max]) {
      assert.ok(Math.abs(Math.abs(p.x) - kind.hl) < 0.05);
      assert.ok(Math.abs(Math.abs(p.z) - kind.hw) < 0.05);
    }
  }
});

test('both ends and both sides of every downtown tractor pass fit one sidewalk triangle', () => {
  const map = JSON.parse(readFileSync('public/city/map.json'));
  let count = 0;
  for (const { x, z, file } of map.tiles.filter(t => Math.hypot(t.x, t.z) < 400)) {
    const data = readFileSync('public/city/' + file);
    const tile = readTile(data.buffer.slice(data.byteOffset, data.byteOffset + data.length));
    const solids = createSolids(); solids.addTile(tile, x, z);
    const { index, verts } = tile, triangles = [];
    for (let i = 0; i < index.length; i += 3) {
      if (verts[index[i] * 4 + 3] >> 8 !== 1) continue;
      triangles.push(Array.from(index.slice(i, i + 3), k => [x + verts[4 * k] / UNIT, z + verts[4 * k + 2] / UNIT]));
    }
    for (const r of sidewalkRuns(tile, x, z, 1, solids.indoors)) {
      const corners = [-tractor.hl, r.length + tractor.hl].flatMap(s => [-tractor.hw, tractor.hw].map(w =>
        [r.x + s * r.dx - w * r.dz, r.z + s * r.dz + w * r.dx]));
      assert.ok(triangles.some(t => corners.every(([px, pz]) => {
        const sides = t.map(([ax, az], i) => {
          const [bx, bz] = t[(i + 1) % 3];
          return (bx - ax) * (pz - az) - (bz - az) * (px - ax);
        });
        return sides.every(d => d >= 0) || sides.every(d => d <= 0);
      })));
      count++;
    }
  }
  assert.ok(count > 10);
});

test('tractor reverses in bounds, yields, collides and leaves with its tile', () => {
  const solids = createSolids(), runs = new Set([{ x: 50, z: 0, dx: 1, dz: 0, length: 12 }]);
  const fleet = createTractors(runs, solids, 0, () => false);
  const player = createCar(); player.x = player.z = 0;
  fleet.manage(player, 36, 1, true);
  const [c] = fleet.cars;
  let backed = false;
  for (let i = 0; i < 120 * 20; i++) {
    fleet.step(player, STEP);
    assert.ok(c.x >= 50 && c.x <= 62 && c.z === 0);
    if (c.vx < 0) backed = true;
  }
  assert.ok(backed);
  player.x = c.x; player.z = 3;
  for (let i = 0; i < 180; i++) fleet.step(player, STEP);
  assert.equal(c.speed, 0);
  player.heading = player.travel = 0; player.speed = 32;
  const from = { ...player }; player.z = 2;
  solids.move(player, from, STEP);
  assert.equal(solids.takeHit()?.kind, 'car');
  fleet.step(player, STEP);
  assert.equal(c.z, 0); assert.equal(c.speed, 0);
  runs.clear(); fleet.manage(player, 36, 1, false);
  assert.equal(fleet.cars.length, 0); assert.equal(solids.moving(c), false);
});
