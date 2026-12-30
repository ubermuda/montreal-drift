// The map around the car comes and goes. What matters: nothing is missing near the car, nothing is left behind.
import test from 'node:test';
import assert from 'node:assert/strict';
import { map, tiles, squares, roads } from './help/city.js';
import { buildRadius, createStream, streamRoads } from '../src/city/stream.js';
import { createSolids } from '../src/city/solid.js';
import { createTraffic } from '../src/city/traffic.js';
import { createCar, STEP } from '../src/physics.js';

const SIZE = 250; const soon = () => new Promise((done) => { setImmediate(done); });
/** A square map, n tiles to each side of the origin. load may fail or find nothing. */
function world(n, { load = async () => 'data', ...rest } = {}) {
  const cells = new Map(); for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) cells.set(`${i}_${j}`, { x: (i + 0.5) * SIZE, z: -(j + 0.5) * SIZE, key: `${i}_${j}` });
  const log = { built: [], dropped: [], most: 0, now: 0 };
  const stream = createStream({
    cells, size: SIZE, fetch: 2000, near: 1000, far: 1400, build: (c) => { log.built.push(c.key); return c.key; }, drop: (k) => log.dropped.push(k),
    load: async (c, signal) => { log.most = Math.max(log.most, ++log.now); try { return await load(c, signal); } finally { log.now--; } }, ...rest,
  });
  return { cells, stream, log };
}
const settle = async (stream, x, z, frames = 900) => { for (let i = 0; i < frames; i++) { stream.update(x, z); await soon(); } };

test('everything near the car is built, one square a frame, and never more than six downloads at once', async () => {
  const { stream, log } = world(20); let before = 0;
  for (let i = 0; i < 600; i++) { stream.update(0, 0); assert.ok(log.built.length - before <= 1); before = log.built.length; await soon(); }
  assert.ok(stream.ready(0, 0, 700)); assert.equal(stream.built.size, stream.wanted()); assert.ok(log.most <= 6, `${log.most} at once`);
});

test('at 260 km/h along the whole island nothing is missing within the fog, and memory stays level', async () => {
  const { stream } = world(70); await settle(stream, -15000, 0, 400); let most = 0;
  for (let x = -15000; x < 15000; x += 72 / 60) { stream.update(x, 0); await soon(); assert.ok(stream.ready(x, 0, 500), `at ${x}`); most = Math.max(most, stream.built.size); }
  assert.ok(most < 130, `${most} squares in memory`);
});

test('seeing farther builds more squares, and seeing less again drops them', async () => {
  const { stream } = world(20); await settle(stream, 0, 0, 400); const few = stream.built.size;
  stream.resize({ fetch: 2900, near: 2300, far: 2700 }); await settle(stream, 0, 0, 900); assert.ok(stream.built.size > few * 4); assert.equal(stream.built.size, stream.wanted());
  stream.resize({ fetch: 2000, near: 1000, far: 1400 }); await settle(stream, 0, 0, 900); assert.ok(stream.built.size < few * 2.2 && stream.ready(0, 0, 700));
});

test('jumping far away drops the old place and builds the new one', async () => {
  const { stream, log } = world(70); await settle(stream, -15000, 0, 400); assert.ok(!stream.ready(15000, 0, 250));
  await settle(stream, 15000, 0, 600); assert.ok(stream.ready(15000, 0, 700)); assert.equal(stream.built.size, stream.wanted());
  assert.equal(new Set(log.dropped).size, log.dropped.length); assert.equal(log.built.length - log.dropped.length, stream.built.size);
});

test('a failed download is tried again, and a square that is not there ends the map', async () => {
  const failed = new Set(); const { stream, cells } = world(4, { load: async (c) => { if (c.key === '1_1') return null; if (!failed.has(c.key)) { failed.add(c.key); throw new Error('offline'); } return 'data'; } });
  await settle(stream, 0, 0, 1500); assert.ok(!cells.has('1_1')); assert.equal(stream.built.size, stream.wanted()); assert.ok(stream.ready(0, 0, 600));
});

test('a tile that is dropped leaves nothing behind, even with its car shoved into the next one', () => {
  const solids = createSolids(); const some = tiles.filter(([, x, z]) => Math.hypot(x, z) < 500); const made = some.map((t) => solids.addTile(...t));
  const car = made.find((m) => m.parked.length).parked[0]; car.x += 400; solids.join(car); solids.shoved.add(car);
  for (const m of made) solids.removeTile(m);
  assert.deepEqual([solids.cars.length, solids.cones.length, solids.shoved.size, solids.hurt.size, solids.moving(car)], [0, 0, 0, 0, false]); assert.equal(solids.street(map.spawn.x, map.spawn.z), null);
  for (const [, x, z] of some) assert.ok(!solids.indoors(x, z));
});

test('streets that come in squares make the same network as all of them at once', () => {
  const count = (t) => [t.lanes.length, t.junctions.length, t.lanes.reduce((n, l) => n + l.turns.length, 0)]; const near = squares.filter(({ name }) => name.split('_').every((v) => +v >= -2 && +v < 2));
  const t = createTraffic(null, createSolids()); for (const { name, part } of near) t.add(name, part); const first = count(t); assert.ok(first[2] > 500);
  for (const { name } of near.slice(0, 5)) t.drop(name); assert.ok(count(t)[0] < first[0]); for (const { name, part } of near.slice(0, 5)) t.add(name, part); assert.deepEqual(count(t), first);
  for (const { name } of near) t.drop(name); assert.deepEqual(count(t), [0, 0, 0]);
  assert.ok(createTraffic(roads(), createSolids()).lanes.length > first[0]);
});

test('dropping streets takes their cars along, and the others drive on', () => {
  const solids = createSolids(); const t = createTraffic(null, solids); const near = squares.filter(({ name }) => ['0_0', '-1_0', '0_-1', '-1_-1'].includes(name)); for (const { name, part } of near) t.add(name, part);
  const car = { ...createCar(), x: map.spawn.x, z: map.spawn.z }; t.reset(car, 60); const go = (n) => { for (let i = 0; i < n; i++) t.step(car, STEP, 60); }; go(600); assert.ok(t.cars.length > 20);
  t.drop('0_0'); const lanes = new Set(t.lanes.flatMap((l) => [l, ...l.turns])); for (const c of t.cars) assert.ok(lanes.has(c.path) && c.route.every((p) => lanes.has(p))); go(1200); assert.ok(t.cars.length > 0);
});

test('traffic returns at spawn after temporary road errors without reloading', async (t) => {
  const near = squares.filter(({ name }) => ['0_0', '-1_0', '0_-1', '-1_-1'].includes(name));
  const attempts = new Map();
  t.mock.method(globalThis, 'fetch', async (url) => {
    const name = url.slice('/city/roads/'.length, -5);
    const n = (attempts.get(name) ?? 0) + 1; attempts.set(name, n);
    if (n === 1) return new Response(null, { status: 503 });
    if (n === 2) return new Response('offline', { headers: { 'content-type': 'text/html' } });
    if (n === 3) return Response.json(null);
    return Response.json(near.find((s) => s.name === name).part);
  });
  const traffic = createTraffic(null, createSolids());
  const stream = streamRoads(traffic, '/city/', near.map((s) => s.name));
  const { x, z } = map.spawn;
  await settle(stream, x, z, 420);
  assert.equal(stream.ready(x, z, 400), false);
  assert.equal(traffic.lanes.length, 0);
  await settle(stream, x, z, 10);
  assert.ok(stream.ready(x, z, 400));
  assert.deepEqual([...attempts.values()], [4, 4, 4, 4]);
  traffic.reset({ ...createCar(), x, z }, 60);
  assert.ok(traffic.cars.length > 0);
});

test('offline road retries back off to one attempt every 600 frames and stop out of range', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => { throw new Error('offline'); });
  const stream = streamRoads({}, '/', ['0_0']);
  for (const [i, frames] of [60, 120, 240, 480, 600, 600].entries()) {
    await settle(stream, 500, -500, frames);
    assert.equal(request.mock.callCount(), i + 1);
    assert.equal(stream.ready(500, -500, 400), false);
  }
  await settle(stream, 8000, 0, 1200);
  assert.equal(request.mock.callCount(), 6);
});

test('a late road response after leaving and returning cannot replace the new request', async (t) => {
  const old = Promise.withResolvers(); const current = Promise.withResolvers();
  const request = t.mock.method(globalThis, 'fetch', () => current.promise);
  request.mock.mockImplementationOnce(() => old.promise);
  const added = [];
  const stream = streamRoads({ add: (_, part) => added.push(part) }, '/', ['0_0']);
  stream.update(500, -500); stream.update(8000, 0); stream.update(500, -500);
  assert.ok(request.mock.calls[0].arguments[1].signal.aborted);
  old.resolve(Response.json({ roads: {}, junctions: {}, stale: true }));
  await settle(stream, 500, -500, 70);
  assert.deepEqual(added, []);
  const part = { roads: {}, junctions: {} };
  current.resolve(Response.json(part));
  await settle(stream, 500, -500, 10);
  assert.deepEqual(added, [part]);
  assert.equal(request.mock.callCount(), 2);
});

test('missing road files do not block readiness or retry', async (t) => {
  const request = t.mock.method(globalThis, 'fetch', async () => new Response(null, { status: 404 }));
  const stream = streamRoads({}, '/', ['0_0']);
  await settle(stream, 500, -500);
  assert.ok(stream.ready(500, -500, 400));
  assert.equal(request.mock.callCount(), 1);
});

test('stretched city and traffic squares can all become ready near a diagonal tile corner', async () => {
  for (const [size,radius] of [[750,750],[3000,400]]) {
    const near = buildRadius(size,radius);
    const cells = new Map([['0_0',{ x:size/2, z:-size/2 }]]);
    const stream = createStream({ size, cells, near, fetch:near+500, far:near+800,
      load:async () => true, build:() => true, drop:() => {} });
    const x = -radius + 1, z = radius - 1;
    assert.ok(!stream.ready(x,z,radius));
    await settle(stream,x,z,5);
    assert.ok(stream.ready(x,z,radius));
  }
});
