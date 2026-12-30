import test from 'node:test';
import assert from 'node:assert/strict';
import { createLiveTraffic, roadConditions } from '../src/city/live-traffic.js';
import { createTraffic } from '../src/city/traffic.js';
import { createSolids } from '../src/city/solid.js';
import { createCar, STEP } from '../src/physics.js';

const start = 1800000000000;
const warning = { id: 'mtmd:warning:123', kind: 'warning', line: [-300, 0, 300, 0], until: null };
const snapshot = { version: 1, updatedAt: start, events: [warning] };
const response = { ok: true, json: async () => snapshot };

test('estimated effect follows the entire line, fades, expires and never stacks', () => {
  const works = { id: 'mtmd:works:123', kind: 'works', line: [0, 0, 0, 200], until: start + 10 };
  const factor = roadConditions({ ...snapshot, events: [works, warning] }, start);
  assert.equal(factor(0, 0, start), 0.5);
  assert.equal(factor(-180, -50, start), 0.75);
  assert.equal(factor(0, 120, start), 0.7);
  assert.equal(factor(0, 120, start + 10), 1);
  assert.equal(factor(500, 0, start), 1);
});

test('opt-in, refresh failure, stale eviction and recovery', async () => {
  let time = start, calls = 0, factor, status;
  const live = createLiveTraffic({
    traffic: { setRoadConditions(f) { factor = f; } }, now: () => time, report: s => status = s,
    fetcher: async () => {
      if (++calls === 1) return response;
      if (calls === 4) return { ok: true, json: () => ({ ...snapshot, updatedAt: time }) };
      throw Error('offline');
    },
  });
  live.update();
  assert.equal(calls, 0);
  await live.setEnabled(true);
  await live.update();
  assert.equal(calls, 1);
  assert.equal(status.state, 'estimated');
  assert.match(status.message, /1 warning, 0 work zones/);
  time += 300000;
  await live.update();
  assert.equal(factor(0, 0), 0.5);
  time += 600000;
  await live.update();
  assert.equal(status.state, 'offline');
  assert.equal(factor, null);
  time += 300000;
  await live.update();
  assert.equal(status.updatedAt, time);
  live.setEnabled(false);
  assert.equal(factor, null);
});

test('a late response cannot turn road reports back on', async () => {
  const { promise, resolve } = Promise.withResolvers();
  let factor;
  const live = createLiveTraffic({ traffic: { setRoadConditions(f) { factor = f; } }, now: () => start, fetcher: () => promise });
  const pending = live.setEnabled(true);
  live.setEnabled(false);
  resolve(response);
  await pending;
  assert.equal(factor, null);
});

test('rejects stale, future and malformed data', () => {
  for (const changes of [{ updatedAt: start - 900000 }, { updatedAt: start + 60000 },
    { events: [{ ...warning, line: [0, 0, NaN, 1] }] }, { version: 2 }]) {
    assert.throws(() => roadConditions({ ...snapshot, ...changes }, start));
  }
});

test('nearby simulated cars slow down on a scaled street, remote reports have no effect', () => {
  function speed(z) {
    const traffic = createTraffic({ junctions: [], roads: [{ name: 'Test', kind: 'secondary', from: -1, to: -1,
      line: [-300, 200, 300, 200], lanes: [[1, 2]] }] }, createSolids(), { scale: 2 });
    if (z !== undefined) {
      const factor = roadConditions({ ...snapshot, events: [{ ...warning, line: [-300, z, 300, z] }] }, start);
      traffic.setRoadConditions((x, z) => factor(x, z, start));
    }
    const car = { ...createCar(), x: 0, z: 360 };
    for (let i = 0; i < 300; i++) traffic.step(car, STEP, 5);
    return traffic.cars.reduce((sum, c) => sum + c.speed, 0);
  }
  assert.equal(speed(400), speed());
  assert.ok(speed(200) < speed());
});
