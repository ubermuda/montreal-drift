import { createSolids } from '../src/city/solid.js';
import { createCar, STEP } from '../src/physics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Object3D, Vector3 } from 'three';
import { align, drape, gradeForce, terrain } from '../src/city/elevation.js';
import { createBridge } from '../src/city/bridge.js';
import { UNIT } from '../src/city/format.js';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));

test('Mount Royal stands above downtown and river ice', () => {
  assert.ok(ground(-1300, -870) > 195);
  assert.ok(ground(0, 0) > 20 && ground(0, 0) < 60);
  assert.equal(ground(2250, -2294), 0);
});

test('a full tile of snow matches the tyre height inside every triangle', () => {
  const x = -1125, z = -875;
  const verts = [-125,-125, -125,125, 125,125, 125,-125].reduce((v, n, i, a) =>
    i % 2 ? v : v.concat(n * UNIT, 0, a[i+1] * UNIT, 512), []);
  const { data, faces } = drape(verts, [0, 1, 2, 0, 2, 3], x, z, ground);
  let area = 0;
  for (let i = 0; i < faces.length; i += 3) {
    const [a, b, c] = faces.slice(i, i + 3).map((j) => j * 5);
    const middle = (k) => (data[a+k] + data[b+k] + data[c+k]) / (3 * UNIT);
    assert.ok(Math.abs(middle(1) - ground(x + middle(0), z + middle(2))) < 0.0001);
    area += ((data[b+2] - data[a+2]) * (data[c] - data[a]) - (data[b] - data[a]) * (data[c+2] - data[a+2])) / (2 * UNIT ** 2);
  }
  assert.equal(area, 250 ** 2);
});

test('climbing pitches the nose up and costs speed, descending adds speed', () => {
  const hill = (x, z) => -z / 8;
  const body = new Object3D();
  align(body, hill, 0, 0, 0);
  assert.ok(new Vector3(0, 0, -1).applyQuaternion(body.quaternion).y > 0.12);
  const car = { x: 0, z: 0, travel: 0, speed: 40 };
  gradeForce(car, hill, 1);
  assert.ok(car.speed < 40);
  car.travel = Math.PI;
  gradeForce(car, hill, 1);
  assert.equal(car.speed, 40);
});

test('both bridge ramps connect continuously at every game scale', () => {
  for (const scale of [0.5, 1, 3]) {
    const bridge = createBridge(ground, scale);
    for (const dir of [-1, 1]) {
      const car = { deck: 0, speed: 80 };
      let last;
      for (let i = 0; i <= 1151; i++) {
        const x = dir === 1 ? 1600 + i : 2751 - i;
        car.x = x * scale; car.z = bridge.section(x).z * scale;
        bridge.follow(car, { ...car });
        assert.equal(car.deck, 1);
        const y = bridge.deck(car.x, car.z);
        if (last !== undefined) assert.ok(Math.abs(y - last) < 0.12 * scale);
        last = y;
      }
      car.x += dir * scale;
      bridge.follow(car, { ...car });
      assert.equal(car.deck, 0);
    }
  }
});

test('the same crossing supports driving on ice and on the deck', () => {
  const bridge = createBridge(ground);
  const car = { x: 2250, z: -2294, speed: 40 };
  bridge.follow(car, { deck: 0 });
  assert.equal(bridge.raised(car), false);
  assert.equal(bridge.terrain(car.x, car.z), 0);
  bridge.follow(car, { deck: 1 });
  assert.equal(bridge.raised(car), true);
  assert.equal(bridge.street(car.x, car.z), 36);
  car.z += 20;
  bridge.follow(car, { deck: 1 });
  assert.ok(bridge.onDeck(car.x, car.z));
  assert.ok(car.speed < 40);
});

test('a pier stops the car on the river but leaves the deck clear', () => {
  const bridge = createBridge(ground);
  const solids = createSolids(1, bridge);
  bridge.addPiers(solids);
  const { x, z } = bridge.piers[4];
  for (const deck of [0, 1]) {
    const car = { ...createCar(), deck, x, z: z + 8, speed: 72 };
    for (let i = 0; i < 54; i++) {
      const old = { ...car };
      car.z -= car.speed / 3.6 * STEP;
      solids.move(car, old, STEP, 1, false);
      if (solids.blow()) break;
    }
    if (deck) assert.ok(car.z < z);
    else assert.ok(car.z >= z + 4);
  }
});
