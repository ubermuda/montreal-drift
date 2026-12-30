import test from 'node:test';
import assert from 'node:assert/strict';
import { drivingState } from '../src/city/mobile-hud.js';

test('touch HUD follows road motion and ignores brief stops and jitter', () => {
  const hud = drivingState();
  assert.equal(hud.compact(0, 0), false);
  assert.equal(hud.compact(1.2, .1), false);
  assert.equal(hud.compact(5, .2), true);
  assert.equal(hud.compact(0, .7), true);
  assert.equal(hud.compact(-5, .9), true);
  assert.equal(hud.compact(0, 1.7), false);
  assert.equal(hud.compact(-4, 2), true);
});

test('a road tap reveals tools temporarily, an open menu keeps them visible', () => {
  const hud = drivingState();
  assert.equal(hud.compact(15, 1), true);
  hud.reveal(2);
  assert.equal(hud.compact(15, 5), false);
  assert.equal(hud.compact(15, 6), true);
  assert.equal(hud.compact(15, 7, true), false);
  assert.equal(hud.compact(15, 12, true), false);
  assert.equal(hud.compact(15, 13), false);
  assert.equal(hud.compact(15, 16), true);
});
