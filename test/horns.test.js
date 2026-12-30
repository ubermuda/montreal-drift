import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { createSolids } from '../src/city/solid.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { createHornQueue } from '../src/city/horns.js';
import { HORNS, hornPressure, perspective } from '../src/city/horn-sound.js';

test('every active kind and the player have distinct, bounded horn voicings', () => {
  const names = ['player', ...KINDS.map(c => c.name)];
  assert.deepEqual(Object.keys(HORNS).sort(), names.sort());
  const pitches = new Set();
  for (const { reed, hz, level, duration } of Object.values(HORNS)) {
    assert.ok(hz.every(f => f > 100 && f < 600));
    assert.ok(level > 0 && level <= 1.5 && duration > 0 && duration < .6);
    pitches.add(reed + hz.join(','));
  }
  assert.equal(pitches.size, names.length);
  assert.ok(HORNS.fire.level > HORNS.bus.level && HORNS.bus.level > HORNS.hatchback.level);
});

test('horn volume scales the mix independently of sirens', () => {
  const p = defaults();
  assert.equal(p.hornVolume, 40);
  for (const name of Object.keys(HORNS)) {
    const normal = hornPressure(name, p.hornVolume);
    assert.ok(normal > 0);
    assert.equal(hornPressure(name, 80), normal * 2);
    assert.equal(hornPressure(name, 0), 0);
  }
  p.hornVolume = 0;
  assert.equal(p.sirenVolume, defaults().sirenVolume);
});

test('horn perspective rotates with the listener, falls off and goes silent out of range', () => {
  const me = createCar();
  const hear = (x, z) => perspective({ x, z }, me);
  assert.ok(hear(10, 0).pan > 0 && hear(-10, 0).pan < 0);
  assert.ok(hear(0, -10).level > hear(0, 10).level);
  assert.ok(hear(0, -10).level > hear(0, -40).level);
  assert.equal(hear(0, -66).level, 0);
  assert.equal(hear(0, 0).pan, 0);
  me.heading = Math.PI / 2;
  assert.ok(hear(0, -10).pan > .8);
});

test('one nearby driver complains once, with a cooldown across obstructions', () => {
  const me = createCar(), queue = createHornQueue();
  const c = { x: 0, z: 6, speed: 0, state: 'drive', blockedByPlayer: true };
  const other = { ...c, z: 9 };
  const traffic = { cars: [other, c], tractors: [] };
  const heard = [];
  const run = n => { for (let i = 0; i < n; i++) { const h = queue(traffic, me, .1); if (h) heard.push(h); } };
  run(19); assert.equal(heard.length, 0);
  run(2); assert.deepEqual(heard, [c]);
  me.speed = 40; run(3); me.speed = 0;
  c.state = 'wreck'; run(50); assert.equal(heard.length, 1);
  run(300); assert.deepEqual(heard, [c, other]);
  other.responding = true; run(100);
  other.responding = false; other.z = 40; run(100);
  other.z = 6; other.blockedByPlayer = false; run(100);
  assert.equal(heard.length, 2);
});

function street(lights = false) {
  const solids = createSolids();
  const road = (x, end, from, to) => ({ name: 'Test', kind: 'primary', from, to, line: [x, 0, end, 0], lanes: [[1, 0]] });
  const map = { junctions: { 1: [0, 0, +lights, 0] }, roads: [road(-400, -8, -1, 1), road(8, 400, 1, -1)] };
  const traffic = createTraffic(map, solids);
  const player = { ...createCar(), z: 60 };
  traffic.reset(player, 1);
  const [c] = traffic.cars;
  const lane = traffic.lanes.find(l => l.points[0] === -400);
  c.path.cars.splice(c.path.cars.indexOf(c), 1);
  lane.cars.push(c);
  Object.assign(c, { path: lane, route: [lane.turns[0], lane.turns[0].exit], s: 300, x: -100, speed: 10, z: 0 });
  solids.join(c);
  const queue = createHornQueue(), heard = [];
  const run = seconds => {
    for (let i = 0; i < seconds * 120; i++) {
      traffic.step(player, STEP, 1);
      const horn = queue(traffic, player, STEP);
      if (horn) heard.push(horn);
    }
  };
  return { c, player, traffic, run, heard };
}

test('real braking for a stationary player triggers one horn and clears on departure', () => {
  const { c, player, run, heard } = street();
  player.z = 0; player.x = -75;
  run(10);
  assert.deepEqual(heard, [c]);
  player.z = 60; run(1);
  assert.equal(c.blockedByPlayer, false);
});

test('a driver behind the player at a red light stays quiet', () => {
  const { c, player, run, heard } = street(true);
  const j = c.path.junction;
  j.shift = 12;
  player.z = 0; player.x = -25;
  Object.assign(c, { x: -32, s: 368, speed: 0 });
  run(5);
  assert.ok(c.speed < 1);
  assert.equal(c.blockedByPlayer, false);
  assert.equal(heard.length, 0);
  j.shift = -5;
  run(3);
  assert.deepEqual(heard, [c]);
});
