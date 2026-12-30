import { UNIT } from './format.js';

// Undirected edges in world units. Independent of list order, starting
// corner, winding and ring index. Check short key collisions within a tile.
export function signature(ring) {
  const points = ring.map(([x,z]) => Math.round(x*UNIT)+','+Math.round(z*UNIT));
  return points.map((a,i) => {
    const b = points[(i+1)%points.length];
    return a < b ? a+'>'+b : b+'>'+a;
  }).sort().join(';');
}

export function footprintKey(edges) {
  let hash = 2166136261;
  for (let i=0; i<edges.length; i++) hash = Math.imul(hash ^ edges.charCodeAt(i), 16777619);
  return (hash >>> 0).toString(36);
}
