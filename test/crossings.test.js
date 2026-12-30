import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Matrix4, Scene } from 'three';
import { createCrossings } from '../src/city/crossings.js';
import { terrain } from '../src/city/elevation.js';
import { drawTraffic } from '../src/city/npc.js';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const profiles = JSON.parse(readFileSync('src/city/bridges.json'));
const bridge = createCrossings(ground, 1, profiles);

test('Viger and Notre-Dame stay below Jacques-Cartier, including turns and light pools', () => {
  const roads = JSON.parse(readFileSync('public/city/roads/1_2.json')).roads;
  const scene = new Scene();
  const traffic = { cars: [] };
  const draw = drawTraffic(scene, traffic, { bridge, signals: [] });
  const matrix = new Matrix4();
  for (const [road, name, x, z, yaw] of [
    [1154, 'Avenue Viger Est', 1933, -2365, 0.52],
    [595, 'Rue Notre-Dame Est', 1994, -2361, -0.3],
    [35414, 'Rue Notre-Dame Est', 2007, -2358, -0.2],
  ]) {
    assert.equal(roads[road].name, name);
    const deck = bridge.trafficDeck({ road }, x, z);
    assert.equal(deck, 0);
    assert.equal(bridge.trafficDeck({ turn: true, from: { road }, exit: { road: 595 } }, x, z), 0);
    assert.equal(bridge.trafficDeck({ road: 35218 }, x, z), 1);
    assert.ok(bridge.separated({ x, z, deck }, { x, z, deck: 1 }));
    assert.ok(bridge.street(x, z) > ground(x, z) + 10);
    traffic.cars = [{ x, z, px: x, pz: z, yaw, pyaw: yaw, kind: 0, paint: 0, deck, state: 'drive' }];
    draw(1, 1, x, z);
    let instances = 0;
    for (const mesh of scene.children) for (let i = 0; i < mesh.count; i++) {
      mesh.getMatrixAt(i, matrix);
      const [mx, my, mz] = matrix.elements.slice(12);
      assert.ok(Math.abs(my - ground(mx, mz)) < 1, name);
      instances++;
    }
    assert.equal(instances, 11); // body, four lights, four halos and two light pools
  }
});

test('both headings spawn on the custom span and perpendicular traffic starts underneath', () => {
  assert.equal(bridge.spawn(2090, -2336, -1.827), 1);
  assert.equal(bridge.spawn(2090, -2336, 1.315), 1);
  assert.equal(bridge.spawn(1933, -2365, 0.52), 0);
});

test('generated profiles meet the ground, share branch heights and stay connected', () => {
  assert.ok(bridge.paths.length > 500);
  for (const lines of bridge.paths) {
    assert.ok(lines.length);
    for (const { id, a, b, length } of lines) {
      assert.ok(Math.abs(a.y - b.y) <= 0.2 * length + 0.002);
      for (const p of [a, b]) {
        const y = bridge.height(id)(p.x, p.z);
        assert.ok(Math.abs(y - p.y) < 0.001);
        if (!p.d) assert.ok(Math.abs(y - ground(p.x, p.z)) < 0.001);
        const car = { x: p.x, z: p.z, speed: 50 };
        bridge.follow(car, { deck: p.d ? id : 0 });
        assert.equal(car.deck, id);
      }
    }
  }
});

test('Concorde, Victoria and the eastern Jacques-Cartier span carry traffic over the ground', () => {
  for (const scale of [0.5, 1, 3]) {
    const crossings = createCrossings(ground, scale, profiles);
    for (const [u, v, yaw] of [[2502.83, -522.76, -1.088], [3803.83, 806.43, -1.122], [3103.34, -2187.06, -1.452]]) {
      const x = u * scale, z = v * scale;
      const deck = crossings.spawn(x, z, yaw);
      assert.ok(deck > 1);
      assert.ok(profiles.groups[deck - 2].roads.some((road) => crossings.trafficDeck({ road }, x, z) === deck));
      assert.ok(crossings.height(deck)(x, z) > crossings.terrain(x, z) + 6 * scale);
      const car = { x, z, speed: 20 };
      crossings.follow(car, { deck: 0 });
      assert.equal(car.deck, 0);
    }
  }
});

test('Pierre-Dupuy has one drivable surface between the Concorde carriageways', () => {
  const id = bridge.spawn(3089, -777, -1.78);
  const surface = bridge.surfaces.get(id);
  assert.ok(surface);
  // Sweep across the old internal guardrails, then along the fork.
  for (let x = 3090; x <= 3260; x++) {
    const mid = -769 + (x - 3100) * 0.207;
    let last;
    for (let z = mid - 6; z <= mid + 6; z += 0.25) {
      const car = { x, z, speed: 60 };
      bridge.follow(car, { deck: id });
      assert.deepEqual(car, { x, z, speed: 60, deck: id });
      const y = surface.height(x, z);
      assert.ok(Number.isFinite(y));
      assert.equal(bridge.height(id)(x, z), y);
      if (last !== undefined) assert.ok(Math.abs(y - last) < 0.15);
      last = y;
    }
  }
  const car = { x: 3100, z: -782, speed: 60 };
  bridge.follow(car, { deck: id });
  assert.ok(car.z > -782 && car.speed < 60, 'the outside rail still holds the car');
});

test('merged decks have no gaps or guardrails across their approach centrelines', () => {
  for (const lines of bridge.paths) for (const { id, a, b } of lines) {
    const surface = bridge.surfaces.get(id);
    if (!surface) continue;
    for (let k = 0; k <= 20; k++) {
      const x = a.x + (b.x - a.x) * k / 20, z = a.z + (b.z - a.z) * k / 20;
      assert.ok(Number.isFinite(surface.height(x, z)), 'missing pavement');
      const car = { x, z, speed: 40 };
      bridge.follow(car, { deck: id });
      assert.equal(car.deck, id);
      assert.equal(car.speed, 40, 'rail across the road');
    }
  }
});

test('Dorchester carries René-Lévesque at street level above the buried rail corridor', () => {
  const spans = profiles.groups.filter(g => g.paths.some(p => p.name==='Boulevard René-Lévesque Ouest'
    && p.nodes.some(([x,z]) => Math.hypot(x-230,z-35)<100)));
  assert.equal(spans.length,2);
  for (const scale of [.5,1,3]) {
    const city = createCrossings(ground,scale,profiles);
    for (const group of spans) {
      const id = profiles.groups.indexOf(group)+2;
      assert.ok(!city.paths.some(lines=>lines[0].id===id));
      assert.ok(!city.surfaces.has(id));
      for (const {nodes} of group.paths) for (const [u,v] of nodes) {
        const x=u*scale, z=v*scale;
        assert.equal(city.street(x,z),city.terrain(x,z));
        assert.equal(city.height(id)(x,z),city.terrain(x,z));
        assert.equal(city.onDeck(u,v),false);
        assert.equal(city.spawn(x,z,2.5534),0);
        for (const road of group.roads) {
          assert.equal(city.trafficDeck({road},x,z),0);
          assert.equal(city.trafficDeck({turn:true,from:{road},exit:{road}},x,z),0);
        }
      }
    }
    // The default spawn lies on the former westbound ramp.
    assert.equal(city.spawn(183.9*scale,99.3*scale,2.5534),0);
    for (const [x0,z0,heading,length] of [
      [318,-104,2.558,260], [158,161,-.584,280],
      [356,-46,.967,110], [253,-102,-2.236,105],
    ]) {
      const car = {deck:0,speed:50};
      for (let d=0; d<=length; d++) {
        const x=(x0-d*Math.sin(heading))*scale, z=(z0-d*Math.cos(heading))*scale;
        car.x=x; car.z=z;
        city.follow(car,{deck:car.deck});
        assert.equal(car.deck,0);
        assert.equal(car.speed,50);
        assert.equal(car.x,x);
        assert.equal(car.z,z);
      }
    }
  }
});
