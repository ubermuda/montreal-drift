// Place Robert-Burns and approaches. See docs/viau-site.md for measurements and estimates.
import { BufferGeometry, Float32BufferAttribute, Mesh, ShapeUtils, Vector2 } from 'three';
import { drawYards, drawRamps } from './viau-yards.js';
import { along, across, entries, position } from './viau-grade.js';
import { drape } from './elevation.js';
import { PROP, UNIT } from './format.js';
import { C, Shape } from './shape.js';
import { crossings, fixtures, paving } from './viau-layout.js';

const owns = ({ x, z }, a, b) => a >= x - 125 && a < x + 125 && b > z - 125 && b <= z + 125;
const pads = [
  [2523.03, -6557.61],
  [2575.9, -6453.67],
];

// Six generic tile trees intersect the revised upper stairs or a doorway.
// Keep them in the same planting strips. Never relocate inventory trees.
const shifts = [
  [201.6,8.2,199.8,8.5], [212,8,206.7,8.65], [227.6,8.1,230.2,8.5], [7.8,41.8,7.7,45.7], [257,8,252.7,8.45], [131.1,8.2,128.6,8.6],
];

// Keep snow ridges and generated parking out of the marked crossings, including
// the two park entrances. The unmarked alley mouth stays flush and unpainted.
export function reserveViau(tile, info) {
  if (!paving[info.file]) return;
  const clear = (x, z, r = 1.7) => {
    x += info.x;
    z += info.z;
    const u = along(x,z), v = across(x,z);
    if (entries.some(([centre,w,north]) => Math.abs(u-centre) < w+r && Math.abs(v-(north?82:5.6)) < 4.5)) return true;
    return crossings.some(([, [a, b], [c, d]]) => {
      const u = c - a,
        v = d - b;
      const t = Math.max(0, Math.min(1, ((x - a) * u + (z - b) * v) / (u * u + v * v)));
      return Math.hypot(x - a - u * t, z - b - v * t) < r;
    });
  };
  tile.props = tile.props.filter((p) => p.type !== PROP.CAR || !clear(p.x, p.z, 3.6));
  for (const p of tile.props) {
    const x = p.x + info.x, z = p.z + info.z;
    // The template hydrant falls directly in the lower-door walk at 2053.
    if (p.type === PROP.HYDRANT && Math.hypot(along(x,z)-217.1,across(x,z)-7.6)<.16) {
      const [a,b] = position(220,7.95);
      p.x = a-info.x;
      p.z = b-info.z;
    }
    if (p.tree || p.type > PROP.LIT_TREE) continue;
    const shift = shifts.find(([u,v]) => Math.hypot(along(x,z)-u,across(x,z)-v)<.16);
    if (!shift) continue;
    const [a,b] = position(shift[2],shift[3]);
    p.x = a - info.x;
    p.z = b - info.z;
    p.type = PROP.BARE_TREE;
  }
  for (const [, kind, x, z] of fixtures) {
    if (kind !== 'lamp' || !owns(info, x, z)) continue;
    if (!tile.props.some((p) => p.type === PROP.LAMP && Math.hypot(info.x + p.x - x, info.z + p.z - z) < 2))
      tile.props.push({ type: PROP.LAMP, x: x - info.x, z: z - info.z, turn: 1.13, scale: 1, variant: 0 });
  }
  return clear;
}

function pavingMesh(group, info, ground, surface) {
  const verts = [],
    index = [];
  for (const [finish, ring] of paving[info.file]) {
    const first = verts.length / 4;
    for (const [x, z] of ring) verts.push((x - info.x) * UNIT, 0, (z - info.z) * UNIT, finish);
    for (const [a, b, c] of ShapeUtils.triangulateShape(
      ring.map((p) => new Vector2(...p)),
      [],
    ))
      index.push(first + a, first + c, first + b);
  }
  const { data, faces } = drape(verts, index, info.x, info.z, ground);
  const pos = [],
    tags = [];
  for (let i = 0; i < data.length; i += 5) {
    pos.push(data[i] / UNIT, data[i + 1] / UNIT + 0.008, data[i + 2] / UNIT);
    tags.push(data[i + 3]);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('tag', new Float32BufferAttribute(tags, 1));
  geo.setAttribute('wall', new Float32BufferAttribute(new Float32Array(tags.length * 2), 2));
  geo.setAttribute('localHeight', new Float32BufferAttribute(new Float32Array(tags.length), 1));
  geo.setIndex(faces);
  const mesh = new Mesh(geo, surface);
  mesh.receiveShadow = true;
  mesh.name = 'Place Robert-Burns · paving';
  group.add(mesh);
  return geo;
}

function paint(s, info, ground) {
  // Interpolate along each line. Short pieces follow grade through the junction.
  for (const [, [x, z], [a, b], style] of crossings) {
    if (!owns(info, (x + a) / 2, (z + b) / 2)) continue;
    const n = Math.hypot(a - x, b - z),
      u = (a - x) / n,
      v = (b - z) / n;
    function point(t, w) {
      const px = x + t * u - w * v,
        pz = z + t * v + w * u;
      return [px - info.x, ground(px, pz) + 0.023, pz - info.z];
    }
    function stripe(t, end, w, r) {
      s.face([point(t, w - r), point(end, w - r), point(end, w + r), point(t, w + r)], [0, 1, 0], C.white);
    }
    for (let t = 0.55; t < n - 0.75; t += 1) {
      if (style === 'zebra') stripe(t, t + 0.43, 0, 1.24);
      else for (const w of [-1.2, 1.2]) stripe(t, Math.min(t + 1, n - 0.45), w, 0.075);
    }
  }
  for (const [x, z] of pads) {
    if (!owns(info, x, z)) continue;
    for (let i = -5; i <= 5; i++)
      for (let j = 0; j < 4; j++) {
        const a = x + i * 0.11 - j * 0.05,
          b = z + i * 0.05 + j * 0.11;
        const h = ground(a, b);
        s.face(
          [
            [-1, -1],
            [1, -1],
            [1, 1],
            [-1, 1],
          ].map(([u, v]) => [a - info.x + u * 0.035, h + 0.018, b - info.z + v * 0.035]),
          [0, 1, 0],
          C.gold,
        );
      }
  }
}

// Local +z points into the square on the bench arc. Furniture dimensions,
// orientations, colours and bronze relief are estimates, not survey data.
function draw(s, kind) {
  if (kind === 'bench' || kind === 'seat') {
    for (const x of [-0.54, 0.54]) {
      s.box(x - 0.045, x + 0.045, -0.06, 0.4, -0.21, 0.21, C.slate, C.slate);
      if (kind === 'bench') s.box(x - 0.034, x + 0.034, 0.37, 0.84, -0.24, -0.18, C.dark, C.steel);
    }
    for (let i = 0; i < 4; i++) s.box(-0.77, 0.77, 0.39, 0.46, i * 0.13 - 0.25, i * 0.13 - 0.14, C.wood, C.pale);
    if (kind === 'bench')
      for (let i = 0; i < 3; i++) s.box(-0.77, 0.77, 0.53 + i * 0.12, 0.63 + i * 0.12, -0.19, -0.12, C.wood, C.stone);
    return [1.54, 0.52];
  }
  if (kind === 'block') {
    s.box(-0.39, 0.39, -0.05, 0.64, -0.35, 0.35, C.stone, C.snow, 0.12);
    s.box(-0.3, 0.3, 0.36, 0.47, -0.36, -0.31, C.gold, C.gold);
    return [0.78, 0.7];
  }
  if (kind === 'post' || kind === 'rack') {
    const post = kind === 'post';
    const w = post ? 0.28 : 1.28;
    if (post)
      s.lathe(
        0,
        0,
        [
          [0.1, -0.05],
          [0.1, 0.1],
          [0.054, 0.1],
          [0.054, 0.98],
          [0, 1],
        ],
        7,
        C.dark,
      );
    else s.box(-w, w, -0.06, 0.12, -0.08, 0.08, C.dark, C.steel);
    for (let i = 0; i < (post ? 1 : 7); i++) {
      const x = post ? 0 : (i - 3) * 0.38,
        r = post ? 0.26 : 0.135,
        h = post ? 0.83 : 0.58;
      for (const dx of [-r, r]) s.bar([x + dx, post ? 0.36 : 0.08, 0], [x + dx, h, 0], 0.026, C.steel);
      s.bar([x - r, h, 0], [x + r, h, 0], 0.026, C.tin);
      if (post) s.bar([-r, 0.36, 0], [r, 0.36, 0], 0.026, C.steel);
    }
    return [2 * w, 0.18];
  }
  if (kind === 'bin') {
    s.lathe(
      0,
      0,
      [
        [0.25, -0.04],
        [0.3, 0.75],
        [0.31, 0.84],
        [0.17, 0.84],
        [0.16, 0.72],
        [0, 0.72],
      ],
      8,
      [C.slate, C.dark, C.steel, C.dark, C.pane],
    );
    return [0.6, 0.6];
  }
  if (kind === 'plaque') {
    s.box(-0.48, 0.48, -0.05, 0.63, -0.31, 0.31, C.rubble, C.stone, 0.12);
    s.box(-0.36, 0.36, 0.63, 0.67, -0.21, 0.21, C.wood, C.bronze);
    for (let i = 0; i < 4; i++) s.box(-0.26, 0.26, 0.67, 0.68, i * 0.07 - 0.13, i * 0.07 - 0.11, C.gold, C.gold);
    return [0.96, 0.62];
  }
  for (const x of [-0.41, 0.41]) s.box(x - 0.038, x + 0.038, -0.06, 1.73, -0.04, 0.04, C.dark);
  s.box(-0.55, 0.55, 0.75, 1.71, -0.06, 0.06, C.slate);
  s.box(-0.48, 0.48, 0.83, 1.61, 0.06, 0.075, C.pale, C.pale);
  s.box(-0.48, 0.48, 1.39, 1.61, 0.075, 0.083, C.copper, C.copper);
  for (let i = 0; i < 5; i++)
    s.box(-0.39, i === 4 ? 0.07 : 0.37, 0.95 + i * 0.08, 0.97 + i * 0.08, 0.075, 0.084, C.dark, C.dark);
  return [1.1, 0.15];
}

export function addViau(group, info, ground, solids, material, surface, plans = []) {
  if (!paving[info.file]) return;
  const pavement = pavingMesh(group, info, ground, surface);
  const s = new Shape(),
    corners = [],
    ringSizes = [];
  paint(s, info, ground);
  drawYards(s, info, ground, corners, ringSizes);
  drawRamps(s, info, ground, plans, corners, ringSizes);
  for (const [id, kind, x, z] of fixtures) {
    if (!owns(info, x, z) || kind === 'lamp') continue;
    const turn =
      kind === 'seat' || kind === 'bench'
        ? Math.atan2(x - 2589.4, -6494 - z)
        : kind === 'board'
          ? id === 10902113811
            ? -1.12
            : 1.99
          : kind === 'block'
            ? 2.02
            : 0.44;
    const u = Math.cos(turn),
      v = Math.sin(turn);
    const local = (a, b) => [x - info.x + a * u - b * v, z - info.z + a * v + b * u];
    const first = s.p.length,
      [w, d] = draw(s, kind);
    const base = ground(x, z);
    for (let i = first; i < s.p.length; i += 3) {
      [s.p[i], s.p[i + 2]] = local(s.p[i], s.p[i + 2]);
      s.p[i + 1] += base;
    }
    ringSizes.push(4);
    for (const [a, b] of [
      [-1, -1],
      [-1, 1],
      [1, 1],
      [1, -1],
    ])
      corners.push(...local((a * w) / 2, (b * d) / 2).map((q) => q * UNIT));
  }
  if (!s.p.length) return pavement;
  const mesh = new Mesh(s.build(), material);
  mesh.name = 'Place Robert-Burns · furniture and crossings';
  group.add(mesh);
  const body = solids.addTile({ corners, ringSizes, props: [], streets: [] }, info.x, info.z);
  pavement.addEventListener('dispose', () => {
    solids.removeTile(body);
    mesh.geometry.dispose();
  });
  return pavement;
}
