import { createBody } from './solid.js';
import { tractor } from './fleet.js';

// Separate from the junction network. Never plan a turn at a crosswalk.
export function createTractors(runs, solids, kind, seen) {
  const cars = [];
  const remove = c => { solids.leave(c); cars.splice(cars.indexOf(c), 1); };
  function place(c, dt) {
    const { x, z, dx, dz } = c.run;
    c.x = x + dx * c.s; c.z = z + dz * c.s;
    c.vx = dx * c.speed; c.vz = dz * c.speed;
    solids.join(c, dt);
  }

  function spawn(player, all) {
    let best = 320, run;
    for (const r of runs) {
      const d = Math.hypot(r.x - player.x, r.z - player.z);
      if (d >= best || d < (all ? 32 : 60) || (!all && seen(r.x, r.z))) continue;
      if (cars.some(c => Math.hypot(c.run.x - r.x, c.run.z - r.z) < 90 + r.length + c.run.length)) continue;
      best = d; run = r;
    }
    if (!run) return;
    const yaw = Math.atan2(-run.dx, -run.dz);
    const c = Object.assign(createBody(tractor.hl, tractor.hw, tractor.mass, tractor.stats), {
      run, kind, yaw, pyaw: yaw, deck: 0, state: 'drive', paint: 0, s: 0, speed: 0, direction: 1, wait: 0,
    });
    place(c); c.px = c.x; c.pz = c.z; cars.push(c);
  }

  function drive(c, player, dt, surface) {
    const r = c.run;
    c.px = c.x; c.pz = c.z;
    if (solids.moving(c)) {
      if (c.y) return;
      // Keep the longitudinal part of a shove, then stop and yield.
      solids.leave(c);
      c.s = Math.max(0, Math.min(r.length, (c.x - r.x) * r.dx + (c.z - r.z) * r.dz));
      c.yaw = c.pyaw = Math.atan2(-r.dx, -r.dz);
      c.y = c.py = c.roll = c.proll = c.vy = c.rolling = c.w = c.speed = 0;
      c.wait = 2;
    }
    const remaining = c.direction > 0 ? r.length - c.s : c.s;
    const dx = player.x - c.x, dz = player.z - c.z;
    let blocked = Math.hypot(dx, dz) < 5;
    c.blockedByPlayer = blocked && !c.wait && remaining > 1 && c.direction * (dx * r.dx + dz * r.dz) > 0
      && Math.abs(dx * r.dz - dz * r.dx) < 1.6;
    for (const o of solids.shoved) if (Math.hypot(o.x - c.x, o.z - c.z) < 5) { blocked = true; break; }
    c.wait = Math.max(0, c.wait - dt);
    const brake = c.stats.brake * surface;
    const target = blocked || c.wait ? 0 : c.direction * Math.min(c.stats.topSpeed / 3.6 * (c.direction > 0 ? 1 : 0.62), Math.sqrt(brake * remaining));
    const change = Math.abs(target) < Math.abs(c.speed) ? brake : c.stats.accel * Math.min(1, surface);
    c.speed += Math.max(-change * dt, Math.min(change * dt, target - c.speed));
    c.braking = !target || remaining < 1;
    c.s += c.speed * dt;
    if ((c.direction > 0 && c.s >= r.length) || (c.direction < 0 && c.s <= 0)) {
      c.s = c.direction < 0 ? 0 : r.length; c.direction *= -1; c.speed = 0; c.wait = 1.5;
    }
    place(c, dt);
  }

  return {
    cars,
    reset() { while (cars.length) remove(cars.at(-1)); },
    manage(player, count, rate, all) {
      const wanted = Math.min(count, 4, Math.round(count * rate / 36));
      for (const c of [...cars]) {
        if (!runs.has(c.run) || cars.length > wanted || Math.hypot(c.x - player.x, c.z - player.z) > 360) remove(c);
      }
      for (let i = cars.length; i < wanted; i++) spawn(player, all);
    },
    step(player, dt, surface = 1) { for (const c of cars) drive(c, player, dt, surface); },
  };
}
