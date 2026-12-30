import test from 'node:test';
import assert from 'node:assert/strict';
import { KINDS } from '../src/city/traffic.js';
import { HORNS } from '../src/city/horn-sound.js';
import { vehicleStats } from '../src/city/vehicle-stats.js';
import { createVehicleStudio, mountVehiclePreview } from '../src/city/vehicle-preview.js';

test('all fleet previews have a horn, a centred model and independently disposable assets', () => {
  const names = ['player', ...KINDS.map(k => k.name)];
  assert.equal(names.length, 18);
  assert.deepEqual(new Set(names), new Set(Object.keys(HORNS)));
  for (const name of names) {
    assert.ok(vehicleStats(name));
    const view = createVehicleStudio(name);
    const { x, y, z } = view.size;
    assert.ok(x > z && z > 0 && y > 0, name);
    const kind = KINDS.find(k => k.name === name);
    // Ignore the player car's light pools and include the plow blade.
    assert.ok(Math.abs(x - (kind ? 2 * kind.hl : 4.3)) < 1, name);
    const assets = new Set();
    view.scene.traverse(o => {
      if (o.isMesh) {
        assets.add(o.geometry);
        assets.add(o.material);
        if (o.isInstancedMesh) assets.add(o);
      }
    });
    const disposed = [];
    for (const asset of assets) asset.addEventListener('dispose', () => disposed.push(asset));
    view.dispose();
    assert.ok(assets.size >= 5);
    assert.equal(disposed.length, assets.size, name);
    assert.deepEqual(new Set(disposed), assets);
  }
});

test('preview only accepts canonical keys before touching the DOM or audio', () => {
  for (const kind of ['sedan', 'constructor', 'unknown']) {
    assert.throws(() => mountVehiclePreview(null, kind), RangeError);
  }
});
