import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createTeleport, dryGround } from '../src/city/teleport.js';
import { createStream } from '../src/city/stream.js';
import { createSolids } from '../src/city/solid.js';
import { PROP, UNIT } from '../src/city/format.js';
import { createCrossings } from '../src/city/crossings.js';
import { terrain } from '../src/city/elevation.js';

function game(scale = 1) {
  const placed = [];
  const city = {
    map: { tileSize: 250 }, bounds: { x0: -5000, x1: 5000, z0: -5000, z1: 5000 },
    bridge: { follow() {}, trafficDeck: () => 0 },
    keep: (x, z) => [x, z], solids: createSolids(scale), prepare: async () => {}, ready: () => true, hasTile: () => true, dry: () => true,
  };
  const traffic = { lanes: [{ points: [-100, -20, 100, -20].map(n => n * scale), road: 1 }] };
  const roads = { prepare: async () => {} };
  return Object.assign(createTeleport({ city, traffic, roads, scale, place: p => placed.push(p) }), { city, traffic, roads, placed });
}

test('open ground stays exact in map metres and the car faces down the lane', async () => {
  const g = game(2);
  const p = await g.resolveTeleport({ x: 10, z: 3, name: 'Here' });
  assert.deepEqual(p, { x: 10, z: 3, distance: 0, name: 'Here', heading: -Math.PI/2, deck: 0 });
  await assert.rejects(g.teleport({ ...p, deck: 7 }));
  await g.teleport(p);
  assert.deepEqual(g.placed, [{ x: 20, z: 6, heading: p.heading, deck: 0 }]);
  await assert.rejects(g.teleport(p));
  await g.teleport(await g.resolveTeleport(p));
  assert.equal(g.placed.length, 2);
});

test('a building, nearby wall, post, displaced car and cone all divert to a safe lane', async () => {
  const g = game();
  const tile = g.city.solids.addTile({
    streets: [], ringSizes: [4], corners: [-5,-5,-5,5,5,5,5,-5].map(n => n * UNIT),
    props: [PROP.LAMP, PROP.CAR, PROP.CONE].map((type,i) => ({ type, x: 20*i+20, z: 0, turn: 0, scale: 1, variant: 0 })),
  }, 0, 0);
  tile.parked[0].x = tile.loose[0].x = 100;
  for (const x of [0, 7, 20, 40, 60]) {
    const p = await g.resolveTeleport({ x, z: 0 });
    assert.equal(p.x, x); assert.equal(p.z, -20);
  }
});

test('water, blank squares and a wet corner divert, with no road or out-of-bounds rejected', async () => {
  const g = game();
  const triangle = kind => ({
    attributes: { position: { data: { array: [0,0,0,kind<<8,0, UNIT,0,0,0,0, 0,0,UNIT,0,0] } } },
    index: { array: [0,1,2] },
  });
  assert.ok(dryGround(triangle(2), .2, .2));
  assert.ok(!dryGround(triangle(6), .2, .2));
  assert.ok(!dryGround(triangle(2), .8, .8));
  g.city.dry = (x,z) => z < .5;
  assert.equal((await g.resolveTeleport({ x: 0, z: 0 })).distance, 20);
  g.city.hasTile = (x,z) => z < -10;
  assert.equal((await g.resolveTeleport({ x: 0, z: 5 })).distance, 25);
  g.traffic.lanes = [];
  await assert.rejects(g.resolveTeleport({ x: 0, z: 0 }), /safe road/);
  for (const x of [NaN, Infinity, -6000, undefined]) await assert.rejects(g.resolveTeleport({ x, z: 0 }), /outside/);
});

test('real des Carrières crossing distinguishes the upper street and Saint-Denis below', async () => {
  const g = game();
  const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
  g.city.bridge = createCrossings(ground, 1, JSON.parse(readFileSync('src/city/bridges.json')));
  g.traffic.lanes = [
    { name: 'Rue Saint-Denis', road: 18510, points: [-1964,-3210,-1980,-3220] },
    { name: 'Rue des Carrières', road: 29732, points: [-1980,-3208,-1964,-3222] },
  ];
  for (const [name, deck] of [['Rue Saint-Denis', 0], ['Rue des Carrières', 314]]) {
    const p = await g.resolveTeleport({ x: -1972, z: -3215, name });
    assert.equal(p.deck, deck); assert.equal(p.distance, 0);
    await g.teleport(p);
  }
});

test('offline commit and failed roads leave the player untouched and allow retry', async () => {
  const g = game();
  const p = await g.resolveTeleport({ x: 100, z: 200 });
  for (const loader of [g.city, g.roads]) {
    loader.prepare = async () => { throw Error('offline'); };
    await assert.rejects(g.teleport(p), /load/);
    assert.equal(g.moving, false); assert.deepEqual(g.placed, []);
    loader.prepare = async () => {};
  }
  await g.teleport(p);
  assert.equal(g.placed.length, 1);
});

test('new selection and restart supersede even a late successful load', async () => {
  const g = game();
  for (const restart of [true, false]) {
    const p = await g.resolveTeleport({ x: 10, z: 10 });
    const late = Promise.withResolvers();
    g.roads.prepare = () => late.promise;
    const old = g.teleport(p);
    assert.ok(g.moving);
    g.roads.prepare = async () => {};
    if (restart) g.cancel(); else await g.resolveTeleport({ x: 25, z: 45 });
    late.resolve();
    await assert.rejects(old, /cancelled/);
    await assert.rejects(g.teleport(p));
    assert.deepEqual(g.placed, []);
  }
});

test('staging keeps both areas until release, rejects missing tiles and ignores aborted downloads', async () => {
  const cells = new Map([['0_0', { x: 5, z: -5 }], ['9_0', { x: 95, z: -5 }]]);
  let data = 'home';
  const s = createStream({ cells, size: 10, fetch: 20, near: 10, far: 30,
    load: async () => data, build: (_, v) => v, drop() {} });
  const home = new AbortController();
  await s.prepare(5, -5, 0, home.signal); home.abort();
  const late = Promise.withResolvers(); data = late.promise;
  const first = new AbortController();
  const old = s.prepare(95, -5, 0, first.signal); first.abort();
  const next = new AbortController();
  data = null;
  await assert.rejects(s.prepare(95, -5, 0, next.signal), /Missing/);
  data = 'new';
  await s.prepare(95, -5, 0, next.signal);
  late.resolve('stale'); await assert.rejects(old);
  s.update(5, -5);
  assert.equal(s.built.get('9_0').result, 'new'); assert.ok(s.ready(5, -5, 0));
  next.abort(); s.update(5, -5);
  assert.equal(s.built.size, 1); assert.ok(s.ready(5, -5, 0));
});

test('a shoreline landing avoids the edge clamp and faces into playable tiles', async () => {
  const g = game();
  g.city.keep = (x, z) => [Math.min(x, 97), z];
  g.city.hasTile = x => x < 100;
  g.traffic.lanes.push({ points: [100, -21, -100, -21], road: 2 });
  const p = await g.resolveTeleport({ x: 98, z: -20 });
  assert.ok(p.x <= 97 && p.heading > 0);
});

test('Compendium starts on open grass, falls back from a blocked bank and avoids railway tracks', async () => {
  const { startDrive } = await import('../src/city/drive-arrival.js');
  const g = game(2);
  const messages = [];
  const gps = { notice:(...args)=>messages.push(args) };
  const drive = (name, approach='') => startDrive(new URLSearchParams({drive:'10,3',place:name,approach}),g,gps);
  const trip = drive('Park');
  assert.equal(g.moving,true);
  await trip;
  assert.equal(g.moving,false);
  assert.deepEqual(g.placed[0], {x:20,z:6,heading:-Math.PI/2,deck:0});
  await drive('Railway','road');
  assert.equal(g.placed[1].z,-40);
  g.city.solids.canLand = ({z}) => z < 0;
  await drive('Bank');
  assert.deepEqual(g.placed[2],g.placed[1]);
  assert.match(messages.at(-1)[1],/23 m/);
  g.roads.prepare = async () => { throw Error('offline'); };
  await drive('Offline');
  assert.equal(g.placed.length,3);
  assert.equal(messages.at(-1)[0],'Trip cancelled');
  assert.equal(g.moving,false);
});
