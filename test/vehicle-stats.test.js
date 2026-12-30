import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { createBody, createSolids } from '../src/city/solid.js';
import { KINDS, createTraffic } from '../src/city/traffic.js';
import { vehicleStats } from '../src/city/vehicle-stats.js';

test('all traffic names resolve to one set of positive physical values', () => {
  for (const kind of KINDS) {
    const stats = vehicleStats(kind.name);
    assert.equal(kind.stats, stats);
    assert.equal(kind.mass, stats.mass);
    for (const key of ['mass', 'accel', 'brake', 'grip', 'sturdiness', 'topSpeed']) {
      assert.ok(Number.isFinite(stats[key]) && stats[key] > 0, kind.name + ' ' + key);
    }
  }
  assert.throws(() => vehicleStats('unknown'), RangeError);
});

test('player stats follow the handling panel and convert km/h per second', () => {
  const p = defaults();
  assert.deepEqual(vehicleStats('player'), vehicleStats('player', p));
  p.grip /= 2;
  Object.assign(p, { accelLow: 36, brake: 108, topSpeed: 170, playerMass: 2, sturdiness: 1.5 });
  assert.deepEqual(vehicleStats('player', p), {
    accel: 10, brake: 30, topSpeed: 170, mass: 2, grip: 0.5, sturdiness: 1.5,
  });
});

// A single driver on a clear road, then a stationary obstacle just ahead.
function trial(name) {
  const player = { ...createCar(), z: 80 };
  const road = { name: 'Test', kind: 'primary', from: -1, to: -1, line: [-500, 0, 500, 0], lanes: [[1, 0]] };
  const traffic = createTraffic({ junctions: [], roads: [road] }, createSolids());
  for (let i = 0; i < 1000; i++) {
    traffic.reset(player, 1);
    const [c] = traffic.cars;
    if (!c || KINDS[c.kind].name !== name) continue;
    const run = n => { while (n--) traffic.step(player, STEP, 1); };
    c.speed = 0;
    run(120);
    const launch = c.speed;
    c.path.limit = 100;
    c.speed = c.stats.topSpeed / 3.6;
    run(12);
    assert.equal(c.speed, c.stats.topSpeed / 3.6);
    c.speed = 12;
    player.x = c.x + c.long + 4;
    player.z = c.z;
    run(6);
    assert.equal(c.push, -c.stats.brake);
    return { launch, braking: -c.push };
  }
  assert.fail('No ' + name);
}

test('a patrol car launches faster and stops harder than a bus', () => {
  const bus = trial('bus'), police = trial('police');
  assert.ok(police.launch > bus.launch * 2);
  assert.ok(police.braking > bus.braking * 1.4);
});

function impact(name, changes = {}) {
  const params = defaults();
  const solids = createSolids(1, undefined, params);
  Object.assign(params, changes);
  const stats = vehicleStats(name);
  const other = createBody(2.15, 0.88, stats.mass, stats);
  solids.join(other);
  const car = { ...createCar(), z: 4.2, speed: 72 };
  solids.move(car, { ...car, z: 4.36 }, STEP);
  assert.equal(solids.takeHit()?.kind, 'car');
  return -other.vz;
}

test('mass and stiffness change the impulse even with identical body geometry', () => {
  const sedan = impact('car');
  assert.ok(sedan > 4 * impact('bus'));
  assert.ok(impact('car', { playerMass: 2 }) > sedan * 1.25);
  assert.ok(impact('car', { sturdiness: 2 }) > sedan);
});
