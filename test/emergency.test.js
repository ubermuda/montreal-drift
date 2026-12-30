import test from 'node:test';
import assert from 'node:assert/strict';
import { InstancedMesh, Matrix4 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { EMERGENCY, createDispatch, yieldSpeed } from '../src/city/emergency.js';
import { createBeacons, fleetModels } from '../src/city/emergency-models.js';
import { sirenTone } from '../src/city/sirens.js';

test('three fixed liveries fit their collision bodies and reach the pavement', () => {
  for (const kind of EMERGENCY) {
    const geometry = mergeGeometries(fleetModels[kind.name].make());
    geometry.computeBoundingBox();
    const { min, max } = geometry.boundingBox;
    assert.ok(Math.abs(min.y) < 0.001 && max.y >= kind.bar[1]);
    assert.ok(Math.abs(min.x + kind.hl) < 0.001 && Math.abs(max.x - kind.hl) < 0.001);
    assert.ok(Math.abs(min.z + kind.hw) < 0.001 && Math.abs(max.z - kind.hw) < 0.001);
    for (const a of Object.values(geometry.attributes)) assert.ok(a.array.every(Number.isFinite));
    assert.ok(geometry.attributes.position.count / 3 < 2000);
  }
});

test('calls are occasional, deterministic, one at a time and end on a hit, reset, removal or disable', () => {
  const dispatch = createDispatch(4);
  const cars = EMERGENCY.map((_, kind) => ({ kind, speed: 10, state: 'drive' }));
  const step = (time, rate) => dispatch.step(cars, EMERGENCY, time, rate);
  assert.equal(step(100, 0), null);
  assert.equal(step(6, 1), null);
  let unit = step(3, 2);
  assert.equal(cars.filter(c => c.responding).length, 1);
  assert.equal(step(9), unit);
  assert.equal(step(8), null);
  assert.equal(unit.responding, false);
  assert.equal(step(30), null);
  unit = step(25);
  unit.state = 'hit';
  assert.equal(step(0.1), null);
  assert.equal(unit.responding, false);
  unit = step(60);
  dispatch.reset();
  assert.equal(unit.responding, false);
  unit = step(30);
  cars.splice(cars.indexOf(unit), 1);
  assert.equal(step(0.1), null);
  assert.equal(unit.responding, false);
  unit = step(60);
  assert.equal(step(0.1, 0), null);
  assert.equal(unit.responding, false);
});

test('traffic yields only on nearby related approaches and clears an occupied crossing', () => {
  const junction = {};
  const car = { path: { road: 4, junction }, x: 0, z: 0, yaw: 0, holds: [] };
  const unit = { path: { road: 4 }, x: 3, z: -10, route: [] };
  assert.equal(yieldSpeed(car, unit), 4);
  assert.equal(yieldSpeed(car, unit, { separated: () => true }), Infinity);
  assert.equal(yieldSpeed(car, { ...unit, z: 55 }), Infinity);
  assert.equal(yieldSpeed(car, { ...unit, path: car.path }), Infinity);
  assert.equal(yieldSpeed(car, { ...unit, route: [car.path] }), Infinity);
  unit.path = { road: 9, junction };
  assert.equal(yieldSpeed(car, unit), Infinity);
  unit.ready = true;
  assert.equal(yieldSpeed(car, unit), 0);
  assert.equal(yieldSpeed({ ...car, granted: true }, unit), Infinity);
  assert.equal(yieldSpeed({ ...car, holds: [{}] }, unit), Infinity);
  assert.equal(yieldSpeed(car, null), Infinity);
});

test('siren sweeps are distinct, bounded, muted at zero and fade with distance', () => {
  const peaks = new Set();
  for (const { name } of EMERGENCY) {
    const tone = (d, v) => sirenTone(name, 0.25, d, v);
    peaks.add(tone(0, 100).hz);
    assert.notEqual(tone(0, 100).hz, sirenTone(name, 0, 0, 100).hz);
    assert.ok(tone(0, 150).gain <= 0.045);
    assert.ok(tone(0, 50).gain > tone(50, 50).gain);
    assert.equal(tone(0, 0).gain, 0);
    assert.equal(tone(145, 100).gain, 0);
  }
  assert.equal(peaks.size, 3);
});

test('moving lights stay on the vehicle and the steady mode stops oscillation', () => {
  const lamps = new InstancedMesh(undefined, undefined, 4);
  const halos = new InstancedMesh(undefined, undefined, 4);
  const draw = createBeacons(lamps, halos);
  const matrix = new Matrix4().makeRotationZ(0.15).setPosition(42, 2, -7);
  for (const kind of EMERGENCY) {
    function show(time, flash) {
      lamps.count = halos.count = 0;
      draw(matrix, kind, time, flash);
      assert.equal(lamps.count, kind.rear ? 4 : 2);
      assert.equal(halos.count, lamps.count);
      assert.ok(lamps.instanceMatrix.array.every(Number.isFinite));
      assert.ok(Math.abs(lamps.instanceMatrix.array[12] - 42) < kind.hl);
      return [...lamps.instanceColor.array];
    }
    assert.deepEqual(show(0, false), show(0.2, false));
    assert.notDeepEqual(show(0, true), show(0.2, true));
  }
});
