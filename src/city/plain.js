// The plain blocks in the map tiles that a building in buildings/ stands in for. Plain data in, plain data out.
import { UNIT } from './format.js';

const EDGE = 0.4; // metres a corner may lie outside the outline and still belong to it

/** Metres from a point to an outline [[x, z], ...]: 0 or less inside. */
export function outside(ring, x, z) {
  let inside = false; let best = Infinity;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [ax, az] = ring[j]; const [bx, bz] = ring[i]; const dx = bx - ax; const dz = bz - az;
    if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) inside = !inside;
    const t = Math.min(1, Math.max(0, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1))); best = Math.min(best, Math.hypot(x - ax - dx * t, z - az - dz * t));
  }
  return inside ? -best : best;
}

/** From a model's own directions (front, right) to the world's (x, z), and the outlines of a building.json in the world. */
export const toWorld = ({ x, z, turn }, [f, r]) => [x + f * Math.cos(turn) + r * Math.sin(turn), z - f * Math.sin(turn) + r * Math.cos(turn)];
export const toModel = ({ x, z, turn }, [px, pz]) => [(px - x) * Math.cos(turn) - (pz - z) * Math.sin(turn), (px - x) * Math.sin(turn) + (pz - z) * Math.cos(turn)];
export const worldOutlines = (info) => info.outlines.map((ring) => ring.map((p) => toWorld(info, p)));

/**
 * Which triangles of a tile draw the building on these outlines (world metres)? Returns { first: [place in index, ...], top, seeds }.
 * A building's triangles share a seed. Those of its roof lie inside the outline and tell which seed that is, so that a
 * neighbour's wall on the very same line stays.
 */
export function findPlain(verts, index, cx, cz, outlines) {
  const mine = []; const seeds = new Set(); let top = 0;
  const box = [Infinity, -Infinity, Infinity, -Infinity]; for (const [x, z] of outlines.flat()) { box[0] = Math.min(box[0], x); box[1] = Math.max(box[1], x); box[2] = Math.min(box[2], z); box[3] = Math.max(box[3], z); }
  const away = (x, z) => Math.min(...outlines.map((o) => outside(o, x, z)));
  for (let i = 0; i < index.length; i += 3) {
    let ok = true; let mx = 0; let mz = 0; let high = 0; const seed = verts[index[i] * 4 + 3] & 255;
    for (let k = 0; k < 3 && ok; k++) {
      const v = index[i + k] * 4; const x = cx + verts[v] / UNIT; const z = cz + verts[v + 2] / UNIT;
      ok = verts[v + 3] >> 8 >= 16 && x > box[0] - EDGE && x < box[1] + EDGE && z > box[2] - EDGE && z < box[3] + EDGE && away(x, z) < EDGE; mx += x / 3; mz += z / 3; high = Math.max(high, verts[v + 1] / UNIT);
    }
    if (!ok) continue; mine.push([i, seed, high]); if (away(mx, mz) < -0.05) seeds.add(seed);
  }
  const found = mine.filter((m) => seeds.has(m[1])); for (const m of found) top = Math.max(top, m[2]);
  return { first: found.map((m) => m[0]), top, seeds };
}

/** The index of a tile without the plain blocks on these outlines. The same index comes back if there is nothing to leave out. */
export function hidePlain(verts, index, cx, cz, buildings) {
  const gone = new Set(buildings.flatMap((outlines) => findPlain(verts, index, cx, cz, outlines).first)); if (!gone.size) return index;
  const out = new index.constructor(index.length - gone.size * 3); let n = 0;
  for (let i = 0; i < index.length; i += 3) if (!gone.has(i)) { out[n++] = index[i]; out[n++] = index[i + 1]; out[n++] = index[i + 2]; }
  return out;
}
