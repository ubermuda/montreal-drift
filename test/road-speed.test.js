import { chaseView } from '../src/chase.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, roadKmh, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults } from '../src/params.js';
import { driveCar } from '../src/city/contact.js';

const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 1e-8, `${actual} vs ${expected}`);
const idle = { throttle: 0, brake: 0, steer: 0, drift: false };
const flat = () => 0;

test('90 km/h covers 100 road metres in four seconds, including slow rendering', () => {
  for (const fps of [4, 8, 30, 60, 144]) {
    const car = { ...createCar(), speed: 90 };
    const loop = createLoop(STEP), params = { ...defaults(), coast: 0 };
    for (let i = 0; i < 4 * fps; i++) loop.advance(1 / fps, () => driveCar(car, idle, params, flat, STEP));
    near(-car.z, 100);
    near(roadKmh(car, params.worldScale), 90);
  }
});

test('the readout follows GPS metres in reverse, slides and flight at both scales', () => {
  for (const worldScale of [.5, 1, 1.5]) for (const scale of [1, 1.5]) {
    for (const speed of [-40, 90]) for (const airborne of [0, 1]) {
      const car = { ...createCar(), speed, slide: .7, heading: .4, travel: .4, airborne, vy: 15 };
      driveCar(car, idle, { ...defaults(), coast: 0, worldScale }, flat, STEP);
      near(roadKmh(car, worldScale, scale), Math.hypot(car.x, car.z) * 3.6 / STEP / scale);
    }
  }
});

test('the readout combines rolling and collision velocity before taking magnitude', () => {
  const car = { ...createCar(), speed: 36, pushX: 3, pushZ: 6, slide: .9 };
  near(roadKmh(car, 1), 18);
  car.pushZ = 10;
  near(roadKmh(car, 1), 10.8);
  car.pushX = 0;
  near(roadKmh(car, 1), 0);
  near(roadKmh({ ...createCar(), x: 1500, z: -2000 }, 1), 0);
});

test('long stalls have bounded work and reset discards fractional time', () => {
  const loop = createLoop(STEP);
  let steps = 0;
  const tick = () => steps++;
  loop.advance(30, tick);
  assert.equal(steps, 30);
  loop.advance(STEP * .75, tick);
  loop.reset();
  loop.advance(STEP * .5, tick);
  assert.equal(steps, 30);
});

test('chase view leaves parking alone, levels off at speed and can be disabled', () => {
  const p = defaults();
  const original = kmh => ({ dist: p.camDist + p.camPull * Math.min(1.8, kmh / 100), height: p.camHeight });
  assert.deepEqual(chaseView(p, 20, 20), original(20));
  assert.deepEqual(chaseView({ ...p, camApproach: 0 }, 90, 90), original(90));
  const v = chaseView(p, 90, 90);
  assert.ok(v.dist < original(90).dist - .9 && v.height < p.camHeight - .4);
  assert.deepEqual(chaseView(p, 180, 180), chaseView(p, 300, 300));
  const close = { ...p, camDist: 5, camHeight: 2, camPull: 0 };
  assert.deepEqual(chaseView(close, 110, 110), { dist: 5, height: 2 });
});
