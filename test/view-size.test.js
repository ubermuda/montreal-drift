import test from 'node:test';
import assert from 'node:assert/strict';
import { PerspectiveCamera } from 'three';
import { sizeCityView } from '../src/city/view-size.js';

function fixture() {
  const camera = new PerspectiveCamera();
  const canvas = { width: 300, height: 150 };
  const writes = [];
  const renderer = {
    domElement: canvas, capabilities: { maxTextureSize: 16384 },
    getContext: () => ({ isContextLost: () => renderer.lost }),
    getPixelRatio: () => renderer.ratio,
    setDrawingBufferSize(width, height, ratio) {
      this.ratio = ratio;
      canvas.width = Math.floor(width * ratio);
      assert.ok(canvas.width * canvas.height <= 3840 * 2160, 'transient allocation');
      canvas.height = Math.floor(height * ratio);
      writes.push([canvas.width,canvas.height]);
    },
  };
  return { renderer, camera, writes, size: (...args) => sizeCityView(renderer, camera, ...args) };
}

test('opening Tuning reframes the camera without reallocating the canvas', () => {
  const { size, camera, writes } = fixture();
  size(980,700,1);
  size(980,700,1,false,true);
  assert.equal(camera.aspect, 980/700);
  assert.equal(camera.view.offsetX, 160);
  size(980,700,1);
  assert.equal(camera.view.offsetX, 0);
  assert.deepEqual(writes, [[980,700]]);
});

test('preserve normal, fractional and sharp sizes and bound oversized requests', () => {
  const { size, writes, renderer } = fixture();
  size(390,844,1);
  size(1000,700,.45);
  size(1920,1080,2);
  size(2160,3840,1);
  size(7680,4320,1e10);
  size(8000,1000,1);
  size(1000,600,2,true);
  renderer.capabilities.maxTextureSize = 2048;
  size(4096,2048,1);
  assert.deepEqual(writes, [[390,844],[450,315],[3840,2160],[2160,3840],
    [3840,2160],[4096,512],[700,420],[2048,1024]]);
});

test('skip zero dimensions and lost contexts, then resize on recovery', () => {
  const { size, renderer, camera, writes } = fixture();
  size(0,400,1);
  size(400,0,1);
  renderer.lost = true;
  size(500,400,1);
  assert.equal(camera.view,null);
  renderer.lost = false;
  size(500,400,1e-12);
  size(500,400,-4);
  assert.deepEqual(writes, [[500,400]]);
});
