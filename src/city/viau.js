// The old Viau biscuit factory at Ontario and Viau (1907, lofts since 2007), and its second phase behind it.
// Outlines and heights are measured; the fronts are from photos of the building. +x looks out on Ontario, +z is the Viau side.
import { C, Shape, chance, rect } from './shape.js';
import { GLYPHS } from './pixeltext.js';

const BRICK = 0x9c4247; const DEEP = 0x843640; const STONE = 0xb0a5bd; const TRIM = 0x2b2440;
const BODY = 13.8; const CORNER = 17; const FLOORS = [[2.3, 2.8], [6.9, 2.3], [10.3, 2.2]]; // sill and height of the windows

export function viau(ring, blocks) {
  const s = new Shape(); const warm = (k = 0.3) => s.light(0, 15, k, 0xffa070);
  const pane = (x, y, z, nx, nz, w, h, top, share = 0.42) => { const on = chance(x, y, z) < share; s.pane(x, y, z, nx, nz, w, h, on ? C.warm : C.pane, on ? 0.92 : 0, top); };
  /** A strip that stands a hand's width off a wall. */
  const strip = (a, b, y0, y1, hex, off = 0.14) => { const d = Math.hypot(b[0] - a[0], b[1] - a[1]); const [nx, nz] = [(b[1] - a[1]) / d * off, (a[0] - b[0]) / d * off]; const [p, q] = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz]]; s.face([[p[0], y0, p[1]], [q[0], y0, q[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [nx, 0, nz], hex); s.face([[a[0], y1, a[1]], [b[0], y1, b[1]], [q[0], y1, q[1]], [p[0], y1, p[1]]], [0, 1, 0], C.snow); };
  const walls = (g) => { const turn = Math.sign(g.reduce((n, [x, z], i) => { const [p, q] = g[(i + 1) % g.length]; return n + x * q - p * z; }, 0)); return g.map((a, i) => (turn > 0 ? [a, g[(i + 1) % g.length]] : [g[(i + 1) % g.length], a])); };
  const front = (a, b) => a[0] > 49 && b[0] > 49 && Math.abs(a[1] - b[1]) > 5; // the side on Ontario is done by hand
  const within = (a, b) => { const [x, z] = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; return x > -49.5 && x < -33 && z > 7 && z < 29; }; // where the two phases touch
  for (const [, , g] of blocks) {
    warm(); s.prism(g, 0, BODY, BRICK);
    for (const [a, b] of walls(g)) {
      const long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 1 || within(a, b)) continue; const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      warm(0.2); strip(a, b, 0, 1.5, C.stone, 0.2); strip(a, b, 5.9, 6.3, STONE); strip(a, b, 9.6, 9.95, STONE); s.light();
      if (a[0] < 39.5 || b[0] < 39.5) { const stop = (p, q) => (p[0] > 39.5 ? [39.5, q[1] + ((p[1] - q[1]) * (39.5 - q[0])) / (p[0] - q[0])] : p); strip(stop(a, b), stop(b, a), 13.2, BODY + 0.25, TRIM, 0.3); } else if (a[0] < 51 && b[0] < 51) strip(a, b, 13.2, BODY + 0.25, TRIM, 0.3); // the corners have a cornice of their own, higher up
      if (long < 4 || front(a, b)) continue; const n = Math.max(1, Math.round(long / 4.6)); const wide = long / n;
      for (let k = 0; k < n; k++) {
        const at = (d) => [a[0] + ux * (wide * (k + 0.5) + d), a[1] + uz * (wide * (k + 0.5) + d)];
        for (const [y, h] of FLOORS) for (const d of [-0.95, 0.95]) { const [x, z] = at(d); pane(x, y, z, uz, -ux, 1.3, h); }
        const [x, z] = at(0); s.pane(x + uz * 0.12, 0.35, z - ux * 0.12, uz, -ux, 1.6, 0.75, C.pane);
      }
    }
  }
  // The long front between the corners: tall arches at the ground, the door of number 4951 in the middle one.
  const text = (words, x, y, z, dot, hex, glow) => [...words].forEach((ch, i) => [...GLYPHS[ch]].forEach((bits, row) => { // letters read towards -z, as seen from the street
    const v = parseInt(bits, 32); for (let k = 0; k < 5; k++) { if (!((v >> (4 - k)) & 1)) continue; let e = k; while (e < 4 && (v >> (3 - e)) & 1) e++; const start = z + (words.length * 6 - 1) * dot / 2 - i * 6 * dot; const [p, q, hi] = [start - k * dot, start - (e + 1) * dot, y + (7 - row) * dot]; s.face([[x, hi - dot, p], [x, hi - dot, q], [x, hi, q], [x, hi, p]], [1, 0, 0], hex, glow); k = e; }
  }));
  for (let k = 0; k < 7; k++) {
    const z = 1.8 + (3 - k) * 4.45; const door = k === 3; const X = 50.23 + (17.9 - z) * 0.0156; // this wall is a touch askew
    warm(); s.pane(X + 0.02, door ? 0.2 : 1.7, z, 1, 0, 3.3, door ? 5.6 : 4.1, DEEP, 0, 'round');
    if (door) { s.pane(X + 0.16, 0.2, z, 1, 0, 2.7, 5.2, TRIM, 0, 'round'); s.pane(X + 0.3, 0.3, z, 1, 0, 2.1, 2.7, C.warm, 1); text('4951', X + 0.45, 3.45, z, 0.085, C.bulb, 1); for (const n of [-1, 1]) s.lathe(X + 0.75, z + n * 2.1, [[0.06, 0], [0.06, 2.3], [0.26, 2.5], [0, 2.95]], 6, [TRIM, C.bulb, C.bulb], { glow: 0.9 }); }
    else pane(X + 0.14, 1.9, z, 1, 0, 2.7, 3.8, 'round', 0.6);
    for (const [y, h] of FLOORS.slice(1)) for (const d of [-0.95, 0.95]) pane(X, y, z + d, 1, 0, 1.3, h);
  }
  // The two corners: a storey of parapet higher, with a stone doorway, a big middle window and a round gable. Which date is where is a guess.
  for (const [z0, z1, year, F] of [[18, 31.9, '1867', 52.25], [-28.8, -14.3, '1907', 52.85]]) {
    const z = (z0 + z1) / 2; const g = rect(39.5, F + 0.05, z0 - 0.05, z1 + 0.05);
    warm(); s.prism(g, BODY - 0.1, CORNER, BRICK); for (const [a, b] of walls(g)) { s.light(); strip(a, b, CORNER - 0.75, CORNER + 0.2, TRIM, 0.55); warm(0.15); strip(a, b, 13.1, 13.5, STONE, 0.32); }
    for (const [y, h] of FLOORS.slice(1)) for (const n of [-1, 1]) for (const d of [3.6, 5.3]) pane(F, y, z + n * d, 1, 0, 1.15, h);
    for (const n of [-1, 1]) pane(F, 2.1, z + n * 4.5, 1, 0, 3.1, 3.3, 'flat', 0.7); pane(F, 6.9, z, 1, 0, 3.4, 2.4, 'flat', 1); pane(F, 10.2, z, 1, 0, 3.4, 2.7, 'round', 1);
    warm(0.4); s.box(F, F + 0.5, 0, 5.3, z - 2.2, z - 1.15, C.trim); s.box(F, F + 0.5, 0, 5.3, z + 1.15, z + 2.2, C.trim); s.box(F, F + 0.55, 4.1, 5.3, z - 2.4, z + 2.4, C.trim); // posts and lintel
    const arc = (r, x, y, n = 8) => Array.from({ length: n + 1 }, (_, i) => { const a = (i / n) * Math.PI; return [x, y + Math.sin(a) * r * 0.62, z + Math.cos(a) * r]; });
    s.face(arc(2.4, F + 0.5, 5.3), [1, 0, 0], C.trim); const [hood, wall] = [arc(2.4, F + 0.5, 5.3), arc(2.4, F, 5.3)]; for (let i = 0; i < 8; i++) s.face([hood[i], hood[i + 1], wall[i + 1], wall[i]], [0, 1, (4 - i - 0.5) * 0.4], C.snow);
    s.light(); text(year, F + 0.62, 5.5, z, 0.11, TRIM, 0); s.pane(F + 0.05, 0.2, z, 1, 0, 2.3, 3.9, TRIM); s.pane(F + 0.12, 0.3, z, 1, 0, 1.7, 2.5, C.warm, 0.9);
    const r = 2.9; const round = (x, k) => Array.from({ length: 11 }, (_, i) => { const a = (i / 10) * Math.PI; return [x, CORNER + 0.1 + Math.sin(a) * k, z + Math.cos(a) * k]; }); // the gable: brick, with a dark hood
    warm(); s.face(round(F + 0.55, r - 0.35), [1, 0, 0], BRICK); s.face(round(F - 0.8, r), [-1, 0, 0], DEEP); s.light(); const [p, q, o] = [round(F + 0.6, r), round(F - 0.8, r), round(F + 0.6, r - 0.4)];
    for (let i = 0; i < 10; i++) { const a = ((i + 0.5) / 10) * Math.PI; s.face([p[i], p[i + 1], q[i + 1], q[i]], [0, Math.sin(a), Math.cos(a)], Math.sin(a) > 0.75 ? C.snow : TRIM); s.face([p[i], p[i + 1], o[i + 1], o[i]], [1, 0, 0], TRIM); }
  }
  // Stair towers that step out of the long sides.
  for (const g of [rect(10.45, 17.15, 25.5, 33.3), rect(11.1, 17.35, -33.25, -25.5), rect(-90.45, -83.9, 24.5, 31.8)]) { warm(); s.prism(g, BODY - 0.1, CORNER + 0.4, BRICK); s.light(); for (const [a, b] of walls(g)) strip(a, b, CORNER - 0.2, CORNER + 0.6, TRIM, 0.3); }
  return s;
}
