import * as THREE from 'three';
import { UNIT } from './format.js';

// Jacques-Cartier, Montreal to Île Sainte-Hélène. Centreline simplified from the
// map streets. Heights above river level are an artistic driving profile.
const path = [
  [1600, -2587.5, 13], [1650, -2554, 14], [1878, -2402, 26],
  [1904, -2387, 27.3], [1942, -2374.3, 29], [2061, -2343.6, 34],
  [2160, -2317.6, 36], [2250, -2294, 36], [2344, -2269.4, 34],
  [2503, -2230.3, 26], [2595, -2207.7, 20], [2650, -2194, 16],
  [2697, -2181.7, 14], [2751, -2168.2, 15],
];
const half = 11.5;

export function createBridge(ground, scale = 1) {
  const nodes = path.map(([x, z, y], i) => ({ x, z, y: i && i < path.length - 1 ? y : ground(x, z) }));
  // Interpolate the width too, so physics and the rendered edges agree in bends.
  for (let i = 0; i < nodes.length; i++) {
    const a = nodes[Math.max(0, i - 1)], b = nodes[Math.min(nodes.length - 1, i + 1)];
    nodes[i].width = half * Math.hypot(1, (b.z - a.z) / (b.x - a.x));
  }
  function section(x) {
    if (x < nodes[0].x || x > nodes.at(-1).x) return null;
    let i = 1;
    while (x > nodes[i].x) i++;
    const a = nodes[i - 1], b = nodes[i], t = (x - a.x) / (b.x - a.x);
    return { z: a.z + (b.z - a.z) * t, y: a.y + (b.y - a.y) * t, width: a.width + (b.width - a.width) * t };
  }
  function onDeck(x, z, margin = 0) {
    const s = section(x);
    return !!s && Math.abs(z - s.z) <= s.width + margin;
  }
  function road(x, z) {
    const s = section(x);
    return s && Math.abs(z - s.z) <= s.width + 2 ? Math.max(ground(x, z), s.y) : ground(x, z);
  }
  const world = (fn) => (x, z) => scale * fn(x / scale, z / scale);
  const terrain = world(ground), street = world(road);
  // The camera can swing beyond the rail during a drift. Keep it on the
  // extension of the deck plane while the tyres are still on the bridge.
  const deck = world((x, z) => {
    const s = section(x);
    return s ? Math.max(ground(x, z), s.y) : ground(x, z);
  });
  function raised(o) {
    return o.deck !== 0 && street(o.x, o.z) - terrain(o.x, o.z) > 2 * scale;
  }
  const piers = [1980, 2120, 2310, 2460, 2580].flatMap((x) => {
    const { y, z } = section(x);
    return [-7, 7].map((offset) => ({ x, y, z: z + offset }));
  });
  function addPiers(solids) {
    // Same winding as tile footprints, so the collision normals point out.
    const corners = [-3, -2, -3, 2, 3, 2, 3, -2].map((n) => n * UNIT);
    for (const { x, z } of piers) solids.addTile({ corners, ringSizes: [4], streets: [] }, x, z);
  }
  // The original tiles drew a road and sidewalks across the frozen channel.
  // Retag only the rendered vertices so the minimap still shows the crossing.
  function restoreIce(data, cx, cz) {
    if (cx < 1900 || cx > 2700 || cz < -2600 || cz > -2000) return;
    for (let i = 0; i < data.length; i += 5) {
      const x = cx + data[i] / UNIT, z = cz + data[i + 2] / UNIT;
      if (x >= 2100 && x <= 2500 && data[i + 3] < 512 && onDeck(x, z, 6)) data[i + 3] = 6 << 8;
    }
  }
  // Enter at either end. Crossing underneath from the side keeps the lower surface.
  function follow(car, old) {
    const x = car.x / scale, z = car.z / scale;
    const s = section(x);
    car.deck = 0;
    if (!s || (!old.deck && (!onDeck(x, z) || s.y - ground(x, z) > 1))) return;
    car.deck = 1;
    const limit = s.width - 1.1 / scale;
    if (Math.abs(z - s.z) > limit) {
      car.z = (s.z + Math.sign(z - s.z) * limit) * scale;
      car.speed *= 0.97;
    }
  }
  function separated(a, b) {
    return raised(a) !== raised(b);
  }
  return { nodes, piers, separated, addPiers, restoreIce, section, onDeck, road, terrain, street, deck, follow, raised };
}

export function drawBridge(root, bridge) {
  const pos = [], colors = [];
  const steel = new THREE.Color(0x544c69), snow = new THREE.Color(0xc8c5e5), asphalt = new THREE.Color(0x8e8abe);
  function quad(a, b, c, d, color) {
    for (const p of [a, b, c, a, c, d]) { pos.push(...p); colors.push(color.r, color.g, color.b); }
  }
  let last;
  for (const { x, y, z } of bridge.nodes) {
    const w = bridge.section(x).width;
    const at = (side, up = 0) => [x, y + up + 0.025, z + side * w];
    if (last) {
      quad(last(-1), last(1), at(1), at(-1), asphalt);
      quad(last(-1, -1.6), at(-1, -1.6), at(1, -1.6), last(1, -1.6), steel);
      for (const side of [-1, 1]) {
        quad(last(side, -1.6), last(side, 1), at(side, 1), at(side, -1.6), steel);
        quad(last(side, 1), at(side, 1), at(side * 1.045, 1), last(side * 1.045, 1), snow);
      }
    }
    last = at;
  }
  for (const { x, y, z } of bridge.piers) {
    const corners = [[-3, -2], [3, -2], [3, 2], [-3, 2]].map(([a, b]) => [x + a, 0, z + b]);
    for (let i = 0; i < 4; i++) {
      const a = corners[i], b = corners[(i + 1) % 4];
      quad(a, b, [b[0], y - 1, b[2]], [a[0], y - 1, a[2]], steel);
    }
  }
  // The two high points of the cantilever sit above the river piers.
  const girder = new THREE.Color(0x49606a);
  function beam(a, b, width) {
    const start = new THREE.Vector3(...a), end = new THREE.Vector3(...b);
    const along = end.clone().sub(start).normalize();
    const u = new THREE.Vector3(0, 1, 0);
    if (Math.abs(along.y) > 0.9) u.set(1, 0, 0);
    const v = u.clone().cross(along).normalize();
    u.crossVectors(along, v);
    const ring = (p) => [u, v, u.clone().negate(), v.clone().negate()].map((d) => p.clone().addScaledVector(d, width).toArray());
    const left = ring(start), right = ring(end);
    for (let i = 0; i < 4; i++) quad(left[i], right[i], right[(i + 1) % 4], left[(i + 1) % 4], girder);
  }
  let previous;
  for (let i = 0; i <= 30; i++) {
    const x = 1930 + i * 19, { y, z, width } = bridge.section(x);
    const high = 9 + 27 * Math.max(0, 1 - Math.min(Math.abs(i - 10), Math.abs(i - 20)) / 6) ** 2;
    const frame = (side, up) => [x, y + up, z + side * (width + 0.35)];
    for (const side of [-1, 1]) {
      beam(frame(side, 0), frame(side, high), 0.55);
      if (!previous) continue;
      beam(previous(side), frame(side, high), 0.8);
      beam(previous(side), frame(side, 0), 0.45);
    }
    beam(frame(-1, high), frame(1, high), 0.55);
    previous = (side) => frame(side, high);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  geometry.computeVertexNormals();
  const mesh = new THREE.Mesh(geometry, new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }));
  mesh.receiveShadow = true;
  root.add(mesh);
}
