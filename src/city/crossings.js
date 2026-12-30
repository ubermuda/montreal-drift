// Road 0 is the terrain, 1 is the custom Jacques-Cartier span. Each connected
// OSM bridge group gets its own deck number, including all its branch ramps.
import * as THREE from 'three';
import { createBridge, drawBridge } from './bridge.js';
import { pavement } from './pavement.js';
import { UNIT } from './format.js';

// René-Lévesque is the roof of the underground Dorchester viaduct.
// The terrain already carries the street. See docs/dorchester.md.
const DORCHESTER = new Set([385879098,455083971,1373970257,455083967,455083969,1373970256]);

const CELL = 64;
const key = (x, z) => x * 2048 + z;
const cell = (v) => Math.floor(v / CELL);
const clamp = (t) => Math.max(0, Math.min(1, t));

function sections(nodes, id) {
  const points = nodes.map(([x, z, d, width, y]) => ({
    x, z, d, half: width / 2 + 0.55, y,
  }));
  const lines = [];
  for (let i = 1; i < points.length; i++) {
    const a = points[i - 1], b = points[i];
    const length = Math.hypot(b.x - a.x, b.z - a.z);
    if (!length) continue;
    lines.push({ a, b, id, length, dx: (b.x - a.x) / length, dz: (b.z - a.z) / length });
  }
  // Share the two edge points at bends so neighbouring quads meet.
  for (let i = 0; i <= lines.length && lines.length; i++) {
    const before = lines[i - 1] ?? lines[i], after = lines[i] ?? before;
    const p = i ? before.b : after.a;
    const m = p.half / Math.max(0.6, 1 + before.dx * after.dx + before.dz * after.dz);
    p.ox = -(before.dz + after.dz) * m;
    p.oz = (before.dx + after.dx) * m;
  }
  return lines;
}

export function createCrossings(ground, scale, data) {
  const custom = createBridge(ground, scale);
  const cells = new Map(), byRoad = new Map(), paths = [], surfaces = new Map();
  function register(id, roads) {
    for (const n of roads) {
      if (!byRoad.has(n)) byRoad.set(n, new Set());
      byRoad.get(n).add(id);
    }
  }
  register(1, data.custom);
  data.groups.forEach((group, i) => {
    // Skip before registering both traffic and geometry. Keep original
    // group indices so other decks and the crossing inventory stay stable.
    if (group.paths.every(p => p.ways?.length && p.ways.every(way => DORCHESTER.has(way)))) return;
    const id = i + 2;
    register(id, group.roads);
    if (group.surface) surfaces.set(id, pavement(group.surface));
    for (const path of group.paths) {
      const lines = sections(path.nodes, id);
      paths.push(lines);
      for (const line of lines) {
        const { a, b } = line;
        const reach = Math.max(a.half, b.half) + 35; // including the chase camera
        for (let u = cell(Math.min(a.x, b.x) - reach); u <= cell(Math.max(a.x, b.x) + reach); u++) {
          for (let v = cell(Math.min(a.z, b.z) - reach); v <= cell(Math.max(a.z, b.z) + reach); v++) {
            const k = key(u, v);
            if (!cells.has(k)) cells.set(k, []);
            cells.get(k).push(line);
          }
        }
      }
    }
  });

  // Project onto the closest eligible centreline in map metres. The extra
  // margin is for wheels, lamps and camera samples, never a change of level.
  function nearest(x, z, margin, id = 0, allowed) {
    const lines = cells.get(key(cell(x), cell(z)));
    if (!lines) return null;
    let best = null, least = Infinity;
    for (const line of lines) {
      if ((id && line.id !== id) || (allowed && !allowed.has(line.id))) continue;
      const { a, b, dx, dz, length } = line;
      const along = (x - a.x) * dx + (z - a.z) * dz;
      const t = clamp(along / length);
      const end = along - t * length;
      const outside = (end < -0.05 && !a.d) || (end > 0.05 && !b.d);
      const side = (z - a.z) * dx - (x - a.x) * dz;
      const distance = side * side + end * end;
      const half = a.half + t * (b.half - a.half);
      if (distance >= least || distance > (half + margin) ** 2) continue;
      least = distance;
      best = outside ? null : { id: line.id, y: a.y + t * (b.y - a.y), side, half, dx, dz };
    }
    if (best) best.y = surfaces.get(best.id)?.height(x, z) ?? best.y;
    return best;
  }

  function onDeck(x, z, margin = 0) {
    return custom.onDeck(x, z, margin) || !!nearest(x, z, margin);
  }
  function road(x, z) {
    return custom.onDeck(x, z, 2) ? custom.road(x, z) : nearest(x, z, 2)?.y ?? ground(x, z);
  }
  const street = (x, z) => road(x / scale, z / scale) * scale;
  const heights = [custom.terrain, custom.deck, ...data.groups.map((_, i) => (x, z) => {
    const p = nearest(x / scale, z / scale, 35, i + 2);
    return p ? p.y * scale : custom.terrain(x, z);
  })];
  const height = (id) => heights[id] ?? street;
  const level = (o) => height(o.deck)(o.x, o.z);
  const raised = (o) => level(o) - custom.terrain(o.x, o.z) > 2 * scale;
  function separated(a, b) {
    if (a.deck !== undefined && a.deck === b.deck) return false;
    // Compare clearance, so a steep street alone never separates two cars.
    const clearance = (o) => level(o) - custom.terrain(o.x, o.z);
    return Math.abs(clearance(a) - clearance(b)) > 2 * scale;
  }

  // A road can cross several bridges along its length. Turns inherit the
  // candidate spans of their two lanes, never those of a street overhead.
  function trafficDeck(path, x, z) {
    if (path.turn) return trafficDeck(path.from, x, z) || trafficDeck(path.exit, x, z);
    x /= scale; z /= scale;
    const ids = byRoad.get(path.road);
    if (!ids) return 0;
    if (ids.has(1) && custom.onDeck(x, z, 2)) return 1;
    return nearest(x, z, 2, 0, ids)?.id ?? 0;
  }
  function spawn(x, z, yaw) {
    x /= scale; z /= scale;
    if (custom.onDeck(x, z)) {
      const left = Math.max(custom.nodes[0].x, x - 1), right = Math.min(custom.nodes.at(-1).x, x + 1);
      return Math.abs(Math.sin(yaw + Math.atan2(custom.section(right).z - custom.section(left).z, right - left))) > 0.7 ? 1 : 0;
    }
    const p = nearest(x, z, 0);
    return p && Math.abs(p.dx * Math.sin(yaw) + p.dz * Math.cos(yaw)) > 0.7 ? p.id : 0;
  }
  function follow(car, old) {
    const x = car.x / scale, z = car.z / scale;
    if (old.deck === 1 || (!old.deck && custom.onDeck(x, z))) {
      custom.follow(car, old);
      if (car.deck) return;
    }
    const id = old.deck > 1 ? old.deck : 0;
    const p = nearest(x, z, id ? 4 : 0, id);
    car.deck = 0;
    if (!p || (!id && p.y - ground(x, z) > 0.8)) return;
    car.deck = p.id;
    const surface = surfaces.get(p.id);
    if (surface) {
      surface.constrain(car, scale);
      return;
    }
    const out = Math.abs(p.side) - (p.half - 1.1 / scale);
    if (out > 0) {
      car.x += p.dz * Math.sign(p.side) * out * scale;
      car.z -= p.dx * Math.sign(p.side) * out * scale;
      car.speed *= 0.97;
    }
  }
  function restoreIce(data, cx, cz) {
    custom.restoreIce(data, cx, cz);
    // Only erase the flat road where the tile has river ice alongside it.
    const ice = new Set();
    const square = (x, z) => Math.round(x / 25) * 1024 + Math.round(z / 25);
    for (let i = 0; i < data.length; i += 5) {
      if (data[i + 3] >> 8 === 6) ice.add(square(data[i] / UNIT, data[i + 2] / UNIT));
    }
    if (!ice.size) return;
    for (let i = 0; i < data.length; i += 5) {
      if (data[i + 3] >= 512) continue;
      const x = data[i] / UNIT, z = data[i + 2] / UNIT, k = square(x, z);
      if ((ice.has(k) || ice.has(k+1) || ice.has(k-1) || ice.has(k+1024) || ice.has(k-1024))
          && nearest(cx + x, cz + z, 5)) data[i + 3] = 6 << 8;
    }
  }
  return { custom, paths, surfaces, height, raised, separated, trafficDeck, spawn, follow, onDeck, road, street,
    terrain: custom.terrain, restoreIce, addPiers: custom.addPiers };
}

// Batch decks in kilometre squares so distant interchanges are culled together.
export function drawCrossings(root, crossings, material) {
  drawBridge(root, crossings.custom, material);
  const batches = new Map();
  const road = new THREE.Color(0x8e8abe), edge = new THREE.Color(0x544c69), snow = new THREE.Color(0xc8c5e5);
  function batch(x, z) {
    const k = key(Math.floor(x / 1000), Math.floor(z / 1000));
    if (!batches.has(k)) batches.set(k, { vertices: [], colors: [] });
    return batches.get(k);
  }
  for (const { triangles, edges } of crossings.surfaces.values()) {
    function face(points, color) {
      const { vertices, colors } = batch(...points[0]);
      for (const [x, z, y] of points) { vertices.push(x, y + 0.035, z); colors.push(color.r, color.g, color.b); }
    }
    const offset = ([x, z, y], h) => [x, z, y + h];
    for (const triangle of triangles) {
      face(triangle, road);
      face(triangle.map((p) => offset(p, -0.75)), edge);
    }
    for (const [a, b] of edges) {
      for (const [low, high, color] of [[-0.75, 0.7, edge], [0.7, 0.82, snow]]) {
        const p = offset(a, low), q = offset(b, low), r = offset(b, high), s = offset(a, high);
        face([p, q, r, p, r, s], color);
      }
    }
  }
  for (const lines of crossings.paths) {
    if (crossings.surfaces.has(lines[0]?.id)) continue;
    for (const { a, b } of lines) {
      const { vertices, colors } = batch(a.x, a.z);
      const point = (p, s, up) => [p.x + s * p.ox, p.y + 0.035 + up, p.z + s * p.oz];
      function strip(left, bottom, right, top, color) {
        const v = [point(a, left, bottom), point(a, right, top), point(b, right, top), point(b, left, bottom)];
        for (const i of [0, 1, 2, 0, 2, 3]) { vertices.push(...v[i]); colors.push(color.r, color.g, color.b); }
      }
      strip(-1, 0, 1, 0, road);
      strip(1, -0.75, -1, -0.75, edge);
      for (const s of [-1, 1]) {
        const up = Math.min(0.82, a.d / 12, b.d / 12);
        strip(s, -0.75, s, up, edge);
        if (up) strip(s, up, s * 1.04, up, snow);
      }
    }
  }
  for (const { vertices, colors } of batches.values()) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
    g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
    g.computeVertexNormals();
    const mesh = new THREE.Mesh(g, material);
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}
