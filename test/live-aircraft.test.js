import test from 'node:test';
import assert from 'node:assert/strict';
import { setImmediate } from 'node:timers/promises';
import * as THREE from 'three';
import { aircraftSnapshot, createLiveAircraft } from '../src/city/live-aircraft.js';

const updatedAt = 1800000000000;
const row = { id: 'flight-1', lat: 45.50125, lon: -73.57125, altitude: 607, heading: 90, speed: 80 };
const car = { x: 0, z: 0 };
const feed = { endpoint: '/api/aircraft', source: 'Test provider' };

test('local track uses map datum and true heading, retaining only anonymous motion data', () => {
  const data = aircraftSnapshot({ updatedAt, aircraft: [{ ...row, extra: 'ignored' }] }, updatedAt);
  const t = data.tracks.get(row.id);
  assert.deepEqual([t.x, t.y, t.z, t.vx], [0, 600, 0, 80]);
  assert.ok(Math.abs(t.vz) < 1e-6);
  assert.equal(t.extra, undefined);
});

test('invalid, future, stale, duplicate or oversized snapshots cannot replace simulation', () => {
  for (const aircraft of [null, [null], [row, row], [{ ...row, lon: 0 }], [{ ...row, heading: NaN }],
    [{ ...row, altitude: 0 }], Array.from({ length: 25 }, (_, i) => ({ ...row, id: String(i) }))]) {
    assert.equal(aircraftSnapshot({ updatedAt, aircraft }, updatedAt), null);
  }
  for (const age of [-1, 45001]) assert.equal(aircraftSnapshot({ updatedAt, aircraft: [] }, updatedAt + age), null);
});

test('default off, one animated mesh when enabled, no unconfigured or cross-origin requests', () => {
  for (const options of [{}, { ...feed, endpoint: '//example.org' }, { endpoint: feed.endpoint }]) {
    const scene = new THREE.Scene(), reports = [];
    let calls = 0;
    const layer = createLiveAircraft({ scene, ...options, report: r => reports.push(r), request: () => calls++ });
    layer.update(car, 1);
    assert.equal(scene.children.length, 0);
    layer.setEnabled(true);
    layer.update(car, 1);
    const [mesh] = scene.children;
    assert.equal(scene.children.length, 1);
    assert.ok(mesh.isInstancedMesh && mesh.count > 0 && mesh.geometry.attributes.position.count < 1200);
    const before = mesh.instanceMatrix.array.slice();
    layer.update(car, 1);
    assert.notDeepEqual(mesh.instanceMatrix.array, before);
    assert.ok(mesh.instanceMatrix.array.every(Number.isFinite));
    layer.dispose();
    assert.equal(scene.children.length, 0);
    assert.deepEqual(reports.map(r => r.state), ['simulated', 'off']);
    assert.equal(calls, 0);
  }
});

test('feed advances with real time, expires after failure and honors fresh empty snapshots', async () => {
  const scene = new THREE.Scene(), reports = [];
  let clock = updatedAt, calls = 0;
  const layer = createLiveAircraft({ scene, ...feed, now: () => clock, report: r => reports.push(r),
    request: async (url, options) => {
      calls++;
      assert.equal(url, feed.endpoint);
      assert.equal(options.credentials, 'omit');
      if (calls === 2) throw new Error('offline');
      return { ok: true, json: async () => ({ updatedAt: clock, aircraft: calls === 1 ? [row] : [] }) };
    } });
  layer.setEnabled(true);
  const tick = () => layer.update(car, .01);
  tick();
  await setImmediate();
  clock += 1000;
  tick();
  const [mesh] = scene.children;
  assert.equal(mesh.count, 1);
  assert.equal(mesh.instanceMatrix.array[12], 80);
  assert.equal(reports.at(-1).updatedAt, updatedAt);
  assert.match(reports.at(-1).message, /Test provider/);
  clock += 20000;
  tick();
  await setImmediate();
  tick();
  assert.equal(reports.at(-1).state, 'live');
  clock += 25000;
  tick();
  assert.equal(reports.at(-1).state, 'simulated');
  await setImmediate();
  tick();
  assert.equal(reports.at(-1).state, 'live');
  assert.equal(mesh.count, 0);
  assert.equal(calls, 3);
  layer.dispose();
});

test('switching off aborts an in-flight request', () => {
  let signal;
  const layer = createLiveAircraft({ scene: new THREE.Scene(), ...feed, request: (_, opts) => {
    signal = opts.signal;
    return new Promise((_, reject) => signal.addEventListener('abort', reject));
  } });
  layer.setEnabled(true);
  layer.update(car, 1);
  layer.setEnabled(false);
  assert.equal(signal.aborted, true);
  layer.dispose();
});
