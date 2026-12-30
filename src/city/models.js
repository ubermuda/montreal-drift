// Our own low-poly models, built in code. Each is one geometry with a colour and
// a glow (0..1, how much it shines by itself) per corner, so all share one material.
// Metres, standing on y = 0. Models that face somewhere face +x.
import { PARKED } from './civilian.js';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const C = { snow: 0xece8ff, bark: 0x3a2444, pine: 0x25405c, pole: 0x1f1b42, warm: 0xffd48a, dark: 0x16132c };

export function paint(geo, color, glow = 0) {
  const g = geo.index ? geo.toNonIndexed() : geo; g.deleteAttribute('uv'); g.deleteAttribute('normal');
  const n = g.attributes.position.count; const c = new THREE.Color(color); const rgb = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) c.toArray(rgb, i * 3);
  g.setAttribute('color', new THREE.BufferAttribute(rgb, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(n).fill(glow), 1));
  return g;
}
export const box = (w, h, d, x, y, z, color, glow) => paint(new THREE.BoxGeometry(w, h, d).translate(x, y, z), color, glow);
const tube = (r1, r2, h, sides, x, y, z, color, glow) => paint(new THREE.CylinderGeometry(r1, r2, h, sides).translate(x, y, z), color, glow);
const blob = (r, x, y, z, color, flat = 0.7) => paint(new THREE.IcosahedronGeometry(r, 0).scale(1, flat, 1).translate(x, y, z), color);

/** A four-sided stick from a to b, thinner at b. */
function stick(a, b, r1, r2, color) {
  const from = new THREE.Vector3(...a); const dir = new THREE.Vector3(...b).sub(from); const h = dir.length();
  const g = new THREE.CylinderGeometry(r2, r1, h, 4, 1, true).translate(0, h / 2, 0)
    .applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize()));
  return paint(g.translate(...a), color);
}

const wobble = (x, y, z) => { const n = Math.sin(x * 12.9898 + y * 78.233 + z * 37.719) * 43758.5453; return n - Math.floor(n); };
/** A big faceted lump of snow: pale on top, violet underneath. */
function crown(r, x, y, z, flat = 0.8) {
  const g = new THREE.IcosahedronGeometry(r, 1); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)]; const k = 0.86 + 0.3 * wobble(...v.map((n) => Math.round((n / r) * 50) + x));
    p.setXYZ(i, v[0] * k, v[1] * k * (v[1] < 0 ? flat * 0.7 : flat), v[2] * k);
  }
  const out = paint(g.translate(x, y, z), C.snow); const c = out.attributes.color;
  for (let i = 0; i < c.count; i += 3) { // one tone per face
    const h = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3; const t = Math.min(1, Math.max(0, (h - y) / r + 0.55)); const tone = new THREE.Color(0x9088c8).lerp(new THREE.Color(C.snow), t);
    for (let k = 0; k < 3; k++) tone.toArray(c.array, (i + k) * 3);
  }
  return out;
}

/** Without its snow it may be lying down, so it is closed underneath. */
const conifer = (snowy = true) => mergeGeometries([
  tube(0.16, 0.2, 1, 5, 0, 0.5, 0, C.bark),
  ...[[2, 2.2, 1.7], [1.6, 2, 3.1], [1.1, 1.9, 4.5]].flatMap(([r, h, y], i) => [
    paint(new THREE.ConeGeometry(r, h, 7, 1, snowy).rotateY(i).translate(0, y, 0), C.pine),
    ...(snowy ? [paint(new THREE.ConeGeometry(r * 0.8, h * 0.8, 7, 1, true).rotateY(i).translate(0, y + h * 0.13, 0), C.snow)] : []),
  ]),
]);

/** A winter tree under a heavy load of snow, with string lights if lit. Shaken off, the branches show and the lights hang on. */
function bareTree(lit, snowy = true) {
  const parts = [
    stick([0, 0, 0], [0.12, 2.2, 0], 0.17, 0.13, C.bark), stick([0.12, 2.2, 0], [0.9, 3.9, 0.3], 0.1, 0.05, C.bark), stick([0.12, 2.2, 0], [-0.8, 3.9, -0.3], 0.1, 0.05, C.bark),
  ];
  if (snowy) parts.push(crown(2, 0, 4.4, 0, 0.72), crown(1.35, 0.9, 5.4, 0.35, 0.8));
  else {
    for (const [a, b] of [[[0.12, 2.2, 0], [0.1, 5.3, -0.1]], [[0.5, 3, 0.14], [1.7, 4.5, -0.6]], [[-0.4, 3, -0.15], [-1.7, 4.4, 0.5]], [[0.9, 3.9, 0.3], [1.1, 5.4, 1]], [[-0.8, 3.9, -0.3], [-0.9, 5.3, -1.1]],
      [[0.11, 3.6, -0.03], [0.5, 4.9, -1.2]], [[0.11, 3.4, -0.03], [-0.4, 4.7, 1.3]]]) parts.push(stick(a, b, 0.07, 0.025, C.bark));
    parts.push(crown(0.55, -0.5, 4.1, -0.1, 0.5), crown(0.42, 0.95, 4.3, 0.3, 0.5));
  }
  if (lit) for (let i = 0; i < 26; i++) { // wound round the crown
    const a = i * 0.72; const t = i / 25; const r = (2.02 - 0.75 * t * t) * (snowy ? 1 : 0.7); parts.push(paint(new THREE.TetrahedronGeometry(0.1).translate(Math.cos(a) * r + t * 0.7, 3.95 + t * 1.75, Math.sin(a) * r + t * 0.3), C.warm, lit));
  }
  return mergeGeometries(parts);
}

/** Where a lamp's light hangs, from its foot: metres out and up. */
export const LAMP_HEAD = { out: 2.7, up: 7.75 };
const lamp = (on = true) => {
  const arm = [[0, 6.3, 0], [0.35, 7.3, 0], [1.05, 7.85, 0], [1.9, 7.98, 0], [2.5, 7.9, 0]];
  return mergeGeometries([
    tube(0.2, 0.25, 0.9, 6, 0, 0.45, 0, C.pole), tube(0.09, 0.14, 6.4, 6, 0, 3.6, 0, C.pole), ...arm.slice(1).map((p, i) => stick(arm[i], p, 0.075, 0.07, C.pole)),
    stick([0, 6, 0], [1.05, 7.75, 0], 0.035, 0.035, C.pole),
    box(1, 0.13, 0.4, 2.7, 7.92, 0, C.pole), box(0.82, 0.09, 0.32, 2.7, 7.82, 0, on ? 0xffe08a : 0x3a3560, on ? 1 : 0), box(0.9, 0.09, 0.4, 2.7, 8.03, 0, C.snow),
  ]);
};

/** Quebec traffic lights lie on their side: square reds at both ends, a diamond amber, a round green. All dark here: npc.js lights them. */
const signal = () => {
  const face = 0.13;
  const lens = (shape, z, color, glow) => paint(shape.rotateY(Math.PI / 2).translate(face, 4.7, z), color, glow);
  return mergeGeometries([
    tube(0.07, 0.1, 5, 5, 0, 2.5, 0, C.pole), box(0.24, 0.5, 1.9, 0, 4.7, -1, 0xe0a93a), box(0.28, 0.08, 1.94, 0, 4.99, -1, C.snow),
    lens(new THREE.PlaneGeometry(0.34, 0.34), -0.3, 0x5a2034, 0), lens(new THREE.PlaneGeometry(0.34, 0.34), -1.7, 0x5a2034, 0),
    lens(new THREE.CircleGeometry(0.21, 4), -0.76, 0x5a4420, 0), lens(new THREE.CircleGeometry(0.19, 10), -1.24, 0x1d4a3c, 0),
  ]);
};

const hydrant = () => mergeGeometries([
  tube(0.15, 0.18, 0.62, 6, 0, 0.31, 0, 0xc23a3f), box(0.2, 0.16, 0.5, 0, 0.42, 0, 0xc23a3f), blob(0.2, 0, 0.68, 0, C.snow, 0.7),
  tube(0.02, 0.02, 1.5, 3, 0, 1, 0.1, 0xff8a4a), box(0.03, 0.2, 0.2, 0, 1.75, 0.1, 0xff8a4a), // the flag that finds it under snow
]);

const cone = () => mergeGeometries([
  box(0.62, 0.06, 0.62, 0, 0.03, 0, C.dark), tube(0.05, 0.25, 0.95, 7, 0, 0.53, 0, 0xff6a2a),
  tube(0.125, 0.165, 0.18, 7, 0, 0.62, 0, 0xfff0e0, 0.25), blob(0.1, 0, 1, 0, C.snow),
]);

const metro = () => mergeGeometries([
  box(0.22, 2.6, 0.22, 0, 1.3, 0, C.pole), box(0.34, 1.3, 1.3, 0, 3.1, 0, 0x1f6fd0, 0.55), box(0.38, 0.1, 1.36, 0, 3.8, 0, C.snow),
  ...[1, -1].flatMap((s) => { // a plain white down arrow on both sides
    const arrow = new THREE.Shape([[-0.12, 0.42], [0.12, 0.42], [0.12, 0], [0.36, 0], [0, -0.42], [-0.36, 0], [-0.12, 0]].map((p) => new THREE.Vector2(...p)));
    return [paint(new THREE.ShapeGeometry(arrow).rotateY((s * Math.PI) / 2).translate(s * 0.18, 3.1, 0), 0xffffff, 1)];
  }),
]);

// The two roof edges can retreat independently, from a square tailgate to
// a swept hatch. All distances are local coordinates in metres.
export function taper(back, front, base, top, width, tail, nose, inset, color) {
  const g = new THREE.BoxGeometry(front - back, top - base, width);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
    p.setX(i, p.getX(i) + (p.getX(i) > 0 ? -nose : tail));
    p.setZ(i, p.getZ(i) - Math.sign(p.getZ(i)) * inset);
  }
  return paint(g.translate((back + front) / 2, (top + base) / 2, 0), color);
}

// Matching vertex order lets every parked body share a single tile draw.
// The last snow patch sits on a sedan's trunk or on a hatch's roof lip.
const curbShapes = {
  // belt, roof, rear glass edge, windshield base, rear rake, front rake, wheel radius
  sedan:     [0.93, 1.42, -1.45, 1.05, 0.50, 0.50, 0.32],
  hatchback: [0.94, 1.49, -1.86, 1.21, 0.36, 0.65, 0.31],
  wagon:     [0.95, 1.46, -2.10, 1.18, 0.14, 0.69, 0.33],
  crossover: [1.13, 1.68, -2.04, 1.32, 0.53, 0.69, 0.37],
};

function parkedCar({ name, hl, hw }) {
  const [belt, roof, back, front, tail, slope, radius] = curbShapes[name];
  const rear = back + tail, nose = front - slope;
  const parts = [
    taper(-hl, hl, radius, belt, hw * 2, 0.025, 0.025, 0.04, 0xffffff),
    taper(back, front, belt - 0.01, roof, hw * 2 - 0.16, tail, slope, 0.12, 0x272545),
    taper(rear - 0.07, nose + 0.07, roof - 0.04, roof + 0.2, 1.48, 0.14, 0.14, 0.14, C.snow),
    taper(front - 0.06, hl - 0.07, belt - 0.01, belt + 0.14, 1.5, 0.09, 0.1, 0.14, C.snow),
    name === 'sedan' ? taper(-hl + 0.08, back + 0.07, belt - 0.01, belt + 0.15, 1.5, 0.08, 0.08, 0.14, C.snow)
      : taper(rear - 0.16, rear + 0.16, roof - 0.02, roof + 0.1, 1.34, 0.09, 0.04, 0.09, C.snow),
    taper(-0.34, -0.24, belt, roof, hw * 2 - 0.14, 0, 0, 0.12, C.dark),
  ];
  for (const x of [-hl * 0.63, hl * 0.63]) for (const side of [-1, 1]) {
    parts.push(paint(new THREE.CylinderGeometry(radius, radius, 0.22, 8).rotateX(Math.PI / 2)
      .translate(x, radius, side * (hw - 0.11)), C.dark));
  }
  for (const z of [-0.6, 0.6]) parts.push(box(0.05, 0.14, 0.36, -hl + 0.02, belt - 0.19, z, 0x8a2038, 0.2),
    box(0.05, 0.13, 0.32, hl - 0.02, belt - 0.23, z, 0xcfc6e6));
  return mergeGeometries(parts);
}

function curbModels() {
  const [sedan, ...others] = PARKED.map(parkedCar);
  sedan.morphAttributes.position = others.map(g => g.attributes.position);
  return sedan;
}

const shapes = PARKED.map((_, i) => ({ morphTargetInfluences: PARKED.slice(1).map((_, j) => Number(i === j + 1)) }));
export function setParkedShape(mesh, index, car) {
  mesh.setMorphAt(index, shapes[car.style]);
}

/** Cuts a model in two at a height: [what is left standing, with a splintered end, and the rest, standing on y = 0]. */
export function snap(model, cut, r, splinter) {
  const p = model.attributes.position; const low = []; const high = [];
  // Triangles are kept whole. Those that cross the cut are squeezed to their own side of it.
  for (let i = 0; i < p.count; i += 3) { const y = [0, 1, 2].map((k) => p.getY(i + k)); if (Math.min(...y) < cut) low.push(i); if (Math.max(...y) > cut) high.push(i); }
  const take = (list, squeeze, down) => {
    const out = new THREE.BufferGeometry();
    for (const [name, a] of Object.entries(model.attributes)) {
      const v = new Float32Array(list.length * 3 * a.itemSize); list.forEach((i, n) => v.set(a.array.subarray(i * a.itemSize, (i + 3) * a.itemSize), n * 3 * a.itemSize)); out.setAttribute(name, new THREE.BufferAttribute(v, a.itemSize));
    }
    const q = out.attributes.position; for (let i = 0; i < q.count; i++) q.setY(i, squeeze(q.getY(i)) - down); return out;
  };
  const spikes = (y, up) => [0, 1, 2, 3].map((k) => paint(new THREE.ConeGeometry(r * 0.55, r * (1.4 + k * 0.5), 3).rotateX(up ? 0 : Math.PI).translate(Math.cos(k * 1.7) * r * 0.55, y + (up ? 1 : -1) * r * 0.6, Math.sin(k * 1.7) * r * 0.55), splinter));
  return [mergeGeometries([take(low, (y) => Math.min(y, cut), 0), ...spikes(cut, true)]), mergeGeometries([take(high, (y) => Math.max(y, cut), cut), ...spikes(0, false)])];
}

/** Lamps and trees that were hit: { type: { worn, stump, top } }. worn is the damaged one still standing; a lamp just leans. */
export function createWrecks(cuts) {
  const wood = 0xc79a86; const out = {};
  const add = (type, worn, dead, r, splinter) => { const [stump, top] = snap(dead, cuts[type], r, splinter); out[type] = { worn, stump, top }; };
  add(0, conifer(false), conifer(false), 0.18, wood); add(1, bareTree(0, false), bareTree(0, false), 0.16, wood); add(2, bareTree(1, false), bareTree(0.12, false), 0.16, wood);
  add(3, null, lamp(false), 0.12, 0x8d86b8);
  add(4, null, signal(), 0.09, 0x8d86b8); add(5, null, hydrant(), 0.15, 0x7a2030); add(7, null, metro(), 0.12, 0x8d86b8); return out;
}

/** In the order of the prop numbers in tools/map/make_tiles.py. */
export const createModels = () => [conifer(), bareTree(0), bareTree(1), lamp(), signal(), hydrant(), cone(), metro(), curbModels()];
export const NAMES = ['conifer', 'bare tree', 'lit tree', 'street lamp', 'traffic light', 'hydrant', 'cone', 'metro sign', 'parked car'];
export const LAMP = 3; export const CAR = 8;
export const PAINTS = [0xb03a50, 0x3f62a4, 0xc9c0de, 0x2f2a58, 0x5f748c, 0xd07a40, 0x3f7468, 0x7568b4,
  0xe3e1e8, 0x929aaa, 0x365273, 0xe7dfd2, 0x575667, 0x9c5063, 0x458486, 0xb1b7c1];

export const propMaterial = () => {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float glow; varying float vGlow;')
      // Only unshaded white panels take the instance paint. Keep snow, glass and tyres neutral.
      .replace('#include <color_vertex>', `#include <color_vertex>
        #if defined(USE_INSTANCING_COLOR) && defined(USE_COLOR)
          if (any(lessThan(color.rgb, vec3(0.999)))) vColor.rgb = color.rgb;
        #endif`)
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvGlow = glow;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vGlow;')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * vGlow; diffuseColor.rgb *= 1.0 - vGlow;');
  };
  return m;
};
