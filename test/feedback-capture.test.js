import test from 'node:test';
import assert from 'node:assert/strict';
import { createTrace, gameScreenshot } from '../src/city/feedback-capture.js';

const car = { x: 123.456, z: -234.56, heading: 2 * Math.PI + .25, speed: -30,
  elevation: 28, airborne: true, private: 'not public' };
const input = { throttle: .09, brake: .8, steer: -.411, drift: true, horn: true, nitro: true, code: 'KeyH' };

test('capture keeps only 15 seconds of normalized game state, actions and fixed event codes', () => {
  let time = 0;
  const trace = createTrace(() => time);
  trace.event('restart');
  for (; time < 20000; time += 10) trace.sample(car, input, 2, true);
  trace.event('error');
  trace.event('private error details');
  const snapshot = trace.snapshot();
  assert.equal(snapshot.samples.length, 150);
  assert.deepEqual(snapshot.samples[0], [15000, 61.73, -117.28, .25, -30, 14, -.41, .09, .8, 31]);
  assert.equal(snapshot.samples.at(-1)[0], 100);
  assert.deepEqual(snapshot.events, [[0, 'error']]);
  assert.doesNotMatch(JSON.stringify(snapshot), /private|KeyH/);
  time += 20000;
  assert.deepEqual(trace.snapshot(), { samples: [], events: [] });
  assert.equal(snapshot.samples.length, 150);
});

test('even a full buffer with long coordinates and event bursts fits in 16 KiB', () => {
  let time = 0;
  const trace = createTrace(() => time);
  for (let i = 0; i < 180; i++) {
    time += 100;
    trace.sample({ ...car, x: -99999.99, z: -99999.99, speed: -1999.99, heading: -3.141, elevation: -999.99 }, input, 1, true);
    trace.event('contextlost');
  }
  const snapshot = trace.snapshot();
  assert.equal(snapshot.samples.length, 150);
  assert.equal(snapshot.events.length, 32);
  assert.ok(Buffer.byteLength(JSON.stringify(snapshot)) < 16384);
});

test('render and copy only the game canvas on demand, reduce oversized JPEGs and fail safely', t => {
  const source = { width: 1200, height: 2400 };
  let renders = 0, copies = 0;
  const render = () => renders++;
  const target = {
    getContext: () => ({ drawImage(canvas, x, y, w, h) {
      assert.equal(canvas, source);
      assert.equal(renders, 1);
      assert.ok(w <= 540 && h <= 960);
      copies++;
    } }),
    toDataURL: mime => 'data:' + mime + ';base64,' + 'A'.repeat(copies < 3 ? 131076 : 131072),
  };
  globalThis.document = { createElement: () => target };
  t.after(() => { delete globalThis.document; });
  const result = gameScreenshot(source, render);
  assert.equal(result.split(',')[1].length, 131072);
  assert.equal(copies, 3);
  assert.equal(gameScreenshot(source, () => { throw new Error('unavailable'); }), null);
  assert.equal(gameScreenshot({ width: 0, height: 20 }, render), null);
});
