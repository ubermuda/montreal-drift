import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createLiveBuses, readBuses } from '../src/city/live-buses.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { createSolids } from '../src/city/solid.js';
import { drawTraffic } from '../src/city/npc.js';
import { createCar, STEP } from '../src/physics.js';

const timestamp = 1800000000;
const row = { id: 'stm:1', route: '80', destination: 'Parc', x: 50, z: -1, bearing: 90, timestamp, speed: 0 };
const feed = { timestamp, buses: [row] };
const car = { ...createCar(), x: 0, z: 0 };
function street() {
  return createTraffic({ junctions: [], roads: [{ kind: 'primary', from: -1, to: -1, line: [-300, 0, 300, 0],
    lanes: [[1, 2], [-1, 2]] }] }, createSolids(), { scale: 2, params: { busRate: 1000 } });
}
const fixture = (traffic, options = {}) => createLiveBuses({ traffic, url: '/snapshot', now: () => timestamp * 1000,
  fetcher: async () => ({ ok: true, json: async () => feed }), ...options });

test('freshest unique vehicle only, invalid coordinates, headings and timestamps rejected', () => {
  const buses = [null, { ...row, timestamp: timestamp - 1 }, row, { ...row, id: 'b', x: NaN },
    { ...row, id: 'c', bearing: -20 }, { ...row, id: 'd', timestamp: timestamp - 91 }];
  assert.deepEqual(readBuses({ timestamp, buses }, timestamp), [row]);
  assert.throws(() => readBuses(feed, timestamp + 90), /stale/);
  assert.throws(() => readBuses(feed, timestamp - 20), /stale/);
  assert.throws(() => readBuses({}, timestamp), /invalid/);
});

test('opt-in matches heading and scale, keeps one stopped bus, cleans up signs and restores simulation', async t => {
  const traffic = street();
  const reports = [];
  const live = fixture(traffic, { report: r => reports.push(r) });
  t.after(() => live.dispose());
  const buses = () => traffic.cars.filter(c => KINDS[c.kind].name === 'bus');
  traffic.reset(car, 12);
  assert.ok(buses().length > 1);
  await live.setEnabled(true);
  live.update(car, STEP);
  traffic.reset(car, 12);
  for (let i = 0; i < 120; i++) traffic.step(car, STEP, 12);
  assert.equal(buses().length, 1);
  const [bus] = buses();
  assert.equal(bus.x, 100);
  assert.equal(bus.z, 4);
  assert.equal(bus.stm.destination, 'Parc');
  assert.equal(reports.at(-1).updatedAt, timestamp * 1000);
  const scene = new Scene();
  const draw = drawTraffic(scene, traffic, { signals: [], bridge: { height: () => () => 0 } });
  const initial = scene.children.length;
  draw(1, 0, 0, 0);
  assert.equal(scene.children.length, initial + 1);
  live.setEnabled(false);
  draw(1, 1, 0, 0);
  assert.equal(scene.children.length, initial);
  assert.equal(buses().length, 0);
  traffic.reset(car, 12);
  assert.ok(buses().length > 1);
});

test('no requests by default, after disable late replies cannot reactivate the fleet', async () => {
  let reply;
  const live = fixture(street(), { fetcher: () => new Promise(resolve => { reply = resolve; }) });
  assert.equal(reply, undefined);
  const pending = live.setEnabled(true);
  live.setEnabled(false);
  reply({ ok: true, json: async () => feed });
  await pending;
  assert.equal(live.status().mode, 'off');
});

test('missing configuration, offline and stale feeds explicitly report simulation', async t => {
  for (const options of [{ url: '' }, { fetcher: async () => { throw Error(); } }, { now: () => (timestamp + 100) * 1000 }]) {
    const live = fixture(street(), options);
    t.after(() => live.dispose());
    await live.setEnabled(true);
    assert.equal(live.status().mode, 'simulated');
    assert.ok(live.status().reason);
  }
});

test('a local hit deflects a live bus and fresh fixes let the same body steer back smoothly', () => {
  const solids = createSolids();
  const traffic = createTraffic({ junctions: [], roads: [{ kind: 'primary', from: -1, to: -1,
    line: [-300, 0, 300, 0], lanes: [[1, 2]] }] }, solids);
  const fix = (x, time) => traffic.setLiveBuses([{ lane: traffic.lanes[0], s: x + 300, x, z: 2,
    row: { ...row, x, z: 2, speed: 5, timestamp: time } }]);
  fix(50, timestamp);
  traffic.reset(car, 1);
  const bus = traffic.cars[0];
  const player = { ...createCar(), x: 50, z: -0.98, heading: Math.PI, travel: Math.PI, speed: 36 };
  solids.move(player, { ...player, z: -1.1 }, STEP);
  assert.equal(solids.takeHit()?.kind, 'car');
  player.z = -30;
  player.speed = 0;
  let offset = 0;
  for (let i = 0; i < 1200; i++) {
    const { x, z } = bus;
    traffic.step(player, STEP, 1);
    solids.move(player, { ...player }, STEP);
    if (i === 1) {
      assert.equal(bus.state, 'hit');
      fix(90, timestamp + 1);
    }
    if (i === 800) fix(135, timestamp + 7);
    offset = Math.max(offset, Math.abs(bus.z - 2));
    assert.equal(traffic.cars[0], bus);
    assert.ok(Math.hypot(bus.x - x, bus.z - z) < 0.2);
  }
  assert.ok(offset > 0.05, String(offset));
  assert.equal(bus.state, 'drive');
  assert.ok(bus.x > 65 && Math.abs(bus.z - 2) < 0.05);
});

test('a fix around the corner selects a legal turn without moving the body', () => {
  const road = (line, from, to, kind) => ({ line, from, to, kind, lanes: [[1, 0]] });
  const traffic = createTraffic({ junctions: { 1: [0, 0, 0, 0] }, roads: [
    road([-300, 0, -8, 0], -1, 1, 'primary'), road([8, 0, 300, 0], 1, -1, 'primary'),
    road([0, 8, 0, 300], 1, -1, 'residential'),
  ] }, createSolids());
  traffic.setLiveBuses([{ lane: traffic.lanes[0], s: 260, x: -40, z: 0, row }]);
  traffic.reset(car, 1);
  const [bus] = traffic.cars;
  assert.equal(bus.route[1], traffic.lanes[1]);
  traffic.setLiveBuses([{ lane: traffic.lanes[2], s: 24, x: 0, z: 32, row: { ...row, timestamp: timestamp + 1 } }]);
  assert.equal(bus.route[1], traffic.lanes[2]);
  assert.equal(bus.x, -40);
});
