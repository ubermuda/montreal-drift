import test from 'node:test';
import assert from 'node:assert/strict';
import { PROP } from '../src/city/format.js';
import { map, tiles, roads as streets } from './help/city.js';
import { createSolids } from '../src/city/solid.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults } from '../src/params.js';

const roads = streets(); const p = defaults();
/** The city within `around` metres of a place; all of it is not needed to drive for a few minutes. */
const downtown = (seed = 1, x = 0, z = 0, around = 800) => { const solids = createSolids(); for (const t of tiles) if (Math.abs(t[1] - x) < around && Math.abs(t[2] - z) < around) solids.addTile(...t); return { solids, traffic: createTraffic(roads, solids, { seed }) }; };
/** One straight two-way street, 600 m along x: cars heading +x keep to z > 0. */
const street = (params) => { const solids = createSolids(); return { solids, traffic: createTraffic({ junctions: [], roads: [{ name: 'Test', kind: 'secondary', from: -1, to: -1, line: [-300, 0, 300, 0], lanes: [[1, 2], [-1, 2]] }] }, solids, { params }) }; };
const at = (x, z, heading, speed) => ({ ...createCar(), x, z, heading, travel: heading, speed });
const IDLE = { throttle: 0, brake: 0, steer: 0, drift: false }; const GO = { ...IDLE, throttle: 1 };
function run({ solids, traffic }, car, steps, count, input = () => IDLE, each = () => {}, frame = () => STEP) {
  const prev = createCar(); const loop = createLoop(STEP); let n = 0;
  while (n < steps) loop.advance(frame(), () => { if (n >= steps) return; copyCar(prev, car); step(car, input(n), p); traffic.step(car, STEP, count); solids.move(car, prev, STEP); each(n++); });
}
/** Things by 8 m square, to look up what is near a point. */
const grid = (list) => { const g = new Map(); const key = (x, z) => `${Math.floor(x / 8)},${Math.floor(z / 8)}`; for (const o of list) { const k = key(o.x, o.z); if (!g.has(k)) g.set(k, []); g.get(k).push(o); } return (x, z) => [-8, 0, 8].flatMap((i) => [-8, 0, 8].flatMap((j) => g.get(key(x + i, z + j)) ?? [])); };
const spawnAt = () => at(map.spawn.x, map.spawn.z, map.spawn.heading, 0);

test('traffic keeps right: the two halves of René-Lévesque run opposite ways, each on its own side', () => {
  const { traffic } = downtown(); const ways = [[], []];
  for (const l of traffic.lanes) if (l.name === 'Boulevard René-Lévesque Ouest') {
    const q = l.points; const dx = q.at(-2) - q[0]; const dz = q.at(-1) - q[1]; const d = Math.hypot(dx, dz);
    const mx = (q[0] + q.at(-2)) / 2; const mz = (q[1] + q.at(-1)) / 2; ways[dx > 0 ? 0 : 1].push({ mx, mz, rx: -dz / d, rz: dx / d });
  }
  assert.ok(ways[0].length > 5 && ways[1].length > 5);
  for (const w of ways[0]) for (const o of ways[1]) if (Math.hypot(w.mx - o.mx, w.mz - o.mz) < 40) assert.ok((o.mx - w.mx) * w.rx + (o.mz - w.mz) * w.rz < 0);
});

test('no lane or turn runs through a building, and hardly any brush a tree, a post or a parked car, even in a van', () => {
  const { solids, traffic } = downtown(1, 0, 0, Infinity); const bad = []; const cars = grid(solids.cars); const posts = grid(tiles.flatMap(([t, cx, cz]) => t.props.filter((q) => q.type !== PROP.CAR && q.type !== PROP.CONE).map((q) => ({ type: q.type, x: q.x + cx, z: q.z + cz }))));
  for (const path of [...traffic.lanes, ...traffic.lanes.flatMap((l) => l.turns)]) for (let i = 0; i + 3 < path.points.length; i += 2) {
    const [ax, az, bx, bz] = path.points.slice(i, i + 4); const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az)));
    for (let k = 0; k <= n; k++) {
      const x = ax + ((bx - ax) * k) / n; const z = az + ((bz - az) * k) / n; const name = path.turn ? `turn off ${path.from.name}` : path.name; if (solids.indoors(x, z)) bad.push(`${name}: building at ${x.toFixed(0)}, ${z.toFixed(0)}`);
      for (const o of posts(x, z)) if (Math.hypot(o.x - x, o.z - z) < 1 + 0.25) bad.push(`${name}: prop ${o.type} at ${o.x.toFixed(0)}, ${o.z.toFixed(0)}`);
      for (const c of cars(x, z)) {
        const dx = x - c.x; const dz = z - c.z; if (Math.abs(dx) > 4 || Math.abs(dz) > 4) continue; const s = Math.sin(c.yaw); const o = Math.cos(c.yaw);
        if (Math.abs(-dx * s - dz * o) < 2.15 && Math.abs(dx * o - dz * s) < 0.88 + 1) bad.push(`${name}: parked car at ${c.x.toFixed(0)}, ${c.z.toFixed(0)}`);
      }
    }
  }
  // Known: one parked car by the tangle of ramps at Camillien-Houde and one traffic light on Cedar are brushed by, and one parked car on each of two streets at the Longueuil edge.
  const spots = [...new Set(bad)]; assert.deepEqual(spots.filter((b) => b.includes('building')), []); assert.ok(spots.length <= 6, spots.join('\n'));
});

test('the traffic light a driver looks at shows what that driver obeys', () => {
  const { traffic } = downtown(); const signals = tiles.flatMap(([t, cx, cz]) => t.props.filter((q) => q.type === PROP.SIGNAL).map((q) => ({ x: q.x + cx, z: q.z + cz, turn: q.turn }))); let seen = 0; let none = 0; const wrong = [];
  for (const l of traffic.lanes) {
    if (!l.junction?.lights || l.k || !tiles.some(([, cx, cz]) => Math.abs(l.junction.x - cx) < 90 && Math.abs(l.junction.z - cz) < 90)) continue; const q = l.points; const way = Math.atan2(q.at(-1) - q.at(-3), q.at(-2) - q.at(-4)); let any = false;
    for (const s of signals) {
      if (Math.hypot(s.x - l.junction.x, s.z - l.junction.z) > 32 || Math.cos(-s.turn - way) > -0.8) continue; // not facing this driver
      const at = traffic.lightFor(s.x, s.z, -s.turn); if (at?.junction !== l.junction) continue; any = true; seen++;
      if (at.axis !== traffic.axisOf(l.junction, way)) wrong.push(`${l.name} at ${l.junction.x}, ${l.junction.z}`);
    }
    if (!any) none++;
  }
  assert.ok(new Set(wrong).size <= 4, wrong.join('\n')); // odd corners out of some 470 junctions, such as the same tangle of ramps, where nothing meets at a right angle
  assert.ok(seen > 80 && none < seen / 4, `${seen} seen, ${none} approaches without one`);
});

for (const [where, x, z] of [['downtown', -60, -90], ['Old Montreal', 1165, -395], ['the Plateau', -600, -2100], ['the Quartier latin', 640, -1590]]) test(`three minutes of traffic flows in ${where}: nobody overlaps, leaves the road or waits for ever`, () => {
  const world = downtown(1, x, z); const car = at(x, z, 0, 0); const { traffic, solids } = world; traffic.reset(car, 60); assert.equal(traffic.cars.length, 60); let moving = 0; let seen = 0;
  run(world, car, 120 * 180, 60, undefined, (n) => {
    for (const c of traffic.cars) assert.equal(c.state, 'drive'); if (n % 60) return;
    traffic.cars.forEach((c, i) => {
      seen++; if (c.speed > 1) moving++; assert.ok(c.stuck < 60, `stuck for ${c.stuck} s`); assert.ok(!solids.indoors(c.x, c.z));
      for (const o of traffic.cars.slice(0, i)) assert.ok(Math.hypot(c.x - o.x, c.z - o.z) > 1.8, `two cars at ${c.x}, ${c.z}`);
    });
  });
  assert.ok(moving > seen * 0.5, `${moving} of ${seen} moving`);
});

test('cars stop for a player standing in their lane, and drive on afterwards', () => {
  const world = street(); const car = at(60, 2, 0.4, 0); world.traffic.reset(car, 12);
  run(world, car, 120 * 40, 12); assert.equal(world.solids.takeHit(), null); assert.ok(world.traffic.cars.some((c) => c.stuck > 5 && c.z > 0));
  car.z = 60; run(world, car, 120 * 8, 12); assert.ok(world.traffic.cars.filter((c) => c.z > 0 && c.z < 5).every((c) => c.speed > 3));
});

/** The player meets the first car coming along +x. */
function meet(speed, behind) {
  const world = street(); const { traffic } = world; const car = at(0, 200, 0, 0); traffic.reset(car, 14); run(world, car, 120, 14);
  const other = traffic.cars.find((c) => c.z > 0 && c.z < 5 && Math.abs(c.x) < 200); const side = behind ? -1 : 1; const before = other.vx;
  Object.assign(car, at(other.x + side * 9, other.z + 0.3, (behind ? -1 : 1) * Math.PI / 2, speed)); return { ...world, car, other, before };
}
test('running into the back of a car shoves it forward, and its driver pulls back into the lane', () => {
  const { car, other, before, ...world } = meet(80, true); let most = 0; let least = 80;
  run(world, car, 90, 14, () => GO, () => { most = Math.max(most, other.vx); least = Math.min(least, car.speed); });
  assert.ok(most > before + 1.5, `${before} then ${most} m/s`); assert.ok(least < 78 && least > 30, `${least} km/h`); assert.notEqual(other.state, 'drive');
  Object.assign(car, at(0, 200, 0, 0)); run(world, car, 120 * 14, 14); const back = !world.traffic.cars.includes(other) || other.state === 'drive' || other.state === 'wreck'; assert.ok(back, other.state);
});
test('a gentle bump is forgiven: the car drives on in its lane', () => {
  const { car, other, ...world } = meet(0, true); Object.assign(car, at(other.x - 4.6, other.z + 0.2, -Math.PI / 2, other.speed * 3.6 + 14));
  run(world, car, 60, 14, () => GO); assert.equal(other.state, 'hit'); Object.assign(car, at(0, 200, 0, 0)); run(world, car, 120 * 9, 14);
  assert.equal(other.state, 'drive'); assert.ok(Math.abs(other.z - 2) < 0.3 && other.speed > 2, `z ${other.z}, ${other.speed} m/s`);
});
test('a fast head-on crash stops the player and wrecks the other car', () => {
  const { car, other, before, ...world } = meet(100, false); run(world, car, 60, 14, () => GO); assert.ok(car.speed < 40, `${car.speed} km/h`); assert.ok(other.vx < before - 3); assert.equal(other.state, 'wreck');
});

test('driving with traffic comes out the same at 30, 60, 144 fps and with uneven frames', () => {
  let k = 0; const plan = (i) => ({ ...GO, steer: Math.sin(i / 90), drift: i % 300 > 220 });
  const go = (frame) => { const world = downtown(5); const car = spawnAt(); world.traffic.reset(car, 40); run(world, car, 1800, 40, plan, undefined, frame); return [car, world.traffic.cars.map((c) => [c.id, c.x, c.z, c.yaw, c.state])]; };
  const base = go(); for (const f of [() => 1 / 30, () => 1 / 60, () => 1 / 144, () => [0.004, 0.031, 0.017, 0.05][k++ % 4]]) assert.deepEqual(go(f), base);
});

test('reckless driving in heavy traffic: nobody ends up inside a building, and no car is flung out of the world', () => {
  const world = downtown(3); const { traffic, solids } = world; const central = traffic.lanes.filter((l) => l.points.every((v) => Math.abs(v) < 480)); let dice = 11; const random = () => { dice = (dice * 16807) % 2147483647; return dice / 2147483647; }; let hits = 0;
  for (let n = 0; n < 36; n++) {
    const l = central[Math.floor(random() * central.length)]; const k = Math.floor((l.points.length - 2) / 4) * 2; const way = Math.atan2(l.points[k] - l.points[k + 2], l.points[k + 1] - l.points[k + 3]);
    const car = at(l.points[k], l.points[k + 1], way + (n % 2) * Math.PI, 60); // every other time against the traffic
    solids.reset(); traffic.reset(car, 60); let keys = GO; const struck = new Set();
    run(world, car, 2400, 60, (i) => { if (i % 60 === 0) keys = Math.abs(car.speed) < 4 ? { throttle: 0, brake: 1, steer: random() * 2 - 1, drift: false } : { throttle: 1, brake: 0, steer: random() < 0.6 ? 0 : random() - 0.5, drift: random() < 0.3 }; return keys; }, () => { assert.ok(Number.isFinite(car.x + car.z)); assert.ok(!solids.indoors(car.x, car.z)); for (const c of traffic.cars) if (c.state !== 'drive') struck.add(c); });
    hits += struck.size; assert.ok(traffic.cars.length <= 60);
    for (const c of traffic.cars) assert.ok(!solids.indoors(c.x, c.z) && Number.isFinite(c.x + c.z + c.yaw), `${c.state} at ${c.x}, ${c.z}`);
  }
  assert.ok(hits > 5, `${hits} cars hit`);
});

test('no roads, no traffic, and 0 on the slider empties the streets', () => {
  const solids = createSolids(); const none = createTraffic({ junctions: [], roads: [] }, solids); none.reset(spawnAt(), 40); run({ solids, traffic: none }, spawnAt(), 60, 40); assert.equal(none.cars.length, 0);
  const world = downtown(); const car = spawnAt(); world.traffic.reset(car, 40); run(world, car, 60, 0); assert.equal(world.traffic.cars.length, 0);
});

test('a one-way street that leads into a junction nobody can leave: no crash, and traffic keeps out of it', () => {
  // Along x through junction 1; there a one-way street goes off to junction 2, where the map has no street that leaves.
  const main = (from, to, line) => ({ name: 'Main', kind: 'primary', from, to, line, lanes: [[1, 2], [-1, 2]] });
  const junctions = { 1: [0, 0, 0, 0], 2: [0, 200, 0, 0] };
  const roads = { 1: main(-1, 1, [-300, 0, -8, 0]), 2: main(1, -1, [8, 0, 300, 0]), 3: { name: 'Dead end', kind: 'primary', from: 1, to: 2, line: [0, 8, 0, 192], lanes: [[1, 1.75]] } };
  const solids = createSolids(); const traffic = createTraffic({ junctions, roads }, solids); const dead = traffic.lanes.find((l) => l.name === 'Dead end');
  assert.equal(dead.turns.length, 0); let through = 0;
  run({ solids, traffic }, at(-40, -60, 0, 0), 120 * 90, 30, () => IDLE, () => { assert.equal(dead.cars.length, 0); for (const c of traffic.cars) if (c.path.turn) through++; });
  assert.ok(through > 100, 'cars still cross the junction');
});

test('a cruising speed change reaches drivers already on the road', () => {
  const params = defaults();
  const city = street(params);
  const car = at(0, 60, 0, 0);
  city.traffic.reset(car, 8);
  const moving = city.traffic.cars.filter(c => c.speed > 9);
  assert.ok(moving.length);
  const speeds = moving.map(c => c.speed);
  params.trafficSpeed = 0.5;
  run(city, car, 30, 8);
  assert.ok(moving.some((c, i) => c.speed < speeds[i]));
});

test('fleet choices apply on the next spawn without changing the shared vehicle definitions', () => {
  const params = defaults();
  const { traffic } = street(params);
  function fleet(rate) {
    params.busRate = params.taxiRate = params.garbageRate = params.winterRate = rate;
    const names = new Set();
    for (let i = 0; i < 20; i++) {
      traffic.reset(at(0, 50, 0, 0), 20);
      for (const c of traffic.cars) names.add(KINDS[c.kind].name);
    }
    return names;
  }
  const off = fleet(0), on = fleet(1);
  for (const name of ['bus', 'taxi', 'garbage', 'plow']) {
    assert.ok(!off.has(name), name);
    assert.ok(on.has(name), name);
  }
});
