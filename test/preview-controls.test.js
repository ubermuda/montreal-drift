import test from 'node:test';
import assert from 'node:assert/strict';
import { previewControls } from '../src/city/preview-controls.js';

function viewer() {
  const at = { turn: 0, tilt: 0.4, far: 120 };
  let saved, street = false;
  const view = { setPointerCapture() {}, addEventListener(type, fn) { this[type] = fn; } };
  previewControls(view, at, at.far, () => { saved = { ...at }; }, () => street);
  return { view, at, saved: () => saved, street: () => { street = true; } };
}

test('two fingers zoom independently of orbit, including cancellation', () => {
  const { view, at, saved } = viewer();
  const touch = (pointerId, clientX) => ({ pointerId, clientX, clientY: 20, button: 0 });
  view.onpointerdown(touch(1, 5));
  view.onpointerdown(touch(2, 25));
  view.onpointermove(touch(2, 45));
  assert.deepEqual(at, { turn: 0, tilt: 0.4, far: 60 });
  view.onpointercancel(touch(2, 45));
  view.onpointermove(touch(1, 15));
  view.onpointerup(touch(1, 15));
  assert.equal(at.turn, 0.06);
  assert.deepEqual(saved(), at);
  view.onpointermove(touch(1, 35));
  assert.deepEqual(saved(), at);
});

test('keyboard and wheel share limits and leave browser shortcuts and street distance alone', () => {
  const { view, at, street } = viewer();
  const press = key => view.onkeydown({ key, preventDefault() {} });
  press('ArrowRight');
  assert.ok(at.turn > 0);
  press('+');
  assert.equal(at.far, 108);
  view.wheel({ deltaY: 10000, preventDefault() {} });
  assert.equal(at.far, 260);
  view.onkeydown({ key: '-', ctrlKey: true, preventDefault: assert.fail });
  street();
  press('=');
  view.wheel({ deltaY: -200, preventDefault: assert.fail });
  assert.equal(at.far, 260);
});
