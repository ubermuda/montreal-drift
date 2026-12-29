// Thick, rounded snowbanks. The map tiles hold each bank as a thin ridge, three
// corners across; this swells every ridge into a smooth roll of snow at load time.
import * as THREE from 'three';
import { UNIT } from './format.js';

const BANK = 5; const WIDER = 1.65; const TALLER = 1.55;
const ACROSS = [-1, -0.82, -0.45, 0, 0.45, 0.82, 1]; const RISE = ACROSS.map((s) => (1 - s * s) ** 0.62);

/** Splits a tile's triangles into [everything else, bank geometry or null]. lamps: [{ x, z }] tint the snow near them. */
export function splitBanks({ verts, index }, lamps, skip) {
  const kind = (i) => verts[i * 4 + 3] >> 8;
  const rest = new index.constructor(index.length); let kept = 0;
  const rows = new Map(); const pos = []; const out = [];
  const row = (l, m, r) => {
    if (rows.has(m)) return rows.get(m);
    const start = pos.length / 3; rows.set(m, start); const at = (i, k) => verts[i * 4 + k] / UNIT;
    ACROSS.forEach((s, i) => pos.push(at(m, 0) + ((at(r, 0) - at(l, 0)) / 2) * s * WIDER, at(m, 1) * RISE[i] * TALLER - 0.01, at(m, 2) + ((at(r, 2) - at(l, 2)) / 2) * s * WIDER));
    return start;
  };
  for (let i = 0; i < index.length;) {
    if (kind(index[i]) !== BANK) { rest[kept++] = index[i++]; continue; }
    // Four triangles per stretch, in the corner order that make_tiles.py writes: r r2 m2, r m2 m, m m2 l2, m l2 l.
    const [r, r2, m2, , , m, , , l2, , , l] = index.subarray(i, i + 12); i += 12;
    // A bank beside a flat road can cross a bridge edge. The deck has its
    // own snowy rails, so don't stretch that bank down to the river.
    if (skip && (skip(verts[m * 4] / UNIT, verts[m * 4 + 2] / UNIT)
      || skip(verts[m2 * 4] / UNIT, verts[m2 * 4 + 2] / UNIT))) continue;
    const a = row(l, m, r); const b = row(l2, m2, r2);
    for (let k = 0; k + 1 < ACROSS.length; k++) out.push(a + k + 1, b + k + 1, b + k, a + k + 1, b + k, a + k);
  }
  if (!out.length) return [rest.slice(0, kept), null];
  const tint = new Float32Array(pos.length); const snow = [0.68, 0.66, 0.88]; const warm = [0.95, 0.5, 0.52];
  for (let i = 0; i < pos.length; i += 3) {
    let light = 0; for (const p of lamps) light += Math.max(0, 1 - Math.hypot(pos[i] - p.x, pos[i + 2] - p.z) / 12) ** 1.5;
    light = Math.min(1, light) * 0.85; for (let k = 0; k < 3; k++) tint[i + k] = snow[k] + (warm[k] - snow[k]) * light;
  }
  const geo = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)).setAttribute('color', new THREE.BufferAttribute(tint, 3));
  geo.setIndex(out); geo.computeVertexNormals(); geo.computeBoundingSphere();
  return [rest.slice(0, kept), geo];
}

export const bankMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true });
