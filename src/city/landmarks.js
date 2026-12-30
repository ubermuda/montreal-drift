// Montreal's landmarks, modelled by hand from photos and measured heights. Lettering is drawn locally. No downloaded models.
//
// tools/map/make_tiles.py leaves the generic building out of the tiles and writes, for each landmark, where it stands,
// which way it faces and its real outline (map.json, "landmarks"). A model faces +x, with +z to its right, in metres.
// Walls that can be hit follow the outline, because collisions use the same one.
// The CHUM adds a separate entrance mesh for lettering. `y` in map.json raises one, for when the ground gets hills.
import { addHospitalEntrances } from './hospital-entrances.js';
import * as THREE from 'three';
import { propMaterial } from './models.js';
import { C, TAU, Shape, chance, square, round, rect } from './shape.js';
import { TOWERS, towerMaterial, ringModel } from './towers.js';
import { stadium, tower, hazeMaterial, landmarkContrast } from './olympic.js';
import { viau } from './viau.js';

/** Battlements along z at x (or along x at z, if flip), standing on y. */
function teeth(s, x, from, to, y, out, flip = false) {
  const n = Math.max(2, Math.round((to - from) / 2.3)); const w = (to - from) / n; const [a, b] = out > 0 ? [x - 0.9, x] : [x, x + 0.9];
  for (let k = 0; k < n; k++) { const p = from + (k + 0.22) * w; const q = p + w * 0.56; if (flip) s.box(p, q, y, y + 1.5, a, b, C.trim); else s.box(a, b, y, y + 1.5, p, q, C.trim); }
}

/** Marché Bonsecours: a long stone hall, two wide end pavilions, a portico in the middle and the silver dome. */
function marche(ring) {
  const s = new Shape(); const wall = ring.map(([x, z]) => [Math.abs(z) < 11 && x > 9.3 ? 9.3 : x, z]); // the portico is open between its columns
  const rows = [[1.2, 2.2, 'flat'], [5.2, 2.6, 'flat'], [9.6, 2.8, 'flat']];
  s.light(0, 17, 0.6); s.prism(wall, 0, 15, C.stone);
  s.windows(wall, rows, { every: 3.9, lit: 0.5, skip: (x, z) => Math.abs(z) < 10.5 && x > 0 });
  s.light(); for (const [a, b] of [[-63, -10.3], [10.3, 63]]) { s.box(-11, 9.5, 14.6, 15.2, a, b, C.trim); s.gable(-11, 9.5, a, b, 15.2, 19.8, 'z', C.snow, C.stone); }
  for (const side of [-1, 1]) { // end pavilions, a pediment on each street
    const [a, b] = side < 0 ? [-81.8, -63.2] : [63.2, 81.8]; const lo = Math.min(a, b); const hi = Math.max(a, b);
    s.light(0, 22, 0.55); s.box(-12, 10.4, 15, 19, lo + 0.4, hi - 0.4, C.stone); s.light();
    s.box(-12.9, 11.4, 18.8, 19.6, lo - 0.3, hi + 0.3, C.trim); s.gable(-12.7, 11.2, lo, hi, 19.6, 24, 'x', C.snow, C.pale);
    for (const [x, n] of [[-12.75, -1], [11.25, 1]]) for (let k = 0; k < 6; k++) { s.light(0, 22, 0.65); const z = lo + 2.6 + k * ((hi - lo - 5.2) / 5); s.box(Math.min(x, x + n * 0.35), Math.max(x, x + n * 0.35), 4.6, 18.8, z - 0.55, z + 0.55, C.pale); s.light(); }
    for (const [x, n] of [[-12, -1], [10.4, 1]]) for (let k = 0; k < 5; k++) s.pane(x, 15.4, lo + 4 + k * ((hi - lo - 8) / 4), n, 0, 1.4, 2.4, C.warm, 0.9);
  }
  // The middle block that carries the dome, with its portico.
  s.light(0, 24, 0.55); s.box(-10.9, 9.3, 14.8, 20, -10.2, 10.2, C.stone); s.light(); s.box(-11.5, 9.9, 19.6, 20.5, -10.8, 10.8, C.trim);
  for (const x of [-9.4, 7.8]) for (const z of [-9, 9]) s.box(x - 1.1, x + 1.1, 20.5, 23, z - 1.1, z + 1.1, C.pale);
  s.light(0, 16, 0.7); s.box(9.2, 12.5, 0, 1.4, -9.4, 9.4, C.rubble);
  for (let k = 0; k < 6; k++) { const z = -8.3 + k * 3.32; s.lathe(11.9, z, [[0.75, 1.4], [0.6, 11.4], [0.9, 12]], 8, C.trim); }
  for (let k = 0; k < 5; k++) { const z = -6.64 + k * 3.32; s.pane(9.3, 1.4, z, 1, 0, k === 2 ? 2 : 1.4, k === 2 ? 4.6 : 3.4, C.warm, k % 2 ? 0.75 : 1, k === 2 ? 'round' : 'flat'); s.pane(9.3, 7.6, z, 1, 0, 1.4, 2.8, C.warm, k % 2 ? 1 : 0.6); }
  s.light(); s.box(9.2, 12.8, 12, 13.6, -9.8, 9.8, C.trim); s.gable(9, 12.8, -9.8, 9.8, 13.6, 17.4, 'x', C.snow, C.pale);
  s.gable(-11.7, -9, -9.6, 9.6, 15, 19, 'x', C.snow, C.pale); // the harbour side has the same shape, flat against the wall
  s.light(0, 16, 0.65); for (let k = 0; k < 5; k++) s.box(-11.4, -10.6, 4.6, 14.6, -8.8 + k * 4.4 - 0.55, -8.8 + k * 4.4 + 0.55, C.pale); s.light();
  // Drum, dome, lantern and mast. The drum's windows are lit from inside, as they are at night.
  const [x, z] = [-0.3, 0.4]; s.lathe(x, z, [[8.6, 20.5], [8.6, 21.8], [7, 21.8]], 16, [C.trim, C.snow]);
  s.light(21, 32, 0.6); s.lathe(x, z, [[6.9, 21.8], [6.9, 29.6]], 16, C.pale); s.light();
  round(x, z, 6.77, 16, 0).forEach(([px, pz], i) => s.pane(px, 22.9, pz, px - x, pz - z, 1.55, 5.4, i % 4 ? C.cool : 0xe8f6ff, 1, 'round'));
  round(x, z, 7.15, 16).forEach(([px, pz]) => s.lathe(px, pz, [[0.34, 22], [0.34, 29.6]], 5, C.white));
  s.lathe(x, z, [[7, 29.6], [8.1, 30], [8.1, 30.8], [7.4, 31.2]], 16, [C.trim, C.white, C.snow]);
  s.light(30, 39, 0.35, 0xc8dcff); s.lathe(x, z, [[7.4, 31.2], [7, 33.4], [5.9, 35.6], [4.2, 37.4], [1.9, 38.5]], 16, [C.tin, C.tin, 0xa3a9d0, C.snow]); s.light();
  s.lathe(x, z, [[1.9, 38.3], [1.3, 38.8], [1.3, 41.4], [1.8, 41.6], [1.8, 42], [0, 43.2]], 8, [C.white, C.gold, C.white, C.white, C.snow]); round(x, z, 1.25, 8, 0).forEach(([px, pz]) => s.pane(px, 39.1, pz, px - x, pz - z, 0.6, 1.9, C.warm, 1, 'round'));
  s.lathe(x, z, [[0.14, 43], [0.05, 50]], 4, C.dark);
  return s;
}

/** Notre-Dame-de-Bon-Secours: a small stone church with a green spire on the street and the sailors' tower over the harbour. */
function chapel(ring) {
  const s = new Shape(); const mid = -2.2; // the middle of the nave
  s.light(0, 14, 0.5); s.prism(ring, 0, 8.4, C.rubble); s.box(-15.8, 18.6, 8.4, 14, -11.6, 7.4, C.rubble);
  s.windows(ring, [[1.2, 1.7, 'flat'], [4.6, 2, 'flat']], { every: 3.7, w: 1.2, lit: 0.45, skip: (x, z, nx) => nx > 0 && x > 17 });
  for (let k = 0; k < 6; k++) for (const [z, n] of [[-11.6, -1], [7.4, 1]]) s.pane(-9 + k * 4.6, 9.3, z, 0, n, 1.5, 3.6, k % 2 ? C.warm : 0xff9a5a, 0.9, 'round');
  s.light(); s.gable(-11, 19.8, -12.1, 7.9, 14, 24.6, 'x', C.snow, C.stone);
  // The street front: a gable, the door, the niche with its statue, and the spire on top.
  s.light(0, 26, 0.65); s.face([[19.9, 0, -12.2], [19.9, 14, -12.2], [19.9, 25.4, mid], [19.9, 14, 7.6], [19.9, 0, 7.6]], [1, 0, 0], C.pale); s.light();
  s.pane(19.9, 1, mid, 1, 0, 6.2, 8.4, C.trim, 0, 'round'); s.pane(20.1, 1, mid, 1, 0, 3.6, 5.8, 0xa8283c, 0.35, 'round');
  s.pane(19.9, 11, mid, 1, 0, 4, 6.4, C.trim, 0, 'round'); s.pane(20.1, 11.4, mid, 1, 0, 2.8, 5.4, 0x4c78ff, 0.8, 'round'); s.statue(20.3, 11.6, mid, 3.4, C.gold, 1, 'none', 0.9);
  for (const z of [-8.6, 4.2]) { s.pane(19.9, 6.4, z, 1, 0, 1.6, 3.6, C.warm, 0.95, 'round'); s.disc(19.9, 13, z, 1, 0, 0.8, C.warm, 0.8, 8); }
  for (const z of [-11.4, 7]) { // two little corner turrets
    s.light(0, 22, 0.55); s.prism(square(17.6, z, 1.5), 0, 16.6, C.pale); s.light(); s.lathe(17.6, z, [[1.5, 16.6], [1.5, 19.4]], 6, C.white); round(17.6, z, 1.3, 6, 0).forEach(([x, q]) => s.pane(x, 17, q, x - 17.6, q - z, 0.8, 1.9, C.cool, 0.9, 'round'));
    s.lathe(17.6, z, [[1.9, 19.4], [1.1, 20.6], [0, 23.6]], 6, [C.snow, C.tin]);
  }
  s.light(18, 32, 0.45); s.prism(square(15.6, mid, 3.1), 18, 25.6, C.stone, C.snow, 0.06); s.light(); s.prism(square(15.6, mid, 3.4), 25.6, 27.4, C.tin, C.snow, 0.3);
  s.lathe(15.6, mid, [[2.1, 27.2], [2.1, 31.6]], 8, C.white); round(15.6, mid, 1.94, 8, 0).forEach(([x, z]) => s.pane(x, 27.7, z, x - 15.6, z - mid, 1, 3.2, 0x5f8dff, 1, 'round'));
  s.lathe(15.6, mid, [[2.7, 31.6], [1.7, 33], [1.2, 34.4], [0, 43.2]], 8, [C.snow, C.copper, C.copper]); s.bar([15.6, 42.8, mid], [15.6, 44.8, mid], 0.09, C.gold, 0.6); s.bar([15.6, 44, mid - 0.6], [15.6, 44, mid + 0.6], 0.09, C.gold, 0.6);
  // The harbour end: a glazed gallery over the street, two chimneys, and the stepped tower with the Star of the Sea.
  s.box(-18.9, -12, 8.4, 9, -14.2, 13.6, C.wood); s.box(-19, -16, 9, 12.2, -14.2, 13.6, C.wood);
  for (let k = 0; k < 15; k++) s.pane(-19, 9.5, -13.2 + k * 1.84, -1, 0, 1.25, 2.3, C.warm, k % 5 === 3 ? 0.45 : 1, 'round');
  s.lathe(-18.9, mid + 1.5, [[0.3, 5.4], [2.3, 8.2], [2.3, 12.4], [1.2, 13]], 8, [C.stone, C.wood, C.snow]); for (const k of [3, 4, 5]) { const a = (k / 8) * TAU + 0.0; s.pane(-18.9 + Math.cos(a) * 2.13, 9.4, mid + 1.5 + Math.sin(a) * 2.13, Math.cos(a), Math.sin(a), 1.2, 2.4, C.warm, 1, 'round'); }
  for (const z of [-13.2, 12.2]) { s.box(-17.3, -15.1, 8.4, 19.4, z - 1, z + 1, C.stone); s.box(-17.7, -14.7, 19.4, 20, z - 1.4, z + 1.4, C.trim); }
  s.light(12, 24, 0.45); s.lathe(-9.9, mid, [[7.6, 12.6], [7.6, 16.4]], 8, C.white); s.light();
  s.lathe(-9.9, mid, [[8.2, 16.4], [8.2, 17], [6.3, 18.2]], 8, [C.trim, C.copper]); s.lathe(-9.9, mid, [[5.9, 18.2], [5.9, 21], [6.4, 21.2], [6.4, 21.7], [4.3, 24.4]], 8, [C.white, C.trim, C.trim, C.copper]);
  s.clock(-15.4, 19.6, mid, -1, 0, 0.95);
  s.lathe(-9.9, mid, [[4.5, 24.4], [4.5, 25.2], [3, 25.2], [2.7, 29.6], [3.3, 29.8], [3.1, 30.4], [1.2, 31.8]], 8, [C.trim, C.snow, C.rust, C.trim, C.rust, C.snow]); round(-9.9, mid, 2.68, 8, 0).forEach(([x, z]) => s.pane(x, 26, z, x + 9.9, z - mid, 1.3, 3, C.warm, 1, 'round'));
  s.statue(-9.9, 31.6, mid, 6.2, 0x6fc4ad, -1); s.lathe(-9.9, mid, [[1.5, 31.4], [1.5, 31.9]], 6, C.gold, { glow: 0.9 });
  for (const z of [mid - 7.4, mid + 7.4]) { // the two angels
    s.light(12, 22, 0.4); s.lathe(-10.6, z, [[2.3, 12.4], [2.3, 16.6]], 8, C.stone); s.light(); round(-10.6, z, 2.1, 8, 0).forEach(([x, q]) => s.pane(x, 13, q, x + 10.6, q - z, 0.9, 2.6, C.warm, 0.8, 'round'));
    s.lathe(-10.6, z, [[2.8, 16.6], [2.4, 18.2], [1.5, 19], [1.5, 21.2], [1.7, 21.6], [0.6, 22.8]], 8, [C.copper, C.copper, C.rust, C.rust, C.snow]); s.statue(-10.6, 22.6, z, 3.4, 0x6fc4ad, -1, 'wings');
  }
  return s;
}

/** Notre-Dame Basilica: two square towers with battlements, three great arches lit blue, and a long nave behind. */
function basilica(ring) {
  const s = new Shape(); const mid = 2.65; const towers = [-13, 18.3]; const front = 54.4;
  s.light(0, 20, 0.45); const low = ring.map(([x, z]) => [Math.min(x, 43), z]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05); s.prism(low, 0, 13, C.stone);
  s.box(-25.6, 43, 13, 25, -17.5, 22.8, C.stone); s.light(); s.gable(-25.6, 44, -17.8, 23.1, 25, 37.4, 'x', C.snow, C.stone); s.gable(-50, -25.6, -10, 14, 13, 25, 'x', C.snow, C.stone);
  for (let k = 0; k < 8; k++) for (const [z, n] of [[-17.5, -1], [22.8, 1]]) { const x = -20 + k * 7.9; s.box(x - 4.6, x - 3.4, 0, 28, n > 0 ? z - 0.4 : z - 0.5, n > 0 ? z + 0.35 : z + 0.4, C.pale, C.snow); s.lathe(x - 4, z, [[0.8, 28], [0, 31.5]], 4, C.pale); s.pane(x, 14.4, z, 0, n, 3.4, 9, k % 3 ? C.blue : 0xff9a5a, k % 3 ? 0.7 : 0.9, 'gothic'); }
  // Between the towers: the porch, a row of niches, and battlements.
  const z0 = towers[0] + 4.6; const z1 = towers[1] - 4.6; s.light(0, 34, 0.7); s.box(43, 53.4, 0, 33.6, z0, z1, C.pale); s.light(); s.box(43, 54, 33.4, 34.4, z0, z1, C.trim); teeth(s, 53.7, z0, z1, 34.4, 1);
  for (let k = -1; k <= 1; k++) {
    const z = mid + k * 6.9; s.pane(53.4, 0.3, z, 1, 0, 6.3, 14.6, C.trim, 0, 'gothic'); s.pane(53.55, 0.3, z, 1, 0, 5.3, 13.4, C.blue, 0.95, 'gothic'); s.pane(53.7, 0.3, z, 1, 0, 2.6, 5.4, C.gold, 1, 'gothic'); s.pane(53.7, 7, z, 1, 0, 1.8, 4.6, 0x9fc0ff, 1, 'gothic');
    s.pane(53.4, 18.4, z, 1, 0, 5.2, 9.4, C.trim, 0, 'gothic'); s.pane(53.55, 18.8, z, 1, 0, 3.8, 7.6, C.gold, 0.85, 'gothic'); s.statue(54, 19, z, 4.8, C.white, 1, 'none');
  }
  for (const z of towers) {
    const [x, r] = [49.2, 4.6]; s.light(0, 66, 0.75); s.prism(square(x, z, r), 0, 63.4, C.pale); s.light();
    for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.light(0, 66, 0.6); s.lathe(x + dx * 3.7, z + dz * 3.7, [[1.35, 0], [1.05, 64]], 8, C.trim); s.light(); s.lathe(x + dx * 3.7, z + dz * 3.7, [[1.4, 64], [1.4, 65.2], [0, 69.4]], 8, [C.trim, C.tin]); }
    for (const y of [15.4, 32, 47.4, 62.6]) s.box(x - r - 0.35, x + r + 0.35, y, y + 0.8, z - r - 0.35, z + r + 0.35, C.trim);
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const px = x + nx * r; const pz = z + nz * r; if (nx >= 0) s.pane(px, 4.4, pz, nx, nz, 2.6, 8.4, C.blue, 0.9, 'gothic');
      for (const [y, h] of [[19, 9.6], [34.4, 7.6], [52, 8.6]]) { s.pane(px, y - 0.5, pz, nx, nz, 3.7, h + 1.3, C.trim, 0, 'gothic'); s.pane(px + nx * 0.14, y, pz + nz * 0.14, nx, nz, 2.6, h, y > 50 ? 0x8fd0ff : C.blue, 0.95, 'gothic'); }
      s.disc(px, 45, pz, nx, nz, 1.5, C.trim); s.disc(px, 45, pz, nx, nz, 1.05, 0x8fd0ff, 1, 8, 0.24);
      if (nx) teeth(s, px + nx * 0.1, z - r + 1.2, z + r - 1.2, 63.4, nx); else teeth(s, pz + nz * 0.1, x - r + 1.2, x + r - 1.2, 63.4, nz, true);
    }
  }
  s.box(front - 1, front, 0, 0.5, z0, z1, C.rubble); s.bar([53.4, 34.4, mid], [53.4, 38.4, mid], 0.2, C.gold, 0.7); s.bar([53.4, 37.2, mid - 1.1], [53.4, 37.2, mid + 1.1], 0.2, C.gold, 0.7);
  return s;
}
/** Montreal City Hall: Second Empire, with a steep copper roof, a columned front and the clock and bell tower. */
function cityhall(ring) {
  const s = new Shape(); s.light(0, 27, 0.6); s.prism(ring, 0, 9.4, C.pale);
  const main = [[17, -34.4], [17, 34.4], [-17.6, 34.4], [-17.6, -34.4]]; s.prism(main, 9.4, 24, C.pale); s.box(17, 22.6, 9.4, 21, -4.4, 4.4, C.pale);
  s.windows(main, [[10.8, 3.2, 'round'], [15.4, 3, 'round'], [19.8, 2.4, 'flat']], { every: 3.8, w: 1.6, lit: 0.5, skip: (x, z, nx) => nx > 0 && Math.abs(z) < 5 }); s.windows(ring, [[1.4, 2.4, 'flat'], [5.2, 3, 'round']], { every: 3.8, w: 1.6, lit: 0.5, skip: (x, z) => x > 20 && Math.abs(z) < 5 });
  s.light(); for (const y of [9.2, 14.4, 24]) s.box(-18, 17.4, y, y + 0.6, -34.8, 34.8, C.trim);
  s.light(24, 36, 0.35); s.prism([[17.2, -24], [17.2, 24], [-17.8, 24], [-17.8, -24]], 24.6, 33.6, C.bronze, C.snow, 0.13); s.light();
  for (let k = 0; k < 10; k++) for (const [x, n] of [[16.6, 1], [-17.2, -1]]) { const z = -20.5 + k * 4.55; if (n > 0 && Math.abs(z) < 5) continue; s.box(x - 1.2, x + 0.7, 25.4, 28.6, z - 1, z + 1, C.trim); s.pane(x + (n > 0 ? 0.7 : -1.2), 25.8, z, n, 0, 1.2, 2.3, C.warm, k % 3 ? 0.95 : 0.25, 'round'); }
  for (const x of [9.5, -10.5]) for (const z of [-29.6, 29.6]) { s.box(x - 7.7, x + 7.7, 24.6, 33.4, z - 5, z + 5, C.bronze, C.snow, 0.34); s.box(x - 1.1, x + 1.1, 24.6, 40.4, z - Math.sign(z) * 6.4 - 0.9, z - Math.sign(z) * 6.4 + 0.9, C.stone); s.box(x - 1.5, x + 1.5, 40.4, 41.2, z - Math.sign(z) * 6.4 - 1.3, z - Math.sign(z) * 6.4 + 1.3, C.trim); s.pane(x + (x > 0 ? 6.9 : -6.9), 26, z, Math.sign(x), 0, 1.6, 2.8, C.warm, 0.9, 'round'); }
  // The front door, the balcony with its columns, and the clock above.
  s.light(0, 25, 0.75); s.box(20, 23.4, 0, 10.2, -4.5, 4.5, C.white); s.pane(23.4, 0.6, 0, 1, 0, 4.6, 7.6, C.trim, 0, 'round'); s.pane(23.55, 0.6, 0, 1, 0, 3.4, 6.4, C.warm, 1, 'round'); s.pane(22.6, 11, 0, 1, 0, 2.4, 6.6, C.warm, 1, 'round'); for (const z of [-2.8, 2.8]) s.pane(22.6, 11, z, 1, 0, 1.3, 5.6, C.warm, 0.8);
  for (const z of [-4, -2.2, 2.2, 4]) s.lathe(23.2, z, [[0.45, 10.2], [0.38, 18.4], [0.6, 18.8]], 6, C.white); s.light(); s.box(17, 23.9, 18.8, 20.2, -5, 5, C.trim); s.gable(17, 23.9, -5, 5, 20.2, 22.8, 'x', C.snow, C.white);
  s.light(20, 34, 0.5); s.box(12, 18.4, 21, 32.4, -4.6, 4.6, C.white); s.light(); s.box(11.6, 18.8, 32, 32.8, -5, 5, C.trim); s.lathe(15, 0, [[4.8, 32.8], [4.2, 35], [3.2, 36.2]], 8, [C.trim, C.snow]); s.clock(18.4, 28, 0, 1, 0, 2.2);
  s.lathe(11.8, 0, [[4.2, 33], [4.2, 38.4], [4.7, 38.6], [4.7, 39.2], [3.3, 40]], 8, [C.rust, C.trim, C.trim, C.snow]); s.lathe(11.8, 0, [[2.9, 40], [2.9, 46.6], [3.8, 47], [3.8, 47.6], [2.6, 49.4], [1.2, 52], [0.9, 54], [0, 59.6]], 8, [C.rust, C.trim, C.trim, C.snow, C.bronze, C.bronze, C.bronze]);
  round(11.8, 0, 2.7, 8, 0).forEach(([x, z]) => s.pane(x, 41, z, x - 11.8, z, 1.4, 4.8, C.warm, 1, 'round'));
  return s;
}

/** The cross on Mount Royal: 31.4 m of steel, its arms 11 m across, outlined in white lights. */
function cross(_ring, _blocks, footing = 0) {
  const s = new Shape(); const arm = 5.5; const y = 25.6; const h = 1.05; const lit = (a, b, r = 0.26) => s.bar(a, b, r, C.bulb, 1);
  s.lathe(0, 0, [[4.4, footing], [4.4, 0.8]], 8, C.rubble); s.lathe(0, 0, [[4.2, 0.8], [2.9, 5.2], [2.1, 9.6], [2.9, 11], [1.4, 11.2]], 8, [C.steel, C.steel, C.dark, C.snow]);
  for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) s.bar([dx * 1.9, 9.6, dz * 1.9], [dx * h, 16, dz * h], 0.2, C.steel);
  s.box(-h * 0.7, h * 0.7, 11, 31, -h * 0.7, h * 0.7, 0x6a6790); s.box(-h * 0.7, h * 0.7, y - 1, y + 1, -arm + 0.2, arm - 0.2, 0x6a6790);
  for (let k = 0; k < 6; k++) for (const x of [-h, h]) { const a = 13 + k * 2.1; const d = k % 2 ? 1 : -1; s.bar([x, a, -h * d], [x, a + 2.1, h * d], 0.11, C.steel); }
  for (const x of [-h, h]) { // the outline of the cross, once for each side
    const p = [[-h, 14], [-h, y - h], [-arm, y - h], [-arm, y + h], [-h, y + h], [-h, 31.2], [h, 31.2], [h, y + h], [arm, y + h], [arm, y - h], [h, y - h], [h, 14]];
    for (let i = 0; i + 1 < p.length; i++) lit([x, p[i][1], p[i][0]], [x, p[i + 1][1], p[i + 1][0]]);
  }
  return s;
}

/** The Clock Tower on its quay, with the long screen wall and the short tower at its other end. Its tall tower is at 0, 0. */
function clock() {
  const s = new Shape(); const [tx, r] = [0, 3.4]; const lamp = 0xffc070; // the wall runs back to the west: +x here
  s.light(); s.prism([[-6, -7], [28, -7], [28, 7], [-6, 7]], 0, 0.12, C.pale);
  s.light(0, 40, 0.85, lamp); s.prism(square(tx, 0, r), 0, 31, C.white, C.snow, 0.05); s.light(0, 14, 0.8, lamp); s.box(3, 20.5, 0, 7, -0.8, 0.8, C.white); s.prism(square(22, 0, 1.9), 0, 17.6, C.white, C.snow, 0.05);
  s.light(); for (const [dx, dz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.lathe(22 + dx * 1.3, dz * 1.3, [[0.6, 17.6], [0.7, 19], [0, 20.2]], 6, C.white); s.lathe(tx + dx * 2.9, dz * 2.9, [[0.7, 30.6], [0.7, 33.4], [0, 35.4]], 6, C.white); } s.lathe(22, 0, [[0.8, 17.6], [0, 22.4]], 6, C.white);
  s.prism(square(tx, 0, 3.7), 30.6, 31.6, C.trim); s.light(30, 42, 0.85, lamp); s.prism(square(tx, 0, 2.6), 31.6, 34, C.white); s.lathe(tx, 0, [[2.3, 34], [2.1, 40]], 8, C.white); s.light();
  round(tx, 0, 2.02, 8, 0).forEach(([x, z]) => s.pane(x, 34.6, z, x, z, 1, 4.6, C.gold, 1, 'round')); s.lathe(tx, 0, [[2.6, 40], [2.6, 40.6], [1.7, 42.4], [0.6, 43.4], [0, 45.6]], 8, [C.trim, C.snow, C.white, C.white]);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { s.clock(tx + nx * 3.26, 27.4, nz * 3.26, nx, nz, 2.1); for (const [y, h] of [[21, 1.8], [16, 1.8], [11, 1.8]]) s.pane(tx + nx * 3.33, y, nz * 3.33, nx, nz, 0.9, h, C.pane); }
  // What shows from close by: plinths, ledges, doors, and the rail and arches along the wall.
  s.light(0, 14, 0.8, lamp); s.prism(square(tx, 0, 3.6), 0, 1.4, C.trim, C.white); s.prism(square(22, 0, 2.1), 0, 1.2, C.trim, C.white); s.box(3.4, 20.2, 0, 0.9, -1, 1, C.trim, C.white); s.box(3.2, 20.4, 6.8, 7.4, -1.05, 1.05, C.trim); s.light();
  for (const y of [8.4, 19.4, 24.4]) s.prism(square(tx, 0, 3.52 - y * 0.0055), y, y + 0.5, C.trim); s.prism(square(22, 0, 2), 12.6, 13, C.trim);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { if (nx <= 0) { s.pane(tx + nx * 3.52, 0.1, nz * 3.52, nx, nz, 2.4, 5, C.trim, 0, 'round'); s.pane(tx + nx * 3.62, 0.1, nz * 3.62, nx, nz, 1.6, 4.2, C.warm, 0.9, 'round'); } for (const y of [9, 14]) s.pane(22 + nx * 1.86, y, nz * 1.86, nx, nz, 0.7, 1.8, C.pane, 0, 'round'); }
  for (const n of [-1, 1]) for (let k = 0; k < 5; k++) { s.pane(5.4 + k * 3.2, 1.6, n * 0.8, 0, n, 2, 4.4, C.trim, 0, 'round'); s.pane(5.4 + k * 3.2, 1.6, n * 0.9, 0, n, 1.4, 3.8, k % 2 ? C.pane : C.warm, k % 2 ? 0 : 0.7, 'round'); }
  return s;
}

/** Place Ville Marie keeps its mapped towers. This adds the blue line round the roof of the cross and the housing of the beacon. */
function pvmCross(a, b) {
  return [[a, -b], [a, -a], [b, -a], [b, a], [a, a], [a, b], [-a, b], [-a, a], [-b, a], [-b, -a], [-a, -a], [-a, -b]];
}
function villemarie() {
  const s = new Shape(); const p = pvmCross(12.2, 45);
  p.forEach(([x, z], i) => { const [q, w] = p[(i + 1) % p.length]; s.bar([x, 175.4, z], [q, 175.4, w], 0.8, 0x4a63ff, 1); });
  s.lathe(0, 0, [[3, 187], [3, 189.4], [0, 190.4]], 8, [C.dark, C.snow]); return s;
}

// The detailed shaft lives in 0_0.tile. Match its measured roof and mechanical
// storeys, enclosing the tile walls by about a metre during the distant handoff.
function distantVilleMarie(horizon) {
  const s = new Shape();
  s.facade(pvmCross(14, 45), -8, 175.14, C.trim, 0, C.slate); // skirt meets sloping terrain
  s.box(-17, 17, 175.14, 187.19, -10, 9, C.slate, C.snow);
  const shaft = new THREE.Mesh(s.build(), hazeMaterial(towerMaterial(), horizon));
  shaft.name = 'villemarie-shaft';
  shaft.visible = false; // The gallery provides its own studio support.
  return shaft;
}

/** A row of columns along z at x (or along x at z, if flip), with a dark gap behind them. */
function columns(s, at, out, from, to, n, y0, y1, r, { flip = false, back = C.pane, glow = 0, hex = C.trim } = {}) {
  const [nx, nz] = flip ? [0, out] : [out, 0]; const mid = (from + to) / 2; s.pane(flip ? mid : at, y0, flip ? at : mid, nx, nz, Math.abs(to - from), y1 - y0, back, glow);
  for (let k = 0; k < n; k++) { const v = from + ((k + 0.5) * (to - from)) / n; const w = at + out * r * 0.9; s.lathe(flip ? v : w, flip ? w : v, [[r, y0], [r * 0.82, y1]], 5, hex); }
}

/** The Sun Life Building: a grey granite wedding cake with rows of columns near the top of every step. */
function sunlife(ring) {
  const s = new Shape(); const wings = rect(-25, 25, -56, 56); const main = rect(-26.5, 27, -31, 31); const top = rect(-20.5, 20.5, -30, 30);
  s.light(0, 40, 0.5); s.prism(ring, 0, 33.4, C.pale); s.light(); s.prism(ring.map(([x, z]) => [x * 1.012, z * 1.006]), 33.4, 34.6, C.trim);
  const doors = (x, z, nx) => nx > 1 && Math.abs(z) < 21.5; s.windows(ring, [[2, 4.4, 'round'], [9.6, 2.6, 'flat'], [15, 2.6, 'flat'], [20.4, 2.6, 'flat'], [27.4, 2.2, 'flat']], { every: 5.2, w: 1.9, lit: 0.4, skip: doors });
  s.light(0, 30, 0.8); columns(s, 30.1, 1, -21, 21, 12, 8.6, 24.6, 0.95, { back: C.warm, glow: 0.45 }); for (let k = -2; k <= 2; k++) { s.pane(30.1, 0.3, k * 7.6, 1, 0, 3.8, 6.6, C.trim, 0, 'round'); s.pane(30.25, 0.3, k * 7.6, 1, 0, 2.8, 5.6, C.warm, 1, 'round'); }
  s.light(); s.box(29, 31.8, 24.6, 26.2, -21.6, 21.6, C.trim);
  s.light(34, 62, 0.45); s.prism(wings, 34.6, 59, C.pale); s.light(); s.prism(rect(-25.7, 25.7, -56.7, 56.7), 59, 60.4, C.trim);
  s.windows(wings, [[36.6, 2.2, 'flat'], [41, 2.2, 'flat']], { every: 4.6, w: 1.6, lit: 0.35, skip: (x, z) => Math.abs(z) < 32 });
  for (const n of [-1, 1]) { for (const [x, o] of [[25, 1], [-25, -1]]) columns(s, x, o, n * 34, n * 54, 6, 46, 57.4, 0.7, { back: C.warm, glow: 0.3 }); columns(s, n * 56, n, -21, 21, 11, 46, 57.4, 0.7, { flip: true, back: C.warm, glow: 0.3 }); }
  s.light(34, 96, 0.5); s.prism(rect(-20.5, 20.5, -37, 37), 60.4, 92, C.pale); s.prism(main, 34.6, 92, C.pale); s.light();
  for (const r of [rect(-21, 21, -37.6, 37.6), rect(-27.2, 27.7, -31.7, 31.7)]) s.prism(r, 92, 93.6, C.trim);
  s.windows(main, [38, 43.4, 48.8, 54.2, 59.6, 65, 70.4].map((y) => [y, 2.6, 'flat']), { every: 4.3, w: 1.6, lit: 0.38, skip: (x, z, nx) => Math.abs(z) > 30 && !nx });
  for (const n of [-1, 1]) { s.windows(rect(-20.5, 20.5, n * 36, n * 37), [62.4, 67.8, 73.2].map((y) => [y, 2.6, 'flat']), { every: 4.3, w: 1.6, lit: 0.38, skip: (x, z) => Math.abs(z) < 36.5 }); columns(s, n * 37, n, -18, 18, 9, 78, 90.6, 0.75, { flip: true, back: C.warm, glow: 0.4 }); }
  for (const [x, o] of [[27, 1], [-26.5, -1]]) columns(s, x, o, -25, 25, 13, 77, 90.6, 0.8, { back: C.warm, glow: 0.4 });
  s.light(93, 112, 0.55); s.prism(top, 93.6, 106, C.pale); s.light(); s.prism(rect(-21.2, 21.2, -30.7, 30.7), 106, 107.2, C.trim); s.windows(top, [[96, 2.4, 'flat'], [101, 2.4, 'flat']], { every: 4.3, w: 1.6, lit: 0.45 });
  s.light(106, 126, 0.65); s.prism(rect(-16, 16, -25.5, 25.5), 107.2, 113, C.pale); s.prism(rect(-10.5, 10.5, -19.5, 19.5), 113, 121.6, C.pale); s.light(); s.prism(rect(-11.2, 11.2, -20.2, 20.2), 121.6, 122.6, C.trim); s.windows(rect(-10.5, 10.5, -19.5, 19.5), [[115.4, 3, 'flat']], { every: 4, w: 1.7, lit: 0.8 });
  for (const z of [-13, 0, 13]) { const h = z ? 129.6 : 131.6; s.bar([6, 122.6, z], [6, h, z], 0.14, C.white); for (const o of [-1, 1]) s.face([[6, h - 0.4, z], [6, h - 0.4, z + 4], [6, h - 2.8, z + 4], [6, h - 2.8, z]], [o, 0, 0], z ? 0x4a78d8 : 0xd04860, 0.35); }
  return s;
}

/** The Bell Centre: a brick block on a glass street front, with a dark glass box over the ice. */
function bell(ring, _blocks, footing = 0) {
  const s = new Shape(); const band = (grow) => ring.map(([x, z]) => [x * grow, z * grow]); const brick = 0x8c4c52; const dark = 0x2f3158;
  s.light(0, 14, 0.35); s.prism(ring, footing, 9, C.stone, null); s.light(9, 34, 0.35, 0xffa070); s.prism(ring, 9, 29, brick, null); s.light(); s.prism(band(1.004), 9, 10, C.trim, C.trim); s.prism(band(1.004), 29, 30.4, C.trim, C.trim);
  s.prism(ring, 30.4, 45, dark, C.snow); s.prism(band(1.003), 45, 45.9, 0x5c8cff, C.snow); // a blue line round the roof
  // Saint-Antoine has a lower row of glazed doors and panes below the
  // brickwork. Stay on the two street-facing edges, clear of the side lane.
  if (footing < 0) s.windows(ring, [[-2.8, 1.75, 'flat'], [-.92, .56, 'flat']], {
    every: 2.8, w: 2.55, lit: .8, hex: 0x283958, skip: (x, z, nx) => nx > -40,
  });
  const front = (x, z, nx) => nx > 1 && x > 70; s.windows(ring, [[0.8, 6.2, 'flat']], { every: 5.6, w: 4.4, lit: 0.72 }); s.windows(ring, [[13, 1.8, 'flat'], [18, 1.8, 'flat'], [23, 1.8, 'flat']], { every: 5.4, w: 3.2, lit: 0.45, skip: front });
  s.windows(ring, [[31.6, 5.6, 'flat'], [38.2, 5.6, 'flat']], { every: 5.2, w: 4.7, lit: 0.16, hex: 0x6f86d8 });
  // The front on the avenue: a tall glass hall, the big screen and banners in the team's red, white and blue.
  const x = 72.4; s.box(x - 2, x + 0.5, 9.4, 30, -17, 17, C.stone, C.snow); s.pane(x + 0.5, 12, 0, 1, 0, 31, 15.6, C.pane); s.pane(x + 0.6, 13, 0, 1, 0, 29, 13.6, 0x3a62e8, 0.9); s.pane(x + 0.75, 13, 0, 1, 0, 29, 3.2, 0xe03a52, 0.9); s.pane(x + 0.75, 16.2, 0, 1, 0, 29, 1.1, C.bulb, 1);
  s.disc(x + 0.6, 21.9, 0, 1, 0, 3.6, C.bulb, 1, 16, 0.3); s.disc(x + 0.6, 21.9, 0, 1, 0, 2.5, 0xe03a52, 0.95, 16, 0.42);
  for (const n of [-1, 1]) for (let k = 0; k < 3; k++) { const z = n * (22 + k * 7.4) - (n > 0 ? 0 : 0); s.pane(x - 0.4 + (n > 0 ? 0 : -0.1), 12, z, 1, 0, 4.2, 15, [0xd83850, C.bulb, 0x3f62e0][k], [0.6, 0.55, 0.7][k]); }
  s.box(70, x + 1.6, 8, 9.2, -30, 30, C.dark); s.pane(x + 1.6, 8.2, 0, 1, 0, 59, 0.8, C.warm, 1);
  // Roof: a low vault along the rink, the round corner room and the machine house.
  s.gable(-52, 52, -38, 38, 45.9, 50, 'x', C.snow, dark, 16); s.box(60, 68, 45.9, 50.4, -13, -4, C.steel);
  return s;
}

/** Mary Queen of the World: a smaller St Peter's, with a wide columned front, thirteen green saints and a copper dome. */
function cathedral(ring) {
  const s = new Shape(); const [dx, green, light] = [-9.2, 0x4f9c8c, 0x74bfae]; const low = ring.map(([x, z]) => [Math.min(x, 56.2), z]).filter((p, i, a) => !i || Math.hypot(p[0] - a[i - 1][0], p[1] - a[i - 1][1]) > 0.05);
  s.light(0, 22, 0.5); s.prism(low, 0, 11, C.stone); s.box(-24, 47.4, 11, 21, -19, 19, C.stone); s.light(); s.box(-24.4, 47.4, 21, 21.8, -19.4, 19.4, C.trim);
  s.windows(low, [[2.4, 4.6, 'round']], { every: 6, w: 2, lit: 0.55, skip: (x) => x > 46 }); for (const n of [-1, 1]) for (let k = 0; k < 5; k++) s.pane(20 + k * 6, 13, n * 19, 0, n, 2, 5, C.warm, k % 2 ? 0.9 : 0.6, 'round');
  s.light(20, 40, 0.3); s.box(-24, 48, 21, 29, -7.6, 7.6, C.pale); s.light(); s.gable(-24, 48, -8.2, 8.2, 29, 36, 'x', green, C.pale); for (const n of [-1, 1]) for (let k = 0; k < 6; k++) s.pane(16 + k * 5.6, 23, n * 7.6, 0, n, 2, 4, C.warm, 0.8, 'round');
  s.light(0, 34, 0.45); s.box(-18, -0.6, 11, 28, -30, 30, C.stone); s.light(); for (const n of [-1, 1]) { s.lathe(dx, n * 30, [[8.7, 11], [8.7, 28], [0, 33]], 8, [C.stone, green], { turn: 0, wide: 0.52 }); } s.gable(-18.6, 0, -31, 31, 28, 35, 'z', green, C.stone);
  s.light(0, 30, 0.4); s.box(-33, -18, 11, 27, -24, 24, C.stone); s.light(); s.lathe(-33, 0, [[9.8, 11], [9.8, 28], [0, 35]], 10, [C.stone, green]);
  // The front on the boulevard: giant columns, a pediment, and the patron saints of thirteen parishes along the edge.
  const X = 57.2; s.light(0, 32, 0.75); s.box(47, X - 0.5, 0, 29, -27.4, 26.8, C.pale); s.light(); s.box(46.6, X + 0.9, 20.4, 22.4, -27.9, 27.4, C.trim); s.box(46.6, X + 0.6, 28.6, 30, -27.9, 27.4, C.trim);
  s.light(0, 26, 0.85); s.box(X - 1, X + 1.6, 0, 1.6, -13.4, 13.4, C.rubble); for (const z of [-25.8, -20.6, -11.8, -8.8, -4.6, 4.6, 8.8, 11.8, 20.2, 25.2]) s.lathe(X - 0.1, z, [[1.15, 1.2], [0.95, 19], [1.5, 20.4]], 7, C.white); s.light();
  s.gable(X - 2, X + 1.5, -13, 13, 22.4, 27.4, 'x', green, C.pale); for (const z of [-6.7, 0, 6.7]) { s.pane(X - 0.5, 1.6, z, 1, 0, z ? 2.6 : 3.8, z ? 6.4 : 8.4, C.warm, 1, z ? 'flat' : 'round'); s.pane(X - 0.5, 12.6, z, 1, 0, 2.2, 5, C.warm, 0.8, 'round'); }
  for (const z of [-23.2, -16.2, 16, 22.7]) { s.pane(X - 0.5, 2, z, 1, 0, 2.6, 5.6, Math.abs(z) < 20 ? C.warm : C.pane, Math.abs(z) < 20 ? 0.9 : 0, 'round'); s.pane(X - 0.5, 12, z, 1, 0, 2, 5, C.pane, 0, 'round'); } for (let k = 0; k < 7; k++) s.pane(X - 0.5, 24, -24 + k * 7.9, 1, 0, 1.8, 2.6, C.warm, 0.5);
  s.light(28, 37, 0.5); for (let k = 0; k < 13; k++) { const z = -24.6 + k * 4.08; s.box(X - 1, X + 0.2, 30, 30.9, z - 0.6, z + 0.6, C.trim); s.statue(X - 0.4, 30.9, z, 4.2, light, 1, 'none', 0.12); } s.light();
  // Two small domes, then the great one: drum with paired columns, ribbed copper, lantern, ball and cross.
  for (const n of [-1, 1]) { const [x, z] = [8.6, n * 17.6]; s.light(20, 40, 0.5); s.lathe(x, z, [[6, 20], [6, 27], [4.9, 27], [4.9, 34.4], [5.6, 34.8], [5.6, 35.6]], 8, [C.stone, C.snow, C.pale, C.trim, C.trim]); s.light(); round(x, z, 4.55, 8, 0).forEach(([a, b]) => s.pane(a, 28.2, b, a - x, b - z, 1.6, 5, C.warm, 0.95, 'round')); s.lathe(x, z, [[5.2, 35.6], [4.4, 39], [2.6, 41.6], [0.9, 42.6], [0.9, 45], [0, 47]], 8, [green, green, light, C.white, light]); }
  s.light(28, 52, 0.55); s.lathe(dx, 0, [[14.4, 26], [14.4, 34.4], [12.2, 34.4], [12.2, 46], [14, 46.6], [14, 48], [12.6, 48.6]], 16, [C.pale, C.snow, C.pale, C.trim, C.trim, C.snow]); s.light();
  round(dx, 0, 11.97, 16, 0).forEach(([x, z]) => { s.pane(x, 36, z, x - dx, z, 2.5, 8, C.warm, 1, 'round'); }); round(dx, 0, 13, 16).forEach(([x, z]) => s.lathe(x, z, [[0.75, 34.4], [0.65, 46]], 5, C.white));
  s.light(46, 62, 0.35, 0xc8ffe8); s.lathe(dx, 0, [[12.6, 48.6], [12.1, 53], [10.4, 57.6], [7.6, 61.4], [3.4, 64.2]], 16, [green, green, green, light]); for (let k = 0; k < 16; k += 2) { const a = ((k + 0.5) / 16) * TAU; const p = (r, y) => [dx + Math.cos(a) * r, y, Math.sin(a) * r]; for (const [q, w] of [[p(12.6, 48.8), p(12.1, 53.2)], [p(12.1, 53.2), p(10.4, 57.8)], [p(10.4, 57.8), p(7.6, 61.6)], [p(7.6, 61.6), p(3.4, 64.4)]]) s.bar(q, w, 0.32, light); }
  s.light(); s.lathe(dx, 0, [[3.4, 64.2], [2.4, 64.8], [2.4, 69.4], [3.1, 69.8], [0.8, 72.6]], 8, [C.trim, C.gold, C.trim, light]); round(dx, 0, 2.25, 8, 0).forEach(([x, z]) => s.pane(x, 65.2, z, x - dx, z, 1, 3.8, C.warm, 1, 'round'));
  s.lathe(dx, 0, [[0.4, 72.4], [0.9, 73.4], [0, 74.4]], 6, C.gold, { glow: 0.6 }); s.bar([dx, 74, 0], [dx, 78.4, 0], 0.18, C.gold, 0.7); s.bar([dx, 76.8, -1.3], [dx, 76.8, 1.3], 0.18, C.gold, 0.7);
  return s;
}

/** Windsor Station: rough grey stone and round arches like a castle, its big tower on Peel Street and the old train hall behind. */
function windsor(ring) {
  const s = new Shape(); const stone = 0x6c6080; const eaves = 30; const roof = 0x547f86; const hall = rect(-1, 28, -52.5, 53);
  s.light(0, 26, 0.5); s.prism(ring, 0, 15, stone); s.light();
  const parts = [[[28, 49.9], [-71, 73.8]], [[-46.9, 28], [-73.6, -52.6]], [[0, 28], [53, 73.4]]]; // the range on Peel Street and the wing at each end
  s.light(0, 34, 0.45); for (const [x, z] of parts) s.prism(rect(...x, ...z), 15, eaves, stone, null); s.light();
  s.windows(ring, [[1, 5.4, 'round'], [8.4, 4.6, 'round']], { every: 5.3, w: 2.9, lit: 0.6, skip: (x, z, nx) => nx > 1 && z > 34 && z < 55 });
  s.windows(rect(28, 49.9, -71, 73.8), [[16, 5.4, 'round'], [24.4, 2.6, 'round']], { every: 5.3, w: 2.7, lit: 0.45, skip: (x, z, nx) => (nx < -1) || (z > 34 && z < 55 && nx > 1) }); s.windows(rect(-46.9, 28, -73.6, -52.6), [[16, 5.4, 'round'], [24.4, 2.6, 'round']], { every: 5.3, w: 2.7, lit: 0.45, skip: (x, z, nx) => nx > 1 }); s.windows(rect(0, 28, 53, 73.4), [[16, 5.4, 'round'], [24.4, 2.6, 'round']], { every: 5.3, w: 2.7, lit: 0.45, skip: (x, z, nx) => nx > 1 });
  for (const [x, z] of parts) s.prism(rect(x[0] - 0.3, x[1] + 0.4, z[0] - 0.4, z[1] + 0.4), eaves, eaves + 1, C.stone, C.snow);
  s.gable(28, 50, -71, 73.8, 31, 41, 'z', C.snow, stone, 9); s.gable(-46.9, 36, -73.6, -52.6, 31, 39.6, 'x', C.snow, stone, 8); s.gable(0, 36, 53, 73.4, 31, 39.6, 'x', C.snow, stone, 8);
  // Stone gables along the edge of the roof, each with a pair of lit windows.
  const gable = (x, z, nx, nz) => { const w = 3.4; const f = (u, y, o = 0) => [x + nx * o - nz * u, y, z + nz * o + nx * u]; s.light(24, 44, 0.3); s.face([f(-w, 30, 0.45), f(w, 30, 0.45), f(w, 34.4, 0.45), f(0, 39.4, 0.45), f(-w, 34.4, 0.45)], [nx, 0, nz], C.stone); s.light(); for (const q of [-1, 1]) { s.face([f(q * w, 34.4, 0.45), f(0, 39.4, 0.45), f(0, 39.4, -8), f(q * w, 34.4, -5)], [-nz * q, 1, nx * q], roof); s.face([f(q * w, 30, 0.45), f(q * w, 34.4, 0.45), f(q * w, 34.4, -5), f(q * w, 30, -1)], [-nz * q, 0, nx * q], stone); s.pane(...f(q * 1.3, 31.6, 0.45), nx, nz, 1.3, 3, C.warm, 0.9, 'round'); } };
  for (const z of [-60, -45, -30, -2, 12, 26, 64]) gable(49.9, z, 1, 0); for (const x of [38, 14, -6, -26]) gable(x, -73.6, 0, -1); for (const x of [36, 14]) gable(x, 73.8, 0, 1); for (const z of [-63]) gable(-46.9, z, -1, 0);
  for (const [x, z] of [[47.4, -68.2], [47, 71.4], [-45, -72.4]]) { s.light(0, 40, 0.5); s.lathe(x, z, [[2.9, 0], [2.9, 36]], 8, C.stone); s.light(); s.lathe(x, z, [[3.4, 36], [3.4, 37], [0, 44]], 8, [C.trim, roof]); round(x, z, 2.7, 8, 0).forEach(([a, b]) => s.pane(a, 32, b, a - x, b - z, 1.1, 3, C.warm, 0.9, 'round')); }
  // The first tower, slim with battlements, and the great one of 1914.
  { const [x, z, r] = [45.6, -16, 4.6]; s.light(0, 54, 0.6); s.prism(square(x, z, r), 0, 46, C.stone); s.light(); s.prism(square(x, z, r + 0.4), 45.4, 46.6, C.trim); for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { for (const y of [33, 39.4]) for (const u of [-1.7, 1.7]) s.pane(x + nx * r - nz * u, y, z + nz * r + nx * u, nx, nz, 1.7, 4.8, C.warm, 0.95, 'round'); if (nx) teeth(s, x + nx * (r + 0.3), z - r, z + r, 46.6, nx); else teeth(s, z + nz * (r + 0.3), x - r, x + r, 46.6, nz, true); } s.pane(x + r, 0.4, z, 1, 0, 4.6, 7, C.gold, 1, 'round'); s.pane(x + r, 10, z, 1, 0, 3.4, 5, C.warm, 0.9, 'round'); }
  const [x, z, r] = [39.6, 45, 9.9]; s.light(0, 64, 0.65); s.prism(square(x, z, r + 0.2), 0, 57, C.stone); s.light(); s.prism(square(x, z, r + 0.7), 47, 48, C.trim); s.prism(square(x, z, r + 0.7), 57, 58.4, C.trim);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
    const p = (u) => [x + nx * (r + 0.2) - nz * u, z + nz * (r + 0.2) + nx * u]; const from = nx > 0 ? 0 : 41;
    if (nx > 0) { s.pane(p(0)[0], 0.4, p(0)[1], 1, 0, 5.4, 8, C.trim, 0, 'round'); s.pane(p(0)[0] + 0.15, 0.4, p(0)[1], 1, 0, 4, 6.8, C.gold, 1, 'round'); }
    for (const y of [11, 23, 35]) if (y >= from - 9) { const [a, b] = p(0); s.pane(a, y, b, nx, nz, 4.4, 10.4, C.trim, 0, 'round'); s.pane(a + nx * 0.15, y, b + nz * 0.15, nx, nz, 3.4, 9.6, C.warm, 0.85, 'round'); }
    for (const u of [-6.6, 6.6]) for (const y of [4, 10, 16, 22, 28, 34, 40]) if (y >= from - 2) { const [a, b] = p(u); const on = chance(a, y, b) < 0.5; s.pane(a, y, b, nx, nz, 1.6, 2.8, on ? C.warm : C.pane, on ? 0.95 : 0); }
    for (let k = -2; k <= 2; k++) { const [a, b] = p(k * 3.1); s.pane(a, 50, b, nx, nz, 1.9, 5, C.warm, 1, 'round'); }
  }
  s.prism(square(x, z, r), 58.4, 66, roof, C.snow, 0.45); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { s.lathe(x + a * 9.4, z + b * 9.4, [[1.6, 44], [1.9, 47], [1.9, 60.4], [0, 65]], 8, [C.stone, C.pale, roof]); } s.bar([x, 66, z], [x, 73, z], 0.14, C.white); for (const o of [-1, 1]) s.face([[x, 72.8, z], [x, 72.8, z + 4], [x, 70.2, z + 4], [x, 70.2, z]], [o, 0, 0], 0xd04860, 0.4);
  s.gable(1, 26, -50, 51, 15, 21.6, 'z', C.snow, stone, 6); for (let k = 0; k < 14; k++) for (const n of [-1, 1]) { const u = -41 + k * 6.4; s.face([[13.5 + n * 10.2, 17.1, u], [13.5 + n * 10.2, 17.1, u + 4.4], [13.5 + n * 2.8, 20.95, u + 4.4], [13.5 + n * 2.8, 20.95, u]].map(([a, b, c]) => [a, b + 0.15, c]), [n, 1, 0], C.warm, 0.75); } // the skylights of the great hall
  return s;
}

/** Place des Arts, the big hall (Salle Wilfrid-Pelletier): a curved front of tall white fins, lit gold inside, and the stage house over it. */
function pelletier(ring) {
  const s = new Shape(); const inner = ring.map(([x, z]) => [x * 0.965, z * 0.965]); const back = ring.filter(([x]) => x <= 0.5);
  s.prism(inner, 0, 17.4, 0x5a4250, null); s.light(0, 16, 0.5); s.prism(back, 0, 17.4, C.pale, null); s.prism(ring, 0, 1.4, C.trim, C.pale); s.light(); s.prism(ring.map(([x, z]) => [x * 1.02, z * 1.02]), 17.2, 20, C.white);
  const turn = Math.sign(ring.reduce((t, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return t + x * q - p * z; }, 0));
  const front = ring.map((p, i) => [p, ring[(i + 1) % ring.length]]).filter(([a, b]) => a[0] > 0 && b[0] > 0); let gap = 0; const step = 3.6;
  for (const [a, b] of front) { // glass between fins, measured along the curve so that they stand evenly
    const long = Math.hypot(b[0] - a[0], b[1] - a[1]); const [nx, nz] = [((b[1] - a[1]) / long) * turn, ((a[0] - b[0]) / long) * turn]; const m = [((a[0] + b[0]) / 2) * 0.965, ((a[1] + b[1]) / 2) * 0.965];
    s.pane(m[0], 1.4, m[1], nx, nz, long * 0.95, 5.2, C.warm, 1); s.pane(m[0], 7, m[1], nx, nz, long * 0.95, 9.6, 0xffb060, 0.8);
    for (; gap < long; gap += step) { const t = gap / long; const [x, z] = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]; s.light(0, 20, 0.6); s.prism([[x - nz * 0.45, z + nx * 0.45], [x + nz * 0.45, z - nx * 0.45], [x - nx * 1.5 + nz * 0.45, z - nz * 1.5 - nx * 0.45], [x - nx * 1.5 - nz * 0.45, z - nz * 1.5 + nx * 0.45]], 1.4, 17.4, C.bulb, null); s.light(); }
    gap -= long;
  }
  s.windows(back, [[3, 9, 'flat']], { every: 7, w: 1.2, lit: 0.6, skip: (x) => x > -1 });
  const hall = [[27, -24], [31.6, -14], [33.6, -3], [31.6, 8], [27.6, 18], [-9, 16.4], [-30.5, 15.2], [-30.5, -18.2], [-9, -20]]; s.light(18, 36, 0.4); s.prism(hall, 20, 33, C.white, C.snow); s.light(); s.prism(hall.map(([x, z]) => [x * 1.01, z * 1.01]), 31.6, 33.4, C.copper); s.prism([[-9, -20], [-30.5, -18.2], [-30.5, 15.2], [-9, 16.4]], 33, 37, C.pale);
  s.box(32, 34.2, 22.6, 30, -7, 1, C.white, C.snow); s.pane(34.2, 23.1, -3, 1, 0, 7, 6.4, 0x5a3cc8, 0.9); s.pane(34.35, 24.4, -3, 1, 0, 4.4, 3.8, 0xff7ab0, 1); // a poster on the drum
  return s;
}

/** Place des Arts, the theatre block (Théâtre Maisonneuve): a dark glass band between white slabs, with a stair of white boxes on top. */
function theatre(ring) {
  const s = new Shape(); const body = rect(-34, 30.6, -26.4, 30); s.light(0, 8, 0.45); s.prism(ring, 0, 4.4, C.pale); s.light(); s.windows(ring, [[0.6, 2.8, 'flat']], { every: 5.4, w: 4, lit: 0.6 });
  s.prism(rect(-33, 29.6, -25.4, 29), 4.4, 14.6, C.pane, null); s.windows(rect(-33, 29.6, -25.4, 29), [[4.8, 9.4, 'flat']], { every: 2.7, w: 2.2, lit: 0.42, hex: 0xffb866 });
  s.prism(body, 4.4, 5.4, C.white, C.pale); s.light(12, 24, 0.35); s.prism(body, 14.4, 19.6, C.white); s.light();
  const steps = [[18.6, 12, 23.6], [12, 5, 26.4], [5, -1.6, 29.6], [-1.6, -8, 33.6], [-8, -24.4, 38]]; // each step a little higher towards the stage house
  for (const [f1, f0, y] of steps) for (let k = 0; k < 6; k++) { const z = -15 + k * 5.7; const up = y - 1.4 + chance(f1, k, y) * 1.4; const out = chance(k, f1, y) * 1.2; s.light(18, 42, 0.32, 0xc8d4ff); s.box(f0, f1 + out, 19.6, up, z, z + 5.7, k % 2 ? C.white : C.pale); s.light(); }
  return s;
}

/** Marché Maisonneuve: a Beaux-Arts market hall with a clock in its pediment, plum-red corner roofs and a plum dome under a copper lantern. */
function maisonneuve() {
  const s = new Shape(); const plum = 0x6e3550; const red = 0x9c3f58; const [f, b, w] = [9.6, -9.6, 23.6]; const body = rect(b, f, -w, w); const copper = 0x4f9c8c;
  s.light(0, 15, 0.55); s.prism(body, 0, 11.4, C.stone); s.box(b - 3.8, b + 0.2, 0, 9.4, -7.7, 7.7, C.stone); s.box(f - 0.2, f + 2, 0, 12.4, -6.2, 6.2, C.pale); s.light();
  s.windows(body, [[1.2, 2.8, 'flat'], [5.9, 4, 'round']], { every: 3.6, w: 1.8, lit: 0.6, skip: (x, z, nx) => Math.abs(z) < (nx > 0 ? 7 : 8) && nx !== 0 }); s.prism(rect(b - 0.5, f + 0.5, -w - 0.5, w + 0.5), 11.4, 12.3, C.trim); s.prism(rect(b - 0.2, f + 0.25, -w - 0.2, w + 0.2), 4.9, 5.4, C.trim);
  s.gable(b, f, -w + 6, w - 6, 12.3, 18, 'z', copper, C.stone);
  for (const n of [-1, 1]) { // corner pavilions with steep roofs
    const [z0, z1] = n < 0 ? [-w, -w + 8.4] : [w - 8.4, w]; const m = (z0 + z1) / 2; s.light(0, 18, 0.55); s.box(b, f + 1, 0, 12.6, z0 - 0.3, z1 + 0.3, C.pale); s.light(); s.box(b - 0.6, f + 1.6, 12.4, 13.4, z0 - 0.8, z1 + 0.8, C.trim);
    for (const [x, o] of [[f - 3.2, 1], [b + 4.2, -1]]) { s.box(x - 4.4, x + 4.6, 13.4, 20.4, z0 + 0.1, z1 - 0.1, red, copper, 0.42); s.box(x - 1.5, x + 1.5, 20.4, 21.4, m - 1.5, m + 1.5, copper); s.box(Math.min(x, x + o * 4.5), Math.max(x, x + o * 4.5), 13.4, 16.6, m - 1.3, m + 1.3, C.white); s.pane(x + o * 4.5, 13.7, m, o, 0, 1.4, 2.6, C.warm, 1, 'round'); }
    s.pane(f + 1, 1.2, m, 1, 0, 2.6, 3.2, C.warm, 0.9); for (const q of [-2.1, 2.1]) s.pane(f + 1, 6, m + q, 1, 0, 1.7, 4.4, C.warm, 0.8, 'round'); for (let k = 0; k < 4; k++) s.pane(b + 2.8 + k * 4.6, 5.9, n * (w + 0.3), 0, n, 1.8, 4, k % 2 ? C.warm : C.pane, k % 2 ? 0.9 : 0, 'round');
  }
  for (const [x, o] of [[f - 1.8, 1], [b + 1.8, -1]]) for (const z of [-11.6, -8, 8, 11.6]) { s.box(x - 1.3, x + 1.3, 12.4, 15.4, z - 0.9, z + 0.9, C.white, C.snow); s.pane(x + o * 1.3, 12.9, z, o, 0, 1.1, 2, C.warm, 0.9, 'round'); }
  // The middle: steps, the door between columns, tall windows, and the pediment with its clock.
  s.light(0, 16, 0.75); s.box(f + 1.8, f + 3.4, 0, 0.6, -4, 4, C.rubble); for (const z of [-2.5, 2.5]) s.lathe(f + 2.7, z, [[0.5, 0.6], [0.42, 4.9]], 6, C.trim); s.light(); s.box(f + 1.8, f + 3.3, 4.9, 5.8, -3.4, 3.4, C.trim); s.pane(f + 2, 0.4, 0, 1, 0, 2.8, 4.2, C.gold, 1, 'round');
  for (const z of [-4, 0, 4]) s.pane(f + 2, 6.4, z, 1, 0, 2.4, 5, C.warm, 1, 'round'); s.box(f - 1, f + 2.5, 12.2, 13.2, -6.8, 6.8, C.trim); s.gable(1, f + 2.4, -6.8, 6.8, 13.2, 17.4, 'x', copper, C.pale); s.clock(f + 2.4, 14.7, 0, 1, 0, 1.05);
  // Drum, dome and lantern.
  s.box(-5.4, 5.4, 12, 18.6, -5.4, 5.4, C.stone, C.snow); s.light(17, 28, 0.6); s.lathe(0, 0, [[5, 18.4], [5, 19.6], [4.2, 19.6], [4.2, 24.2], [5, 24.6], [5, 25.4]], 12, [C.trim, C.snow, C.pale, C.trim, C.trim]); s.light(); round(0, 0, 4.06, 12, 0).forEach(([x, z]) => s.pane(x, 20.2, z, x, z, 1.35, 3.6, C.warm, 1, 'round')); round(0, 0, 4.5, 12).forEach(([x, z]) => s.lathe(x, z, [[0.28, 19.6], [0.28, 24.2]], 4, C.white));
  s.light(24, 33, 0.25); s.lathe(0, 0, [[4.6, 25.4], [4.4, 27.4], [3.5, 29.4], [1.9, 30.8]], 12, plum); s.light(); s.lathe(0, 0, [[1.9, 30.6], [1.9, 31.4], [1.2, 31.4], [1.2, 34], [1.7, 34.2], [0.9, 35.6], [0, 37.2]], 8, [copper, copper, C.white, copper, copper, copper]); round(0, 0, 1.12, 8, 0).forEach(([x, z]) => s.pane(x, 31.7, z, x, z, 0.6, 2, C.gold, 1, 'round'));
  return s;
}

/** Habitat 67: concrete boxes piled into three hills over the river. The pile grows from the outline, so it fits whatever is hit. */
function habitat(ring) {
  const s = new Shape(); const inside = (x, z) => { let on = false; ring.forEach(([ax, az], i) => { const [bx, bz] = ring[(i + 1) % ring.length]; if (az > z !== bz > z && x < ((bx - ax) * (z - az)) / (bz - az) + ax) on = !on; }); return on; };
  const [dx, dz, up] = [8.4, 10.4, 3.7]; const [x0, x1, z0, z1] = [0, 1].flatMap((k) => [Math.min, Math.max].map((f) => f(...ring.map((p) => p[k])))); const cells = new Map(); const nx = Math.round((x1 - x0) / dx); const nz = Math.round((z1 - z0) / dz);
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / nx; const z = z0 + ((j + 0.5) * (z1 - z0)) / nz; if (![[0, 0], [-0.42, -0.42], [0.42, -0.42], [0.42, 0.42], [-0.42, 0.42]].every(([a, b]) => inside(x + a * dx, z + b * dz))) continue;
    const t = (z - z0) / (z1 - z0); const hill = Math.abs(Math.sin(t * Math.PI * 3)); const n = Math.max(1, Math.min(9, Math.round(1.4 + hill * 7.4 + (chance(i, j, 3) - 0.5) * 3))); cells.set(`${i},${j}`, { x, z, n });
  }
  const tall = (i, j) => cells.get(`${i},${j}`)?.n ?? 0; const walls = [0xa398b6, 0xb3a8c6, 0x958aac]; const wx = (x1 - x0) / nx / 2; const wz = (z1 - z0) / nz / 2;
  for (const [key, { x, z, n }] of cells) {
    const [i, j] = key.split(',').map(Number);
    for (let k = 0; k < n; k++) { // boxes jut out one way, then the other, and gaps let the sky through
      const pick = chance(i * 3, k * 5, j * 7); if (k > 1 && k < n - 1 && pick > 0.86) continue; const push = k ? ((k + j) % 2 ? 1.7 : -1.7) + (pick - 0.5) * 1.6 : 0; const slide = k ? ((k + i) % 2 ? 1.2 : -1.2) : 0;
      const [a, b, c, d] = [x - wx + push, x + wx + push, z - wz + slide, z + wz + slide - 0.6]; const y = k * up; const top = y + up - 0.25; const hex = walls[Math.floor(pick * 2.99)]; s.light(0, 15, 0.45);
      for (const [di, dj, p, q, ox, oz] of [[1, 0, [b, c], [b, d], 1, 0], [-1, 0, [a, c], [a, d], -1, 0], [0, 1, [a, d], [b, d], 0, 1], [0, -1, [a, c], [b, c], 0, -1]]) {
        const open = k >= tall(i + di, j + dj); if (!open && !(ox && ox * push > 0)) continue; s.face([[p[0], y, p[1]], [q[0], y, q[1]], [q[0], top, q[1]], [p[0], top, p[1]]], [ox, 0, oz], hex); if (!open) continue;
        const u = pick > 0.5 ? 1.6 : -1.6; const m = [(p[0] + q[0]) / 2 - oz * u, (p[1] + q[1]) / 2 + ox * u]; const on = chance(m[0], y, m[1]) < 0.55; s.pane(m[0], y + 0.8, m[1], ox, oz, 3.4, 1.9, on ? C.warm : C.pane, on ? 0.95 : 0);
      }
      s.light(); s.face([[a, top, c], [b, top, c], [b, top, d], [a, top, d]], [0, 1, 0], C.snow); if (k) s.face([[a, y, c], [b, y, c], [b, y, d], [a, y, d]], [0, -1, 0], C.dark);
    }
  }
  return s;
}

export const LANDMARKS = { marche, chapel, basilica, cityhall, cross, clock, villemarie, sunlife, bell, cathedral, windsor, pelletier, theatre, maisonneuve, habitat, ring: ringModel, stadium, olympictower: tower, viau, ...TOWERS };

/** Place Ville Marie's searchlight: four beams that sweep the sky, once round in about 25 seconds. */
function createBeacon() {
  const long = 420; const at = []; const fade = [];
  for (let k = 0; k < 4; k++) for (let flat = 0; flat < 2; flat++) {
    const a = (k / 4) * TAU; const [c, s] = [Math.cos(a), Math.sin(a)]; const side = (d) => (flat ? [0, d, 0] : [-s * d, 0, c * d]); const p = (l, w, e) => { const o = side(w); at.push(c * l + o[0], l * 0.045 + o[1], s * l + o[2]); fade.push(l ? 0 : 1, e); };
    p(0, -1.2, -1); p(long, -13, -1); p(long, 13, 1); p(0, -1.2, -1); p(long, 13, 1); p(0, 1.2, 1);
  }
  const g = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(at, 3)).setAttribute('fade', new THREE.Float32BufferAttribute(fade, 2)); g.computeBoundingSphere();
  const mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
    uniforms: { intensity: { value: 1 } },
    vertexShader: 'attribute vec2 fade; varying vec2 q; void main(){ q = fade; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float intensity; varying vec2 q; void main(){ float v = q.x * q.x * (1.0 - q.y * q.y); gl_FragColor = vec4(vec3(.62, .68, 1.0) * v * .55 * intensity, 1.0); }',
  }));
  mesh.renderOrder = 2; return mesh;
}

// Keep full detail in the street tiles. Only the major silhouettes travel
// beyond them. The shared range is in world metres, like camera position.
export function createLandmarks(root, list = [], scale = 1, ground) {
  const inCity = !!ground;
  ground ??= () => 0;
  const horizon = { value: 1e6 }; // The gallery calls no distance updates.
  const material = propMaterial();
  const towers = hazeMaterial(towerMaterial(), horizon);
  const haze = hazeMaterial(propMaterial(), horizon);
  const summit = hazeMaterial(propMaterial(), horizon, true);
  const prominent = new Set(['cross', 'stadium', 'olympictower']);
  const silhouettes = new Set(['clock', 'villemarie', 'sunlife', 'basilica', 'cathedral', 'habitat']);
  const all = list.filter(l => LANDMARKS[l.model]).map(l => {
    // The east side of the cross drops 0.5 m across the plinth. The coarse
    // distant hillside sits another 5 m below it. Extend only its eight walls
    // below both grades, keeping the surveyed height and gallery unchanged.
    // At the Bell Centre the terrain drops 3.83 m from the centre to
    // Saint-Antoine. Extend only its ground-floor prism along the same ring.
    const footing = inCity ? ({ cross: -8, bell: -4.5 }[l.model] ?? 0) : 0;
    const shape = LANDMARKS[l.model](l.ring, l.blocks, footing).build();
    const paint = prominent.has(l.model) ? summit : shape.attributes.wall ? towers : silhouettes.has(l.model) ? haze : material;
    const skyline = paint !== material;
    const mesh = new THREE.Mesh(shape, paint);
    mesh.position.set(l.x, ground(l.x, l.z) + (l.y ?? 0), l.z);
    mesh.rotation.y = l.turn;
    let beam, shaft;
    if (l.model === 'chum') addHospitalEntrances(mesh, l, ground);
    if (l.model === 'villemarie') {
      shaft = distantVilleMarie(horizon);
      beam = createBeacon();
      beam.position.y = 188.6;
      mesh.add(shaft, beam);
    }
    mesh.name = l.model;
    root.add(mesh);
    mesh.updateMatrix();
    mesh.matrixAutoUpdate = false;
    return { mesh, beam, shaft, x: l.x * scale, z: l.z * scale, skyline };
  });
  return (x, z, see, seconds, range = Math.max(480, see) + 1100) => {
    // Dense weather reduces the scene's fog distance below the normal tile range.
    const fogFar = root.parent?.fog?.far ?? see;
    horizon.value = fogFar < see ? fogFar : range;
    for (const { mesh, beam, shaft, x: lx, z: lz, skyline } of all) {
      const distance = Math.hypot(lx - x, lz - z);
      mesh.visible = distance < (skyline ? horizon.value : see + 270 * scale);
      if (!beam) continue;
      if (!mesh.visible) {
        beam.visible = shaft.visible = false;
        continue;
      }
      shaft.material.opacity = THREE.MathUtils.smoothstep(distance, .55 * see, .94 * see);
      shaft.visible = shaft.material.opacity > 0;
      beam.rotation.y = -seconds * .25;
      beam.material.uniforms.intensity.value = landmarkContrast(distance, see) * (1 - THREE.MathUtils.smoothstep(distance, .28 * horizon.value, .76 * horizon.value));
      beam.visible = beam.material.uniforms.intensity.value > 0;
    }
  };
}
