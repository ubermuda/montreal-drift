// The two raised entrances in docs/bank-frontages.md. Use the same rule as
// private stoops, solid sides where the player cannot drive up a narrow stair.
import { Mesh } from 'three';
import { C, Shape } from './shape.js';
import { UNIT } from './format.js';

export function addBankAccess({ group, solids, props }, info, f, ground, owner) {
  const s = new Shape(),
    corners = [],
    ringSizes = [];
  const c = Math.cos(f.turn),
    t = Math.sin(f.turn);
  const point = (x, z) => [f.x - t * (x + f.door) + c * z, f.z - c * (x + f.door) - t * z];
  const grade = (x, z) => {
    const [a, b] = point(x, z);
    return ground(info.x + a, info.z + b);
  };
  const clock = f.finish === 'mount';
  const width = clock ? 1.23 : 1.06;
  const landing = clock ? 1.26 : 0.79;
  const end = landing + (f.steps - 1) * 0.28;
  const low = grade(0, end);
  const high = grade(0, 0.15) + f.steps * 0.145;
  const rise = (high - low) / f.steps;
  const block = (x0, x1, z0, z1) => {
    ringSizes.push(4);
    // Local x runs right and z runs out towards the street.
    for (const [x, z] of [
      [x0, z0],
      [x0, z1],
      [x1, z1],
      [x1, z0],
    ])
      corners.push(...point(x, z).map((v) => v * UNIT));
  };
  for (let i = 0; i < f.steps; i++) {
    const top = high - i * rise;
    s.box(-width, width, low - 0.21, top, i ? landing + (i - 1) * 0.28 : 0.015, landing + i * 0.28, C.rubble, C.pale);
  }
  block(-width, width, 0.015, end);
  for (const x of clock ? [-width + 0.04, 0, width - 0.04] : [-width + 0.04, width - 0.04]) {
    const rail = (z, y) => [x, y + 0.86, z];
    const a = rail(landing, high),
      b = rail(end - 0.035, low + rise);
    s.bar(a, b, 0.033, C.tin);
    for (const [u, v, w] of [a, b]) s.bar([u, v - 0.88, w], [u, v, w], 0.03, C.steel);
    if (!clock || x < 0) s.bar([x, high + 0.86, 0.12], a, 0.033, C.tin);
  }
  if (clock) {
    // Return towards the uphill sidewalk, meeting the terrain at the right.
    const right = 3.4,
      tip = grade(right, landing / 2) + 0.015;
    const cross = (x, y) => [
      [x, y, 0.03],
      [x, y, landing],
    ];
    const [a, b] = cross(width, high),
      [d, e] = cross(right, tip);
    s.face([a, b, e, d], [0, 1, 0], C.stone);
    s.face([b, e, [right, tip - 0.22, landing], [width, low - 0.1, landing]], [0, 0, 1], C.rubble);
    for (const z of [0.1, landing]) {
      s.bar([width, high + 0.86, z], [right, tip + 0.86, z], 0.034, C.tin);
      s.bar([right, tip - 0.04, z], [right, tip + 0.86, z], 0.03, C.steel);
    }
    block(width, right, 0.03, landing);
  }
  for (let i = 0; i < s.p.length; i += 3) [s.p[i], s.p[i + 2]] = point(s.p[i], s.p[i + 2]);
  const mesh = new Mesh(s.build(), props);
  mesh.name = 'Bank entrance · ' + f.id;
  group.add(mesh);
  const body = solids.addTile({ corners, ringSizes, props: [], streets: [] }, info.x, info.z);
  owner.addEventListener('dispose', () => {
    solids.removeTile(body);
    mesh.geometry.dispose();
  });
}
