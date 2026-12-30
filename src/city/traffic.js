// Moving traffic. Plain maths, no three.js, no clock, its own seeded dice: the same drive always meets the same cars.
//
// Cars run on the lanes of roads.json (tools/map/make_roads.py). They follow the car in front, brake for anything in
// their way, obey the traffic lights, and take turns at junctions: a car may only enter one when nobody whose path
// crosses its own is still inside and there is room for it on the far side. So junctions never lock up.
//
// Only the area around the player has traffic, so the size of the map costs nothing. Cars come and go out of sight.
// Once touched, a car belongs to the collision code (solid.js), exactly like a parked car that got shoved. When it has
// come to rest its driver pulls back into the lane, or gives up if the hit was hard or the car faces the wrong way.
import { gradePull } from './npc-gravity.js';
import { withStats } from './vehicle-stats.js';
import { EMERGENCY, createDispatch, yieldSpeed } from './emergency.js';
import { plow, garbage, tractor } from './fleet.js';
import { createTractors } from './tractors.js';
import { CIVILIANS, civilianVariant } from './civilian.js';
import { createBody } from './solid.js';

/** hl, hw: half length and width in metres. often: relative weight. Optional roads restrict spawning and guide turns. */
const BASE_KINDS = [
  withStats({ name: 'car', hl: 2.15, hw: 0.88, often: 0.5 }), withStats({ name: 'taxi', rate: 'taxiRate', hl: 2.15, hw: 0.88, often: 0.17 }),
  withStats({ name: 'suv', hl: 2.3, hw: 0.94, often: 0.18 }), withStats({ name: 'van', hl: 2.75, hw: 1, often: 0.15 }),
  withStats({ name: 'bus', rate: 'busRate', hl: 5.95, hw: 1.25, often: 0.065, roads: ['primary', 'secondary', 'trunk'], axle: 3 }),
  plow, garbage, tractor, ...EMERGENCY,
];
export const KINDS = [...BASE_KINDS, ...CIVILIANS];
/** Cruising speed in km/h and how busy each kind of street is. Quiet streets stay mostly free for drifting. */
const STREETS = {
  motorway: [70, 1], trunk: [70, 1], primary: [50, 1], secondary: [50, 1], tertiary: [40, 0.5], residential: [32, 0.28], unclassified: [32, 0.28], living_street: [22, 0.1],
};
const RANK = ['living_street', 'unclassified', 'residential', 'tertiary', 'secondary', 'primary', 'trunk', 'motorway'];
const stoppingDistance = (c, deceleration) => c.speed ** 2 / (2 * deceleration);
const GREEN = 11; const AMBER = 2; const HALF = 14.5; // seconds; HALF is one direction's share, with a moment of all red
const FAR = 320; const GONE = 360; // metres from the player where cars appear and are dropped
const HAZY = 270; // from here on a car may appear in plain view: it is a speck in the fog
const THINK = 6; // steps between two looks at the road
const AXLE = 1.3; // front and rear wheels, metres from the middle
const BACK = 5; // metres driven to steer (most of the way) back into the lane
const WRECKED = 7; // a hit that changes a car's speed by more than this, in m/s, ends its trip

const wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));

function pickKind(lane, roll, tuning, live) {
  const weight = k => {
    if (live && k.name === 'bus') return 0;
    const rate = k === plow ? 'winterRate' : EMERGENCY.includes(k) ? 'emergencyRate' : k.rate;
    return k.often * (tuning[rate] ?? 1);
  };
  const eligible = BASE_KINDS.filter((k) => !k.roads || k.roads.includes(lane.kind));
  let pick = roll * eligible.reduce((sum, k) => sum + weight(k), 0);
  for (const k of eligible) {
    const span = weight(k);
    if (pick < span) return KINDS.indexOf(civilianVariant(k, pick / span, tuning.civilianVariety));
    pick -= span;
  }
  return 0;
}

function path(points) {
  const at = [0]; for (let i = 2; i < points.length; i += 2) at.push(at.at(-1) + Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]));
  return { points, at, length: at.at(-1), cars: [] };
}
/** The point s metres along a path; before its start and past its end it runs straight on. */
function along(p, s, out) {
  const { at, points } = p; let i = 1; while (i < at.length - 1 && at[i] < s) i++;
  const t = (s - at[i - 1]) / (at[i] - at[i - 1]); const k = i * 2;
  out.x = points[k - 2] + (points[k] - points[k - 2]) * t; out.z = points[k - 1] + (points[k + 1] - points[k - 1]) * t; return out;
}
const direction = (p, end) => { const q = p.points; const k = end ? q.length - 4 : 0; return Math.atan2(q[k + 3] - q[k + 1], q[k + 2] - q[k]); };

/** A line moved to the right of its direction of travel, corners mitred. */
function shifted(line, offset) {
  const out = []; const n = line.length / 2;
  const side = (i) => { const dx = line[i * 2 + 2] - line[i * 2]; const dz = line[i * 2 + 3] - line[i * 2 + 1]; const d = Math.hypot(dx, dz) || 1; return [-dz / d, dx / d]; };
  for (let i = 0; i < n; i++) {
    const [ax, az] = side(Math.max(0, i - 1)); const [bx, bz] = side(Math.min(n - 2, i));
    const k = offset / Math.max(0.5, 1 + ax * bx + az * bz); out.push(line[i * 2] + (ax + bx) * k, line[i * 2 + 1] + (az + bz) * k);
  }
  return out;
}

/**
 * Lanes, and the turns that join them across junctions. They come and go in squares (stream.js), each a part of the map with
 * every street that runs through it or touches one of its junctions. A lane whose end junction is not here yet has no turns.
 */
function createNetwork(scale) {
  const junctions = new Map(); const roads = new Map(); const squares = new Map(); // by number; a road is { lanes, spots, uses }
  function lay(road, r) {
    const lanes = []; const groups = []; const spots = [];
    const line = road.line.map((v) => v * scale); const back = []; for (let i = line.length - 2; i >= 0; i -= 2) back.push(line[i], line[i + 1]);
    for (const way of [1, -1]) {
      const mine = road.lanes.filter((l) => l[0] === way); const [from, to] = way > 0 ? [road.from, road.to] : [road.to, road.from];
      const group = mine.map(([, offset], k) => Object.assign(path(shifted(way > 0 ? line : back, offset * scale)), {
        road: r, k, name: road.name, kind: road.kind, junction: undefined, limit: STREETS[road.kind][0] / 3.6, busy: STREETS[road.kind][1], rank: RANK.indexOf(road.kind), turns: [],
      }));
      if (group.length) { lanes.push(...group); groups.push({ group, from: String(from), to: String(to) }); }
    }
    for (const lane of lanes) for (let s = 6; s < lane.length - 6; s += 12) { const p = along(lane, s, {}); spots.push({ lane, s, x: p.x, z: p.z }); }
    return { lanes, groups, spots, uses: 0 };
  }
  /** The ways through a junction, once all its streets are there. */
  function connect(j) {
    j.busiest = Math.max(...j.arriving.map((g) => g[0].rank));
    for (const from of j.arriving) {
      const came = direction(from[0], true); const n = from.length;
      const exits = j.leaving.filter((g) => g[0].road !== from[0].road).map((to) => ({ to, turn: wrap(direction(to[0], false) - came) })).filter((e) => Math.abs(e.turn) < 2.3);
      if (!exits.length) exits.push(...j.leaving.map((to) => ({ to, turn: wrap(direction(to[0], false) - came) }))); // nowhere else to go: turn round
      if (!exits.length) continue; // a one-way street that ends here, see deadEnd()
      const join = (lane, { to, turn }) => {
        const right = turn > 0.6; const left = turn < -0.6; const exit = to[right ? 0 : left ? to.length - 1 : Math.min(lane.k, to.length - 1)];
        const a = lane.points.slice(-2); const b = exit.points.slice(0, 2); const da = direction(lane, true); const db = direction(exit, false); const gap = Math.hypot(b[0] - a[0], b[1] - a[1]) || 0.01;
        const pull = gap * 0.39; const c = [a[0], a[1], a[0] + Math.cos(da) * pull, a[1] + Math.sin(da) * pull, b[0] - Math.cos(db) * pull, b[1] - Math.sin(db) * pull, b[0], b[1]]; const pts = [];
        for (let i = 0; i <= 14; i++) { const t = i / 14; const u = 1 - t; for (const k of [0, 1]) pts.push(u ** 3 * c[k] + 3 * u * u * t * c[k + 2] + 3 * u * t * t * c[k + 4] + t ** 3 * c[k + 6]); }
        const bend = Math.abs(turn); const straight = Math.min(lane.limit, exit.limit);
        const limit = bend < 0.35 ? straight : Math.min(straight, Math.max(4.2, Math.sqrt((2.8 * gap) / (2 * Math.sin(Math.min(Math.PI, bend) / 2)))));
        // Without lights, the smaller street slows down for the bigger one, and equals slow down for each other.
        const yields = !j.lights && j.arriving.length > 1 && j.leaving.length > 1 && (lane.rank < j.busiest || j.arriving.filter((g) => g[0].rank === lane.rank).length > 2);
        lane.turns.push(Object.assign(path(pts), { turn: true, from: lane, exit, junction: j, limit, entry: yields ? Math.min(limit, 3.8) : limit, likely: bend < 0.6 ? 3 : 1, crossing: new Map() }));
      };
      for (const lane of from) {
        // Right turns from the kerb lane, left turns from the inside lane, straight on from any.
        const mine = exits.filter((e) => (e.turn > 0.6 ? lane.k === 0 : e.turn < -0.6 ? lane.k === n - 1 : true));
        for (const e of mine.length ? mine : [exits.reduce((a, b) => (Math.abs(b.turn) < Math.abs(a.turn) ? b : a))]) join(lane, e);
      }
    }
  }
  return {
    all: () => ({ junctions: [...junctions.values()], lanes: [...roads.values()].flatMap((r) => r.lanes), spots: [...roads.values()].flatMap((r) => r.spots) }),
    has: (name) => squares.has(name),
    /** part: { junctions, roads }, each a list or an object by number. */
    add(name, part) {
      const fresh = [];
      for (const [n, [x, z, lights, bearing]] of Object.entries(part.junctions)) {
        const j = { x: x * scale, z: z * scale, lights: !!lights, bearing, shift: (n * 7.3) % (HALF * 2), held: new Map(), waiting: new Set(), arriving: [], leaving: [], busiest: 0 }; junctions.set(n, j); fresh.push(j);
      }
      for (const [n, road] of Object.entries(part.roads)) {
        let r = roads.get(n); if (!r) roads.set(n, r = lay(road, +n)); r.uses++;
        for (const { group, from, to } of r.groups) {
          if (to in part.junctions) { const j = junctions.get(to); j.arriving.push(group); for (const lane of group) lane.junction = j; }
          if (from in part.junctions) junctions.get(from).leaving.push(group);
        }
      }
      fresh.forEach(connect); squares.set(name, { junctions: Object.keys(part.junctions), roads: Object.keys(part.roads) });
    },
    /** Returns the paths that no longer lead anywhere, as a Set. */
    drop(name) {
      const gone = new Set(); const { junctions: js, roads: rs } = squares.get(name); squares.delete(name);
      for (const n of js) { const j = junctions.get(n); junctions.delete(n); for (const g of j.arriving) for (const lane of g) { for (const t of lane.turns) gone.add(t); lane.turns.length = 0; lane.junction = undefined; } }
      for (const n of rs) { const r = roads.get(n); if (--r.uses) continue; roads.delete(n); for (const lane of r.lanes) gone.add(lane); }
      return gone;
    },
  };
}

/** A lane into a junction that no street leaves: the map has a few one-way streets like that. Traffic keeps out of them. */
const deadEnd = (lane) => !!lane.junction && !lane.turns.length;

/** Do two ways through a junction come too close for two cars at once? */
function cross(a, b) {
  if (a === b || a.from === b.from) return false; // these follow each other instead
  let known = a.crossing.get(b);
  if (known === undefined) {
    known = false; const p = a.points; const q = b.points;
    for (let i = 0; i < p.length && !known; i += 2) for (let k = 0; k < q.length; k += 2) if (Math.hypot(p[i] - q[k], p[i + 1] - q[k + 1]) < 2.6) { known = true; break; }
    a.crossing.set(b, known); b.crossing.set(a, known);
  }
  return known;
}

/** map: the whole street network at once, or null when it comes in squares through add() and drop(). */
export function createTraffic(map, solids, { scale = 1, seed = 1, bridge, sidewalks = new Set(), params = {} } = {}) {
  let surface = 1;
  const hardBrake = c => c.stats.brake * surface;
  const pull = c => c.stats.accel * Math.min(1, surface);
  // Plan normal stops at 40% of the available emergency braking rate.
  const comfort = c => hardBrake(c) * 0.4;
  // Approach at a quarter of maximum braking, leaving margin for traffic.
  // v² = u² + 2ad. Grip scales lateral acceleration, hence squared corner speed.
  const approach = (c, distance, entry = 0) =>
    Math.sqrt(entry ** 2 * c.stats.grip * surface + 0.5 * hardBrake(c) * Math.max(0, distance));
  const busKind = KINDS.findIndex(k => k.name === 'bus');
  let live = null;
  const placed = new Map(); // Do not replay a fix when a bus drives out of range.
  const sweepers = createTractors(sidewalks, solids, KINDS.indexOf(tractor), seen);
  const dispatch = createDispatch(seed);
  let responding = null, tuning = params, roadConditions = null;
  const network = createNetwork(scale); let junctions = []; let lanes = []; let spots = []; const cars = []; let near = []; let nearX = Infinity; let nearZ = 0;
  const changed = () => { ({ junctions, lanes, spots } = network.all()); nearX = Infinity; };
  if (map) { network.add('all', map); changed(); }
  let dice = seed; let tick = 0; let made = 0;
  const random = () => { dice = (dice + 0x6d2b79f5) | 0; let t = Math.imul(dice ^ (dice >>> 15), 1 | dice); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const player = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0, hl: 1.85, hw: 0.63 }; const blocks = [player];
  const a = {}; const b = {};

  // --- Traffic lights: at each junction the main road and the side road take turns.
  const axisOf = (j, bearing) => (Math.abs(Math.sin(bearing - j.bearing)) < Math.SQRT1_2 ? 0 : 1);
  function light(j, axis) {
    const t = (tick / 120 + j.shift + (axis ? HALF : 0)) % (HALF * 2); return t < GREEN ? 'green' : t < GREEN + AMBER ? 'amber' : 'red';
  }

  // --- Where a car is
  function ahead(c, s, out) {
    let p = c.path; if (s < 0 && c.last) return along(c.last, c.last.length + s, out);
    for (const next of c.route) { if (s <= p.length) break; s -= p.length; p = next; }
    return along(p, s, out);
  }
  function pose(c, dt) {
    ahead(c, c.s + c.axle, a); ahead(c, c.s - c.axle, b);
    const x = (a.x + b.x) / 2 + c.offX; const z = (a.z + b.z) / 2 + c.offZ; const yaw = Math.atan2(-(a.x - b.x), -(a.z - b.z)) + c.offYaw;
    if (dt && c.y) {
      // Advance lane reservations as usual, but no steering in midair.
      // Keep the difference as the existing recovery offset after landing.
      c.offX += c.x + c.vx*dt - x;
      c.offZ += c.z + c.vz*dt - z;
      c.offYaw += wrap(c.yaw - yaw);
      c.px = c.x; c.pz = c.z; c.pyaw = c.yaw;
      c.x += c.vx*dt; c.z += c.vz*dt; c.w = 0;
      if (bridge) c.deck = bridge.trafficDeck(c.path,c.x,c.z);
      solids.join(c,dt);
      return;
    }
    if (dt) { c.vx = (x - c.x) / dt; c.vz = (z - c.z) / dt; c.w = wrap(yaw - c.yaw) / dt; c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; }
    else Object.assign(c, { px: x, pz: z, vx: 0, vz: 0, w: 0, pyaw: yaw });
    if (bridge) c.deck = bridge.trafficDeck(c.path, x, z);
    c.x = x; c.z = z; c.yaw = dt ? c.pyaw + wrap(yaw - c.pyaw) : yaw; solids.join(c,dt);
  }
  // Only change an uncommitted turn. A fresh report can be several
  // intersections ahead after a local collision or a red light.
  function towardFix(c) {
    if (!c.fix || c.path === c.fix.lane || c.path.turn || c.asking || c.granted) return false;
    const queue = [...c.path.turns], visited = new Set([c.path]);
    const first = new Map();
    for (let i = 0; i < queue.length && i < 96; i++) {
      const turn = queue[i], lane = turn.exit;
      if (visited.has(lane)) continue;
      visited.add(lane);
      const start = first.get(turn) ?? turn;
      if (lane === c.fix.lane) {
        c.route = [start, start.exit];
        return true;
      }
      for (const next of lane.turns) {
        if (!first.has(next)) first.set(next, start);
        queue.push(next);
      }
    }
    return false;
  }
  function plan(c) { // on entering a lane: which way at its end?
    if (c.stm && towardFix(c)) return;
    const open = c.path.turns.filter((t) => !deadEnd(t.exit)); let turns = open.length ? open : c.path.turns;
    const roads = KINDS[c.kind].roads;
    if (roads) {
      // Follow the main street where possible. At its end use a legal exit instead of vanishing.
      const major = turns.filter((t) => roads.includes(t.exit.kind));
      const straight = major.filter((t) => t.likely > 1);
      if (major.length) turns = straight.length ? straight : major;
    }
    let total = 0; for (const t of turns) total += t.likely;
    let pick = random() * total; const t = turns.find((o) => (pick -= o.likely) < 0) ?? turns.at(-1); c.route = t ? [t, t.exit] : [];
  }

  // --- Coming and going
  function letGo(c) { c.asking?.waiting.delete(c); c.asking = null; for (const t of c.holds) t.junction.held.delete(c); c.holds.length = 0; c.granted = c.ready = false; }
  function hold(c, turn) { c.granted = true; c.holds.push(turn); turn.junction.held.set(c, turn); }
  function offRoad(c) { letGo(c); const i = c.path.cars.indexOf(c); if (i >= 0) c.path.cars.splice(i, 1); }
  function remove(c) {
    if (c === responding) { dispatch.reset(); responding = null; }
    offRoad(c); solids.leave(c); cars.splice(cars.indexOf(c), 1);
  }
  /** Can the player see this spot? Not behind them, not behind a building, not deep in the fog. */
  function seen(x, z) {
    const dx = x - player.x; const dz = z - player.z; const d = Math.hypot(dx, dz); if (d > HAZY) return false;
    if (d > 60 && -dx * Math.sin(player.yaw) - dz * Math.cos(player.yaw) < -0.2 * d) return false;
    for (let s = 6; s < d - 3; s += 6) if (solids.indoors(player.x + (dx * s) / d, player.z + (dz * s) / d)) return false;
    return true;
  }
  function spawn(anywhere) {
    const spot = near[Math.floor(random() * near.length)]; const chance = random(); const roll = random(); if (!spot || chance > spot.lane.busy) return;
    const { lane, s, x, z } = spot; const d = Math.hypot(x - player.x, z - player.z); if (d < (anywhere ? 32 : 60) || d > FAR || deadEnd(lane) || solids.indoors(x, z)) return;
    if (lane.cars.some((o) => Math.abs(o.s - s) < 15) || blocks.some((o) => Math.hypot(o.x - x, o.z - z) < 9) || (!anywhere && seen(x, z))) return;
    const kind = pickKind(lane, roll, tuning, live);
    insert(lane, s, kind);
  }

  function insert(lane, s, kind, observation) {
    const { hl, hw, mass, stats, pace = 1 } = KINDS[kind];
    const c = Object.assign(createBody(hl, hw, mass, stats), {
      id: made++, kind, long: hl, axle: KINDS[kind].axle ?? AXLE, paint: Math.floor(random() * 997), eager: (0.88 + random() * 0.24) * pace, state: 'drive', path: lane, last: null, route: [], s, speed: 0, push: 0, room: 1e9,
      offX: 0, offZ: 0, offYaw: 0, asking: null, holds: [], granted: false, ready: false, asked: 0, stuck: 0, rest: 0, braking: false,
    });
    c.speed = Math.min(stats.topSpeed / 3.6, lane.limit * pace * (tuning.trafficSpeed ?? 1), approach(c, lane.length - s - 6));
    if (observation) {
      c.stm = observation;
      c.speed = Math.min(c.speed, observation.speed ?? c.speed);
    }
    lane.cars.push(c); plan(c); pose(c, 0); c.hadX = c.vx; c.hadZ = c.vz; cars.push(c);
  }

  // A full snapshot replaces the simulated bus population. Keep the physics
  // body between fixes, including when hit. Never snap it onto the player.
  function placeBuses(count) {
    if (!live.length) return;
    for (const { lane, s, x, z, row } of live) {
      if (placed.get(row.id) === row.timestamp || !lanes.includes(lane) || deadEnd(lane)) continue;
      const d = Math.hypot(x - player.x, z - player.z);
      if (d < 18 || d > FAR || solids.indoors(x, z)) continue;
      if (cars.some(c => Math.hypot(c.x - x, c.z - z) < 13) || blocks.some(c => Math.hypot(c.x - x, c.z - z) < 10)) continue;
      if (cars.length >= count) {
        const spare = cars.find(c => !c.stm && c !== responding && c.state === 'drive' && !seen(c.x, c.z));
        if (!spare || cars.length > count) continue;
        remove(spare);
      }
      insert(lane, s, busKind, row);
      placed.set(row.id, row.timestamp);
    }
  }

  // --- Driving
  /** Slow down in time for something `gap` metres ahead that moves at `speed`. */
  function follow(c, gap, speed, keep) {
    const want = keep + Math.max(0, c.speed * 1.1 + (c.speed * (c.speed - speed)) / (2 * Math.sqrt(pull(c) * comfort(c)))); return pull(c) * (1 - (want / Math.max(gap, 0.3)) ** 2);
  }
  function leader(c) {
    let best = null; let gap = 70; const look = (list, plus, limit = Infinity) => { for (const o of list) { const d = o.s + plus - c.s; if (o !== c && d > 0 && o.s < limit && d < gap) { gap = d; best = o; } } };
    look(c.path.cars, 0); if (best) return [best, gap];
    let plus = c.path.length; if (!c.path.turn) for (const t of c.path.turns) if (t !== c.route[0]) look(t.cars, plus, 9);
    for (const next of c.route) { look(next.cars, plus); if (best) break; plus += next.length; }
    return [best, gap];
  }
  /** Ask to cross the junction at the end of this lane. */
  function ask(c, turn, left) {
    const j = turn.junction; c.asking = j; j.waiting.add(c); c.asked ||= tick; c.ready = false;
    if (j.lights) { const now = light(j, axisOf(j, direction(turn.from, true))); if (now === 'red' || (now === 'amber' && left > stoppingDistance(c, hardBrake(c) * 0.56))) return false; }
    // Room for the whole car on the far side, unless the queue there is on the move.
    let tail = Infinity; let speed = 0; for (const o of turn.exit.cars) if (o.s - o.long < tail) { tail = o.s - o.long; speed = o.speed; }
    for (const [o, t] of j.held) if (t.exit === turn.exit && o !== c && o.path !== turn.exit) tail -= o.long * 2 + 3;
    if (tail < c.long * 2 + 2.5 && speed < 4) return false;
    c.ready = true;
    for (const [o, t] of j.held) if (o !== c && cross(t, turn)) return false;
    for (const o of j.waiting) if (o !== c && o.ready && o.asked < c.asked && cross(o.route[0], turn)) return false;
    j.waiting.delete(c); c.asking = null; hold(c, turn); return true;
  }
  /** The nearest thing standing in the way that is not simply the next car in the lane. */
  function obstacle(c) {
    const reach = Math.min(70, 7 + c.speed + stoppingDistance(c, comfort(c))); let best = null; let gap = Infinity;
    for (const o of blocks) {
      if (bridge?.separated(c, o)) continue;
      if (o === c || Math.hypot(o.x - c.x, o.z - c.z) > reach + c.long + o.hl + 1) continue;
      const sin = Math.sin(o.yaw); const cos = Math.cos(o.yaw); const wide = c.hw + 0.55;
      for (let d = c.long + 0.3; d < c.long + reach && d < gap; d += 1.1) {
        const fade = Math.exp(-d / BACK); ahead(c, c.s + d, a); const dx = a.x + c.offX * fade - o.x; const dz = a.z + c.offZ * fade - o.z;
        if (Math.abs(-dx * sin - dz * cos) < o.hl + 0.6 && Math.abs(dx * cos - dz * sin) < o.hw + wide) { gap = d; best = o; break; }
      }
    }
    return best && [best, gap - c.long];
  }
  function think(c) {
    const { path: p } = c; const left = p.length - c.s - c.long; let limit = p.limit * c.eager * (tuning.trafficSpeed ?? 1); const next = c.route[0];
    if (roadConditions && !p.turn) limit *= roadConditions(c.x / scale, c.z / scale);
    const yielding = yieldSpeed(c, responding, bridge);
    if (yielding > 0) limit = Math.min(limit, yielding);
    else c.ready = false;
    const brake = comfort(c);
    if (p.turn) limit *= Math.sqrt(c.stats.grip * surface);
    else if (next) limit = Math.min(limit, approach(c, left, next.entry));
    limit = Math.min(limit, c.stats.topSpeed / 3.6);
    if (c.stm?.speed != null) {
      const behind = c.fix && (c.path !== c.fix.lane || c.fix.s - c.s > 4);
      limit = Math.min(limit, c.stm.speed + (behind ? 4 : 0));
    }
    let push = limit === 0 ? -brake : c.speed > limit ? Math.max(-brake, (limit - c.speed) * 3) : pull(c) * (1 - (c.speed / limit) ** 4);
    const [front, gap] = leader(c); if (front) push = Math.min(push, follow(c, gap - c.long - front.long, front.speed, tuning.trafficGap ?? 2.2));
    if (!p.turn && next && !c.granted) {
      const first = !front || front.path !== p || front.granted; // nobody between here and the line still waiting
      if (left < stoppingDistance(c, hardBrake(c) * 0.275) + 9 && !(yielding > 0 && first && ask(c, next, left))) push = Math.min(push, follow(c, left + 0.8, 0, 0.8));
    }
    const block = obstacle(c); if (block) push = Math.min(push, follow(c, block[1], Math.max(-6, -block[0].vx * Math.sin(c.yaw) - block[0].vz * Math.cos(c.yaw)), 1.6));
    // Reuse the actual brake decision. Never blame a car in front of
    // the player, a junction queue, a signal or a stopped STM observation.
    c.blockedByPlayer = block?.[0] === player && block[1] < 8 && gap > block[1] + c.long + (front?.long ?? 0)
      && !p.turn && !c.asking && !c.granted && left > 14 && yielding === Infinity && limit > 1
      && (!p.junction?.lights || left > 40 || light(p.junction, axisOf(p.junction, direction(p, true))) === 'green');
    c.push = Math.max(-hardBrake(c), push); c.braking = c.push < -0.8 || (c.speed < 0.3 && c.push < 0.4);
  }
  function roll(c, dt) {
    // Drivers hold the brake at a stop and use lower gears on steep climbs.
    const slope = c.speed && c.grade ? Math.max(-pull(c)*0.8,gradePull(c.grade)) : 0;
    if (!c.y) c.speed = Math.min(c.stats.topSpeed / 3.6, Math.max(0, c.speed + (c.push + slope) * dt));
    const far = c.speed * dt; c.s += far; c.stuck = c.speed < 0.4 ? c.stuck + dt : 0;
    if (c.offX !== 0 || c.offZ !== 0 || c.offYaw !== 0) {
      const keep = Math.exp(-far / BACK); c.offX *= keep; c.offZ *= keep; c.offYaw *= keep; if (Math.hypot(c.offX, c.offZ) + Math.abs(c.offYaw) < 0.002) c.offX = c.offZ = c.offYaw = 0;
    }
    if (!c.path.turn && c.last && c.holds[0] === c.last && c.s > c.long + 1.5) c.holds.shift().junction.held.delete(c); // clear of the junction behind it
    if (c.s >= c.path.length) {
      if (!c.route.length) { remove(c); return; } // drove off the map, out in the fog
      c.asking?.waiting.delete(c); c.asking = null; // slid over the line without being let in: no longer in the queue
      c.path.cars.splice(c.path.cars.indexOf(c), 1); c.s -= c.path.length; c.last = c.path; c.path = c.route.shift(); c.path.cars.push(c);
      if (c.fix?.lane === c.last) c.fix = null;
      if (!c.path.turn) { c.granted = false; c.ready = false; c.asked = 0; plan(c); }
    }
    pose(c, dt);
  }

  // --- After a hit
  /** Pull back into the lane from wherever the car came to rest. */
  function resume(c) {
    let best = Infinity; let where = null;
    for (const p of [c.path, ...c.route]) for (let s = 0; s <= p.length; s += 0.5) { along(p, s, a); const d = Math.hypot(a.x - c.x, a.z - c.z); if (d < best) { best = d; where = { p, s }; } }
    if (best > 5) return false;
    const { p, s } = where; const old = { path: c.path, route: c.route, s: c.s }; const all = [c.path, ...c.route]; const route = all.slice(all.indexOf(p) + 1);
    Object.assign(c, { path: p, route, s, offX: 0, offZ: 0, offYaw: 0 }); ahead(c, s + c.axle, a); ahead(c, s - c.axle, b);
    const yaw = wrap(c.yaw - Math.atan2(-(a.x - b.x), -(a.z - b.z)));
    const clear = !p.cars.some((o) => Math.abs(o.s - s) < o.long + c.long + 2.5) && (!p.turn || [...p.junction.held.values()].every((t) => !cross(t, p)));
    if (Math.abs(yaw) > 1 || !clear) { Object.assign(c, old); return Math.abs(yaw) <= 1; }
    if (!p.turn) { if (!route.length) plan(c); } else hold(c, p);
    Object.assign(c, { state: 'drive', still: 0, jam: 0, speed: 0, push: 0, stuck: 0, asked: 0, offX: c.x - (a.x + b.x) / 2, offZ: c.z - (a.z + b.z) / 2, offYaw: yaw }); p.cars.push(c);
    if (c.stm) towardFix(c);
    return true;
  }
  function recover(c, dt) {
    if (solids.moving(c)) { c.rest = 0; return; }
    c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.vx = c.vz = c.w = 0; c.rest += dt;
    if (c.state === 'hit' && c.rest > 1.2 && (tick + c.id) % 30 === 0 && (!resume(c) || c.rest > 15)) c.state = 'wreck';
  }

  return {
    scale,
    setLiveBuses(matches) {
      if (!live && !matches) return;
      live = matches;
      const byId = new Map(matches?.map(m => [m.row.id, m]));
      for (const id of placed.keys()) if (!byId.has(id)) placed.delete(id);
      for (const c of [...cars]) {
        if (c.kind !== busKind) continue;
        const fix = byId.get(c.stm?.id);
        if (!fix) remove(c);
        else {
          const changed = c.stm.timestamp !== fix.row.timestamp;
          const displaced = c.path !== fix.lane || Math.abs(c.s - fix.s) > 12;
          if (changed && displaced && c.state === 'drive' && !seen(c.x, c.z) && !seen(fix.x, fix.z)) {
            remove(c);
            continue;
          }
          if (changed) c.fix = fix;
          if (changed && c.state === 'drive') towardFix(c);
          c.stm = fix.row;
          placed.set(c.stm.id, c.stm.timestamp);
        }
      }
    },
    get responding() { return responding; },
    cars, tractors: sweepers.cars, get lanes() { return lanes; }, get junctions() { return junctions; },
    add(name, part) { network.add(name, part); changed(); },
    drop(name) { const gone = network.drop(name); for (const c of [...cars]) if (gone.has(c.path) || c.route.some((p) => gone.has(p)) || gone.has(c.last)) remove(c); changed(); },
    setRoadConditions(factor) { roadConditions = factor; },
    /** Call after step() and before solids.move(). count: how many cars to keep around the player. */
    step(car, dt, count, worldScale = 1, settings = params, surfaceGrip = 1) {
      surface = Number.isFinite(surfaceGrip) && surfaceGrip > 0 ? surfaceGrip : 1;
      solids.setSurfaceGrip(surface);
      tuning = settings ?? params;
      tick++; const v = (car.speed / 3.6) * worldScale;
      Object.assign(player, { deck: car.deck, x: car.x, z: car.z, yaw: car.heading + car.slide, vx: car.pushX - Math.sin(car.travel) * v, vz: car.pushZ - Math.cos(car.travel) * v });
      for (const c of cars) if (c.state === 'drive' && solids.moving(c)) { // someone hit it since the last step
        const hard = Math.hypot(c.vx - c.hadX, c.vz - c.hadZ); offRoad(c);
        Object.assign(c, { state: !c.stm && hard > WRECKED * c.stats.sturdiness ? 'wreck' : 'hit', rest: 0, braking: true, offX: 0, offZ: 0, offYaw: 0 });
      }
      // A zero fleet setting also stands down an active unit. Keep legacy
      // callers that supply only emergencyRate on their original cadence.
      const calls = tuning.emergencyRate === 0 ? 0 : (tuning.responseRate ?? tuning.emergencyRate ?? 1);
      responding = dispatch.step(cars, KINDS, dt, calls);
      blocks.length = 1; for (const c of cars) if (c.state !== 'drive') blocks.push(c);
      for (const c of solids.shoved) if (Math.hypot(c.x - player.x, c.z - player.z) < GONE) blocks.push(c);
      for (const c of [...cars]) {
        if (c.state !== 'drive') { recover(c, dt); continue; }
        if ((tick + c.id) % THINK === 0) think(c);
        roll(c, dt); c.hadX = c.vx; c.hadZ = c.vz;
      }
      this.manage(count, false);
      sweepers.step(player, dt, surface);
    },
    manage(count, all) {
      const winterRate = tuning.winterRate ?? 1;
      if (all || tick % 30 === 0 || !winterRate || !count) {
        sweepers.manage(player, count, winterRate, all);
        if (!winterRate) for (const c of [...cars]) if (KINDS[c.kind] === plow) remove(c);
      }
      count -= sweepers.cars.length;
      if (live && count > 0 && (all || tick % 30 === 0)) placeBuses(count);
      if (Math.hypot(player.x - nearX, player.z - nearZ) > 40) { nearX = player.x; nearZ = player.z; near = spots.filter((o) => Math.hypot(o.x - nearX, o.z - nearZ) < FAR + 40); }
      if (all) for (let i = count * 80; i > 0 && cars.length < count; i--) spawn(true);
      else if (cars.length < count && tick % 4 === 0) spawn(false);
      if (tick % 30 || all) return;
      const extra = cars.length - count; let cut = 0;
      for (const c of [...cars]) {
        const d = Math.hypot(c.x - player.x, c.z - player.z); const done = c.state === 'wreck' ? c.rest > 4 && d > 45 : c.stuck > 32 && d > 45;
        if (d > GONE || count === 0 || ((done || cut < extra) && !seen(c.x, c.z))) { remove(c); cut++; }
      }
    },
    /** Fresh traffic around the player, some of it in plain view already. */
    reset(car, count, settings = params) {
      tuning = settings ?? params;
      dispatch.reset(); responding = null;
      sweepers.reset();
      placed.clear();
      for (const c of [...cars]) remove(c);
      for (const j of junctions) { j.held.clear(); j.waiting.clear(); }
      blocks.length = 1; nearX = Infinity; Object.assign(player, { deck: car.deck, x: car.x, z: car.z, yaw: car.heading, vx: 0, vz: 0 }); this.manage(count, true);
    },
    /** What the traffic light at (x, z) shows to someone looking at it along `bearing`; null where no junction has lights. */
    lightFor(x, z, bearing) {
      let best = null; let d = 45 * scale; for (const j of junctions) if (j.lights && Math.hypot(j.x - x, j.z - z) < d) { best = j; d = Math.hypot(j.x - x, j.z - z); }
      return best && { junction: best, axis: axisOf(best, bearing) };
    },
    light, axisOf,
  };
}
