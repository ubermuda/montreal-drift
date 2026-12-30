// A tractor clears one straight pass and backs up over its own tracks. Keep
// the entire swept rectangle inside one WALK triangle, even at driveways.
import { PROP, UNIT } from './format.js';
import { tractor } from './fleet.js';

const WALK = 1, BANK = 5;
const margin = tractor.hw + 0.12;
const end = tractor.hl + 0.25;
const minRun = 10;

export function sidewalkRuns(tile, cx, cz, scale, indoors) {
  const { verts, index } = tile;
  const runs = [];
  const point = i => ({ x: (cx + verts[i * 4] / UNIT) * scale, z: (cz + verts[i * 4 + 2] / UNIT) * scale });
  const obstacles = tile.props.map(p => ({
    x: (cx + p.x) * scale, z: (cz + p.z) * scale,
    r: scale * (p.type === PROP.CAR ? 2.4 : p.type <= PROP.LIT_TREE ? 0.95 : 0.38),
  }));

  // Ridge ends sometimes curve inward at a corner.
  for (let i = 0; i < verts.length; i += 4) {
    if (verts[i + 3] >> 8 === BANK) obstacles.push({ ...point(i / 4), r: 0 });
  }

  function pass(a, b, c) {
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (length < minRun + 2 * end) return;
    const dx = (b.x - a.x) / length, dz = (b.z - a.z) / length;
    const along = (x, z) => (x - a.x) * dx + (z - a.z) * dz;
    const across = (x, z) => (z - a.z) * dx - (x - a.x) * dz;
    const height = across(c.x, c.z);
    const fraction = 2 * margin / Math.abs(height);
    if (fraction >= 1) return;
    // At the far edge of the strip the two sloping sides have closed in.
    const tip = along(c.x, c.z);
    const lo = Math.max(0, tip * fraction), hi = Math.min(length, length + (tip - length) * fraction);
    if (hi - lo < minRun + 2 * end) return;
    const offset = Math.sign(height) * margin;
    const at = s => ({ x: a.x + dx * s - dz * offset, z: a.z + dz * s + dx * offset });

    // Stay on the building side of the ploughed ridge (0–1.5 m from curb).
    const mid = at((lo + hi) / 2);
    const clear = tile.streets.some(([, kind, width, line]) => {
      if (['motorway', 'trunk', 'service', 'raceway'].includes(kind)) return false;
      for (let j = 0; j < line.length - 2; j += 2) {
        const x = line[j] * scale, z = line[j + 1] * scale;
        const u = line[j + 2] * scale - x, v = line[j + 3] * scale - z;
        const d = Math.hypot(u, v);
        if (!d || Math.abs(dx * v - dz * u) > 0.025 * d) continue;
        const s = ((mid.x - x) * u + (mid.z - z) * v) / d;
        const curb = Math.abs((mid.x - x) * v - (mid.z - z) * u) / d - width * scale / 2;
        const drift = Math.abs(dx * v - dz * u) / d * (hi - lo) / 2;
        if (s >= 0 && s <= d && curb - drift > 1.5 * scale + tractor.hw && curb < 3.6 * scale) return true;
      }
      return false;
    });
    if (!clear) return;

    const gaps = [];
    for (const p of obstacles) {
      if (Math.abs(across(p.x, p.z) - offset) > margin + p.r) continue;
      const s = along(p.x, p.z);
      gaps.push([s - p.r, s + p.r]);
    }
    gaps.sort((a, b) => a[0] - b[0]);
    let start = lo;
    for (const [left, right] of [...gaps, [hi, hi]]) {
      const stop = Math.min(left, hi);
      if (stop - start >= minRun + 2 * end) {
        let blocked = false;
        for (let s = start; s <= stop; s += 0.75) {
          const { x, z } = at(s);
          if (indoors(x, z) || indoors(x - dz * margin, z + dx * margin) || indoors(x + dz * margin, z - dx * margin)) { blocked = true; break; }
        }
        if (!blocked) runs.push({ ...at(start + end), dx, dz, length: stop - start - 2 * end });
      }
      start = Math.max(start, right);
      if (start >= hi) break;
    }
  }
  for (let i = 0; i < index.length; i += 3) {
    if (verts[index[i] * 4 + 3] >> 8 !== WALK) continue;
    const a = point(index[i]), b = point(index[i + 1]), c = point(index[i + 2]);
    pass(a, b, c); pass(b, c, a); pass(c, a, b);
  }
  return runs;
}
