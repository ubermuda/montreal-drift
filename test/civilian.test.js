import test from 'node:test';
import assert from 'node:assert/strict';
import { Box3, InstancedMesh, Matrix4, Scene, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CIVILIANS, PARKED } from '../src/city/civilian.js';
import { civilianModels } from '../src/city/civilian-models.js';
import { createModels, CAR, setParkedShape } from '../src/city/models.js';
import { drawTraffic } from '../src/city/npc.js';
import { createSolids } from '../src/city/solid.js';
import { createTraffic, KINDS } from '../src/city/traffic.js';
import { createCar, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';

const near = (a, b, epsilon = 0.001) => assert.ok(Math.abs(a - b) < epsilon, a + ' vs ' + b);
function bounds(position, { hl, hw }) {
  assert.ok(position.array.every(Number.isFinite));
  const { min, max } = new Box3().setFromBufferAttribute(position);
  near(min.y, 0);
  near(min.x, -hl, 0.025);
  near(max.x, hl, 0.025);
  near(min.z, -hw, 0.025);
  near(max.z, hw, 0.025);
}

test('moving bodies fit their collision boxes and lenses follow pitch and roll', () => {
  const scene = new Scene();
  const traffic = { cars: [] };
  const city = { signals: [], bridge: { height: () => (x, z) => 0.14 * x - 0.09 * z } };
  const draw = drawTraffic(scene, traffic, city);
  for (const kind of CIVILIANS) {
    const { make, lamps: [up, side] } = civilianModels[kind.name];
    const { position } = mergeGeometries(make()).attributes;
    bounds(position, kind);
    assert.ok(position.count / 3 < 550);
    const index = KINDS.indexOf(kind);
    traffic.cars = [{ x: 4, z: -6, px: 4, pz: -6, yaw: 0.7, pyaw: 0.7, kind: index, state: 'drive', paint: 2 }];
    draw(1, 0, 0, 0);
    const inverse = new Matrix4();
    scene.children[index].getMatrixAt(0, inverse);
    inverse.invert();
    const lamps = scene.children[KINDS.length];
    assert.equal(lamps.count, 4);
    for (let i = 0; i < 4; i++) {
      const lens = new Matrix4();
      lamps.getMatrixAt(i, lens);
      const p = new Vector3().setFromMatrixPosition(lens).applyMatrix4(inverse);
      near(p.x, i < 2 ? -kind.hl : kind.hl);
      near(p.y, up);
      near(p.z, i % 2 ? side : -side);
    }
  }
});

test('parked bodies, draw order and shape selection survive a reset and tile reload', () => {
  const geometry = createModels()[CAR];
  const positions = [geometry.attributes.position, ...geometry.morphAttributes.position];
  const props = [0, 94, 168, 221].map((variant, i) => ({ type: CAR, x: i * 7, z: 4, turn: 0.7, scale: 1, variant }));
  const solids = createSolids(1.5);
  for (let pass = 0; pass < 2; pass++) {
    const tile = solids.addTile({ props, streets: [], corners: [], ringSizes: [] }, 125, -125);
    const mesh = new InstancedMesh(geometry, undefined, props.length);
    tile.parked.forEach((car, i) => {
      const style = PARKED[i];
      assert.equal(car.style, i);
      near(car.x, (props[i].x + 125) * 1.5);
      near(car.hl + 0.25, style.hl * 1.5);
      near(car.hw + 0.25, style.hw * 1.5);
      assert.ok(style.hl <= 2.15 && style.hw <= 0.88);
      bounds(positions[i], style);
      assert.equal(positions[i].count, positions[0].count);
      setParkedShape(mesh, i, car);
      const weights = mesh.morphTexture.image.data.slice(i * PARKED.length, (i + 1) * PARKED.length);
      assert.deepEqual([...weights], PARKED.map((_, j) => Number(i === j)));
    });
    const hatch = tile.parked[1];
    hatch.x += 15;
    solids.join(hatch);
    solids.shoved.add(hatch);
    solids.reset();
    near(hatch.x, hatch.home.x);
    assert.equal(hatch.style, 1);
    solids.removeTile(tile);
    assert.equal(solids.cars.length, 0);
    mesh.dispose();
  }
});

const map = { junctions: [], roads: [{ name: 'Test', kind: 'secondary', from: -1, to: -1,
  line: [-350, 0, 350, 0], lanes: [[1, 2], [-1, 2]] }] };

test('civilian variety preserves existing IDs, seeded service rolls and traffic budget', () => {
  const original = ['car', 'taxi', 'suv', 'van', 'bus', 'plow', 'garbage', 'tractor', 'police', 'ambulance', 'fire'];
  assert.deepEqual(KINDS.slice(0, original.length).map(k => k.name), original);
  const player = createCar();
  const params = defaults();
  const mixed = createTraffic(map, createSolids(), { params });
  const base = createTraffic(map, createSolids(), { params: { civilianVariety: 0 } });
  const seen = new Set();
  for (let run = 0; run < 40; run++) {
    mixed.reset(player, 28);
    base.reset(player, 28);
    assert.equal(mixed.cars.length, 28);
    mixed.cars.forEach((car, i) => {
      const other = base.cars[i];
      const k = KINDS[car.kind];
      seen.add(k.name);
      assert.ok(other.kind < original.length);
      near(car.x, other.x);
      near(car.z, other.z);
      assert.equal(car.paint, other.paint);
      if (!['car', 'suv', 'van'].includes(KINDS[other.kind].name)) assert.equal(car.kind, other.kind);
    });
  }
  for (const k of CIVILIANS) assert.ok(seen.has(k.name), k.name);
  params.civilianVariety = 0;
  mixed.reset(player, 28);
  assert.ok(mixed.cars.every(c => c.kind < original.length));
  for (let i = 0; i < 60; i++) mixed.step(player, STEP, 0);
  assert.equal(mixed.cars.length, 0);
});
