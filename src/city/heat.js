// Heat: passing close to moving cars warms the car up, and once it is full the car catches fire for a while.
// Plain maths like solid.js, run in the physics step: no three.js, no clock, no randomness, so any frame rate scores the same.
// It only watches the car. What fire does to the things it hits is in solid.js.

/** Two moving cars passed at the same moment, one on each side. Both count from further out than a single pass, or a free middle lane would not. */
const THREAD = { wider: 1.2, within: 0.5 }; // times the near miss distance; seconds between the two closest moments
const NITRO = { least: 0.08, fire: 1.5 }; // Heat needed to start it; how much faster a fire burns out meanwhile
const ROUND = 0.25; const HL = 2.1; const HW = 0.88; // the player's half length and width; traffic cars store theirs without the round corner
const SLOWEST = 25; // km/h: slower than this, nothing counts as a near miss
const APART = 3; // m/s between the two cars: creeping past somebody is not one either
const ROLLING = 1.5; // m/s: a car slower than this is waiting at a light, and pays only WAITING of what a moving one does
const WAITING = 0.5;
const PAST = 1.5; // the pass is over once the cars are this much further apart than at their closest, metres
const AGAIN = 8; // the same car counts again after being this far away, metres
const STREAK = 5; // where the bonus for passes in a row stops growing
const WAIT = 4; // seconds before Heat starts to drop
const DRIFT = { after: 0.8, gives: 0.04, most: 0.5 }; // a long drift warms the car, but only up to half
const HURTS = 2.5; const ONE_CRASH = 0.6; // m/s for a hit to cost Heat; seconds in which bounces count as the same crash

/** Shortest distance from (x, z) to a box, 0 inside it. */
function toBox(x, z, o, hl, hw) {
  const s = Math.sin(o.yaw); const c = Math.cos(o.yaw); const dx = x - o.x; const dz = z - o.z;
  return Math.hypot(Math.max(0, Math.abs(-dx * s - dz * c) - hl), Math.max(0, Math.abs(dx * c - dz * s) - hw));
}
/** Metres of air between two cars that are not touching: the closest pair always includes a corner. */
export function gapBetween(a, ahl, ahw, b, bhl, bhw) {
  let least = Infinity;
  for (const [o, hl, hw, to, thl, thw] of [[a, ahl, ahw, b, bhl, bhw], [b, bhl, bhw, a, ahl, ahw]]) {
    const s = Math.sin(o.yaw); const c = Math.cos(o.yaw);
    for (const l of [-hl, hl]) for (const w of [-hw, hw]) least = Math.min(least, toBox(o.x - s * l + c * w, o.z - c * l - s * w, to, thl, thw));
  }
  return least;
}

export function createHeat(bridge) {
  const passes = new Map(); let events = []; let still = 0; let sliding = 0; let left = 0; let crash = 0; let paid = 0; let clock = 0; let recent = []; let spent = false;
  const me = { x: 0, z: 0, yaw: 0, vx: 0, vz: 0 };

  const heat = {
    level: 0, fire: 0, streak: 0, // level 0..1; seconds of fire left; near misses in a row
    nitro: false, // boosting right now
    always: false, // lights again as soon as it goes out, for trying things
    get burning() { return this.fire > 0; },
    /** What the meter shows: how warm, or how much fire is left. */
    shown: (p) => (heat.fire > 0 ? Math.min(1, heat.fire / p.fireTime) : heat.level),

    /** Call before step(). Spends Heat, or what is left of the fire, to push the car while the button is held. */
    boost(car, input, dt, p) {
      if (!input.nitro) spent = false; // empty: the button has to be let go first
      heat.nitro = !!input.nitro && !spent && !(input.brake > 0.02) && car.speed >= 0 && (heat.fire > 0 || heat.level > (heat.nitro ? 0 : NITRO.least)); if (!heat.nitro) return;
      const top = p.topSpeed + p.nitroTop; if (car.speed < top) car.speed = Math.min(top, car.speed + p.nitroPush * dt);
      if (heat.fire > 0) heat.fire = Math.max(1e-6, heat.fire - NITRO.fire * dt); else heat.level = Math.max(0, heat.level - dt / p.nitroTime);
      if (heat.fire === 0 && heat.level === 0) { spent = true; heat.nitro = false; }
    },
    /** Call after everything has moved. blow: the hardest thing the car ran into this step, in m/s. */
    step(car, cars, blow, dt, p) {
      const v = (car.speed / 3.6) * p.worldScale;
      Object.assign(me, { x: car.x, z: car.z, yaw: car.heading + car.slide, vx: car.pushX - Math.sin(car.travel) * v, vz: car.pushZ - Math.cos(car.travel) * v });
      clock += dt; still += dt; crash = Math.max(0, crash - dt); if (crash === 0) paid = 0;
      left = Math.max(0, left - dt); if (left === 0) heat.streak = 0;
      if (heat.fire > 0) { heat.fire = Math.max(0, heat.fire - dt); if (heat.fire === 0 && !heat.always) { heat.level = 0; heat.streak = 0; events.push({ kind: 'out' }); } }

      if (blow > HURTS) {
        const cost = Math.min(0.4, 0.08 + 0.02 * blow); const more = Math.max(0, cost - paid); paid = Math.max(paid, cost); crash = ONE_CRASH; heat.streak = 0; recent = [];
        // On fire it only shortens the fire, and never quite puts it out.
        if (heat.fire > 0) heat.fire = Math.max(Math.min(heat.fire, 0.5), heat.fire - more * 0.5 * p.fireTime); else heat.level = Math.max(0, heat.level - more);
      }

      for (const c of cars) {
        const d = Math.hypot(c.x - me.x, c.z - me.z); if (d > AGAIN || bridge?.separated(car, c)) { passes.delete(c.id); continue; }
        let q = passes.get(c.id); if (!q) passes.set(c.id, q = { near: Infinity, gap: Infinity, apart: 0, done: false });
        if (c.state !== 'drive') { // touched, so not a miss. Say so after a mere graze: a real crash speaks for itself
          if (!q.done && q.gap < 0.3 && crash === 0 && heat.fire === 0) events.push({ kind: 'graze' }); q.done = true;
        }
        if (q.done) continue;
        if (d < q.near) { q.near = d; q.when = clock; q.dx = (c.x - me.x) / d; q.dz = (c.z - me.z) / d; q.apart = Math.hypot(me.vx - c.vx, me.vz - c.vz); q.moving = Math.hypot(c.vx, c.vz) > ROLLING; }
        if (d < 8) q.gap = Math.min(q.gap, gapBetween(me, HL, HW, c, c.hl + ROUND, c.hw + ROUND));
        if (d < q.near + PAST) continue;
        const fair = q.apart >= APART && Math.abs(car.speed) >= SLOWEST; const near = q.gap < p.missGap;
        if (fair && (near || (!q.told && q.gap < p.missGap * THREAD.wider))) miss({ c, q, near, worth: q.moving ? 1 : WAITING, close: Math.max(0, 1 - q.gap / p.missGap), apart: q.apart, when: q.when, dx: q.dx, dz: q.dz }, p);
        // Too far away, or only tailing it so far: keep watching, the real pass may still come.
        if (near && fair) q.done = true; else if (!q.done) { q.told ||= fair && q.gap < p.missGap * THREAD.wider; q.near = d; q.gap = Infinity; }
      }

      sliding = Math.abs(car.slide) > 0.35 && car.speed > 25 ? sliding + dt : 0;
      if (sliding > DRIFT.after) { still = 0; if (heat.fire === 0 && heat.level < DRIFT.most) heat.level = Math.min(DRIFT.most, heat.level + DRIFT.gives * dt); }
      if (heat.fire === 0 && still > WAIT) heat.level = Math.max(0, heat.level - (p.heatLoss / 100) * dt);
      if (heat.always && heat.fire === 0) { heat.fire = p.fireTime; events.push({ kind: 'fire' }); }
    },
    /** What happened since the last call, for the screen: { kind: 'miss' or 'thread', close 0..1, streak, gain (share of the meter) or time (seconds of fire really added), burning }, { kind: 'graze' }, { kind: 'fire' } or { kind: 'out' }. */
    takeEvents() { const e = events; events = []; return e; },
    reset() { passes.clear(); events = []; recent = []; heat.nitro = spent = false; clock = heat.level = heat.fire = heat.streak = still = sliding = left = crash = paid = 0; },
  };

  /** A pass, or the second half of threading between two cars. now.near: close enough to count by itself. close: 0 just near enough, 1 paint to paint. */
  function miss(now, p) {
    recent = recent.filter((o) => now.when - o.when < 2);
    const other = recent.find((o) => o.c !== now.c && o.c.state === 'drive' && Math.abs(o.when - now.when) < THREAD.within && o.dx * now.dx + o.dz * now.dz < -0.3);
    if (!other && !now.near) { recent.push(now); return; }
    // The first car of the two may not have counted yet.
    const both = other ? [other, now] : [now]; let gain = 0; let time = 0;
    for (const o of both) {
      const again = o.gain !== undefined; if (!again) { heat.streak++; o.gain = (p.missHeat / 100) * o.worth * (0.3 + 0.7 * o.close) * Math.min(1.6, Math.max(0.5, o.apart / 20)) * (1 + 0.5 * (Math.min(STREAK, heat.streak) - 1)); }
      const more = (other ? p.threadBonus : 1) - (again ? 1 : 0); gain += o.gain * more; time += o.worth * (1 + 2 * o.close) * more;
    }
    if (other) { recent.splice(recent.indexOf(other), 1); other.q.done = now.q.done = true; } else recent.push(now);
    const before = heat.fire; if (before > 0) heat.fire = Math.max(before, Math.min(p.fireTime, before + time));
    left = p.streakTime; still = 0; events.push({ kind: other ? 'thread' : 'miss', close: now.close, streak: heat.streak, gain: before > 0 ? 0 : gain, time: heat.fire - before, burning: before > 0, ids: both.map((o) => o.c.id) });
    if (before > 0) return;
    heat.level += gain; if (heat.level >= 1) { heat.level = 1; heat.fire = p.fireTime; events.push({ kind: 'fire' }); }
  }
  return heat;
}
