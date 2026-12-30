import test from 'node:test';
import assert from 'node:assert/strict';
import { tiltAngle, steering } from '../src/city/touch.js';

test('gravity projects to the same steering in portrait, upside down and both landscapes', () => {
  for (const [beta,gamma,angle] of [[0,20,0],[0,-20,180],[20,0,90],[-20,0,270],[-20,0,-90]]) {
    assert.ok(Math.abs(tiltAngle(beta, gamma, angle) + 20) < 1e-9);
    assert.ok(Math.abs(tiltAngle(-beta, -gamma, angle) - 20) < 1e-9);
  }
  assert.equal(tiltAngle(null,0,0), null);
  assert.equal(tiltAngle(0,NaN,0), null);
});

test('steering ignores hand tremor, scales gently and caps both directions', () => {
  assert.equal(steering(2), 0);
  assert.equal(steering(13.5), .5);
  assert.equal(steering(-13.5), -.5);
  assert.equal(steering(80), 1);
  assert.equal(steering(-80), -1);
});
