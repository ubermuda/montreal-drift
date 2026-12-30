import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Group, MeshBasicMaterial } from 'three';
import { terrain } from '../src/city/elevation.js';
import { viauPlans } from '../src/city/viau-block.js';
import { outside } from '../src/city/plain.js';
import { PROP, readTile } from '../src/city/format.js';
import { createSolids } from '../src/city/solid.js';
import { addViau, reserveViau } from '../src/city/viau-site.js';
import { crossings, fixtures, paving } from '../src/city/viau-layout.js';
import { readMap } from '../tools/buildings.mjs';
import { createCar, STEP } from '../src/physics.js';

const tiles = readMap().tiles.filter((t) => paving[t.file]);
const ground = terrain(new Uint16Array(Uint8Array.from(readFileSync('src/city/montreal.bin')).buffer));
const material = new MeshBasicMaterial();

test('Viau concrete and pavers follow grade across every outer tile seam', () => {
  assert.equal(tiles.length, 5);
  const seams = new Map();
  let triangles = 0;
  for (const info of tiles) {
    const group = new Group();
    const geo = addViau(group, info, ground, createSolids(), material, material);
    assert.ok(group.children.length <= 2);
    for (const { geometry: g } of group.children) {
      assert.ok(g.attributes.position.array.every(Number.isFinite));
      triangles += (g.index?.count ?? g.attributes.position.count) / 3;
    }
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        z = p.getZ(i);
      assert.ok(Math.max(Math.abs(x), Math.abs(z)) <= 125.0001);
      assert.ok(Math.abs(p.getY(i) - ground(x + info.x, z + info.z) - 0.008) < 0.00001);
      if (Math.abs(x) === 125 || Math.abs(z) === 125) {
        const key = [x + info.x, z + info.z].map((v) => v.toFixed(3)).join(',');
        if (!seams.has(key)) seams.set(key, new Set());
        seams.get(key).add(info.file);
      }
    }
    geo.dispose();
  }
  assert.ok(seams.size > 10);
  for (const [key, files] of seams) assert.ok(files.size >= 2, key);
  assert.ok(triangles < 10000, String(triangles));
  assert.equal(addViau(null, { file: '0_0.tile' }), undefined);
});

test('Crossings clear generated cars and banks without duplicating lamps or removing trees', () => {
  const info = tiles.find((t) => t.file === 'outer/10_25.tile');
  const point = { x: 2573.47 - info.x, z: -6448.36 - info.z };
  const tile = {
    props: [
      { type: PROP.CAR, ...point },
      { type: PROP.BARE_TREE, ...point },
      { type: PROP.CAR, x: 0, z: 0 },
    ],
  };
  const clear = reserveViau(tile, info);
  reserveViau(tile, info);
  assert.ok(clear(point.x, point.z));
  assert.ok(!clear(0, 0));
  assert.deepEqual(
    tile.props.map((p) => p.type),
    [PROP.BARE_TREE, PROP.CAR, PROP.LAMP],
  );
  assert.equal(new Set([...crossings, ...fixtures].map((r) => r[0])).size, 30);
});

test('Furniture follows scale and unloads, with vehicle barriers at the park end only', () => {
  for (const scale of [0.5, 1, 3]) {
    const solids = createSolids(scale);
    const geos = tiles.map((info) => addViau(new Group(), info, ground, solids, material, material));
    for (const [id, kind, x, z] of fixtures)
      if (kind !== 'lamp') assert.ok(solids.indoors(x * scale, z * scale), String(id));
    if (scale === 1) {
      const a = [2486.93, -6488.46],
        b = [2521.23, -6568.15],
        c = [2798.63, -6439.89],
        d = [2762.69, -6360.65],
        bend = [2741.35, -6415.69];
      for (const [start, end, blocked = false] of [
        [a, b],
        [b, c],
        [c, d],
        [d, a],
        [[2724.52, -6378.4], bend],
        [bend, [2602, -6482.27]],
        [[2607, -6479.86], [2594, -6486.1], true],
      ]) {
        for (const [[x, z], [tx, tz]] of [
          [start, end],
          [end, start],
        ]) {
          const u = tx - x,
            v = tz - z,
            n = Math.hypot(u, v),
            angle = Math.atan2(-u, -v);
          const car = Object.assign(createCar(), { x, z, speed: 24, heading: angle, travel: angle });
          let hit;
          for (let t = 0; t < n && !hit; t += (STEP * 24) / 3.6) {
            const prev = { ...car };
            car.x += ((u / n) * STEP * 24) / 3.6;
            car.z += ((v / n) * STEP * 24) / 3.6;
            solids.move(car, prev, STEP);
            hit = solids.takeHit();
          }
          assert.equal(hit?.kind, blocked ? 'wall' : undefined);
        }
      }
    }
    for (const geo of geos) geo.dispose();
    for (const [, , x, z] of fixtures) assert.ok(!solids.indoors(x * scale, z * scale));
  }
});

const root = process.env.VIAU_TILES;
test('The concrete approaches meet all 40 companion stoops on the shipped tiles', { skip: !root }, () => {
  const walks = Object.values(paving).flat().filter(([finish]) => finish === 4);
  const solids = createSolids();
  const geos = tiles.map(info => addViau(new Group(), info, ground, solids, material, material));
  let total = 0;
  for (const info of tiles) {
    const bytes = readFileSync(root + '/' + info.file);
    const plans = viauPlans(info, readTile(Uint8Array.from(bytes).buffer));
    for (const {site, landing, front} of plans) {
      if (!site.steps) continue;
      total++;
      const [x,z] = landing;
      assert.ok(walks.some(([, ring]) => outside(ring, x, z) <= .001), site.id);
      assert.ok(!solids.indoors(x,z), site.id);
      // A level first tread must meet both sides of the sloped approach.
      for (const side of [-.6,.6]) {
        const edge = ground(x + side*front.nz, z - side*front.nx);
        assert.ok(Math.abs(edge - ground(x,z)) < .025, site.id);
      }
    }
  }
  assert.equal(total,40);
  for (const geo of geos) geo.dispose();
});
