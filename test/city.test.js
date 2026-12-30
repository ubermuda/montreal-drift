import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { UNIT, PROP } from '../src/city/format.js';
import { map, open, here } from './help/city.js';
import { createSolids, GIVES } from '../src/city/solid.js';
import { createCar, copyCar, step, STEP } from '../src/physics.js';
import { createLoop } from '../src/loop.js';
import { defaults } from '../src/params.js';

// Outside the middle, only the tiles around a landmark, where they have been built.
const nearMark = (t) => map.landmarks.some((l) => Math.hypot(l.x - t.x, l.z - t.z) < 300);
const tiles = map.tiles.filter((t) => !t.file.startsWith('outer/') || (nearMark(t) && here(t))).map((t) => ({ t, tile: open(t) }));

test('tiles read back whole: valid indices, props inside their tile', () => {
  for (const { t, tile } of tiles) {
    const n = tile.verts.length / 4;
    assert.ok(n > 0 && tile.index.length % 3 === 0 && tile.index.every((i) => i < n), t.file);
    assert.equal(tile.ringSizes.reduce((a, b) => a + b, 0) * 2, tile.corners.length);
    for (const p of tile.props) assert.ok(p.type < 9 && Math.abs(p.x) <= map.tileSize / 2 && Math.abs(p.z) <= map.tileSize / 2, `${t.file} ${JSON.stringify(p)}`);
  }
});

test('the ground covers every tile exactly once and faces up', () => {
  for (const { t, tile } of tiles) {
    let area = 0; let down = 0; const { verts: v, index } = tile;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [index[i] * 4, index[i + 1] * 4, index[i + 2] * 4];
      const kind = v[a + 3] >> 8; if (kind > 7 || kind === 5) continue;
      const up = ((v[b + 2] - v[a + 2]) * (v[c] - v[a]) - (v[b] - v[a]) * (v[c + 2] - v[a + 2])) / 2 / UNIT ** 2;
      area += up; if (up < 0) down -= up;
    }
    assert.ok(Math.abs(area / map.tileSize ** 2 - 1) < 0.002, `${t.file} covers ${area} m2`);
    // Rounding corners to 1/64 m can flip centimetre-wide slivers. A plane just below shows through those.
    assert.ok(down < 3, `${t.file} has ${down} m2 of ground facing down`);
  }
});

test('buildings are closed: every ground-level wall faces out', () => {
  // Signed volume of all building triangles is positive only if they face outwards.
  for (const { t, tile } of tiles) {
    let volume = 0; let walls = 0; const { verts: v, index } = tile;
    for (let i = 0; i < index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => index[i + k] * 4); if ((v[a + 3] >> 8) < 16) continue; walls++;
      volume += v[a] * (v[b + 1] * v[c + 2] - v[b + 2] * v[c + 1]) - v[a + 1] * (v[b] * v[c + 2] - v[b + 2] * v[c]) + v[a + 2] * (v[b] * v[c + 1] - v[b + 1] * v[c]);
    }
    assert.ok(volume > 0 || walls === 0, t.file); // a landmark has an outline here but no walls: its model draws them
  }
});

const RAD = Math.PI / 180; const p = defaults(); const GO = { throttle: 1, brake: 0, steer: 0, drift: false };
/** A city with one 80 m wall along z = 0 (the street is on the +z side) and whatever props are asked for. */
function lot({ wall = false, props = [], params }) {
  const solids = createSolids(1, undefined, params); const box = [[-40, 0], [40, 0], [40, -20], [-40, -20]].flat().map((v) => v * UNIT);
  solids.addTile({ ringSizes: wall ? [4] : [], corners: new Int16Array(wall ? box : []), props, streets: [] }, 0, 0); return solids;
}
const wholeCity = () => { const solids = createSolids(); for (const { t, tile } of tiles) solids.addTile(tile, t.x, t.z); return solids; };
const place = (x, z, heading, speed) => ({ ...createCar(), x, z, heading, travel: heading, speed });
/** Drives from a start; input is a function of the step number. Returns every state. */
function drive(solids, car, steps, input = () => GO, frame = () => STEP) {
  const log = []; const prev = createCar(); const loop = createLoop(STEP);
  while (log.length < steps) loop.advance(frame(), () => {
    if (log.length >= steps) return;
    copyCar(prev, car); step(car, input(log.length), p); solids.move(car, prev, STEP); log.push({ ...car });
  });
  return log;
}
const POLE = { type: PROP.SIGNAL, x: 0, z: 0, turn: 0, scale: 1 };

test('outlines run the way the collisions expect: the street side is free, the other side is a building', () => {
  for (const { t, tile } of tiles) {
    let s = 0; let area = 0; const c = tile.corners;
    for (const n of tile.ringSizes) { for (let i = 0; i < n; i++) { const a = (s + i) * 2; const b = (s + ((i + 1) % n)) * 2; area += c[a] * c[b + 1] - c[b] * c[a + 1]; } s += n; }
    assert.ok(area <= 0, t.file);
  }
});

test('nothing changes while nothing is touched', () => {
  const plan = (i) => ({ throttle: 1, brake: 0, steer: i > 150 && i < 200 ? 1 : 0, drift: i > 170 && i < 200 });
  const start = () => place(map.spawn.x, map.spawn.z, map.spawn.heading, 0); const bare = start();
  const solids = wholeCity(); const log = drive(solids, start(), 230, plan); assert.equal(solids.takeHit(), null);
  for (let i = 0; i < 230; i++) { step(bare, plan(i), p); assert.deepEqual(log[i], bare); }
});

test('a shallow scrape keeps most of the speed and turns the car along the wall', () => {
  for (const [angle, least] of [[10, 0.95], [20, 0.85], [30, 0.7], [45, 0.5]]) {
    const end = drive(lot({ wall: true }), place(10, 5 * Math.sin(angle * RAD) + 2.2, (90 - angle) * RAD, 80), 90).at(-1);
    assert.ok(end.speed > 80 * least, `${angle} degrees leaves ${end.speed} km/h`);
    assert.ok(Math.abs(end.heading / RAD - 90) < 6, `${angle} degrees ends up heading ${end.heading / RAD}`);
  }
});

test('a square hit bounces back straight', () => {
  const log = drive(lot({ wall: true }), place(0, 9, 0, 80), 70); const closest = Math.min(...log.map((c) => c.z));
  assert.ok(closest > 2 && log.at(-1).z > closest + 0.3, `${closest} then ${log.at(-1).z}`); assert.ok(Math.abs(log.at(-1).heading) < 0.02);
});

test('clipping a pole off centre spins the car, away from the middle more gently', () => {
  const end = (x) => drive(lot({ props: [POLE] }), place(x, 9, 0, 80), 90).at(-1);
  assert.ok(Math.abs(end(-0.4).heading) > 20 * RAD); assert.ok(end(-1.05).speed > 70); assert.equal(end(-1.4).heading, 0);
});

test('a parked car is shoved, slows the car down, and goes back on restart', () => {
  const solids = lot({ props: [{ type: PROP.CAR, x: 0, z: 0, turn: 90 * RAD, scale: 1 }] });
  const log = drive(solids, place(0.5, 9, 0, 80), 240); const [parked] = solids.cars;
  assert.ok(Math.min(...log.map((c) => c.speed)) < 55); assert.ok(Math.hypot(parked.x, parked.z) > 3);
  drive(solids, place(100, 100, 0, 0), 600, () => ({ ...GO, throttle: 0 })); assert.ok(!solids.moving(parked));
  solids.reset(); assert.deepEqual([parked.x, parked.z], [0, 0]);
});

test('a cone flies off, comes to rest on its side, hardly slows the car, and stands up again on restart', () => {
  const run = (speed) => { const s = lot({ props: [{ type: PROP.CONE, x: 0.3, z: 0, turn: 0, scale: 1 }] }); const log = drive(s, place(0, 6, 0, speed), 60, () => (speed > 20 ? GO : { ...GO, throttle: 0 })); return [s, log, s.cones[0]]; };
  const [solids, log, cone] = run(80); const free = drive(lot({}), place(0, 6, 0, 80), 60);
  assert.ok(cone.tilt > 0 && Math.hypot(cone.x, cone.z) > 3); const lost = free.at(-1).speed - log.at(-1).speed; assert.ok(lost > 0 && lost < 3, `lost ${lost} km/h`);
  drive(solids, place(100, 100, 0, 0), 900, () => ({ ...GO, throttle: 0 }));
  assert.ok(!solids.moving(cone)); assert.ok(Math.abs(Math.cos(cone.tilt) + 0.257) < 0.01 && cone.y > 0.2 && cone.y < 0.4, `tilt ${cone.tilt}, height ${cone.y}`);
  solids.reset(); assert.deepEqual([cone.x, cone.y, cone.z, cone.tilt], [0, 0, 0, 0].map((v, i) => (i ? v : 0.3)));
});

test('lamps and trees: a tap leaves no mark, a knock leaves them leaning, a fast hit snaps them, restart mends them', () => {
  const idle = () => ({ ...GO, throttle: 0 });
  for (const [type, dents, snaps] of [[PROP.LAMP, 30, 60], [PROP.BARE_TREE, 45, 85], [PROP.CONIFER, 40, 85]]) {
    const run = (speed) => { const s = lot({ props: [{ type, x: 0.2, z: 0, turn: 1, scale: 1 }] }); const log = drive(s, place(0, 3.4, 0, speed), 40, () => GO); const [p] = s.hurt; drive(s, place(100, 100, 0, 0), 900, idle); return { s, log, p, last: log.at(-1) }; };
    { const s = lot({ props: [{ type, x: 0.2, z: 0, turn: 1, scale: 1 }] }); drive(s, place(0, 2.6, 0, 8), 60, (i) => ({ ...GO, throttle: i < 30 ? 0.3 : 0 })); assert.equal(s.hurt.size, 0); }
    const bent = run(dents); assert.ok(!bent.p.broken && bent.p.lz < -0.03 && bent.p.lz > -0.5, `${type} leans ${bent.p.lz}`); assert.ok(bent.last.z > 1.9); assert.ok(!bent.s.moving(bent.p));
    const cut = run(snaps); assert.ok(cut.p.broken && cut.p.tilt === GIVES[type].lies && !cut.s.moving(cut.p)); assert.ok(cut.last.z < -0.5, `${type}: stopped at ${cut.last.z}`);
    const after = cut.log.map((c) => c.speed); const lost = Math.max(...after.slice(1).map((v, i) => after[i] - v)); assert.ok(lost > 18 && lost < snaps * 0.6, `${type} costs ${lost} km/h`);
    assert.equal(cut.s.takeFalls().length > 0, true);
    drive(cut.s, place(0.2, 4, 0, 50), 60); assert.equal(cut.s.takeFalls().length, 0); // the stump stops nobody
    cut.s.reset(); assert.ok(!cut.p.broken && cut.p.damage === 0); assert.ok(drive(cut.s, place(0.2, 4, 0, 20), 60).at(-1).z > 1.9);
  }
});

test('a hydrant bursts at town speed, flies up, lands on its side, and costs a little speed', () => {
  const make = () => lot({ props: [{ type: PROP.HYDRANT, x: 0.2, z: 0, turn: 0, scale: 1 }] }); const idle = () => ({ ...GO, throttle: 0 });
  const slow = make(); drive(slow, place(0, 2.9, 0, 12), 60, idle); assert.ok(![...slow.hurt].some((p) => p.broken));
  const s = make(); const log = drive(s, place(0, 6, 0, 60), 40); const free = drive(lot({}), place(0, 6, 0, 60), 40); const [p] = s.hurt; assert.ok(p.broken && p.up > 0.5, `up ${p.up}`);
  const lost = free.at(-1).speed - log.at(-1).speed; assert.ok(lost > 8 && lost < 18, `lost ${lost}`);
  drive(s, place(100, 100, 0, 0), 600, idle); assert.ok(!s.moving(p) && p.up === 0 && p.tilt === GIVES[PROP.HYDRANT].lies); s.reset(); assert.ok(!p.broken && p.up === 0);
});

test('knock after knock brings a lamp down', () => {
  const s = lot({ props: [{ type: PROP.LAMP, x: 0, z: 0, turn: 0, scale: 1 }] }); let knocks = 0;
  while (!([...s.hurt][0]?.broken) && knocks < 20) { drive(s, place(0, 3, 0, 34), 60); knocks++; }
  assert.ok(knocks > 1 && knocks < 8, `${knocks} knocks`);
});

test('nothing is ever driven through, at any speed or angle', () => {
  for (const speed of [30, 90, 200]) for (let a = -80; a <= 80; a += 8) {
    const at = (r) => place(Math.sin(a * RAD) * r, Math.cos(a * RAD) * r, a * RAD, speed);
    for (const c of drive(lot({ wall: true }), at(12), 240)) assert.ok(c.z > 0.8, `behind the wall: ${speed} km/h, ${a} degrees`);
    for (const c of drive(lot({ props: [POLE] }), at(9), 60)) assert.ok(Math.hypot(c.x, c.z) > 0.95, `through the pole: ${speed} km/h, ${a} degrees`);
  }
});

test('crashes come out the same at 30, 60, 144 fps and with uneven frames', () => {
  const props = [{ ...POLE, x: 20, z: 3 }, { type: PROP.CAR, x: -14, z: 2, turn: 0.1, scale: 1 }, ...[-22, -6, 14, 26].map((x, i) => ({ type: PROP.LAMP - (i % 2) * 2, x, z: 3.5, turn: i, scale: 1 })), { type: PROP.HYDRANT, x: 3, z: 6, turn: 0, scale: 1 }, ...[0, 2, 4].map((x) => ({ type: PROP.CONE, x, z: 4, turn: 0, scale: 1 }))]; let n = 0;
  const plan = (i) => ({ ...GO, steer: Math.sin(i / 60), drift: i % 200 > 140 });
  const run = (frame) => { const s = lot({ wall: true, props }); return [drive(s, place(8, 6, 1.1, 90), 900, plan, frame), s.cars.map((c) => [c.x, c.z, c.yaw]), s.cones.map((c) => [c.x, c.y, c.z, c.tilt]), [...s.hurt].map((q) => [q.x, q.damage, q.lx, q.lz, q.tilt, q.dirX, q.dirZ])]; };
  const base = run(); assert.notDeepEqual(base[1][0], [-14, 2, 0.1 - Math.PI / 2]); assert.ok(base[2].some((c) => c[3] !== 0)); assert.ok(base[3].length > 0);
  for (const f of [() => 1 / 30, () => 1 / 60, () => 1 / 144, () => [0.004, 0.031, 0.017, 0.05][n++ % 4]]) assert.deepEqual(run(f), base);
});

test('ten minutes of reckless driving downtown never ends inside a building or flings the car', () => {
  let seed = 7; const random = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const spots = tiles.flatMap(({ tile }) => tile.streets.filter((s) => s[0]).map((s) => s[3])); const solids = wholeCity(); let hits = 0;
  for (let run = 0; run < 60; run++) {
    const l = spots[Math.floor(random() * spots.length)]; const car = place((l[0] + l[2]) / 2, (l[1] + l[3]) / 2, random() * 6.3, 0); let keys = GO; let last = { ...car };
    if (solids.indoors(car.x, car.z)) continue; // a street that runs under a building
    for (const c of drive(solids, car, 1200, (i) => { if (i % 60 === 0) keys = { throttle: +(random() < 0.85), brake: +(random() < 0.12), steer: Math.round(random() * 2 - 1), drift: random() < 0.4 }; return keys; })) {
      assert.ok(Number.isFinite(c.x + c.z + c.heading + c.speed) && Math.hypot(c.x - last.x, c.z - last.z) < 0.9, `jumped ${Math.hypot(c.x - last.x, c.z - last.z)} m`);
      assert.ok(!solids.indoors(c.x, c.z), `inside a building at ${c.x}, ${c.z}`); last = c;
    }
    if (solids.takeHit()) hits++;
  }
  assert.ok(hits > 30, `${hits} runs hit something`);
});

test('ramming every parked car downtown: all come to rest, none inside a building', () => {
  // Some are parked touching each other. Those once kept waking each other for ever and froze the page.
  const solids = wholeCity();
  for (const c of solids.cars) { const { x, z, yaw } = c.home; drive(solids, place(x + Math.sin(yaw) * 9, z + Math.cos(yaw) * 9, yaw, 90), 60); }
  drive(solids, place(map.spawn.x, map.spawn.z, 0, 0), 1200, () => ({ ...GO, throttle: 0 }));
  assert.equal(solids.cars.filter((c) => solids.moving(c)).length, 0);
  assert.equal(solids.cars.filter((c) => solids.indoors(c.x, c.z)).length, 0);
  assert.ok(solids.cars.filter((c) => c.x !== c.home.x).length > 500);
});

test('every cone downtown can be hit, comes to rest, and never ends up inside a building', () => {
  const solids = wholeCity(); let n = 0;
  for (const o of solids.cones) { const h = n++; const x = o.x + Math.sin(h) * 5; const z = o.z + Math.cos(h) * 5; if (!solids.indoors(x, z)) drive(solids, place(x, z, h, 70), 60); }
  drive(solids, place(map.spawn.x, map.spawn.z, 0, 0), 1200, () => ({ ...GO, throttle: 0 }));
  assert.ok(solids.cones.filter((o) => o.tilt !== 0).length > 150);
  assert.equal(solids.cones.filter((o) => solids.moving(o)).length, 0); assert.equal(solids.cones.filter((o) => solids.indoors(o.x, o.z)).length, 0);
});

test('street names follow the car', () => {
  const solids = wholeCity();
  assert.equal(solids.street(map.spawn.x, map.spawn.z), 'Boulevard René-Lévesque Ouest');
});

test('landmarks: the generic building is gone, and the walls of the model can be hit', () => {
  assert.deepEqual(map.landmarks.map((l) => l.model).sort(), ['avenue', 'basilica', 'bell', 'bourse', 'canadiens1', 'canadiens2', 'canadiens3', 'cathedral', 'champlain', 'chapel', 'chum', 'cibc', 'cityhall', 'clock', 'cross', 'deloitte', 'desjardins', 'gauchetiere', 'habitat', 'hydro', 'kpmg', 'maestriaA', 'maestriaB', 'maisonneuve', 'manuvie', 'marche', 'mcgill1501', 'nationale', 'olympictower', 'pelletier', 'phillips', 'placedarmes', 'radiocanada', 'rene1250', 'ring', 'royale', 'skyla', 'stadium', 'sunlife', 'theatre', 'viau', 'victoria', 'villemarie', 'windsor']);
  const solids = wholeCity();
  for (const l of map.landmarks) {
    if (!tiles.some(({ t }) => Math.abs(t.x - l.x) <= 125 && Math.abs(t.z - l.z) <= 125)) continue; // its tile has not been built here
    const c = Math.cos(l.turn); const s = Math.sin(l.turn); const world = (f, r) => [l.x + c * f + s * r, l.z - s * f + c * r];
    if (l.model === 'ring') { assert.ok(!solids.indoors(l.x, l.z), 'the Ring hangs over open ground'); continue; }
    const within = (g, f, r) => g.reduce((odd, [a, b], i) => { const [c2, d] = g[(i + 1) % g.length]; return (b > r) !== (d > r) && f < a + ((r - b) * (c2 - a)) / (d - b) ? !odd : odd; }, false);
    for (const g of l.blocks?.filter((b) => b[0] < 2).map((b) => b[2]) ?? [l.ring]) { // the middle of every part that stands on the ground, unless it is L-shaped
      const [f, r] = l.blocks ? [0, 1].map((k) => g.reduce((sum, q) => sum + q[k], 0) / g.length) : [0, 0]; if (l.blocks && !within(g, f, r)) continue;
      assert.ok(solids.indoors(...world(f, r)), `${l.model} can be driven through`);
    }
    if (l.model === 'villemarie') continue; // keeps its mapped towers
    const ring = l.ring.map(([f, r]) => world(f, r)); const edge = (x, z) => Math.min(...ring.map(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; const [u, w] = [bx - ax, bz - az]; const k = Math.max(0, Math.min(1, ((x - ax) * u + (z - az) * w) / (u * u + w * w || 1))); return Math.hypot(ax + u * k - x, az + w * k - z); }));
    const inside = (x, z) => Math.hypot(x - l.x, z - l.z) < 200 && ring.reduce((odd, [ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; return (az > z) !== (bz > z) && x < ax + ((z - az) * (bx - ax)) / (bz - az) ? !odd : odd; }, false) && edge(x, z) > 1;
    for (const { t, tile } of tiles) for (let v = 0; v < tile.verts.length; v += 4) {
      if (tile.verts[v + 3] >> 8 >= 16) assert.ok(!inside(t.x + tile.verts[v] / UNIT, t.z + tile.verts[v + 2] / UNIT), `a generic wall stands inside ${l.model}`);
    }
    // Drive at the middle of every long wall from 6 m outside: the car must stay out.
    l.ring.forEach(([ax, ar], i) => {
      const [bx, br] = l.ring[(i + 1) % l.ring.length]; const long = Math.hypot(bx - ax, br - ar); if (long < 6) return;
      for (const side of [1, -1]) {
        const n = [(br - ar) / long * side, (ax - bx) / long * side]; const [x, z] = world((ax + bx) / 2 + n[0] * 6, (ar + br) / 2 + n[1] * 6); const [wx, wz] = world((ax + bx) / 2, (ar + br) / 2);
        if ([0, 1, 2, 3, 4, 5, 6, 7, 8].some((k) => solids.indoors(x + (k && 2.5) * Math.cos(k * 0.785), z + (k && 2.5) * Math.sin(k * 0.785)))) continue; // no room for a car to start there
        const end = drive(solids, place(x, z, Math.atan2(-(wx - x), -(wz - z)), 60), 60);
        for (const p2 of end) assert.ok(!solids.indoors(p2.x, p2.z), `drove into ${l.model}`);
      }
    });
  }
});

test('two wedged cars on the edge of a grid square do not hang the game', () => {
  // From a real freeze: the resting car is pushed over the edge at x = 0 and back again within one check against the other.
  const solids = lot({ props: [{ type: PROP.CAR, x: 0, z: 0, turn: 0, scale: 1 }, { type: PROP.CAR, x: 0, z: 40, turn: 0, scale: 1 }] }); const [a, b] = solids.cars;
  const far = { ...createCar(), x: 200, z: 200 }; const near = { ...createCar(), x: 2.5 };
  solids.move({ ...near }, near, STEP); assert.ok(solids.moving(a)); // touched, so awake
  Object.assign(a, { x: -0.8979501521464, z: 12.663810166618, yaw: 2.8292038876841454, vx: 0, vz: 0, w: 0, still: 0, jam: 0 });
  Object.assign(b, { x: 0.1477956796177, z: 11.0147312093495, yaw: -0.3268989064793792, vx: 0, vz: 0, w: 0, still: 0, jam: 1000 });
  solids.join(a); solids.join(b); vm.runInNewContext('go()', { go: () => solids.move({ ...far }, far, STEP) }, { timeout: 3000 });
  for (const c of [a, b]) assert.ok(Math.hypot(c.x, c.z - 12) < 3);
});

test('live collision settings change rebound and the strength of a lamp already loaded', () => {
  const params = defaults();
  const wall = lot({ wall: true, params });
  function rebound(value) {
    params.rebound = value;
    wall.reset();
    return Math.max(...drive(wall, place(0, 9, 0, 80), 70).map(c => c.pushZ));
  }
  assert.ok(rebound(1) > rebound(0) + 1);
  const lamp = lot({ props: [{ type: PROP.LAMP, x: 0.2, z: 0, turn: 1, scale: 1 }], params });
  for (const strength of [2, 0.5]) {
    lamp.reset();
    params.postStrength = strength;
    drive(lamp, place(0, 3.4, 0, 40), 40);
    assert.equal([...lamp.hurt][0].broken, strength === 0.5);
  }
});
