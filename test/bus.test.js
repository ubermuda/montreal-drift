import test from 'node:test';
import assert from 'node:assert/strict';
import { Scene } from 'three';
import { createCar, STEP } from '../src/physics.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { createBody, createSolids } from '../src/city/solid.js';
import { drawTraffic } from '../src/city/npc.js';

const bus = KINDS.findIndex((k) => k.name === 'bus');
const road = (kind, line, from, to) => ({ kind, line, from, to, lanes: [[1, 0]] });

test('buses spawn on main streets and continue along them past a residential turn', () => {
  assert.deepEqual(KINDS.slice(0, 5).map((k) => k.name), ['car', 'taxi', 'suv', 'van', 'bus']);
  const map = { junctions: { 1: [0, 0, 0, 0] }, roads: [
    road('primary', [-300, 0, -8, 0], -1, 1), road('secondary', [8, 0, 300, 0], 1, -1),
    road('residential', [0, 8, 0, 300], 1, -1),
  ] };
  const traffic = createTraffic(map, createSolids());
  let incoming = 0, residential = 0;
  for (let i = 0; i < 30; i++) {
    traffic.reset({ x: 0, z: 0, heading: 0 }, 24);
    for (const c of traffic.cars) {
      if (c.path.kind === 'residential') residential++;
      if (c.kind !== bus) continue;
      assert.notEqual(c.path.kind, 'residential');
      assert.equal(c.long, 5.95);
      if (c.path.kind === 'primary') {
        incoming++;
        assert.equal(c.route[1].kind, 'secondary');
      }
    }
  }
  assert.ok(incoming && residential);
});

test('buses share one fixed-colour mesh with lit destination displays', () => {
  const scene = new Scene();
  const car = { kind: bus, paint: 5, state: 'drive', x: 0, px: 0, z: 0, pz: 0, yaw: 0, pyaw: 0 };
  const draw = drawTraffic(scene, { cars: [car, { ...car, x: 10, px: 10 }] }, { signals: [], bridge: { height: () => () => 0 } });
  draw(1, 1, 0, 0);
  const mesh = scene.children[bus];
  assert.equal(mesh.count, 2);
  assert.deepEqual([...mesh.instanceColor.array.slice(0, 3)], [1, 1, 1]);
  const { position, glow } = mesh.geometry.attributes;
  assert.ok(position.array.every(Number.isFinite));
  for (const end of [-1, 1]) {
    let lit = 0;
    for (let i = 0; i < position.count; i++) if (position.getX(i) * end > 5.94 && position.getY(i) > 2.5 && glow.getX(i) === 1) lit++;
    assert.ok(lit > 30);
  }
});

test('the nose of a bus can be hit across a collision grid boundary', () => {
  const solids = createSolids();
  const { hl, hw, mass } = KINDS[bus];
  const body = Object.assign(createBody(hl, hw, mass), { z: 0.1 });
  solids.join(body);
  const car = { ...createCar(), z: -7.85, heading: Math.PI, travel: Math.PI, speed: 72 };
  solids.move(car, { ...car, z: -8.02 }, STEP);
  assert.equal(solids.takeHit()?.kind, 'car');
});
