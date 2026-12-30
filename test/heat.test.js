import test from 'node:test';
import assert from 'node:assert/strict';
import { UNIT, PROP } from '../src/city/format.js';
import { map, tiles, roads as streets } from './help/city.js';
import { createSolids, createBody } from '../src/city/solid.js';
import { createTraffic } from '../src/city/traffic.js';
import { createHeat, gapBetween } from '../src/city/heat.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults } from '../src/params.js';

const p = defaults(); const GO = { throttle: 1, brake: 0, steer: 0, drift: false }; const IDLE = { ...GO, throttle: 0 };
const at = (x, z, heading, speed) => ({ ...createCar(), x, z, heading, travel: heading, speed });
/** What main.js does every step. */
function run({ solids, traffic, heat }, car, steps, { input = () => GO, count = 0, each = () => {}, frame = () => STEP } = {}) {
  const prev = createCar(); const loop = createLoop(STEP); let n = 0;
  while (n < steps) loop.advance(frame(), () => {
    if (n >= steps) return; copyCar(prev, car); heat.boost(car, input(n), STEP, p); step(car, input(n), p); traffic?.step(car, STEP, count);
    solids.move(car, prev, STEP, 1, heat.burning); heat.step(car, traffic?.cars ?? [], solids.blow(), STEP, p); each(n++);
  });
}
function lot({ wall = false, props = [], fire = false } = {}) {
  const solids = createSolids(); const box = [[-40, 0], [40, 0], [40, -20], [-40, -20]].flat().map((v) => v * UNIT);
  solids.addTile({ ringSizes: wall ? [4] : [], corners: new Int16Array(wall ? box : []), props, streets: [] }, 0, 0);
  const heat = createHeat(); heat.always = fire; if (fire) heat.fire = p.fireTime; return { solids, heat };
}
const prop = (type, x = 0.2, z = 0) => ({ type, x, z, turn: 1, scale: 1 });

/** Drives past one car on an empty lot, `air` metres of paint-to-paint space between them. Returns the Heat and what was announced. */
function pass(air, { speed = 80, other = -12, drive = 'drive', bump = 0, hold = false } = {}) {
  const c = { ...createBody(2.15, 0.88, 1.15), id: 1, state: drive, x: 0.88 * 2 + air, z: 0, yaw: 0, vx: 0, vz: -other };
  const world = lot(); const car = at(0, 20, 0, speed);
  run({ ...world, traffic: { cars: [c], step() { c.z += c.vz * STEP; } } }, car, 200, { each: (n) => { if (hold) car.speed = speed; if (bump && n === bump) c.state = 'hit'; } }); return { heat: world.heat, told: world.heat.takeEvents(), c };
}

test('the gap between two cars is measured paint to paint', () => {
  assert.ok(Math.abs(gapBetween({ x: 0, z: 0, yaw: 0 }, 2, 1, { x: 3, z: 0, yaw: 0 }, 2, 1) - 1) < 1e-9);
  assert.ok(Math.abs(gapBetween({ x: 0, z: 0, yaw: 0 }, 2, 1, { x: 0, z: 5, yaw: Math.PI / 2 }, 2, 1) - 2) < 1e-9);
});

test('a near miss earns Heat once: closer and faster give more, too far or too slow gives nothing', () => {
  const near = pass(0.3); const wide = pass(1); assert.equal(near.told.length, 1); assert.equal(near.told[0].kind, 'miss');
  assert.ok(near.heat.level > wide.heat.level && wide.heat.level > 0.05, `${near.heat.level}, ${wide.heat.level}`); assert.ok(pass(0.3, { speed: 45, other: 3 }).heat.level < near.heat.level);
  const waiting = pass(0.3, { other: 0 }).heat.level; assert.ok(waiting > 0.03 && waiting < near.heat.level * 0.6, `${waiting}`); assert.ok(pass(0.3, { speed: 34, hold: true }).heat.level > 0);
  for (const none of [pass(2.3), pass(0.3, { speed: 20, hold: true }), pass(0.3, { speed: 80, other: 21, hold: true }), pass(0.3, { drive: 'wreck' }), pass(0.3, { bump: 40 })]) assert.deepEqual([none.heat.level, none.told], [0, []]);
});

test('passes in quick succession are worth more, a full meter lights the car, it burns for its time and then is cold', () => {
  const heat = createHeat(); const car = at(0, 0, 0, 90); const told = []; let id = 0; const gains = [];
  const miss = () => { const c = { ...createBody(2.15, 0.88, 1.15), id: id++, state: 'drive', x: 2.2, z: -15, yaw: 0, vx: 0, vz: 12 }; const before = heat.level; for (let i = 0; i < 100; i++) { c.z += (12 + 25) * STEP; heat.step(car, [c], 0, STEP, p); } gains.push(heat.level - before); told.push(...heat.takeEvents()); };
  while (!heat.burning && id < 20) miss(); assert.ok(id >= 3 && id <= 5, `${id} passes to catch fire`); assert.ok(gains[1] > gains[0] * 1.2); assert.equal(told.at(-1).kind, 'fire');
  for (let i = 0; i < 120 * 4; i++) heat.step(car, [], 0, STEP, p); const before = heat.fire; miss(); assert.ok(heat.fire > before + 0.5 && heat.fire <= p.fireTime);
  let n = 0; while (heat.burning) { heat.step(car, [], 0, STEP, p); assert.ok(n++ < p.fireTime * 120 + 1); } assert.equal(heat.level, 0); assert.equal(heat.takeEvents().at(-1).kind, 'out');
});

/** Drives between two moving cars, with this much air on the left and right. `late`: how many metres further on the right one is. */
function thread(airL, airR, late = 0) {
  const heat = createHeat(); const car = at(0, 0, 0, 90); const make = (id, x, z) => ({ ...createBody(2.15, 0.88, 1.15), id, state: 'drive', x, z, yaw: 0, vx: 0, vz: 12 });
  const cars = [make(1, -1.76 - airL, -15), make(2, 1.76 + airR, -15 - late)].filter((c) => Math.abs(c.x) < 50); const told = [];
  for (let i = 0; i < 300; i++) { for (const c of cars) c.z += 37 * STEP; heat.step(car, cars, 0, STEP, p); told.push(...heat.takeEvents()); } return { level: heat.level + (heat.burning ? 1 : 0), kinds: told.map((e) => e.kind) };
}
test('threading between two moving cars pays far more than passing them one after the other', () => {
  const both = thread(0.8, 0.8); const apart = thread(0.8, 0.8, 40); assert.ok(both.kinds.includes('thread')); assert.deepEqual(apart.kinds, ['miss', 'miss']); assert.ok(both.level > apart.level * 1.4, `${both.level}, ${apart.level}`);
  assert.deepEqual(thread(2.2, 2.2).kinds, ['thread']); assert.deepEqual(thread(2.2, 99).kinds, []); assert.deepEqual(thread(3, 0.5).kinds, ['miss']); // down the free middle lane; one alone is too far
});

test('nitro spends Heat to go faster, stops when empty until pressed again, and changes nothing when not held', () => {
  const go = (level, nitro, steps, fire = 0) => { const w = lot(); w.heat.level = level; w.heat.fire = fire; const car = at(0, 0, 0, 60); const prev = createCar(); let on = 0; for (let i = 0; i < steps; i++) { copyCar(prev, car); const keys = { ...GO, nitro }; w.heat.boost(car, keys, STEP, p); on += w.heat.nitro; step(car, keys, p); w.heat.step(car, [], 0, STEP, p); } return { car, on, ...w }; };
  const plain = go(1, false, 240); const fast = go(1, true, 240); const empty = go(0, true, 240); assert.ok(fast.car.speed > plain.car.speed + 60, `${fast.car.speed}, ${plain.car.speed}`); assert.ok(fast.heat.level < 0.5);
  assert.deepEqual(empty.car, plain.car); const long = go(0.5, true, 900); assert.ok(Math.abs(long.on / 120 - p.nitroTime / 2) < 0.1); assert.equal(long.heat.level, 0); assert.ok(go(1, true, 400).car.speed <= p.topSpeed + p.nitroTop);
  const hot = go(0, true, 240, 8); assert.ok(hot.car.speed > plain.car.speed + 60 && hot.heat.fire < 3.5 && hot.heat.fire > 2.5, `${hot.heat.fire}`);
});

test('tailing a car, falling back a little and then overtaking it still counts', () => {
  const heat = createHeat(); const c = { ...createBody(2.15, 0.88, 1.15), id: 1, state: 'drive', x: 0, z: -6, yaw: 0, vx: 0, vz: -15 }; const car = at(0, 0, 0, 54); const told = [];
  const go = (steps, speed) => { car.speed = speed; for (let i = 0; i < steps; i++) { car.z -= (speed / 3.6) * STEP; c.z -= 15 * STEP; heat.step(car, [c], 0, STEP, p); told.push(...heat.takeEvents()); } };
  go(60, 58); go(240, 50); go(60, 54); assert.equal(told.length, 0); car.x = 2.3; go(240, 80); assert.deepEqual(told.map((e) => e.kind), ['miss']);
});

test('a near miss on fire says how many seconds it really added, never past full, and always-on-fire burns down and relights', () => {
  const go = (fire) => { const w = lot(); w.heat.fire = fire; const c = { ...createBody(2.15, 0.88, 1.15), id: 1, state: 'drive', x: 2.1, z: -10, yaw: 0, vx: 0, vz: 12 }; const car = at(0, 0, 0, 90); for (let i = 0; i < 60; i++) { c.z += 37 * STEP; w.heat.step(car, [c], 0, STEP, p); } return { left: w.heat.fire, told: w.heat.takeEvents()[0] }; };
  const low = go(4); assert.ok(low.told.time > 2 && Math.abs(low.left - (3.5 + low.told.time)) < 0.02, `${low.left}`); const high = go(p.fireTime); assert.ok(high.told.time < 0.5 && high.told.burning && high.left <= p.fireTime);
  const heat = createHeat(); heat.always = true; const car = at(0, 0, 0, 0); let least = 99; let lit = 0; for (let i = 0; i < 120 * 20; i++) { heat.step(car, [], 0, STEP, p); assert.ok(heat.burning); least = Math.min(least, heat.fire); lit += heat.takeEvents().length; } assert.ok(least < 0.1); assert.equal(lit, 3);
});

test('Heat cools slowly, a crash costs a chunk but its bounces do not add up, and drifting only warms it halfway', () => {
  const heat = createHeat(); const still = at(0, 0, 0, 0); heat.level = 0.8; for (let i = 0; i < 120 * 10; i++) heat.step(still, [], 0, STEP, p); assert.ok(heat.level < 0.75 && heat.level > 0.6, `${heat.level}`);
  heat.level = 0.8; heat.step(still, [], 12, STEP, p); const once = heat.level; assert.ok(once < 0.55 && once > 0.3); for (let i = 0; i < 10; i++) heat.step(still, [], 9, STEP, p); assert.ok(heat.level > once - 0.01);
  heat.reset(); for (let i = 0; i < 120 * 60; i++) heat.step({ ...at(0, 0, 0, 40), slide: 0.7 }, [], 0, STEP, p); assert.ok(Math.abs(heat.level - 0.5) < 0.01 && !heat.burning);
});

test('on fire, everything on a post snaps and costs no speed at all; without fire, signs and signals stand', () => {
  for (const type of [PROP.LAMP, PROP.LIT_TREE, PROP.CONIFER, PROP.SIGNAL, PROP.HYDRANT, PROP.METRO, PROP.CONE]) {
    const go = (props, fire) => { const w = lot({ props, fire }); const car = at(0, 12, 0, 100); run(w, car, 90); return { car, ...w }; };
    const hot = go([prop(type)], true); const free = go([], true); assert.ok(Math.abs(hot.car.speed - free.car.speed) < 0.01, `${type}: ${hot.car.speed} instead of ${free.car.speed}`); assert.ok(Math.abs(hot.car.z - free.car.z) < 0.3 && Math.abs(hot.car.heading) < 1e-6);
    if (type === PROP.CONE) continue; const [post] = hot.solids.hurt; assert.ok(post.broken); hot.solids.reset(); assert.ok(!post.broken);
    if ([PROP.SIGNAL, PROP.METRO].includes(type)) { const cold = go([prop(type)], false); assert.equal(cold.solids.hurt.size, 0); assert.ok(cold.car.z > 0); }
  }
});

test('on fire, a parked car is thrown, lands on its wheels, and the car that hit it hardly slows', () => {
  const w = lot({ props: [{ ...prop(PROP.CAR), turn: Math.PI / 2 }], fire: true }); const car = at(0.4, 12, 0, 100); let high = 0; const [parked] = w.solids.cars; run(w, car, 120, { each: () => { high = Math.max(high, parked.y); } });
  assert.ok(car.speed > 95, `${car.speed}`); assert.ok(high > 1, `${high} m`); assert.ok(parked.z < -10); car.z = 400; run(w, car, 1500, { input: () => IDLE }); assert.ok(!w.solids.moving(parked)); assert.deepEqual([parked.y, parked.roll], [0, 0]);
  w.solids.reset(); assert.deepEqual([parked.x, parked.y], [parked.home.x, 0]);
});

test('on fire, a building still stops the car, also with a car in between', () => {
  for (const props of [[], [{ ...prop(PROP.CAR, 0, 3), turn: 0 }]]) for (const speed of [40, 100, 200, 260]) {
    const w = lot({ wall: true, props, fire: true }); const car = at(0, 16, 0, speed); let slowest = speed; run(w, car, 300, { each: () => { slowest = Math.min(slowest, car.speed); assert.ok(car.z > 0.8); } }); assert.ok(slowest < speed * 0.2, `${speed} only drops to ${slowest}`);
    for (const c of w.solids.cars) assert.ok(!w.solids.indoors(c.x, c.z));
  }
});

const roads = streets();
const downtown = (seed) => { const solids = createSolids(); for (const t of tiles) if (Math.abs(t[1]) < 800 && Math.abs(t[2]) < 800) solids.addTile(...t); return { solids, traffic: createTraffic(roads, solids, { seed }), heat: createHeat() }; };

test('near misses, fire and what it breaks come out the same at 30, 60, 144 fps and with uneven frames', () => {
  let k = 0; const plan = (i) => ({ ...GO, steer: Math.sin(i / 90) * 0.3, drift: i % 600 > 520, nitro: i % 900 > 600 });
  const go = (frame) => { const w = downtown(5); const car = at(map.spawn.x, map.spawn.z, map.spawn.heading, 0); w.heat.level = 0.9; w.traffic.reset(car, 60); const told = []; run(w, car, 3000, { input: plan, count: 60, frame, each: (n) => { if (n === 700) w.heat.fire = 8; told.push(...w.heat.takeEvents()); } }); return [car, told, w.heat.level, w.heat.fire, [...w.solids.hurt].map((q) => [q.x, q.tilt, q.fx]), w.traffic.cars.map((c) => [c.id, c.x, c.z, c.y, c.roll])]; };
  const base = go(); assert.ok(base[1].length > 0); for (const f of [() => 1 / 30, () => 1 / 60, () => 1 / 144, () => [0.004, 0.031, 0.017, 0.05][k++ % 4]]) assert.deepEqual(go(f), base);
});

test('rampage: always on fire in heavy traffic, nothing ends up inside a building or in the air for ever', () => {
  const w = downtown(3); const { traffic, solids, heat } = w; heat.always = true; const central = traffic.lanes.filter((l) => l.points.every((v) => Math.abs(v) < 480)); let dice = 11; const random = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }; let flew = 0;
  for (let n = 0; n < 30; n++) {
    const l = central[Math.floor(random() * central.length)]; const k = Math.floor((l.points.length - 2) / 4) * 2; const way = Math.atan2(l.points[k] - l.points[k + 2], l.points[k + 1] - l.points[k + 3]);
    const car = at(l.points[k], l.points[k + 1], way + (n % 2) * Math.PI, 90); solids.reset(); traffic.reset(car, 60); heat.reset(); let keys = GO; const up = new Set();
    run(w, car, 2400, { count: 60, input: (i) => { if (i % 60 === 0) keys = Math.abs(car.speed) < 4 ? { throttle: 0, brake: 1, steer: random() * 2 - 1, drift: false } : { ...GO, steer: random() < 0.6 ? 0 : random() - 0.5 }; return keys; }, each: () => { assert.ok(Number.isFinite(car.x + car.z)); assert.ok(!solids.indoors(car.x, car.z)); for (const c of [...traffic.cars, ...solids.shoved]) if (c.y > 0) { up.add(c); assert.ok(c.y < 3); } } });
    flew += up.size; run(w, Object.assign(car, { speed: 0, pushX: 0, pushZ: 0, spin: 0 }), 1500, { count: 60, input: () => IDLE });
    for (const c of [...traffic.cars, ...solids.cars]) assert.ok(!solids.indoors(c.x, c.z) && Number.isFinite(c.x + c.z + c.yaw) && c.y === 0, `${c.x}, ${c.z}, ${c.y}`);
  }
  assert.ok(flew > 20, `${flew} cars flew`);
});

test('Heat settings control cooling, drift rewards and minimum nitro charge live', () => {
  const heat = createHeat(), car = createCar(), params = defaults();
  heat.level = 0.05;
  heat.boost(car, { nitro: true }, STEP, params);
  assert.equal(heat.nitro, false);
  params.nitroStart = 0;
  heat.boost(car, { nitro: true }, STEP, params);
  assert.ok(heat.nitro && car.speed > 0);
  params.coolDelay = 0;
  const before = heat.level;
  heat.step(car, [], 0, STEP, params);
  assert.ok(heat.level < before);
  heat.reset();
  Object.assign(car, { speed: 40, slide: 0.6 });
  params.driftHeat = 0;
  for (let i = 0; i < 2 / STEP; i++) heat.step(car, [], 0, STEP, params);
  assert.equal(heat.level, 0);
  params.driftHeat = 10;
  heat.step(car, [], 0, STEP, params);
  assert.equal(heat.level, 0.1 * STEP);
});
