import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, PerspectiveCamera, ShaderLib } from 'three';
import { propMaterial } from '../src/city/models.js';
import { createSurface } from '../src/city/surface.js';
import { blendScenery, COVERAGE_BYTES, createHorizon, horizonRange, setHorizon } from '../src/city/horizon.js';

test('street detail remains independent of altitude, map scale and actual weather fog', () => {
  for (const scale of [.5, 1, 3]) for (const see of [200, 480, 2000]) {
    const camera = new PerspectiveCamera(55, 1.5, .3, 1200);
    let last = 0;
    for (const y of [5, 45, 65, 100, 145, 180, 250]) {
      camera.position.y = y * scale;
      const radius = setHorizon(camera, scale, see, see);
      assert.ok(radius >= last && radius >= see && camera.far > radius);
      if (y <= 45) assert.equal(radius, Math.max(3500*scale, see));
      if (y >= 180) assert.equal(radius, 8000*scale);
      last = radius;
    }
    assert.equal(horizonRange(camera.position.y, scale, see, see*.38), see);
  }
});

test('the island skyline is bounded, terrain-backed and leaves Place Ville Marie to its landmark', () => {
  const buffer = Uint8Array.from(readFileSync(new URL('../src/city/skyline.bin', import.meta.url))).buffer;
  assert.equal(buffer.byteLength % 8, 0);
  assert.ok(buffer.byteLength < 180000);
  const data = new DataView(buffer);
  let towers = 0;
  for (let i=COVERAGE_BYTES; i<buffer.byteLength; i+=8) {
    const x = data.getInt16(i,true), z = data.getInt16(i+2,true);
    if (data.getUint8(i+4) > 60) {
      assert.ok(Math.hypot(x-204.8,z+37.02) >= 60);
      towers++;
    }
  }
  assert.ok(towers > 100);
  const root = new Group();
  const show = createHorizon(root, buffer, () => 30, 1);
  const visible = () => root.children.filter(m => m.visible);
  const shader = { ...ShaderLib.basic, uniforms: {} };
  root.children[0].material.onBeforeCompile(shader);
  assert.match(shader.fragmentShader, /fogColor/);
  assert.ok(shader.uniforms.roofs.value.image.data.some(value => value === 255));
  show(0, 0, 480, 3500);
  const streets = visible();
  assert.ok(streets.length > 0 && streets.length < 30);
  assert.equal(shader.uniforms.streets.value, 480);
  show(-1250, -700, 200, 8000);
  assert.ok(visible().length > streets.length && visible().length < 90);
  assert.equal(shader.uniforms.horizon.value, 8000);
  show(-30000, 5000, 2000, 3500);
  assert.ok(visible().length && streets.every(mesh => !mesh.visible));
  show(-30000, 5000, 480, 480);
  assert.equal(visible().length, 0);
});

test('street walls, trees and distant terrain use one seasonal handoff through weather changes', () => {
  const root = new Group();
  const show = createHorizon(root, new ArrayBuffer(0), () => 0, 1.5);
  const compile = (material, source) => {
    const shader = { ...source, uniforms: {} };
    material.onBeforeCompile(shader);
    return shader;
  };
  const walls = compile(blendScenery(createSurface(), show.uniforms, true), ShaderLib.lambert);
  const trees = compile(blendScenery(propMaterial(), show.uniforms), ShaderLib.lambert);
  const far = compile(root.children[0].material, ShaderLib.basic);
  assert.match(walls.fragmentShader, /step\(15.5,kind\)/);
  assert.doesNotMatch(trees.fragmentShader, /step\(15.5,kind\)/);
  assert.match(walls.fragmentShader, /facade\(mod\(finish/);
  assert.match(trees.fragmentShader, /vGlow/);
  for (const shader of [walls, trees, far]) {
    for (const key of ['streets', 'horizon', 'cityScale', 'distantSnow', 'winterDusk', 'roofs']) {
      assert.equal(shader.uniforms[key], show.uniforms[key]);
    }
    assert.match(shader.fragmentShader, /scenery\(/);
  }
  for (const option of ['liveTime', 'liveWeather', 'sunny']) {
    show(0, 0, 480, 8000, { [option]: 1 });
    assert.equal(far.uniforms.winterDusk.value, 0);
  }
  show(0, 0, 480, 8000);
  assert.equal(walls.uniforms.winterDusk.value, 1);
  show.uniforms.distantSnow.value = 0;
  assert.equal(far.uniforms.distantSnow.value, 0);
  assert.equal(trees.uniforms.horizon.value, 8000);
  show(0, 0, 480, 480);
  assert.ok(root.children.every(mesh => !mesh.visible));
  for (const shader of [walls, trees]) {
    assert.match(shader.fragmentShader, /if \(horizon <= streets\) \{\s*#include <fog_fragment>/);
  }
});
