import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, STEP } from '../src/physics.js';
import { createSolids } from '../src/city/solid.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { EMERGENCY } from '../src/city/emergency.js';

const map = { junctions: [], roads: [{
  name: 'Test', kind: 'primary', from: -1, to: -1, line: [-400, 0, 400, 0], lanes: [[1, 0], [1, 4]],
}] };

for (const kind of EMERGENCY) test(kind.name + ' slows adjacent traffic, respects a blocking player and releases traffic', () => {
  const solids = createSolids();
  const params = { emergencyRate: 2 };
  const traffic = createTraffic(map, solids, { params });
  const player = { ...createCar(), z: 80 };
  let unit, car;
  // Use real spawns, including vehicle dimensions and collision registration.
  for (let i = 0; i < 4000; i++) {
    traffic.reset(player, 2);
    unit = traffic.cars.find(c => KINDS[c.kind].name === kind.name);
    car = traffic.cars.find(c => c.kind === 0 && c.path !== unit?.path);
    if (unit && car) break;
  }
  assert.ok(unit && car);
  for (const c of [unit, car]) {
    Object.assign(c, { s: 200, x: -200, px: -200, eager: 1 });
    solids.join(c);
  }
  const drive = steps => {
    for (let i = 0; i < steps; i++) {
      traffic.step(player, STEP, 2);
      solids.move(player, { ...player }, STEP);
    }
  };
  for (let i = 0; i < 14 * 120 && !unit.responding; i++) drive(1);
  assert.ok(unit.responding);
  assert.ok(car.speed > 12);
  player.x = unit.x + 42;
  player.z = unit.z;
  drive(120 * 6);
  assert.ok(unit.responding && unit.speed < 0.5);
  assert.ok(unit.x + unit.long < player.x);
  assert.equal(solids.takeHit(), null);
  assert.ok(car.speed < 5);
  assert.equal(car.z, unit.z === 0 ? 4 : 0);
  params.emergencyRate = 0;
  player.z = 80;
  drive(120 * 4);
  assert.equal(unit.responding, false);
  assert.ok(car.speed > 10 && unit.speed > 6);
});

test('muting audio leaves emergency traffic intact, zero rate prevents new spawns', () => {
  const params = { emergencyRate: 2, sirenVolume: 0, emergencyFlashes: 0 };
  const traffic = createTraffic(map, createSolids(), { params });
  const player = createCar();
  const names = new Set();
  for (let i = 0; i < 40; i++) {
    traffic.reset(player, 18);
    for (const c of traffic.cars) names.add(KINDS[c.kind].name);
  }
  for (const kind of EMERGENCY) assert.ok(names.has(kind.name));
  for (let i = 0; i < 40; i++) {
    traffic.reset(player, 18, { emergencyRate: 0 });
    assert.ok(traffic.cars.length > 0);
    assert.ok(traffic.cars.every(c => !KINDS[c.kind].bar));
  }
});

test('call frequency can stand down a response without removing emergency traffic', () => {
  const params = { emergencyRate: 2, responseRate: 2, sirenVolume: 0, emergencyFlashes: 0 };
  const solids = createSolids();
  const traffic = createTraffic(map, solids, { params });
  const player = { ...createCar(), z: 80 };
  const tick = () => {
    traffic.step(player, STEP, 18);
    solids.move(player, { ...player }, STEP);
  };
  traffic.reset(player, 18);
  for (let i = 0; i < 40 / STEP && !traffic.responding; i++) tick();
  const unit = traffic.responding;
  assert.ok(unit, 'muting sirens must not prevent a response');
  params.responseRate = 0;
  tick();
  assert.equal(traffic.responding, null);
  assert.equal(unit.responding, false);
  assert.ok(traffic.cars.includes(unit));
  for (let i = 0; i < 30 / STEP; i++) {
    tick();
    assert.equal(traffic.responding, null);
  }
});
