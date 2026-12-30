// GPS uses map metres. Only the simulation, including lane geometry, is stretched.
import { UNIT } from './format.js';

// Test the same draped triangles the player sees, including roads erased
// beneath bridges. Reuse the renderer's buffers instead of indexing every tile.
export function dryGround(geometry, x, z) {
  const v = geometry.attributes.position.data.array, faces = geometry.index.array;
  x *= UNIT; z *= UNIT;
  const side = (a, b) => (v[b] - v[a]) * (z - v[a+2]) - (v[b+2] - v[a+2]) * (x - v[a]);
  let dry = false;
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i]*5, b = faces[i+1]*5, c = faces[i+2]*5;
    const kind = v[a+3] >> 8;
    if (kind >= 16) continue;
    const u = side(a, b), w = side(b, c), t = side(c, a);
    if ((u < 0 || w < 0 || t < 0) && (u > 0 || w > 0 || t > 0)) continue;
    if (u + w + t === 0) continue;
    if (kind === 6 || kind === 8) return false;
    dry = true;
  }
  return dry;
}

function projections(lanes, x, z, radius) {
  const choices = [];
  for (const lane of lanes) {
    const p = lane.points;
    for (let i = 2; i < p.length; i += 2) {
      const ax = p[i-2], az = p[i-1], dx = p[i] - ax, dz = p[i+1] - az;
      const length = Math.hypot(dx, dz);
      if (!length) continue;
      const along = ((x - ax)*dx + (z - az)*dz) / length;
      const heading = Math.atan2(-dx, -dz);
      // The perpendicular foot can be blocked by a parked vehicle or a post.
      const foot = Math.min(length, Math.max(0, along));
      for (const offset of [0, -4, 4, -9, 9, -18, 18]) {
        const s = foot + offset;
        if (s < 0 || s > length) continue;
        const px = ax + dx*s/length, pz = az + dz*s/length;
        const d = Math.hypot(px - x, pz - z);
        if (d > radius && !offset) break;
        if (d <= radius) choices.push({ x: px, z: pz, heading, lane, d });
      }
    }
  }
  return choices.sort((a, b) => a.d - b.d || a.lane.road - b.lane.road);
}

export function safeLanding(city, pose) {
  const { x, z, deck, heading } = pose;
  // The map edge has a three-metre buffer. Avoid a snap on the first tick.
  const [keptX, keptZ] = city.keep(x, z, x, z);
  if (keptX !== x || keptZ !== z || !city.solids.canLand(pose)) return false;
  const next = { ...pose, speed: 0 };
  city.bridge.follow(next, pose);
  if (next.deck !== deck || next.x !== x || next.z !== z) return false;
  const sin = Math.sin(heading), cos = Math.cos(heading);
  for (const [along, across] of [[0, 0], [2, 1], [2, -1], [-2, 1], [-2, -1]]) {
    const px = x + along*sin + across*cos, pz = z + along*cos - across*sin;
    if (!city.hasTile(px, pz) || (!deck && !city.dry(px, pz))) return false;
  }
  return true;
}

class DestinationError extends Error {}

export function createTeleport({ city, roads, traffic, scale, place }) {
  let pending, preview, moving = false;
  function cancel() {
    pending?.abort(); pending = preview = null; moving = false;
  }
  async function run(commit, work, pause = commit) {
    const retry = commit && preview;
    cancel();
    const controller = pending = new AbortController();
    moving = pause;
    const timer = setTimeout(() => controller.abort(), 15000);
    try {
      return await work(controller.signal);
    } catch (error) {
      if (pending !== controller) throw new DestinationError('Teleport cancelled.');
      if (error instanceof DestinationError) throw error;
      if (retry) preview = retry;
      throw new DestinationError('Could not load that area. Please try again.');
    } finally {
      clearTimeout(timer);
      controller.abort(); // release prepared squares to normal streaming
      if (pending === controller) { pending = null; moving = false; }
    }
  }

  async function resolveTeleport(point, { roadOnly = false, arrival = false } = {}) {
    return run(false, async signal => {
      const { x, z, name } = point ?? {};
      const { x0, x1, z0, z1 } = city.bounds;
      if (!Number.isFinite(x) || !Number.isFinite(z) || x < x0 || x >= x1 || z <= z0 || z > z1)
        throw new DestinationError('That point is outside the map.');
      const px = x * scale, pz = z * scale;
      const exact = city.hasTile(px, pz);
      const margin = 10 * Math.max(1, scale);
      if (exact && !roadOnly) await city.prepare(px, pz, margin, signal);
      // Expand across empty river squares only when the local search fails.
      let searched = 0;
      for (const radius of [400, 1500, 3000]) {
        await roads.prepare(px, pz, radius * scale, signal);
        const choices = projections(traffic.lanes, px, pz, radius * scale).filter(p => (!searched || p.d > searched) && city.hasTile(p.x, p.z));
        searched = radius * scale;
        const nearest = choices.find(p => name && p.lane.name === name && p.d < 8 * scale) ?? choices[0];
        if (!roadOnly && exact && radius === 400) choices.unshift({ x: px, z: pz, heading: nearest?.heading ?? 0, lane: nearest?.lane, d: 0 });
        for (const p of choices.slice(0, 128)) {
          if (arrival && !p.x && !p.z) continue;
          // Lanes can continue beyond the playable shoreline. Prefer a way back in.
          if (p.d && !city.hasTile(p.x - 8*Math.sin(p.heading), p.z - 8*Math.cos(p.heading))) continue;
          if (!city.ready(p.x, p.z, margin)) await city.prepare(p.x, p.z, margin, signal);
          signal.throwIfAborted();
          const deck = p.lane ? city.bridge.trafficDeck(p.lane, p.x, p.z) : 0;
          const pose = { x: p.x, z: p.z, heading: p.heading, deck };
          if (!safeLanding(city, pose)) continue;
          preview = { x: p.x / scale, z: p.z / scale, name, heading: p.heading, deck, distance: p.d / scale };
          return { ...preview };
        }
      }
      throw new DestinationError('No safe road nearby. Try another point.');
    }, arrival);
  }

  async function teleport(landing) {
    if (!preview || !['x', 'z', 'heading', 'deck'].every(k => landing?.[k] === preview[k]))
      throw new DestinationError('Please select the destination again.');
    const { x, z, heading, deck } = preview;
    const pose = { x: x * scale, z: z * scale, heading, deck };
    return run(true, async signal => {
      await Promise.all([
        city.prepare(pose.x, pose.z, city.map.tileSize * scale, signal),
        roads.prepare(pose.x, pose.z, 400, signal),
      ]);
      signal.throwIfAborted();
      if (!safeLanding(city, pose)) throw new DestinationError('Landing unavailable. Try another point.');
      place(pose);
    });
  }
  return { resolveTeleport, teleport, cancel, get moving() { return moving; } };
}
