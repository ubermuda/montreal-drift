import test from 'node:test';
import assert from 'node:assert/strict';
import { createCar, step, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults, clean, PARAMS } from '../src/params.js';

const p = defaults();
const deg = (r) => (r * 180) / Math.PI;
const keys = (k) => ({
  throttle: k.includes('w') ? 1 : 0, brake: k.includes('s') ? 1 : 0,
  steer: (k.includes('a') ? 1 : 0) - (k.includes('d') ? 1 : 0), drift: k.includes('_'),
});

/** Drives a script of [seconds, keys] and records the state at every step. */
function drive(script, frame = () => STEP) {
  const plan = script.flatMap(([t, k]) => Array(Math.round(t / STEP)).fill(keys(k)));
  const car = createCar(); const log = []; const loop = createLoop(STEP);
  while (log.length < plan.length) {
    loop.advance(frame(), () => { if (log.length < plan.length) { step(car, plan[log.length], p); log.push({ ...car }); } });
  }
  return log;
}
const at = (log, t) => log[Math.round(t / STEP) - 1];
const near = (got, want, tol, what) => assert.ok(Math.abs(got - want) <= tol, `${what}: got ${got.toFixed(1)}, Toronto Drift ${want}`);

test('the same inputs drive the same line at 30, 60, 120 fps and with uneven frames', () => {
  const script = [[2, 'w'], [1, 'wa'], [1.5, 'wd_'], [1, 'w'], [1, 's']];
  const base = drive(script);
  let n = 0;
  for (const f of [() => 1 / 30, () => 1 / 60, () => 1 / 144, () => [0.004, 0.031, 0.017, 0.05][n++ % 4]]) {
    assert.deepEqual(drive(script, f), base);
  }
});

// Speeds and turn rates below were read off Toronto Drift's screen on 2026-12-27.
test('straight-line speed matches', () => {
  const go = drive([[9, 'w']]);
  for (const [t, v] of [[0.5, 26], [1, 52], [2, 73], [3, 89], [4, 102], [6, 126], [8, 146]]) near(at(go, t).speed, v, 5, `speed at ${t} s`);
  const stop = drive([[3.9, 'w'], [2, 's']]);
  const v0 = at(stop, 3.9).speed;
  near(v0 - at(stop, 4.4).speed, 75, 8, 'speed lost in 0.5 s of braking');
  near(at(stop, 5.9).speed, -58, 2, 'reverse speed');
});

test('grip turns match', () => {
  const fast = drive([[4, 'w'], [1.2, 'wa']]);
  near(deg(at(fast, 5).heading), 77, 9, 'degrees turned in 1 s at 105-115 km/h');
  const slow = drive([[1.2, 'w'], [1.1, 'wa']]);
  near(deg(at(slow, 2.2).heading), 86, 9, 'degrees turned in 1 s at 62-76 km/h');
});

test('a full-throttle drift matches', () => {
  const d = drive([[4, 'w'], [4, 'wd_']]);
  near(Math.abs(deg(at(d, 4.5).heading)), 38, 9, 'degrees after 0.5 s');
  near(Math.abs(deg(at(d, 5.1).heading)), 119, 15, 'degrees after 1.1 s');
  near(at(d, 4.5).speed, 97, 6, 'speed after 0.5 s');
  near(at(d, 8).speed, 34, 3, 'settled speed');
  near(Math.abs(deg(at(d, 8).yawRate)), 157, 8, 'settled turn rate');
});

test('letting go of a drift swings on round, then goes straight', () => {
  const d = drive([[4, 'w'], [3, 'wa_'], [1, 'w']]);
  near(deg(at(d, 8).heading - at(d, 7).heading), 42, 12, 'degrees after release');
  assert.ok(Math.abs(at(d, 8).slide) < 0.01);
  assert.ok(Math.abs(at(d, 8).yawRate) < 0.05);
});

test('straightening the wheel mid-drift with Space held brakes to a stop', () => {
  for (const after of ['w_', '_']) {
    const d = drive([[4, 'w'], [0.6, 'wa_'], [1, after]]);
    near(deg(at(d, 5.6).heading - at(d, 4.6).heading), 37, 8, 'degrees after the wheel is straight');
    near(at(d, 5.0).speed, 47, 9, 'speed after 0.4 s');
    near(at(d, 5.5).speed, 0, 2, 'speed after 0.9 s');
  }
});

test('switching sides mid-drift matches', () => {
  const d = drive([[4, 'w'], [0.6, 'wa_'], [1, 'wd_']]);
  near(at(d, 5).speed, 88, 4, 'speed 0.4 s after switching');
  near(deg(at(d, 5.6).heading - at(d, 4.6).heading), -88, 12, 'degrees 1 s after switching');
});

test('saved values are clamped and unknown ones dropped', () => {
  const c = clean({ grip: 999, slideAngle: 'x', nope: 1 });
  assert.equal(c.grip, 30); assert.equal(c.slideAngle, 50); assert.equal(c.nope, undefined);
});

test('every tuning default is reachable with its slider and safe to reload', () => {
  assert.deepEqual(clean(defaults()), defaults());
  for (const [key, [, , value, min, max, step]] of Object.entries(PARAMS)) {
    assert.ok(min < max && step > 0, key);
    for (const n of [value, max]) {
      const steps = (n - min) / step;
      assert.ok(Math.abs(Math.round(steps) - steps) < 1e-8, key);
    }
  }
});
