import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createCar, STEP } from '../src/physics.js';
import { defaults } from '../src/params.js';
import { createCrossings } from '../src/city/crossings.js';
import { terrain, drape } from '../src/city/elevation.js';
import { contact, driveCar, seatCar } from '../src/city/contact.js';
import { UNIT } from '../src/city/format.js';

const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const profiles = JSON.parse(readFileSync('src/city/bridges.json'));
const idFor = way => profiles.groups.findIndex(g => g.paths.some(p => p.ways.includes(way))) + 2;
const crossing = createCrossings(ground, 1, profiles);
const deck = idFor(37659015);

// Reproduce the corridor QA's W-only starts from rest, including the normal grade force and deck constraint.
for (const [direction, x, z, heading] of [
  ['northbound', -1937.781, -3197.206, 1.000016],
  ['southbound', -2008.988, -3231.284, -2.139214],
]) test(`Saint-Denis passes beneath des Carrières ${direction} without catching the rail`, () => {
  const params = defaults();
  const car = { ...createCar(), x, z, heading, travel: heading, deck: crossing.spawn(x, z, heading) };
  seatCar(car, crossing.height(car.deck));
  const input = { throttle: 1, brake: 0, steer: 0, drift: false };
  for (let i = 0; i < 4 / STEP; i++) {
    const old = { ...car };
    driveCar(car, input, params, crossing.height(car.deck), STEP);
    crossing.follow(car, old);
    contact(car, old, crossing.height(car.deck), STEP);
    assert.equal(car.airborne, 0);
    assert.equal(car.elevation, ground(car.x, car.z));
    assert.equal(car.deck, 0);
    assert.ok(car.speed >= old.speed - .1);
  }
  assert.ok(Math.hypot(car.x - x, car.z - z) > 72 && car.speed > 90);
});

test('des Carrières stays accessible from both ends, with independent traffic below', () => {
  for (const scale of [.5, 1, 3]) {
    const bridge = createCrossings(ground, scale, profiles);
    const x = -1972 * scale, z = -3215 * scale;
    assert.equal(bridge.spawn(x, z, 1), 0);
    assert.equal(bridge.spawn(x, z, -.88), deck);
    assert.equal(bridge.trafficDeck({ road: 29732 }, x, z), deck);
    assert.ok(bridge.separated({ x, z, deck }, { x, z, deck: 0 }));
    for (const road of [18510, 18951]) assert.equal(bridge.trafficDeck({ road }, x, z), 0);
    for (const dir of [-1, 1]) {
      const car = { deck: 0, speed: 60 };
      for (let d = -18; d <= 18; d += .25) {
        car.x = (-1972.27 + dir * d * .77) * scale;
        car.z = (-3215.085 - dir * d * .638) * scale;
        bridge.follow(car, { deck: car.deck });
        assert.equal(car.deck, Math.abs(d) < 13 ? deck : 0);
        assert.equal(car.speed, 60);
      }
    }
  }
});

test('the next des Carrières span retains its own road and terrain profile', () => {
  const other = idFor(1393839414);
  const x = -1785.53, z = -3411.55;
  assert.equal(crossing.trafficDeck({ road: 34831 }, x, z), other);
  assert.equal(crossing.trafficDeck({ road: 29732 }, x, z), 0);
  assert.ok(Math.abs(crossing.height(other)(x, z) - 56.312) < .001);
  assert.ok(Math.abs(ground(x, z) - 55.24) < .02);
});

test('ground triangles match tyre height across the cutting, ramps and tile seams', () => {
  const verts = [-125,-125, -125,125, 125,125, 125,-125].flatMap((n, i, a) =>
    i % 2 ? [] : [n * UNIT, 0, a[i+1] * UNIT, 512]);
  for (const x of [-2125, -1875]) for (const z of [-3375, -3125]) {
    const { data, faces } = drape(verts, [0, 1, 2, 0, 2, 3], x, z, ground);
    for (let i = 0; i < faces.length; i += 3) {
      const [a, b, c] = faces.slice(i, i + 3).map(j => j * 5);
      const mid = k => (data[a+k] + data[b+k] + data[c+k]) / (3 * UNIT);
      assert.ok(Math.abs(mid(1) - ground(x + mid(0), z + mid(2))) < .0001);
    }
  }
});

for (const [x,z,heading] of [[-1990,-3200.4,-.88],[-1953,-3231,2.26]]) {
  test(`des Carrières keeps tyre contact across the deck crown from x=${x}`, () => {
    const params = defaults();
    const car = { ...createCar(),x,z,heading,travel:heading,deck:crossing.spawn(x,z,heading) };
    seatCar(car,crossing.height(car.deck));
    let crossed = false;
    for (let i=0; i<3/STEP; i++) {
      const old = { ...car };
      driveCar(car,{throttle:1,brake:0,steer:0,drift:false},params,crossing.height(car.deck),STEP);
      crossing.follow(car,old);
      contact(car,old,crossing.height(car.deck),STEP);
      crossed ||= car.deck===deck;
      assert.equal(car.airborne,0);
    }
    assert.ok(crossed && car.deck===0 && Math.hypot(car.x-x,car.z-z)>42);
  });
}
