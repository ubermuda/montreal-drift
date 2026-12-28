// Six cartoony ways to dress a shop. Each one is a function of a wall and a look from brands.js, which says who gets which,
// so a new store needs no work here. Bodies do not shine: the street's light shades them. Only glass, bulbs and letters glow.
// Whatever hangs below 3 m stays within 40 cm of the wall, as in stores.js.
import { steady, mix, loft, puff, pillow, box, plate, circle, arch, turned, stick, lump, snow } from './toy.js';
import { write, fit } from './puffy.js';

const CREAM = 0xf6e6cc; const TIMBER = 0x33264f; const WARM = 0xffc46a; const NOSE = 0x1a1530;
const dusk = (hex, t = 0.2) => mix(hex, 0x3b2c70, t); // brand colours at night, next to these buildings
const colours = (look) => { return { main: dusk(look.main), other: dusk(look.other, 0.12), trim: dusk(CREAM, 0.12) }; };
const short = (look) => look.short ?? look.name;
const cornerOf = (f, inset) => (f.end === 'left' ? -1 : 1) * (f.width / 2 - inset);
const shown = (view, u, y, d) => { const [p, , q] = view.warp ? view.warp(u, y, d) : [u, y, d]; return { x: view.o[0] + view.r[0] * p + view.n[0] * q, z: view.o[1] + view.r[1] * p + view.n[1] * q }; };
const halo = (b, view, u, y, d, size, hex) => (b.halos ??= []).push({ ...shown(view, u, y, d), y, size, hex });
/** Looking along the street: right is away from the wall. For things with two good sides. */
const along = (view, u) => ({ o: [view.o[0] + view.r[0] * u, view.o[1] + view.r[1] * u], r: view.n, n: [-view.r[0], -view.r[1]] });

// ---- What the shops sell, as solid things about 2 wide and 2 tall, the same from both sides

const THINGS = {
  cross(b, v, u, y, d, s) { for (const ps of [plate(u - 0.36 * s, u + 0.36 * s, y - s, y + s, 0.12 * s), plate(u - s, u + s, y - 0.36 * s, y + 0.36 * s, 0.12 * s)]) pillow(b, v, ps, d, 0.36 * s, 0x1fae66, { bevel: 0.1 * s, glow: 0.25 }); for (const q of [box(u - 0.11 * s, u + 0.11 * s, y - 0.68 * s, y + 0.68 * s), box(u - 0.68 * s, u + 0.68 * s, y - 0.11 * s, y + 0.11 * s)]) pillow(b, v, q, d, 0.4 * s, CREAM, { bevel: 0.03 * s, glow: 0.5 }); },
  pill(b, v, u, y, d, s) { const turn = v.upright ? Math.PI / 2 : 0.45; const ring = (x, r) => Array.from({ length: 9 }, (_, i) => { const a = (i / 9) * Math.PI * 2; const h = Math.cos(a) * r; return [u + (x * Math.cos(turn) - h * Math.sin(turn)) * s, y + (x * Math.sin(turn) + h * Math.cos(turn)) * s, d + Math.sin(a) * r * s]; }); for (const [q, hex] of [[-1, 0xe8404e], [1, CREAM]]) loft(b, v, [ring(0, 0.52), ring(0.62 * q, 0.52), ring(0.93 * q, 0.36), ring(1.08 * q, 0.1)], hex, { glow: 0.15, caps: [false, true] }); },
  cup(b, v, u, y, d, s, c) { const up = (ps) => ps.map(([r, h]) => [r * s, y + h * s]); turned(b, v, [u, d], up([[0.52, -1], [0.62, -0.45]]), CREAM, { glow: 0.1 }); turned(b, v, [u, d], up([[0.67, -0.45], [0.78, 0.25]]), c.other, { glow: 0.15 }); turned(b, v, [u, d], up([[0.73, 0.25], [0.78, 0.6]]), CREAM, { glow: 0.1 }); turned(b, v, [u, d], up([[0.9, 0.58], [0.9, 0.76], [0.74, 0.82], [0.66, 1]]), 0x7a4030, { glow: 0.05 }); },
  popcorn(b, v, u, y, d, s) { const n = 12; const ring = (r, h) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [u + Math.cos(a) * r * s, y + h * s, d + Math.sin(a) * r * s]; }); loft(b, v, [ring(0.55, -1), ring(0.82, 0.45)], (_, i) => (i % 2 ? 0xe0434a : CREAM), { glow: 0.12, caps: [false, true] }); for (let i = 0; i < 11; i++) { const a = i * 2.4; const r = i < 7 ? 0.58 : 0.28; lump(b, v, [u + Math.cos(a) * r * s, y + (i < 7 ? 0.56 : 0.88) * s, d + Math.sin(a) * r * s], 0.31 * s, i % 3 ? 0xffe9b8 : 0xffd070, { glow: 0.2, fine: 0, dents: 0.25 }); } },
  sweater(b, v, u, y, d, s, c) { const p = (ps) => ps.map(([a, h]) => [u + a * s, y + h * s]); const o = { bevel: 0.12 * s, glow: 0.06 }; for (const q of [-1, 1]) { pillow(b, v, p(q < 0 ? [[-1.05, -0.5], [-0.72, -0.62], [-0.4, 0.3], [-0.55, 0.82]] : [[0.72, -0.62], [1.05, -0.5], [0.55, 0.82], [0.4, 0.3]]), d, 0.3 * s, c.other, o); lump(b, v, [u + q * 0.9 * s, y - 0.6 * s, d], [0.2 * s, 0.16 * s, 0.24 * s], CREAM, { fine: 0 }); } pillow(b, v, p([[-0.6, -0.95], [0.6, -0.95], [0.62, 0.7], [0.38, 0.88], [-0.38, 0.88], [-0.62, 0.7]]), d, 0.42 * s, c.other, o); pillow(b, v, p([[-0.32, 0.8], [0.32, 0.8], [0.26, 1.06], [-0.26, 1.06]]), d, 0.3 * s, CREAM, o); for (const [h, k] of [[-0.88, 0.22], [0, 0.2], [0.3, 0.1]]) pillow(b, v, p(box(-0.63, 0.63, h, h + k)), d, 0.46 * s, CREAM, { bevel: 0.05 * s, glow: 0.08 }); },
  bag(b, v, u, y, d, s, c) { const p = (ps) => ps.map(([a, h]) => [u + a * s, y + h * s]); pillow(b, v, p([[-0.72, -1], [0.72, -1], [0.82, 0.4], [-0.82, 0.4]]), d, 0.42 * s, c.other, { bevel: 0.08 * s, glow: 0.12 }); pillow(b, v, p([[-0.77, -0.45], [0.77, -0.45], [0.8, -0.1], [-0.8, -0.1]]), d, 0.45 * s, CREAM, { bevel: 0.04 * s, glow: 0.2 }); for (const q of [-0.3, 0.3]) stick(b, v, [[-0.42, 0.35], [-0.38, 0.75], [-0.18, 1], [0.18, 1], [0.38, 0.75], [0.42, 0.35]].map(([a, h]) => [u + a * s, y + h * s, d + q * s]), 0.065 * s, CREAM, { glow: 0.1 }); },
  ball(b, v, u, y, d, s) { lump(b, v, [u, y, d], 0.95 * s, 0xf08a38, { glow: 0.12 }); const seam = (f) => stick(b, v, Array.from({ length: 13 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const [p, q, r] = f(Math.cos(a) * 0.97 * s, Math.sin(a) * 0.97 * s); return [u + p, y + q, d + r]; }), 0.05 * s, 0x4a2030, { sides: 4 }); seam((p, q) => [p, q, 0]); seam((p, q) => [p, 0, q]); seam((p, q) => [0, p, q]); },
  shoe(b, v, u, y, d, s, c) { const p = (ps) => ps.map(([a, h]) => [u + a * s, y + h * s]); const o = { bevel: 0.1 * s, glow: 0.1 }; pillow(b, v, p([[-0.95, -0.72], [1, -0.72], [1.12, -0.55], [1.05, -0.36], [-1, -0.36], [-1.04, -0.55]]), d, 0.46 * s, CREAM, o); pillow(b, v, p([[-0.94, -0.36], [0.18, -0.36], [0.16, 0.25], [-0.12, 0.72], [-0.82, 0.8], [-0.95, 0.6]]), d, 0.4 * s, c.other, o); pillow(b, v, p([[0.1, -0.36], [0.98, -0.36], [0.94, -0.08], [0.7, 0.1], [0.1, 0.32]]), d, 0.4 * s, c.other, o); pillow(b, v, p([[0.62, -0.36], [1.02, -0.36], [0.98, -0.08], [0.72, 0.08]]), d, 0.43 * s, CREAM, { ...o, bevel: 0.06 * s }); for (const e of [-0.62, -0.3]) pillow(b, v, p([[e, -0.3], [e + 0.18, -0.3], [e + 0.36, 0.42], [e + 0.18, 0.42]]), d, 0.44 * s, CREAM, { bevel: 0.03 * s, glow: 0.2 }); for (const e of [0, 0.2]) stick(b, v, [[u + (0.05 + e) * s, y + (0.44 - e) * s, d - 0.3 * s], [u + (0.1 + e) * s, y + (0.52 - e) * s, d], [u + (0.05 + e) * s, y + (0.44 - e) * s, d + 0.3 * s]], 0.06 * s, CREAM); },
};
const thing = (b, view, look, u, y, d, s) => THINGS[look.sells](b, view, u, y, d, s, colours(look));

// ---- Shared parts

/** Shop windows set back between thick posts, on a stone foot. Each window shows one big thing against the light. */
function shop(b, view, wide, look, seed, { body, trim = body, high = 4.1, bay = 3.7, show = true, round = false, doors = true, skip = null } = {}) {
  const half = wide / 2; const n = Math.max(1, Math.round(wide / bay)); const each = wide / n; const door = Math.floor(n / 2); const light = mix(look.inside, WARM, 0.5);
  b.flat(view, -half, half, 0, high + 0.2, 0.02, mix(body, 0x120c2c, 0.55));
  puff(b, view, plate(-half, half, high - 0.42, high + 0.25, 0.1), 0, 0.4, body, { bevel: 0.09 });
  for (let i = 0; i <= n; i++) { const u = Math.max(-half + 0.2, Math.min(half - 0.2, -half + i * each)); if (skip && Math.abs(u) < skip) continue; puff(b, view, plate(u - 0.2, u + 0.2, 0, high - 0.4, 0.06), 0, 0.37, body, { bevel: 0.08 }); puff(b, view, plate(u - 0.27, u + 0.27, 0, 0.5, 0.06), 0, 0.395, trim, { bevel: 0.06 }); }
  for (let i = 0; i < n; i++) {
    const m = -half + (i + 0.5) * each; const w = each / 2 - 0.24; if (skip && Math.abs(m) < skip) continue; const isDoor = doors && i === door; const hole = (g, y0) => (round ? arch(m, y0, high - 0.5 - (w - g) * 0.3, g) : box(m - g, m + g, y0, high - 0.5));
    const pane = hole(w, isDoor ? 0.05 : 0.6); b.face(view, pane.map(([u, y]) => [u, y, 0.05]), mix(light, 0xff8a4a, 0.12), 0.95); b.flat(view, m - w * 0.98, m + w * 0.98, isDoor ? 0.06 : 0.62, isDoor ? 0.9 : 1.35, 0.06, mix(light, 0xff7a3a, 0.4), 0.85); // warmer near the floor
    if (isDoor) { const g = Math.min(0.85, w - 0.1); puff(b, view, arch(m, 0, 3.05, g), 0.04, 0.2, trim, { bevel: 0.06 }); puff(b, view, arch(m, 1.25, 2.75, g - 0.26), 0.18, 0.24, light, { bevel: 0.02, glow: 0.95 }); lump(b, view, [m + g - 0.2, 1.15, 0.26], 0.09, WARM, { glow: 0.5, fine: 0 }); continue; }
    puff(b, view, plate(m - w - 0.05, m + w + 0.05, 0.02, 0.62, 0.05), 0, 0.3, body, { bevel: 0.06 }); puff(b, view, plate(m - w - 0.12, m + w + 0.12, 0.55, 0.74, 0.05), 0, 0.38, trim, { bevel: 0.05 }); snow(b, view, m - w, m + w, 0.73, 0.1, 0.23, 0.16, seed + i);
    if (!show) for (const q of [box(m - 0.05, m + 0.05, 0.6, high - 0.5), box(m - w, m + w, high * 0.6 - 0.05, high * 0.6 + 0.05)]) b.face(view, q.map(([u, y]) => [u, y, 0.09]), body);
    if (show) { const flat = { ...view, warp: (u, y, d) => { const q = [u, y, 0.08 + Math.max(0, d) * 0.2]; return view.warp ? view.warp(...q) : q; } }; const s = Math.min(0.92, w * 0.62); thing(b, flat, look, m, 1.35 + s, 0, s); }
  }
  return { n, each, half };
}

/** A thick sign board with the name in fat letters and snow on top. curve: how much its top edge arches. */
function board(b, view, text, u, y0, wide, high, d0, d1, { hex, rim, ink = 0xfff0d2, curve = 0.35, seed = 0, most = 1, glow = 0.5 }) {
  const n = 8; const top = (x) => y0 + high + curve * (1 - ((x - u) / (wide / 2)) ** 2); const edge = (g) => [[u - wide / 2 + g, y0 + g], [u + wide / 2 - g, y0 + g], ...Array.from({ length: n + 1 }, (_, i) => { const x = u + wide / 2 - g - (i / n) * (wide - 2 * g); return [x, top(x) - g]; })];
  puff(b, view, edge(0), d0, d1, rim, { bevel: 0.1 }); puff(b, view, edge(0.17), d1 - 0.02, d1 + 0.07, hex, { bevel: 0.05 });
  const f = fit(text, wide - 0.9, high + curve * 0.5 - 0.35, most); f.lines.forEach((l, i) => write(b, view, l, u, y0 + (high + curve * 0.6) / 2 - 0.62 * f.size + ((f.lines.length - 1) / 2 - i) * 1.95 * f.size, f.size, d1 + 0.06, { ink, glow, edge: mix(ink, 0xd07848, 0.45), back: mix(hex, 0x100828, 0.6), deep: 0.13 }));
  snow(b, view, u - wide / 2 - 0.05, u + wide / 2 + 0.05, (x) => top(Math.max(u - wide / 2, Math.min(u + wide / 2, x))) - 0.03, d0, d1, 0.42, seed);
}

/** Fat striped awning with a scalloped edge. */
function awning(b, view, u0, u1, y, out, one, two, seed) {
  const n = Math.max(3, Math.round((u1 - u0) / 0.85)); const w = (u1 - u0) / n; const curve = [[0.1, 0], [out * 0.55, -0.16], [out * 0.92, -0.5], [out, -0.8]];
  for (let i = 0; i < n; i++) {
    const [a, c] = [u0 + i * w, u0 + (i + 1) * w]; const hex = i % 2 ? two : one;
    for (let k = 0; k < 3; k++) { const [p, q] = [curve[k], curve[k + 1]]; b.face(view, [[a, y + q[1], q[0]], [c, y + q[1], q[0]], [c, y + p[1], p[0]], [a, y + p[1], p[0]]], mix(hex, 0x1a1040, k * 0.05), 0.06); }
    const m = (a + c) / 2; puff(b, view, [[a, y - 0.75], [a + w * 0.08, y - 1.0], [m - w * 0.2, y - 1.16], [m + w * 0.2, y - 1.16], [c - w * 0.08, y - 1.0], [c, y - 0.75]], out - 0.07, out + 0.03, hex, { bevel: 0.03, glow: 0.06 });
  }
  for (const [u, flip] of [[u0, 0], [u1, 1]]) { const ps = [[0, 0], ...curve, [0, -0.8]].map(([d, h]) => [u, y + h, d]); b.face(view, flip ? ps.reverse() : ps, mix(one, 0x1a1040, 0.25)); }
  snow(b, view, u0, u1, y - 0.05, 0.05, out * 0.5, 0.34, seed);
}

/** A round sign on a curled arm, with the thing itself in the middle, seen from both ways down the street. */
function roundel(b, view, f, look, u, y, r = 1.15) {
  const c = colours(look); const v = along(view, u); const m = 0.75 + r; stick(b, v, [[0.1, y + r * 0.6, 0], [0.3, y + r + 0.42, 0], [m, y + r + 0.5, 0], [m + 0.3, y + r + 0.25, 0]], 0.07, TIMBER); stick(b, v, [[m, y + r + 0.5, 0], [m, y + r - 0.1, 0]], 0.05, TIMBER);
  pillow(b, v, circle(m, y, r, 12), 0, 0.2, c.main, { bevel: 0.08 }); pillow(b, v, circle(m, y, r * 0.84, 12), 0, 0.24, c.trim, { bevel: 0.03, glow: 0.35 }); thing(b, v, look, m, y, 0, r * 0.6); snow(b, v, m - r * 0.72, m + r * 0.72, (x) => y + Math.sqrt(Math.max(0, r * r - (x - m) ** 2)) - 0.04, -0.2, 0.1, 0.26, u);
}

// ---- The styles

/** Fat awning, fat sign, everything rounded: a shop from a toy box. */
function toybox(b, view, f, look, seed, first) {
  const c = colours(look); const half = f.width / 2; shop(b, view, f.width, look, seed, { body: c.main, trim: mix(c.main, c.trim, 0.55) }); awning(b, view, -half + 0.05, half - 0.05, 4.55, 1.45, c.main, c.trim, seed);
  const wide = Math.min(f.width - 0.3, 13); board(b, view, look.name, 0, 4.7, wide, Math.min(1.75, 0.95 + wide * 0.09), 0.05, 0.6, { hex: mix(c.main, 0x120c2c, 0.25), rim: c.trim, seed });
  if (first) roundel(b, view, f, look, cornerOf(f, 0.5), 8.6);
}

/** A row of crooked little houses that lean on the big building, with steep snowy roofs and smoking chimneys. */
function crooked(b, view, f, look, seed, first) {
  const c = colours(look); const n = Math.max(1, Math.round(f.width / 7.5)); const each = f.width / n; const tones = [c.main, mix(c.main, c.trim, 0.35), mix(c.main, c.other, 0.45)]; const middleOne = Math.floor(n / 2);
  for (let i = 0; i < n; i++) {
    const mid = -f.width / 2 + (i + 0.5) * each; const w = each - 0.15; const wall = Math.min(f.top - 4.6, 5.9 + steady(seed + i) * 1.1); const peak = Math.min(f.top - 0.6, wall + 2.5 + steady(seed + i * 3) * 1.1); const lean = (steady(seed + i * 7) - 0.5) * 1.15; const body = tones[(i + middleOne * 2) % 3];
    const v = { ...view, warp: (u, y, d) => { const k = y / 6; return [mid + u * (0.93 + 0.07 * Math.min(1.4, k * k)) + lean * k * k * 0.5, y + u * lean * 0.05 * Math.min(1, y / 3), d]; } };
    shop(b, v, w, look, seed + i, { body: mix(body, TIMBER, 0.35), trim: c.trim, high: 3.6, bay: 3.4, round: true, doors: i === middleOne });
    puff(b, v, box(-w / 2, w / 2, 3.75, wall), 0, 0.95, body, { bevel: 0.1 }); for (let k = 0; k <= 4; k++) { const u = -w / 2 + 0.25 + (k / 4) * (w - 0.5); puff(b, v, [[u - 0.13, 3.25], [u + 0.13, 3.25], [u + 0.13, 3.85], [u - 0.13, 3.85]], 0, 0.38, TIMBER, { bevel: 0.05 }); }
    puff(b, v, box(-w / 2 - 0.1, w / 2 + 0.1, 3.68, 3.95), 0, 1.08, TIMBER, { bevel: 0.05 });
    const slope = (u) => wall + (peak - wall) * (1 - Math.abs(u) / (w / 2 + 0.45)) ** 1.25; const line = Array.from({ length: 9 }, (_, k) => -w / 2 - 0.45 + (k / 8) * (w + 0.9)); // a roof that swings up like a tent
    for (let k = 0; k < 8; k++) { const [p, q] = [line[k], line[k + 1]]; puff(b, v, [[p, wall - 0.1], [q, wall - 0.1], [q, slope(q)], [p, slope(p)]], 0, 0.93, mix(body, 0x1a1040, 0.12), { bevel: 0.01 }); loft(b, v, [p, q].map((u) => [[u, slope(u) - 0.05, 0], [u, slope(u) - 0.05, 1.3], [u, slope(u) + 0.22, 1.3], [u, slope(u) + 0.22, 0]]), TIMBER, { caps: [k === 0, k === 7] }); }
    snow(b, v, -w / 2 - 0.4, w / 2 + 0.4, (u) => slope(u) + 0.18, 0, 1.22, 0.55, seed + i);
    puff(b, v, circle(0, wall + (peak - wall) * 0.28, 0.62, 10), 0.8, 1.06, c.trim, { bevel: 0.05 }); puff(b, v, circle(0, wall + (peak - wall) * 0.28, 0.44, 10), 1, 1.1, WARM, { bevel: 0.02, glow: 1 }); for (const q of [box(-0.04, 0.04, wall + (peak - wall) * 0.28 - 0.42, wall + (peak - wall) * 0.28 + 0.42), box(-0.42, 0.42, wall + (peak - wall) * 0.28 - 0.04, wall + (peak - wall) * 0.28 + 0.04)]) b.face(v, q.map(([u, y]) => [u, y, 1.12]), TIMBER);
    const cu = w * (i % 2 ? -0.27 : 0.27); const cy = slope(cu); const ct = Math.min(f.top + 0.6, cy + 1.25); pillow(b, v, [[cu - 0.32, cy - 0.2], [cu + 0.32, cy - 0.2], [cu + 0.38, ct], [cu - 0.38, ct]], 0.55, 0.36, mix(0x8a4a58, 0x3b2c70, 0.25), { bevel: 0.05 }); snow(b, v, cu - 0.42, cu + 0.42, ct, 0.2, 0.86, 0.3, i);
    if (i === middleOne) board(b, v, short(look), 0, 4.05, w - 0.5, wall - 5.1 > 0.9 ? 1.5 : 1.2, 0.9, 1.15, { hex: mix(TIMBER, c.main, 0.25), rim: TIMBER, seed, curve: 0.25 }); else for (const u of [-w / 4, w / 4]) { puff(b, v, arch(u, 4.4, 5.75, 0.55), 0.9, 1.08, c.trim, { bevel: 0.05 }); puff(b, v, arch(u, 4.53, 5.62, 0.42), 1.03, 1.1, steady(seed + i + u) > 0.3 ? WARM : 0x3a2c60, { bevel: 0.02, glow: steady(seed + i + u) > 0.3 ? 0.95 : 0 }); }
  }
  if (first) roundel(b, view, f, look, cornerOf(f, 0.6), 7.4, 1);
}

/** A flat shape cut at height h: [below, above]. */
function cut(points, h) {
  const parts = [[], []]; points.forEach((p, i) => { const q = points[(i + 1) % points.length]; parts[p[1] < h ? 0 : 1].push(p); if (p[1] < h !== q[1] < h) { const t = (h - p[1]) / (q[1] - p[1]); const m = [0, 1, 2].map((k) => p[k] + (q[k] - p[k]) * t); parts[0].push(m); parts[1].push(m); } }); return parts;
}
/** The shop is the thing it sells: walk in through the bottom of a giant cup, sneaker or box of popcorn. */
function giant(b, view, f, look, seed, first) {
  const c = colours(look); const half = f.width / 2; const s = Math.min(4.3, (f.top - 1.6) / 2, (f.width - 0.2) / (look.sells === 'shoe' ? 2.1 : 1.8)); const quiet = mix(c.main, TIMBER, 0.5); const low = look.sells === 'shoe' ? 0.72 : look.sells === 'ball' ? 0.93 : 1;
  shop(b, view, f.width, look, seed, { body: quiet, trim: mix(quiet, c.trim, 0.4), doors: false, show: false, skip: s * ({ shoe: 0.95, pill: 0.5, cross: 0.4 }[look.sells] ?? 0.7) }); if (f.width > s * 2.4) snow(b, view, -half, half, 4.32, 0, 0.35, 0.36, seed);
  const most = { cup: 0.9, ball: 0.95, popcorn: 0.85, pill: 0.52, cross: 0.4, bag: 0.45, sweater: 0.46, shoe: 0.46 }[look.sells] * s; const swell = (y) => { const t = Math.min(1, Math.max(0, (y - 2.9) / 2.2)); return 0.27 / most + (Math.min(1, 2.6 / most) - 0.27 / most) * t * t * (3 - 2 * t); };
  // Faces are cut into bands where the shape starts to swell, or a flat side would bulge over the door.
  const bent = { ...view, upright: true, warp: (u, y, d) => [u, Math.max(0, y), Math.max(0, d) * swell(y)] }; const { face } = b;
  b.face = (w, points, hex, glow) => { let rest = points; for (const h of [2.9, 3.5, 4.1, 4.7, 5.2]) { const [low1, high1] = cut(rest, h); if (low1.length > 2) face.call(b, w, low1, hex, glow); rest = high1; if (rest.length < 3) return; } face.call(b, w, rest, hex, glow); };
  thing(b, bent, look, 0, s * low, 0, s); b.face = face;
  puff(b, view, arch(0, 0, 2.9, 1.02), 0.1, 0.34, c.trim, { bevel: 0.06 }); puff(b, view, arch(0, 0.1, 2.72, 0.84), 0.3, 0.38, WARM, { bevel: 0.02, glow: 0.95 }); b.face(view, box(-0.05, 0.05, 0.1, 2.75).map(([u, y]) => [u, y, 0.39]), TIMBER);
  const y0 = 3.15; const out = most * swell(4.2); const wide = Math.min(f.width - 0.2, 7.5); board(b, view, short(look), 0, y0, wide, 1.15, Math.max(0.3, out - 0.3), Math.max(0.8, out + 0.2), { hex: mix(c.main, 0x120c2c, 0.3), rim: c.trim, seed, curve: 0.2 });
}

/** An animal from here on the sign over every door, looking around and holding what the shop sells. */
function animal(b, v, look, u, y, d, s) {
  const c = colours(look); const { fur, pale = CREAM, ears = 'round', nose = NOSE, extra } = look.animal; const dark = mix(fur, 0x1a1040, 0.35); const p = (a, h, e) => [u + a * s, y + h * s, d + e * s]; const z = (...k) => k.map((q) => q * s);
  const L = (at, size, hex, o) => lump(b, v, p(...at), z(...size), hex, o);
  L([0, 0.95, 0], [0.82, 0.95, 0.7], fur); L([0, 0.85, 0.22], [0.58, 0.72, 0.56], pale); for (const q of [-1, 1]) { L([q * 0.48, 0.14, 0.35], [0.33, 0.2, 0.45], dark, { fine: 0 }); stick(b, v, [p(q * 0.68, 1.35, 0.1), p(q * 0.82, 0.95, 0.5), p(q * 0.42, 0.85, 0.95)], z(0.2, 0.2, 0.17), fur); }
  if (extra === 'beaver') L([0, 0.35, -0.75], [0.42, 0.2, 0.5], 0x4a3040, { fine: 0 }); if (extra === 'tail') { L([0.75, 0.75, -0.45], [0.34, 0.6, 0.34], fur); L([0.85, 1.3, -0.45], [0.26, 0.36, 0.26], pale, { fine: 0 }); }
  const h = 2.25; L([0, h, 0.05], [0.8, 0.7, 0.68], fur); if (extra === 'owl') { for (const q of [-1, 1]) L([q * 0.32, h + 0.08, 0.5], [0.34, 0.36, 0.22], CREAM); turned(b, v, p(0, 0, 0.75).filter((_, i) => i !== 1), [[0.02 * s, y + (h - 0.3) * s], [0.14 * s, y + (h - 0.02) * s]], 0xf0a040, { sides: 4 }); } else { const long = extra === 'moose' ? 1.35 : 1; L([0, h - 0.27, 0.6 * long], [0.42 * long, 0.32 * long, 0.36 * long], pale); L([0, h - 0.13, 0.93 * long], [0.17, 0.13, 0.12], nose, { fine: 0 }); }
  for (const q of [-1, 1]) { if (extra === 'raccoon') L([q * 0.34, h + 0.12, 0.52], [0.27, 0.2, 0.18], 0x2a2244, { fine: 0 }); L([q * 0.3, h + 0.17, 0.66], [0.105, 0.14, 0.07], NOSE, { fine: 0 }); L([q * 0.3 + 0.04, h + 0.23, 0.72], [0.04, 0.045, 0.03], 0xffffff, { fine: 0, glow: 0.8 }); }
  if (extra === 'beaver') pillow(b, v, box(u - 0.13 * s, u + 0.13 * s, y + (h - 0.68) * s, y + (h - 0.4) * s), d + 0.86 * s, 0.05 * s, 0xffffff, { bevel: 0.02 * s });
  for (const q of [-1, 1]) {
    if (ears === 'round') { L([q * 0.6, h + 0.55, 0], [0.25, 0.25, 0.16], fur); L([q * 0.6, h + 0.55, 0.12], [0.14, 0.14, 0.08], mix(pale, 0xe08a9a, 0.4), { fine: 0 }); }
    if (ears === 'point') { const tip = (k, e, hex) => loft(b, v, [[[q * 0.75, 0.25], [q * 0.22, 0.45]].flatMap(([a, i]) => [p(a, h + i, e - 0.1), p(a, h + i, e + 0.12)]), [p(q * 0.66 * k, h + 1.05, e)]].map((r, i) => (i ? [r[0], r[0], r[0], r[0]] : [r[0], r[1], r[3], r[2]])), hex, { caps: [false, false] }); tip(1, 0, fur); if (extra === 'lynx') stick(b, v, [p(q * 0.66, h + 1, 0), p(q * 0.72, h + 1.25, 0)], z(0.05, 0.02), NOSE); }
    if (ears === 'long') { stick(b, v, [p(q * 0.28, h + 0.5, -0.05), p(q * 0.36, h + 1.05, -0.05), p(q * 0.5, h + 1.55, -0.02)], z(0.14, 0.19, 0.07), fur); stick(b, v, [p(q * 0.29, h + 0.6, 0.08), p(q * 0.37, h + 1.05, 0.1), p(q * 0.48, h + 1.42, 0.06)], z(0.06, 0.09, 0.03), 0xd88a9a); }
    if (ears === 'antlers') { stick(b, v, [p(q * 0.4, h + 0.5, 0), p(q * 0.85, h + 0.85, 0), p(q * 1.35, h + 1.0, 0)], z(0.1, 0.14, 0.2), 0xc89a78); for (const [a, k] of [[0.95, 1.4], [1.25, 1.55], [1.6, 1.4]]) stick(b, v, [p(q * (a - 0.05), h + 0.92, 0), p(q * a, h + k, 0)], z(0.12, 0.05), 0xc89a78); L([q * 0.72, h + 0.32, 0], [0.24, 0.13, 0.13], fur, { fine: 0 }); }
  }
  turned(b, v, [u, d + 0.05 * s], [[0.62, 1.56], [0.8, 1.64], [0.8, 1.8], [0.62, 1.9]].map(([r, k]) => [r * s, y + k * s]), c.main, { sides: 10, glow: 0.06 }); stick(b, v, [p(0.42, 1.66, 0.66), p(0.5, 1.25, 0.82), p(0.46, 0.95, 0.86)], z(0.14, 0.15, 0.17), c.main, { glow: 0.06 }); // a scarf in the shop's colour
  THINGS[look.sells](b, v, ...p(-0.05, 0.98, 1.02), 0.44 * s, c);
}
function mascots(b, view, f, look, seed, first) {
  const c = colours(look); const half = f.width / 2; shop(b, view, f.width, look, seed, { body: mix(c.main, TIMBER, 0.35), trim: c.trim, round: true, show: false });
  const wide = Math.min(f.width - 0.2, 12); board(b, view, look.name, 0, 4.35, wide, Math.min(1.6, 0.95 + wide * 0.08), 0.05, 0.75, { hex: c.main, rim: c.trim, seed, curve: 0.12 }); if (wide < f.width - 2) snow(b, view, -half, half, 4.32, 0, 0.35, 0.34, seed);
  if (!first) return;
  const u = f.width > 9 ? cornerOf(f, 2.6) : 0; const y = 6.3; const out = 1.75; const s = Math.min(1.45, (f.top - y) / 3.6 + 0.35); puff(b, view, plate(u - 1.7, u + 1.7, y - 0.5, y, 0.15), 0, out + 1.35, c.trim, { bevel: 0.12 }); snow(b, view, u - 1.65, u + 1.65, y - 0.05, 0, out + 1.2, 0.2, seed + 3);
  const { o, r, n } = view; const spot = [o[0] + r[0] * u + n[0] * out, o[1] + r[1] * u + n[1] * out]; b.moving([...spot, 0.6], () => animal(b, { o: spot, r, n }, look, 0, y + 0.08, 0, s));
}

/** The name alone, in balloon letters taller than a car, under a load of snow. */
function balloons(b, view, f, look, seed, first) {
  const c = colours(look); const half = f.width / 2; shop(b, view, f.width, look, seed, { body: TIMBER, trim: mix(TIMBER, c.main, 0.5) }); puff(b, view, plate(-half, half, 4.05, 4.45, 0.1), 0, 1.5, mix(TIMBER, c.main, 0.4), { bevel: 0.1 }); snow(b, view, -half, half, 4.42, 0, 1.4, 0.26, seed);
  const g = fit(short(look), f.width - 0.5, Math.min(5.6, f.top - 5.1), 2, 1.95); const bright = look.letters;
  g.lines.forEach((l, i) => { const y = 4.62 + (g.lines.length - 1 - i) * 1.85 * g.size; const deep = Math.min(0.75, g.size * 0.45); write(b, view, l, 0, y, g.size, 0.4, { ink: mix(bright, 0xffffff, 0.12), glow: 0.6, edge: dusk(bright, 0.25), deep, fat: 0.235 }); let k = 0;
    for (const m of l.letters) { const at = (m.x + m.wide / 2 - l.width / 2) * g.size; const h = Math.max(...m.strokes.flat().map((q) => q[1])); const top = m.strokes.flat().filter((q) => q[1] > h - 0.12); const [e, q] = [Math.min(...top.map((t) => t[0])), Math.max(...top.map((t) => t[0]))]; const mid = at + ((e + q) / 2 - m.wide / 2) * g.size; const r = ((q - e) / 2 + 0.2) * g.size; lump(b, view, [mid, y + (h + 0.27 + Math.cos(k * 1.9) * 0.07) * g.size, 0.4 + deep / 2], [r, 0.13 * g.size, deep * 0.62], 'snow', { fine: 1, dents: 0.15 }); k++; } });
  if (first) { const l = fit(short(look).slice(0, 1), 9, 9); const s = Math.min(1.9, (f.top - 7.2) / 1.9); const v = along(view, cornerOf(f, 0.7)); const y = Math.min(9.6, f.top - s * 1.6); const m = 0.9 + s * 0.6; stick(b, v, [[0.12, y + s * 0.9, 0], [m, y + s * 0.9, 0]], 0.09, TIMBER); for (const q of [1, -1]) write(b, { o: v.o, r: v.r.map((a) => a * q), n: v.n.map((a) => a * q) }, l.lines[0], m * q, y, s, 0, { ink: mix(bright, 0xffffff, 0.12), glow: 0.6, edge: dusk(bright, 0.25), deep: 0.35, fat: 0.235, hop: 0 }); }
}

/** Quiet: dark timber and warm windows like the rest of the street, and big paper lanterns in the shape of what is sold. */
function lanterns(b, view, f, look, seed, first) {
  const c = colours(look); const half = f.width / 2; const wood = mix(TIMBER, c.main, 0.22); shop(b, view, f.width, look, seed, { body: wood, trim: mix(wood, 0x8a78b8, 0.25), round: true, show: false, bay: 3.2 });
  puff(b, view, plate(-half, half, 4.1, 5.5, 0.1), 0, 0.5, wood, { bevel: 0.08 }); snow(b, view, -half - 0.05, half + 0.05, 5.47, 0, 0.6, 0.45, seed); const g = fit(look.name, Math.min(f.width - 1.4, 9), 1.25); write(b, view, g.lines[0], 0, 4.8 - 0.62 * g.size, Math.min(0.62, g.size), 0.48, { ink: 0xffdca0, glow: 0.75, edge: 0xc88a5a, deep: 0.05, hop: 0.6, fat: 0.14 });
  const n = Math.max(1, Math.round(f.width / 6)); for (let i = 0; i < n; i++) { const u = -half + ((i + 0.5) / n) * f.width; if (Math.abs(u - (first ? cornerOf(f, 0.9) : 99)) < 2) continue; lantern(b, view, look, u, 6.9, 1.5, 0.62, seed + i); }
  if (first) lantern(b, view, look, cornerOf(f, 0.9), 8.7, 2.3, Math.min(1.45, (f.top - 8) / 2.4), seed);
  for (let i = 0, m = Math.round(f.width / 0.75); i < m; i++) { const t = (i + 0.5) / m; const u = -half + t * f.width; const sag = Math.abs(Math.sin(t * Math.PI * Math.max(1, Math.round(f.width / 4)))) * 0.35; lump(b, view, [u, 3.95 - sag * 0.6, 0.62], 0.09, WARM, { glow: 1, fine: 0 }); }
}
function lantern(b, view, look, u, y, out, s, seed) {
  const v = along(view, u); stick(b, v, [[0.1, y - 0.2, 0], [0.2, y + s * 1.2 + 0.35, 0], [out * 0.6, y + s * 1.2 + 0.7, 0], [out, y + s * 1.2 + 0.45, 0]], 0.07, TIMBER); stick(b, v, [[out, y + s * 1.2 + 0.45, 0], [out, y + s * 0.9, 0]], 0.035, TIMBER);
  const { face } = b; b.face = (w, ps, hex, glow) => face.call(b, w, ps, mix(hex, 0xffb050, 0.18), Math.max(0.78, glow)); thing(b, v, look, out, y, 0, s); b.face = face; halo(b, v, out, y, 0, s * 3.4, mix(look.spill, 0x402010, 0.35));
}

/** draw: how a wall is dressed. spill: how strongly it lights the snow. */
export const STYLES = {
  toybox: { draw: toybox, spill: 0.8 }, crooked: { draw: crooked, spill: 0.8 }, giant: { draw: giant, spill: 0.9 },
  animals: { draw: mascots, spill: 0.8 }, balloons: { draw: balloons, spill: 1 }, lanterns: { draw: lanterns, spill: 0.9 },
};
