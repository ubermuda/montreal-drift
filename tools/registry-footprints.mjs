// Read-only geometry helpers shared by the indexer and the exact starter.
import { footprints } from './buildings.mjs';
import { findPlain, outside, worldOutlines } from '../src/city/plain.js';
import { UNIT } from '../src/city/format.js';

export function tileKey(info) {
  return info.file.split('/').pop().split('.')[0];
}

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

export function exterior(ring) {
  return ring.reduce((area, [x,z], i) => {
    const [u,v] = ring[(i+1)%ring.length];
    return area + z*u-x*v;
  }, 0) > 0;
}

export function replacements(entries) {
  return entries.filter(({ info }) => !info.mode || info.mode==='replace').map(({ slug, info }) => {
    const { x,z } = info;
    const outlines = worldOutlines(info.blocks ? { ...info, outlines:info.blocks } : info);
    const reach = Math.max(...outlines.flat().map(([u,v]) => Math.hypot(u-x,v-z)));
    return { slug, x, z, outlines, reach };
  });
}

export function tileSites(info, tile, map, models, counts) {
  const seen = new Map(), sites = [];
  const count = key => { counts[key] = (counts[key] || 0) + 1; };
  const near = model => Math.max(Math.abs(model.x-info.x),Math.abs(model.z-info.z)) < map.tileSize/2 + model.reach + 5;
  const plain = outlines => findPlain(tile.verts,tile.index,info.x,info.z,outlines).first;
  // Use the renderer's actual triangle membership, including partial overlap.
  const covers = models.filter(near).map(m => [m.slug,new Set(plain(m.outlines))]);
  const marks = map.landmarks.filter(l => l.ring.length && near({ ...l, reach:512 }))
    .map(l => worldOutlines({ ...l, outlines:[l.ring] })[0]);
  for (const [index,ring] of footprints({ info, tile }).entries()) {
    count('rings');
    if (!exterior(ring)) { count('courtyards'); continue; }
    const first = plain([ring]);
    if (!first.length) { count('noBlock'); continue; }
    if (map.landmarks.some(l=>outside(ring,l.x,l.z)<0) ||
        marks.some(mark=>mark.length===ring.length && ring.every(([x,z])=>mark.some(([u,v])=>Math.hypot(x-u,z-v)<0.1)))) {
      count('landmarks'); continue;
    }
    const edges = signature(ring), key = footprintKey(edges);
    if (seen.has(key)) {
      if (seen.get(key)!==edges) throw Error('Footprint key collision in '+info.file);
      count('duplicates');
      continue;
    }
    seen.set(key,edges);
    const covered = covers.filter(([,indices])=>first.some(offset=>indices.has(offset))).map(([slug])=>slug);
    const xs = ring.map(p=>p[0]), zs = ring.map(p=>p[1]);
    const left = Math.min(...xs), right = Math.max(...xs), top = Math.min(...zs), bottom = Math.max(...zs);
    sites.push({ key, index, ring, covered, left, right, top, bottom, x:(left+right)/2, z:(top+bottom)/2 });
  }
  return sites;
}
