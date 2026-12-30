// What the car can hit: walls, trees, poles, parked cars that get shoved along, cones that fly, and lamps and trees that bend or snap.
// Plain maths, no three.js, no clock, no randomness: the same drive always crashes the same way.
//
// Cars are boxes with rounded corners. A contact pushes them apart and trades momentum at the
// point that touched, so an off-centre hit also turns the car. The handling model (physics.js)
// knows nothing about this: what a crash adds sits in three extra numbers on the car,
//   pushX, pushZ  movement the tyres did not ask for, in m/s
//   spin          turning the wheel did not ask for, in radians/s
// which the tyres wear off within a moment. Away from any contact they are exactly 0 and the
// car drives exactly as physics.js says.
import { GRAVITY } from './gravity.js';
import { GROUNDED, contact, slideDownhill, support } from './npc-gravity.js';
import { advanceDebris, debrisSurface, restingAngle } from './debris.js';
import { vehicleStats } from './vehicle-stats.js';
import { PARKED, parkedStyle } from './civilian.js';
import { UNIT, PROP } from './format.js';

const CELL = 16;
const cell = (v) => Math.floor(v / CELL) + 32768;
const key = (i, j) => i * 65536 + j;

const ROUND = 0.25; // corner radius of every car, metres
const DEEP = 0.6; // a corner further than this behind a wall belongs to some other wall
const REACH = 2.4; // no part of an ordinary car is further from its middle
const HOP = 0.2; // longest move between two checks, metres
const MAX_SPIN = 5;
const SETTLED = 60; // steps without really moving before a parked car rests

/** How far a hit bounces back, and how much it drags along the surface. */
const FEEL = {
  wall: { bounce: 0.28, drag: 0.22 }, tree: { bounce: 0.22, drag: 0.3 }, pole: { bounce: 0.25, drag: 0.2 }, car: { bounce: 0.2, drag: 0.3 },
};
/** Post radius at bumper height, metres. A conifer's branches reach down to the bumper, so it is wider than its trunk. */
const POSTS = {
  [PROP.CONIFER]: ['tree', 0.9], [PROP.BARE_TREE]: ['tree', 0.18], [PROP.LIT_TREE]: ['tree', 0.18],
  [PROP.LAMP]: ['pole', 0.22], [PROP.SIGNAL]: ['pole', 0.12], [PROP.HYDRANT]: ['pole', 0.18], [PROP.METRO]: ['pole', 0.15],
};

// Cones weigh next to nothing: they fly off and the car hardly notices.
const CONE = { radius: 0.25, base: 0.31, tall: 1, lying: 1.83 }; // lying: tilt at which base edge and tip both touch the ground

/**
 * Lamps and trees give way. In m/s of speed straight into them: a hit under `from` leaves no mark, one over `at` snaps them
 * and costs the car `costs` plus the share `robs` of its speed, anything between leaves them leaning (radians) and weaker. A thicker tree holds longer.
 * Once snapped at the height `cut`, the top comes down until it lies at the angle `lies`, `rests` metres off the ground.
 */
const TREE = { from: 4, at: 18, costs: 7, robs: 0.15, lean: 0.22, cut: 0.45, lies: 1.24, rests: 0.25, tall: 5 };
const FIRM = { from: Infinity, at: Infinity, costs: 0, robs: 0, lean: 0 };
export const GIVES = {
  [PROP.LAMP]: { from: 3.5, at: 12.5, costs: 4.5, robs: 0.12, lean: 0.32, cut: 0.35, lies: 1.53, rests: 0.12, tall: 7.5 },
  [PROP.BARE_TREE]: TREE, [PROP.LIT_TREE]: TREE, [PROP.CONIFER]: { ...TREE, at: 16, lies: 1.3, rests: 0.8 },
  // The water under a hydrant throws its top into the air, `pops` in m/s. geyser.js draws the rest.
  [PROP.HYDRANT]: { from: 2.5, at: 5, costs: 2.5, robs: 0.06, lean: 0.2, cut: 0.16, lies: 1.4, rests: 0.2, tall: 1.8, pops: 8 },
  // These stand firm against everything but a car on fire.
  [PROP.SIGNAL]: { ...FIRM, cut: 0.35, lies: 1.52, rests: 0.14, tall: 5 }, [PROP.METRO]: { ...FIRM, cut: 0.4, lies: 1.45, rests: 0.65, tall: 3.8 },
};

/** A car on fire snaps anything on a post at no cost, and hits other cars as if it weighed this much, so they fly and it hardly slows. */
const FIRE = { from: 2, weighs: 40, tosses: 3 }; // from: m/s to snap a post; tosses: m/s to throw a car into the air

export const createBody = (halfLength, halfWidth, mass, stats = vehicleStats('car')) => ({
  stats,
  x: 0, z: 0, yaw: 0, vx: 0, vz: 0, w: 0, still: 0, jam: 0, jamX: 0, jamZ: 0, ...GROUNDED, reach: Math.max(REACH, Math.hypot(halfLength, halfWidth)), hl: halfLength - ROUND, hw: halfWidth - ROUND,
  lighter: 1 / mass, looser: 3 / (mass * (halfLength ** 2 + halfWidth ** 2)), // one over mass, one over inertia
});

/** Nearest point to (x, z) on the segment a-b, as a distance. */
function distance(x, z, ax, az, bx, bz) {
  const dx = bx - ax; const dz = bz - az;
  const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
  return Math.hypot(x - ax - dx * t, z - az - dz * t);
}

export function createSolids(scale = 1, bridge, params = {}) {
  let surface = 1;
  let longest = 3; // search neighbouring cells out to the longest vehicle seen
  const grid = new Map(); const streets = new Map(); /* by tile */ let cars = []; const awake = new Set(); const carGrid = new Map();
  const shoved = new Set(); let cones = []; const flying = new Set(); const coneGrid = new Map();
  const player = vehicleStats('player', params);
  const me = createBody(2.1, 0.88, player.mass, player);
  const inverseInertia = me.looser * player.mass;
  const cellAt = (i, j) => { const k = key(i, j); let c = grid.get(k); if (!c) grid.set(k, c = { key: k, walls: [], points: [], posts: [], rings: [] }); return c; };
  const spread = (x0, z0, x1, z1, visit) => { for (let i = cell(x0); i <= cell(x1); i++) for (let j = cell(z0); j <= cell(z1); j++) visit(cellAt(i, j)); };
  let worst = null; // hardest hit since the last takeHit()
  let touched = false; let burning = false; let ramming = false; const rammed = new Set(); let blow = 0; // blow: hardest hit on the player this step that fire did not shrug off
  const hurt = new Set(); const swaying = new Set(); let falls = []; // lamps and trees: damaged, still moving, just landed

  function put(where, c) {
    const k = key(cell(c.x), cell(c.z)); if (k === c.cell) return;
    where.get(c.cell)?.delete(c); if (!where.has(k)) where.set(k, new Set()); where.get(k).add(c); c.cell = k;
  }

  /** Is this point inside any building? Outlines run one way round and courtyards the other, so the turns add up. */
  function indoors(x, z) {
    let turns = 0;
    for (const { p } of grid.get(key(cell(x), cell(z)))?.rings ?? []) {
      for (let i = 0, j = p.length - 2; i < p.length; j = i, i += 2) {
        if ((p[j + 1] > z) === (p[i + 1] > z)) continue;
        if (x < p[j] + ((z - p[j + 1]) * (p[i] - p[j])) / (p[i + 1] - p[j + 1])) turns += p[i + 1] > z ? 1 : -1;
      }
    }
    return turns !== 0;
  }

  const settled = (c) => c.still > SETTLED || c.jam > SETTLED * 4;
  /** A touched car wakes up, unless it had come to rest and was barely touched: two wedged cars would wake each other for ever. */
  function nudge(c) { if (c === me) return; if (settled(c)) { c.stale = true; put(carGrid, c); } else awake.add(c); }

  const street = debrisSurface(bridge, scale);
  const ground = debrisSurface(bridge, scale, 0);
  const surfaceAt = (x,z) => bridge?.onDeck?.(x/scale,z/scale) ? street : ground;
  const upright = { fragment: null, damage: 0, broken: false, lx: 0, lz: 0, plx: 0, plz: 0, toX: 0, toZ: 0, sx: 0, sz: 0, tilt: 0, ptilt: 0, turning: 0, up: 0 };

  /** A car runs into a lamp or tree. True if it snaps. */
  function strike(p, a, into, nx, nz) {
    const g = GIVES[p.type]; const strength = params.postStrength ?? 1;
    const from = g.from * strength; const at = p.at * strength;
    const torn = burning && a === me && into > FIRE.from; if (into < from && !torn) return false;
    hurt.add(p); swaying.add(p); p.stale = true;
    if (!torn && into < at * (1 - 0.45 * p.damage)) {
      const hard = Math.min(1, (into - from) / (at - from)); p.damage = Math.min(1, p.damage + 0.15 + 0.6 * hard);
      p.toX -= nx * g.lean * (0.25 + 0.75 * hard); p.toZ -= nz * g.lean * (0.25 + 0.75 * hard);
      const most = Math.min(1, (g.lean * 1.3) / Math.hypot(p.toX, p.toZ)); p.toX *= most; p.toZ *= most;
      p.sx -= nx * into * 0.12; p.sz -= nz * into * 0.12; return false;
    }
    p.damage = 1; p.broken = true; p.tilt = p.ptilt = Math.max(0.05, Math.hypot(p.lx, p.lz)); p.turning = 0.9 + into * 0.04;
    // It comes down beside the car's path, or wherever there is no building in the way.
    const v = Math.hypot(a.vx, a.vz) || 1; const dx = a.vx / v; const dz = a.vz / v; const side = (p.x - a.x) * -dz + (p.z - a.z) * dx < 0 ? -1 : 1;
    for (const turn of [1.1, -1.1, 0.3, -0.3, 1.9, -1.9, 3.1]) {
      const s = Math.sin(turn * side); const c = Math.cos(turn * side); p.dirX = dx * c - dz * s; p.dirZ = dz * c + dx * s;
      if (![0.3, 0.65, 1].some((k) => indoors(p.x + p.dirX * p.tall * k, p.z + p.dirZ * p.tall * k))) break;
    }
    const surface = surfaceAt(p.x,p.z);
    const push = torn ? .6 : .3;
    p.fragment = { x:p.x, z:p.z, y:surface(p.x,p.z), surface, vx:a.vx*push, vz:a.vz*push, vy:g.pops ?? 0 };
    p.fx = p.pfx = p.x; p.fz = p.pfz = p.z;
    p.altitude = p.previousAltitude = p.fragment.y;
    p.rest = g.lies;
    return true;
  }

  function moveDamaged(dt) {
    for (const p of swaying) {
      const g = GIVES[p.type]; p.stale = true;
      if (!p.broken) { // whips back and forth, then stays leaning
        p.plx = p.lx; p.plz = p.lz;
        p.sx += ((p.toX - p.lx) * 170 - p.sx * 5) * dt; p.sz += ((p.toZ - p.lz) * 170 - p.sz * 5) * dt; p.lx += p.sx * dt; p.lz += p.sz * dt;
        if (Math.hypot(p.sx, p.sz) < 0.01 && Math.hypot(p.toX - p.lx, p.toZ - p.lz) < 0.001) { p.lx = p.toX; p.lz = p.toZ; p.sx = p.sz = 0; swaying.delete(p); }
        continue;
      }
      const piece = p.fragment;
      p.ptilt = p.tilt; p.pfx = p.fx; p.pfz = p.fz; p.previousAltitude = piece.y;
      const supported = advanceDebris(piece, dt, 0, .18, .85, indoors);
      p.fx = piece.x; p.fz = piece.z; p.altitude = piece.y;
      p.up = piece.y - piece.surface(piece.x,piece.z);
      if (!supported) {
        p.tilt = Math.min(g.lies - .05, p.tilt + 1.2 * dt);
        continue;
      }
      const length = p.tall;
      p.rest = restingAngle(piece,p.dirX,p.dirZ,length,g.lies);
      // A uniform rod pivoting around its foot has angular acceleration 3g sin(theta) / 2L.
      p.turning += 1.5 * GRAVITY / length * Math.sin(p.tilt) * dt;
      p.tilt += p.turning * dt;
      if (p.tilt >= p.rest && p.turning > 0) {
        p.tilt = p.rest;
        if (p.turning > .7) {
          falls.push({ type:p.type, x:p.fx, z:p.fz, dirX:p.dirX, dirZ:p.dirZ, tall:length, power:p.turning });
          p.turning *= -.22;
        } else p.turning = 0;
      }
      if (p.turning === 0 && !piece.vx && !piece.vz) swaying.delete(p);
    }
  }

  const strength = body => body === me ? params.sturdiness ?? player.sturdiness : body.stats.sturdiness;

  /** One touch at (x, z): the normal points at body a, b is another car or null, p the lamp or tree if it is one. */
  function touch(a, b, x, z, nx, nz, depth, kind, p = null) {
    const closing = p ? -((a.vx + a.w * (z - a.z)) * nx + (a.vz - a.w * (x - a.x)) * nz) : 0;
    const snapped = p !== null && strike(p, a, closing, nx, nz); if (snapped) depth = 0; // nothing left to stand in the way
    if (snapped && burning && a === me) { if (closing > (worst?.power ?? 0.5)) worst = { kind, power: closing, x, z, nx, nz, snapped, burnt: true }; return; } // straight through
    if (b && (a === me || b === me || Math.hypot(a.vx - b.vx, a.vz - b.vz) > 0.5)) a.still = b.still = a.jam = b.jam = 0;
    const ax = x - a.x; const az = z - a.z; const at = az * nx - ax * nz;
    const bx = b ? x - b.x : 0; const bz = b ? z - b.z : 0; const bt = bz * nx - bx * nz;
    const give = a.lighter + at * at * a.looser + (b ? b.lighter + bt * bt * b.looser : 0);
    const far = depth / give;
    a.x += nx * far * a.lighter; a.z += nz * far * a.lighter; a.yaw += at * far * a.looser;
    if (b) { b.x -= nx * far * b.lighter; b.z -= nz * far * b.lighter; b.yaw -= bt * far * b.looser; nudge(a); nudge(b); }
    if (a === me || b === me) touched = true;

    const vx = a.vx + a.w * az - (b ? b.vx + b.w * bz : 0); const vz = a.vz - a.w * ax - (b ? b.vz - b.w * bx : 0);
    const into = -(vx * nx + vz * nz); if (into <= 0) return;
    // Stiffer bodies dissipate less energy. Use one restitution for both
    // sides so the impulse still conserves their combined momentum.
    const stiffness = b ? Math.sqrt(strength(a) * strength(b)) : strength(a);
    const bounce = Math.min(1, FEEL[kind].bounce * (params.rebound ?? 1) * stiffness);
    const drag = FEEL[kind].drag * (params.scrape ?? 1);
    const j = snapped ? Math.min(into / give, (GIVES[p.type].costs + GIVES[p.type].robs * into) * (params.breakCost ?? 1) / a.lighter) : ((1 + (into > 1.5 ? bounce : 0)) * into) / give;
    // Drag along the surface: never more than it takes to stop the sliding.
    const tx = -nz; const tz = nx; const as = az * tx - ax * tz; const bs = bz * tx - bx * tz;
    const slip = -(vx * tx + vz * tz) / (a.lighter + as * as * a.looser + (b ? b.lighter + bs * bs * b.looser : 0));
    const f = Math.max(-drag * j, Math.min(drag * j, slip));
    const jx = nx * j + tx * f; const jz = nz * j + tz * f;
    a.vx += jx * a.lighter; a.vz += jz * a.lighter; a.w += (az * jx - ax * jz) * a.looser;
    if (b) { b.vx -= jx * b.lighter; b.vz -= jz * b.lighter; b.w -= (bz * jx - bx * jz) * b.looser; }
    if (ramming) { rammed.add(a === me ? b : a); toss(a === me ? b : a, into, x, z); } else if (a === me || b === me) blow = Math.max(blow, into);
    if ((a === me || b === me) && into > (worst?.power ?? 0.5)) {
      const s = a === me ? 1 : -1; worst = { kind, power: into, x, z, nx: nx * s, nz: nz * s, snapped, burnt: ramming };
    }
  }

  /** Thrown up by a car on fire: one full roll in the air, off to the side it was nearest, then down on its wheels. */
  function toss(c, into, x, z) {
    if (into < FIRE.tosses || c.y > 0) return;
    const rx = Math.cos(me.yaw); const rz = -Math.sin(me.yaw); const side = (c.x - me.x) * rx + (c.z - me.z) * rz < 0 ? -1 : 1; const push = side * Math.min(6, 1 + into * 0.2);
    c.vx += rx * push; c.vz += rz * push; c.vy = Math.min(7, 2.5 + into * 0.15); c.rolling = (((x - c.x) * Math.cos(c.yaw) - (z - c.z) * Math.sin(c.yaw) < 0 ? 1 : -1) * Math.PI * 2 * GRAVITY) / (2 * c.vy);
    c.y = 1e-3;
  }

  /** A round post (or the tip of a wall, radius 0) against a car. */
  function post(a, b, x, z, radius, kind, p = null) {
    const s = Math.sin(a.yaw); const c = Math.cos(a.yaw); const dx = x - a.x; const dz = z - a.z;
    const l = -dx * s - dz * c; const w = dx * c - dz * s; // along the nose, to the right
    const near = ROUND + radius; if (Math.abs(l) >= a.hl + near || Math.abs(w) >= a.hw + near) return;
    let nl = Math.min(a.hl, Math.max(-a.hl, l)) - l; let nw = Math.min(a.hw, Math.max(-a.hw, w)) - w; let d = Math.hypot(nl, nw); let depth;
    if (d > 1e-6) { depth = near - d; if (depth <= 0) return; nl /= d; nw /= d; }
    else { // right inside: leave by the closest side
      const el = a.hl - Math.abs(l); const ew = a.hw - Math.abs(w);
      if (el < ew) { nl = -Math.sign(l) || -1; nw = 0; depth = near + el; } else { nl = 0; nw = -Math.sign(w) || -1; depth = near + ew; }
    }
    const nx = -nl * s + nw * c; const nz = -nl * c - nw * s;
    if (radius === 0 && indoors(x + nx * 0.08, z + nz * 0.08)) return;
    touch(a, b, x + nx * radius, z + nz * radius, nx, nz, depth, kind, p);
  }

  function corner(a, k, out) {
    const s = Math.sin(a.yaw); const c = Math.cos(a.yaw); const l = k & 1 ? a.hl : -a.hl; const w = k & 2 ? a.hw : -a.hw;
    out.x = a.x - s * l + c * w; out.z = a.z - c * l - s * w; return out;
  }
  const spot = { x: 0, z: 0 };

  const hitWall = (a, { wall, depth, x, z }) => touch(a, null, x, z, wall.nx, wall.nz, depth, 'wall');

  function againstCity(a) {
    const above = bridge?.raised(a);
    const i0 = cell(a.x - a.reach); const i1 = cell(a.x + a.reach); const j0 = cell(a.z - a.reach); const j1 = cell(a.z + a.reach);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const c = grid.get(key(i, j)); if (!c) continue;
      for (const p of c.posts) if (!p.broken && above === bridge?.raised(p)) post(a, null, p.x, p.z, p.radius, p.kind, GIVES[p.type] ? p : null);
      if (above) continue;
      for (const p of c.points) post(a, null, p.x, p.z, 0, 'wall');
    }
    if (above) return;
    let held = null; // a corner already found touching: { wall, depth, x, z }
    for (let k = 0; k < 4; k++) {
      corner(a, k, spot); let best = null; let least = Infinity;
      for (let i = cell(spot.x - 1); i <= cell(spot.x + 1); i++) for (let j = cell(spot.z - 1); j <= cell(spot.z + 1); j++) {
        for (const w of grid.get(key(i, j))?.walls ?? []) {
          const dx = spot.x - w.x; const dz = spot.z - w.z; const depth = ROUND - (dx * w.nx + dz * w.nz);
          if (depth <= 0 || depth > ROUND + DEEP || depth >= least) continue;
          const t = dx * w.tx + dz * w.tz; if (t < 0 || t > w.length) continue;
          // Where two buildings touch, the wall between them is not one the car can reach.
          if (indoors(w.x + w.tx * t + w.nx * 0.08, w.z + w.tz * t + w.nz * 0.08)) continue;
          best = w; least = depth;
        }
      }
      if (!best) continue;
      const x = spot.x - best.nx * ROUND; const z = spot.z - best.nz * ROUND;
      if (held && held.wall.nx * best.nx + held.wall.nz * best.nz > 0.999) {
        // Two corners flat against the same wall count as one touch between them, or a square hit would twist the car.
        const share = least / (least + held.depth); held.x += (x - held.x) * share; held.z += (z - held.z) * share; held.depth = Math.max(held.depth, least);
      } else {
        if (held) hitWall(a, held);
        held = { wall: best, depth: least, x, z };
      }
    }
    if (held) hitWall(a, held);
  }

  function againstCars(a) {
    const far = a.reach + longest;
    for (let i = cell(a.x - far); i <= cell(a.x + far); i++) for (let j = cell(a.z - far); j <= cell(a.z + far); j++) {
      // A copy of the list: a car pushed over the edge of its square and back would come up again and again, for ever.
      for (const b of [...(carGrid.get(key(i, j)) ?? [])]) {
        if (b === a || Math.hypot(b.x - a.x, b.z - a.z) > a.reach + b.reach) continue;
        if (bridge?.separated(a, b)) continue;
        // Approximate vertical envelope. Parked meshes inherit the tile scale.
        if (a.y - b.y > (ramming ? 0.8 : 1.45 * (b.home ? scale : 1)) ||
            b.y - a.y > (ramming ? 0.8 : 1.45 * (a.home ? scale : 1))) continue;
        for (let k = 0; k < 4; k++) { corner(b, k, spot); post(a, b, spot.x, spot.z, ROUND, 'car'); }
        for (let k = 0; k < 4; k++) { corner(a, k, spot); post(b, a, spot.x, spot.z, ROUND, 'car'); }
      }
    }
  }

  /** Anything at all within reach? Keeps ordinary driving free of the work below. */
  function crowded(x, z) {
    const r = REACH + HOP;
    for (let i = cell(x - r); i <= cell(x + r); i++) for (let j = cell(z - r); j <= cell(z + r); j++) {
      const c = grid.get(key(i, j)); if (!c) continue;
      for (const p of c.posts) if (!p.broken && Math.hypot(p.x - x, p.z - z) < r + p.radius) return true;
      for (const w of c.walls) if (distance(x, z, w.x, w.z, w.bx, w.bz) < r) return true;
    }
    const far = r + longest + HOP;
    for (let i = cell(x - far); i <= cell(x + far); i++) for (let j = cell(z - far); j <= cell(z + far); j++) {
      for (const c of carGrid.get(key(i, j)) ?? []) if (Math.hypot(c.x - x, c.z - z) < r + c.reach + HOP) return true;
    }
    return false;
  }

  /** Sends the cones that a car touches flying. Returns how many it really hit. */
  function knockCones(a, vehicle = a) {
    let count = 0; const s = Math.sin(a.yaw); const c = Math.cos(a.yaw); const near = ROUND + CONE.radius;
    for (let i = cell(a.x - a.reach); i <= cell(a.x + a.reach); i++) for (let j = cell(a.z - a.reach); j <= cell(a.z + a.reach); j++) {
      for (const o of [...(coneGrid.get(key(i, j)) ?? [])]) {
        const dx = o.x - a.x; const dz = o.z - a.z; const l = -dx * s - dz * c; const w = dx * c - dz * s;
        if (Math.abs(l) >= a.hl + near || Math.abs(w) >= a.hw + near) continue;
        const wheels = vehicle.airborne ? vehicle.elevation : bridge?.height?.(vehicle.deck)?.(a.x,a.z);
        const separation = o.y - (wheels ?? o.surface(a.x,a.z));
        if (separation > .9 || separation < -1) continue;
        let nl = l - Math.min(a.hl, Math.max(-a.hl, l)); let nw = w - Math.min(a.hw, Math.max(-a.hw, w)); const d = Math.hypot(nl, nw);
        if (d >= near) continue;
        if (d > 1e-6) { nl /= d; nw /= d; } else if (a.hl - Math.abs(l) < a.hw - Math.abs(w)) { nl = Math.sign(l) || 1; nw = 0; } else { nl = 0; nw = Math.sign(w) || 1; }
        const nx = -nl * s + nw * c; const nz = -nl * c - nw * s; // from the car to the cone
        const vx = a.vx + a.w * dz; const vz = a.vz - a.w * dx; const into = (vx - o.vx) * nx + (vz - o.vz) * nz;
        const out = d > 1e-6 ? near - d : near + Math.min(a.hl - Math.abs(l), a.hw - Math.abs(w)); const x = o.x + nx * out; const z = o.z + nz * out;
        if (!indoors(x, z)) { o.x = x; o.z = z; } // squeezed against a wall it stays, and the car rolls over it
        flying.add(o); if (into <= 0) continue;
        o.vx += nx * into * 1.15 + (vx - o.vx) * 0.15; o.vz += nz * into * 1.15 + (vz - o.vz) * 0.15;
        if (into < 1.5) continue; // a nudge only slides it along
        // Off to the side it was nearest, so it clears the hood instead of riding along on it.
        const side = (Math.sign(w) || 1) * into * (0.22 + 0.3 * Math.min(1, Math.abs(w) / a.hw)); o.vx += c * side; o.vz -= s * side;
        o.vy = Math.min(7.5, 1.5 + into * 0.26); o.turning = Math.min(16, 3 + into * 0.7); count++;
        if (o.tilt === 0) { const v = Math.hypot(o.vx, o.vz) || 1; o.dirX = o.vx / v; o.dirZ = o.vz / v; }
      }
    }
    return count;
  }

  /** How far a tilted cone's foot is off the ground when its lowest point rests on it. */
  const footing = (tilt) => CONE.base * Math.abs(Math.sin(tilt)) + CONE.tall * Math.max(0, -Math.cos(tilt) - 0.255);

  function moveCones(dt) {
    for (const o of flying) {
      Object.assign(o, { px: o.x, py: o.y, pz: o.z, ptilt: o.tilt, stale: true });
      // Estimated quadratic air resistance on a tumbling, hollow cone.
      // Integrate dv/dt = -k v² exactly over the horizontal step.
      const drag = 1 / (1 + .028 * Math.hypot(o.vx,o.vz) * dt);
      o.vx *= drag; o.vz *= drag;
      o.tilt += o.turning * dt;
      const grade = o.tilt ? -restingAngle(o,o.dirX,o.dirZ,CONE.tall*o.size,0) : 0;
      const radius = footing(o.tilt+grade)*o.size;
      if (advanceDebris(o, dt, radius, .35, .72, indoors)) {
        if (o.tilt !== 0) {
          const full = Math.PI*2, flat = Math.floor(o.tilt/full)*full;
          const forward = o.tilt-flat < Math.PI;
          const rest = flat + (forward ? CONE.lying : full-CONE.lying) - grade;
          o.turning *= Math.exp(-8*dt);
          o.tilt += (rest-o.tilt)*(1-Math.exp(-10*dt));
          if (Math.abs(rest-o.tilt) < .01 && Math.abs(o.turning) < .1) {
            o.tilt = rest; o.turning = 0;
          }
          o.y += footing(o.tilt+grade)*o.size - radius;
        }
        if (!o.vx && !o.vz && !o.vy && !o.turning) flying.delete(o);
      }
      put(coneGrid, o);
    }
  }

  /** Cars that were hit, parked or in traffic, slide on locked wheels until the snow stops them. */
  function slideCars(dt) {
    // A copy of the list: cars that touch wake each other, and one woken again must wait for the next step.
    for (const c of [...awake]) {
      c.px = c.x; c.pz = c.z; c.pyaw = c.yaw; c.stale = true; if (c.home) shoved.add(c);
      if (c.floor === null) c.floor = support(bridge,c.deck)(c.x,c.z);
      const v = Math.hypot(c.vx, c.vz); const hops = Math.max(1, Math.ceil((v * dt) / HOP));
      for (let h = 0; h < hops; h++) {
        c.x += (c.vx * dt) / hops; c.z += (c.vz * dt) / hops; c.yaw += (c.w * dt) / hops;
        againstCity(c); againstCars(c);
      }
      // The render deck plane extends past its edges. A loose vehicle
      // leaving it must fall to the lower road instead of riding that plane.
      if (c.deck && bridge?.onDeck && !bridge.onDeck(c.x/scale,c.z/scale,2)) c.deck = 0;
      const height = support(bridge,c.deck);
      contact(c,height,dt);
      if (c.y > 0) {
        c.still = c.jam = 0; put(carGrid,c);
        continue;
      }
      if (bridge) slideDownhill(c,height,dt);
      const now = Math.hypot(c.vx, c.vz); const keep = now > 0 ? Math.max(0, now - 7 * c.stats.grip * surface * dt) / now : 0; c.vx *= keep; c.vz *= keep;
      c.w = Math.sign(c.w) * Math.max(0, Math.abs(c.w) - 7 * c.stats.grip * surface * dt); put(carGrid, c); knockCones(c);
      c.still = Math.hypot(c.x - c.px, c.z - c.pz) + Math.abs(c.yaw - c.pyaw) < 0.003 ? c.still + 1 : 0;
      // Wedged cars can shake against each other without getting anywhere: that counts as resting too.
      if (Math.hypot(c.x - c.jamX, c.z - c.jamZ) > 0.4) { c.jamX = c.x; c.jamZ = c.z; c.jam = 0; } else c.jam++;
      if (settled(c)) { c.vx = c.vz = c.vy = c.w = 0; awake.delete(c); }
    }
  }

  const stand = (o) => Object.assign(o, { x: o.home.x, y: o.home.y, z: o.home.z, vx: 0, vy: 0, vz: 0, tilt: 0, turning: 0, px: o.home.x, py: o.home.y, pz: o.home.z, ptilt: 0 });

  /** Finishes the car's move, crashing where there is something solid to hit. */
  function crash(car, from, dt, worldScale) {
    const loose = car.pushX !== 0 || car.pushZ !== 0 || car.spin !== 0;
    if (!loose && !crowded(car.x, car.z)) return;
    const unit = worldScale / 3.6; let dirX = -Math.sin(car.travel); let dirZ = -Math.cos(car.travel);
    let vx = dirX * car.speed * unit + car.pushX; let vz = dirZ * car.speed * unit + car.pushZ;
    const turn = car.spin * dt; const slide = car.slide;
    const w = car.yawRate + car.spin; const yaw = car.heading + slide + turn;
    me.y = car.airborne ? Math.max(0,car.elevation - support(bridge,car.deck)(from.x,from.z)) : 0;
    Object.assign(me, { deck: car.deck, yaw, vx, vz, w });
    let mx = car.x - from.x + car.pushX * dt; let mz = car.z - from.z + car.pushZ * dt;
    const hops = Math.max(1, Math.ceil(Math.hypot(mx, mz) / HOP)); let x = from.x; let z = from.z; let hit = false;
    for (let h = 1; h <= hops; h++) {
      x += mx / hops; z += mz / hops; me.x = x; me.z = z; touched = false;
      if (burning) { const { lighter, looser } = me; me.lighter = 1 / FIRE.weighs; me.looser = inverseInertia / FIRE.weighs; ramming = true; againstCars(me); ramming = false; for (const c of rammed) againstCity(c); rammed.clear(); /* or it would be driven through a wall */ me.lighter = lighter; me.looser = looser; } else againstCars(me);
      againstCity(me);
      if (touched) { hit = true; x = me.x; z = me.z; mx = me.vx * dt; mz = me.vz * dt; }
    }
    if (!hit && !loose) return; // close, but no contact: leave the car exactly as step() left it
    car.x = x; car.z = z; vx = me.vx; vz = me.vz;
    // The wheels now point elsewhere but the car keeps its momentum: along the wheels it rolls, across them it skids.
    const turned = me.yaw - car.heading - slide; car.heading += turned; car.travel += turned;
    dirX = -Math.sin(car.travel); dirZ = -Math.cos(car.travel);
    // Thrown backwards: that is a skid too, not reversing, so the engine cannot swallow the bounce at once.
    const along = vx * dirX + vz * dirZ; const roll = car.speed >= 0 ? Math.max(0, along) : along; car.speed = roll / unit; vx -= dirX * roll; vz -= dirZ * roll;
    const skid = Math.hypot(vx, vz); const keep = skid > 0.02 ? (Math.max(0, skid - 9 * dt) / skid) * Math.exp(-3 * dt) : 0;
    car.pushX = vx * keep; car.pushZ = vz * keep;
    const spin = Math.max(-MAX_SPIN, Math.min(MAX_SPIN, car.spin + (me.w - w) / (params.sturdiness ?? player.sturdiness))) * Math.exp(-dt / (params.spinTime ?? 0.28));
    car.spin = Math.abs(spin) > 0.01 ? spin : 0;
  }

  return {
    setSurfaceGrip(value) { surface = value; },
    get cars() { return cars; }, get cones() { return cones; },
    /** Returns the tile's parked cars and cones, each in the order of its props, and its lamps and trees by prop. Give the same thing to removeTile(). */
    addTile(tile, cx, cz) {
      const c = tile.corners; let s = 0; const touched = new Set(); const mine = (kind, item) => (g) => { item.tile = made; g[kind].push(item); touched.add(g); }; const made = { touched };
      for (const n of tile.ringSizes) {
        const p = Array.from({ length: n * 2 }, (_, i) => ((i % 2 ? cz : cx) + c[s * 2 + i] / UNIT) * scale); s += n;
        const xs = p.filter((_, i) => i % 2 === 0); const zs = p.filter((_, i) => i % 2); const ring = { p };
        spread(Math.min(...xs), Math.min(...zs), Math.max(...xs), Math.max(...zs), mine('rings', ring));
        for (let i = 0; i < n; i++) {
          const x = p[i * 2]; const z = p[i * 2 + 1]; const bx = p[((i + 1) % n) * 2]; const bz = p[((i + 1) % n) * 2 + 1];
          const length = Math.hypot(bx - x, bz - z); mine('points', { x, z })(cellAt(cell(x), cell(z))); if (length < 1e-6) continue;
          const tx = (bx - x) / length; const tz = (bz - z) / length;
          const wall = { x, z, bx, bz, tx, tz, nx: -tz, nz: tx, length }; // outlines keep the street on this side
          spread(Math.min(x, bx), Math.min(z, bz), Math.max(x, bx), Math.max(z, bz), mine('walls', wall));
        }
      }
      const parked = []; const loose = []; const posts = new Map();
      for (const p of tile.props ?? []) {
        const x = (cx + p.x) * scale; const z = (cz + p.z) * scale;
        if (p.type === PROP.CAR) {
          const style = parkedStyle(p.variant);
          const { hl, hw, mass, stats } = PARKED[style];
          const car = Object.assign(createBody(hl * scale, hw * scale, mass, stats), { x, z, style, yaw: p.turn - Math.PI / 2 });
          car.deck = bridge?.spawn?.(x,z,car.yaw);
          car.home = { x, z, yaw: car.yaw, deck:car.deck }; Object.assign(car, { px: x, pz: z, pyaw: car.yaw, stale: false }); put(carGrid, car); cars.push(car); parked.push(car);
        } else if (p.type === PROP.CONE) {
          const surface = surfaceAt(x,z);
          const o = { home: { x, y:surface(x,z), z }, surface, size:p.scale*scale, dirX: 1, dirZ: 0, turn: p.turn, stale: false }; stand(o); put(coneGrid, o); cones.push(o); loose.push(o);
        } else if (POSTS[p.type]) {
          const [kind, radius] = POSTS[p.type]; const size = p.scale * scale; const o = { x, z, kind, type: p.type, radius: radius * size }; mine('posts', o)(cellAt(cell(x), cell(z)));
          if (p.tree) {
            o.tree = p.tree;
            o.radius = 0.18 * p.tree.width * scale;
          }
          const g = GIVES[p.type]; if (g) { posts.set(p, Object.assign(o, upright, { size, tall:p.tree ? p.tree.height*scale : g.tall*size, turn: p.turn, at: g.at * p.scale, stale: false })); }
        }
      }
      streets.set(made, tile.streets.filter((t) => t[0]).map(([name, , width, line]) => ({ name, width: width * scale, line: line.map((v) => v * scale) })));
      return Object.assign(made, { parked, loose, posts });
    },
    /** Forget a tile, wherever its cars and cones have ended up. */
    removeTile(made) {
      const { touched, parked, loose, posts } = made; streets.delete(made);
      for (const g of touched) { for (const kind of ['walls', 'points', 'posts', 'rings']) g[kind] = g[kind].filter((o) => o.tile !== made); if (g.walls.length + g.points.length + g.posts.length + g.rings.length === 0) grid.delete(g.key); }
      const drop = (where, o) => { const g = where.get(o.cell); g?.delete(o); if (g?.size === 0) where.delete(o.cell); for (const set of [awake, shoved, flying]) set.delete(o); };
      if (parked.length) { const gone = new Set(parked); for (const o of parked) drop(carGrid, o); cars = cars.filter((o) => !gone.has(o)); }
      if (loose.length) { const gone = new Set(loose); for (const o of loose) drop(coneGrid, o); cones = cones.filter((o) => !gone.has(o)); }
      for (const p of posts.values()) { hurt.delete(p); swaying.delete(p); }
    },

    /** Call right after step(): from is the car before it. Everything that can be hit happens in here. onFire: see FIRE. */
    move(car, from, dt, worldScale = 1, onFire = false) {
      burning = onFire; blow = 0;
      const mass = params.playerMass ?? player.mass;
      me.lighter = 1 / mass;
      me.looser = inverseInertia / mass;
      if (awake.size) slideCars(dt);
      if (flying.size) moveCones(dt);
      if (swaying.size) moveDamaged(dt);
      crash(car, from, dt, worldScale);
      const unit = worldScale / 3.6; const v = car.speed * unit;
      Object.assign(me, { x: car.x, z: car.z, yaw: car.heading + car.slide, vx: car.pushX - Math.sin(car.travel) * v, vz: car.pushZ - Math.cos(car.travel) * v, w: car.yawRate + car.spin });
      const hits = knockCones(me,car); if (!hits) return;
      if (!burning) car.speed *= (1 - (params.coneLoss ?? 1.2) / 100) ** hits;
      worst ??= { kind: 'cone', power: 1, x: car.x + Math.sin(me.yaw) * -2, z: car.z - Math.cos(me.yaw) * 2, nx: 0, nz: 0 };
    },

    /** The hardest hit since the last call, or null: { kind, power in m/s, x, z, nx, nz } with the normal towards the car, snapped if it broke, burnt if fire made it harmless. */
    takeHit() { const h = worst; worst = null; return h; },
    /** How hard the car ran into something during the last move(), in m/s. Unlike takeHit() it can be read every step. */
    blow: () => blow,
    /** Lamps, trees and signs that hit the ground since the last call. */
    takeFalls() { const f = falls; falls = []; return f; },
    hurt, // lamps and trees with any damage

    /** Put everything back the way it was. */
    reset() {
      for (const c of cars) if (c.y || c.py || c.vy || c.rolling || awake.has(c) || c.x !== c.home.x || c.z !== c.home.z || c.yaw !== c.home.yaw) {
        Object.assign(c, c.home, { vx: 0, vz: 0, w: 0, still: 0, jam: 0, ...GROUNDED, px: c.home.x, pz: c.home.z, pyaw: c.home.yaw, stale: true }); put(carGrid, c);
      }
      for (const o of cones) if (o.x !== o.home.x || o.z !== o.home.z || o.tilt !== 0) { stand(o); o.stale = true; put(coneGrid, o); }
      for (const p of hurt) Object.assign(p, upright, { stale: true });
      awake.clear(); flying.clear(); shoved.clear(); swaying.clear(); falls = []; worst = null; // hurt empties once redrawn
    },
    // A reset restores broken posts and puts every parked car and cone back
    // at home. Moving traffic is re-seeded around the new player afterwards.
    canLand({ x, z, deck }) {
      const above = bridge?.raised({ x, z, deck });
      if (!above && indoors(x, z)) return false;
      const r = REACH + 0.2;
      const near = (p, radius) => Math.hypot(p.x - x, p.z - z) < r + radius;
      const range = r + 3 * scale;
      for (let i = cell(x - range); i <= cell(x + range); i++) for (let j = cell(z - range); j <= cell(z + range); j++) {
        const c = grid.get(key(i, j)); if (!c) continue;
        for (const p of c.posts) if (near(p, p.radius) && above === bridge?.raised(p)) return false;
        if (!above) for (const w of c.walls) if (distance(x, z, w.x, w.z, w.bx, w.bz) < r) return false;
      }
      for (const c of cars) if (near(c.home, c.reach) && above === bridge?.raised(c.home)) return false;
      for (const o of cones) if (near(o.home, scale)) return false;
      return true;
    },
    indoors,
    /** Moving traffic (traffic.js) steers its own cars. join() adds one, or tells where it is now; from the first touch until it lies still, moving() is true and it slides like a parked car. */
    join(c, dt = 0) {
      if (bridge) contact(c,support(bridge,c.deck),dt);
      longest = Math.max(longest, c.reach); put(carGrid, c);
      if (c.y < 0.9) knockCones(c);
    },
    leave(c) { carGrid.get(c.cell)?.delete(c); c.cell = undefined; awake.delete(c); },
    shoved, // parked cars that are no longer where they were parked
    moving: (c) => awake.has(c) || flying.has(c) || swaying.has(c),

    street(x, z) {
      let best = null; let bestD = 12;
      for (const near of streets.values()) for (const s of near) {
        for (let i = 0; i + 3 < s.line.length; i += 2) {
          const d = distance(x, z, s.line[i], s.line[i + 1], s.line[i + 2], s.line[i + 3]) - s.width / 2;
          if (d < bestD) { bestD = d; best = s.name; }
        }
      }
      return best;
    },
  };
}
