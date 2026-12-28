// The big towers downtown, the CHUM and the Ring. Their blocks are the measured ones (map.json, "blocks": [from, to, outline]);
// the skin, the top and the lights are by hand, from photos. Windows are worked out in the shader: a tower costs a few hundred triangles.
import * as THREE from 'three';
import { propMaterial } from './models.js';
import { C, TAU, Shape, round, rect } from './shape.js';

/** Window patterns. cell: metres; open: the glass part of a cell; pane: its colour; lit: share of cells lit; kind: 0 square, 1 half-moon, 2 slanted. */
const SKINS = {
  glass: { cell: [2.8, 3.8], open: [0.9, 0.84], pane: 0x3a4584, lit: 0.17 },
  teal: { cell: [2.4, 3.9], open: [0.86, 0.9], pane: 0x2c5a78, lit: 0.2 },
  ice: { cell: [3, 4], open: [0.94, 0.9], pane: 0x5d7fc4, lit: 0.14 },
  fins: { cell: [2.2, 3.8], open: [0.56, 0.94], pane: 0x241f45, lit: 0.18 },
  bands: { cell: [3, 3.9], open: [1.02, 0.5], pane: 0x211c40, lit: 0.24 },
  grid: { cell: [3.4, 3.8], open: [0.56, 0.6], pane: 0x231c42, lit: 0.22 },
  slabs: { cell: [3.6, 3.3], open: [0.96, 0.7], pane: 0x3b4278, lit: 0.24 },
  frames: { cell: [3.2, 6.6], open: [0.72, 0.9], pane: 0x272a5c, lit: 0.26 },
  moon: { cell: [4.1, 3.6], open: [0.74, 0.72], pane: 0x2a2148, lit: 0.34, kind: 1 },
  slant: { cell: [3.4, 3.3], open: [0.94, 0.84], pane: 0x2d3b72, lit: 0.2, kind: 2 },
  strips: { cell: [9, 1.5], open: [0.9, 0.5], pane: 0x6a648e, lit: 0 },
  ward: { cell: [4.4, 4.2], open: [0.7, 0.62], pane: 0x41699c, lit: 0.42, cool: 0.45 },
};
const NAMES = Object.keys(SKINS); const id = (name) => NAMES.indexOf(name);

const windows = /* glsl */`
  float roll(vec3 p) { p = fract(p * vec3(.1031, .1130, .0973)); p += dot(p, p.yzx + 33.33); return fract((p.x + p.y) * p.z); }
  vec3 facade(vec3 body, inout vec3 shine) {
    int k = int(vWall.z + .5); vec4 a = skinA[k], b = skinB[k], c = skinC[k];
    vec2 g = vec2(vWall.x, vWall.y - 5.0) / a.xy, w = fwidth(g), i = floor(g), at = fract(g), f = abs(at - .5) * 2.0;
    vec2 edge = smoothstep(a.zw + w, a.zw - w, f); float window = edge.x * edge.y;
    if (c.x > .5 && c.x < 1.5) { vec2 q = vec2((at.x - .5) * 2.0 / a.z, (at.y - .16) / a.w); float e = max(w.x, w.y) * 1.5; window = smoothstep(1.0 + e, 1.0 - e, length(q)) * smoothstep(-e, e, q.y); }
    if (c.x > 1.5) { float d = fract((vWall.x + vWall.y * .55) / 17.0); window *= 1.0 - step(d, .13); } // pale lines that climb across the glass
    float n = roll(vec3(i + 400.0, vWall.w)), on = step(1.0 - b.w, n), tint = fract(n * 57.0);
    vec3 lamp = mix(mix(vec3(.95, .40, .14), vec3(1.0, .70, .28), tint), vec3(.45, .70, 1.0), step(tint, c.y));
    float far = smoothstep(.45, 1.1, max(w.x, w.y)), share = min(1.0, a.z) * min(1.0, a.w) * (c.x > .5 && c.x < 1.5 ? .7 : 1.0);
    vec3 col = mix(mix(body, b.rgb, window), mix(body, b.rgb, share), far);
    shine += lamp * mix(window * on * mix(1.1, .8, at.y), share * b.w, far);
    if (vWall.y < 5.0) { // the lobby: tall panes of light between posts
      float s = fract(vWall.x / 4.2), glass = step(.06, s) * step(s, .94) * step(.4, vWall.y) * step(vWall.y, 4.2);
      col = body * .8; shine = vec3(1.0, .66, .30) * glass * .8 * step(.3, roll(vec3(floor(vWall.x / 4.2), vWall.w, 9.0)));
    }
    return col;
  }
`;

/** The landmarks' material with facades on top. */
export function towerMaterial() {
  const m = propMaterial(); const before = m.onBeforeCompile; const rgb = (hex) => new THREE.Color(hex); const list = Object.values(SKINS); const n = list.length;
  m.onBeforeCompile = (s) => {
    before(s);
    s.uniforms.skinA = { value: list.map((q) => new THREE.Vector4(...q.cell, ...q.open)) }; s.uniforms.skinB = { value: list.map((q) => { const c = rgb(q.pane); return new THREE.Vector4(c.r, c.g, c.b, q.lit); }) }; s.uniforms.skinC = { value: list.map((q) => new THREE.Vector4(q.kind ?? 0, q.cool ?? 0.08, 0, 0)) };
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 wall; varying vec4 vWall;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvWall = wall;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vWall; uniform vec4 skinA[${n}], skinB[${n}], skinC[${n}];\n${windows}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nvec3 shine = vec3(0.0); if (vWall.z > -.5) diffuseColor.rgb = facade(diffuseColor.rgb, shine);')
      .replace('totalEmissiveRadiance +=', 'totalEmissiveRadiance += shine; totalEmissiveRadiance +=');
  };
  m.customProgramCacheKey = () => 'towers'; return m;
}

const reach = (ring) => { const f = ring.map((p) => p[0]); const r = ring.map((p) => p[1]); return [Math.min(...f), Math.max(...f), Math.min(...r), Math.max(...r)]; };
/** Draws the measured blocks. look(from, to, outline) returns [wall colour, skin, roof colour], or nothing to leave a block out. */
function draw(blocks, look) { const s = new Shape(); for (const [a, b, ring] of blocks) { const l = look(a, b, ring); if (l) s.facade(ring, a, b, l[0], id(l[1]), l[2] ?? C.snow); } return s; }
/** A line of light round an outline. */
function line(s, ring, y, hex, r = 0.35, glow = 1) { ring.forEach(([x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; if (Math.hypot(p - x, q - z) > 0.5) s.bar([x, y, z], [p, y, q], r, hex, glow); }); }
const top = (blocks, wide = 0) => blocks.filter(([, , g]) => { const [a, b, c, d] = reach(g); return (b - a) * (d - c) > wide; }).reduce((m, b) => (b[1] > m[1] ? b : m));
const mast = (s, x, z, from, to, r = 0.7) => { s.lathe(x, z, [[r, from], [r * 0.7, (from + to) / 2], [r * 0.25, to]], 5, [C.white, C.steel]); s.lathe(x, z, [[0, to - 1], [0.8, to], [0, to + 1]], 5, 0xff4860, { glow: 1 }); };
/** A glowing panel on a wall, with a mark on it. */
const sign = (s, x, y, z, nx, nz, w, h, hex, mark) => { s.pane(x + nx * 0.3, y, z + nz * 0.3, nx, nz, w, h, hex, 1); if (mark) s.pane(x + nx * 0.5, y + h * 0.25, z + nz * 0.5, nx, nz, w * 0.4, h * 0.5, mark, 1); };

/** 1000 De La Gauchetière: grey granite and green glass under a long, steep, lit copper-green roof. */
function gauchetiere(ring, blocks) {
  const wall = 0x77709a; const s = draw(blocks, (a) => (a < 160 ? [wall, 'grid', C.pale] : null)); const roof = 0x3f8f96; s.light();
  for (const n of [-1, 1]) { s.facade(rect(n > 0 ? 25.5 : -26.7, n > 0 ? 26.7 : -25.5, -8, 8), 0, 160, roof, id('teal')); s.facade(rect(-7, 7, n > 0 ? 21.8 : -23.3, n > 0 ? 23.3 : -21.8), 5, 160, roof, id('teal')); } // a strip of glass up the middle of every side
  s.light(166, 216, 0.35, 0x8ff0e4); s.facade(rect(-24, 24, -19, 19), 167, 175, wall, id('grid'));
  for (const n of [-1, 1]) { s.face([[n * 24, 175, -18.6], [n * 24, 175, 18.6], [n * 9, 209, 18.6], [n * 9, 209, -18.6]], [n, 0.45, 0], roof, 0.22); s.face([[-24, 175, n * 18.6], [24, 175, n * 18.6], [9, 209, n * 18.6], [-9, 209, n * 18.6]], [0, 0, n], wall); s.pane(0, 170, n * 18.6, 0, n, 9, 36, 0x7fe0dc, 0.75, 'gothic'); }
  s.light(); s.box(-9.3, 9.3, 208.6, 211.5, -18.8, 18.8, roof, C.snow); for (const z of [-18.7, 18.7]) for (const n of [-1, 1]) s.bar([n * 24, 175, z], [n * 9, 209.5, z], 0.45, 0xaef5ea, 1); for (const n of [-1, 1]) s.bar([n * 9.3, 210, -18.7], [n * 9.3, 210, 18.7], 0.45, 0xaef5ea, 1);
  for (const x of [-24.4, 24.4]) for (const z of [-20, 20]) s.box(x - 2, x + 2, 160, 172, z - 2, z + 2, wall, C.snow, 0.2);
  return s;
}
/** 1250 René-Lévesque: a stone slab against a curved blade of glass, a flat disc of a roof and the tall mast. */
function rene1250(ring, blocks) {
  const s = draw(blocks, (a, b) => (a > 170 ? [0x7384c4, 'ice'] : a > 40 ? [0x6c7bb4, 'teal'] : [0x8b84ac, 'grid'])); const [, y, g] = top(blocks); const [a, b, c, d] = reach(g);
  line(s, blocks.find((q) => q[0] > 185 && q[0] < 192)[2], y - 3.6, 0x9ccaff, 0.4); s.box(a + 2, b - 2, y, y + 3, c + 4, d - 4, C.steel); mast(s, (a + b) / 2, (c + d) / 2, y + 3, 226.5, 0.9); return s;
}
/** Tour de la Bourse: a dark bronze shaft that leans in a little, a pale column on each corner, and three dark belts. */
function bourse(ring, blocks) {
  const s = draw(blocks, (a, b, g) => (a < 30 ? [0x6a6088, 'bands'] : null)); const lean = (g, k) => g.map(([x, z]) => [3 + (x - 3) * k, 26 + (z - 26) * k]); const shaft = rect(-18.5, 24.5, 4.5, 47.5);
  const at = (y) => 1 - ((y - 29) / 161) * 0.1; s.facade(lean(shaft, 1), 23, 186.5, 0x3d3354, id('fins'), C.snow, lean(shaft, at(186.5)));
  for (const [a, b] of [[74, 80], [128, 134], [180, 186.7]]) s.prism(lean(shaft, at(a) + 0.012), a, b, 0x1c1636, 0x1c1636);
  for (const [x, z] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const p = (y) => { const k = at(y) + 0.02; return [3 + (x ? 21.5 : -21.5) * k, y, 26 + (z ? 21.5 : -21.5) * k]; }; for (const [a, b, glow] of [[0.5, 60, 0.75], [60, 125, 0.45], [125, 190, 0.2]]) s.bar(p(a), p(b), 1.7, 0xa9c4ff, glow); }
  s.box(-6, 12, 186.5, 190, 17, 35, C.dark); return s;
}
/** Tour CIBC: a slim slate slab with rows of windows, a dark belt, a red sign and a mast. */
function cibc(ring, blocks) {
  const s = draw(blocks, (a) => (a < 5 ? [0x827b9c, 'grid'] : a > 170 ? [C.dark, 'fins'] : [0x6f7496, 'bands'])); const [a, b, c, d] = reach(blocks.find((q) => q[1] > 170 && q[0] < 20)[2]);
  for (const [y0, y1] of [[86, 92], [172, 179.4]]) s.prism(rect(a - 0.25, b + 0.25, c - 0.25, d + 0.25), y0, y1, 0x211a3a, C.snow);
  for (const n of [-1, 1]) { sign(s, n > 0 ? b : a, 173.4, (c + d) / 2, n, 0, 13, 4.4, 0xc42a48, 0xffc25a); sign(s, (a + b) / 2, 173.4, n > 0 ? d : c, 0, n, 10, 4.4, 0xc42a48, 0xffc25a); } mast(s, 2, 3, 184, 225); return s;
}
/** Château Champlain: pale concrete with a half-moon window for every room. People call it the cheese grater. */
function champlain(ring, blocks) {
  const s = draw(blocks, (a) => (a > 100 ? [0x4a3f66, 'fins'] : [0xb4a7c4, 'moon'])); const [, y, g] = top(blocks); const m = reach(g);
  line(s, blocks[0][2], 132.6, 0xffc98a, 0.3); for (const n of [-1, 1]) { sign(s, n > 0 ? m[1] : m[0], y - 4.6, 0, n, 0, 9, 3.4, 0xe0324c, C.bulb); sign(s, 0, y - 4.6, n > 0 ? m[3] : m[2], 0, n, 9, 3.4, 0xe0324c, C.bulb); } return s;
}
/** The three Tours des Canadiens: near-black glass by the arena. Each carries one of the team's colours along its roof (my own touch). */
const canadiens = (hex, wall, skin) => (ring, blocks) => {
  const s = draw(blocks, (a, b) => (b < 60 ? [0x3b3659, 'strips'] : a > 150 ? [C.dark, 'fins'] : [wall, skin])); for (const b of blocks) if (b[1] > 140 && b[0] < 150) line(s, b[2], b[1] + 0.3, hex, 0.5); const t = top(blocks); line(s, t[2], t[1] + 0.3, hex, 0.5); return s;
};
/** National Bank Place: a smooth teal-blue slab over a glass hall, its lower half bulging out over the park, a red flag at the top. */
function nationale(ring, blocks) {
  const s = draw(blocks, (a, b) => (b > 100 ? [0x40688c, 'teal'] : [0x54789c, 'ice'])); const [, y, g] = top(blocks); const [a, b, c, d] = reach(g);
  s.facade(rect(a + 4, b - 6, c - 0.4, c + 1), 20, 110, 0x4c78a0, id('teal'), C.snow, rect(a + 4, b - 6, c - 0.1, c + 1)); s.facade([[b - 1, c + 1], [b + 7, c + 1], [b + 7, d - 1], [b - 1, d - 1]], 20, 108, 0x54789c, id('teal'), C.snow, [[b - 1, c + 1], [b + 0.2, c + 1], [b + 0.2, d - 1], [b - 1, d - 1]]);
  s.box(a, b, y, y + 0.6, c, d, C.dark); line(s, g, y + 0.6, 0x9fd4ff, 0.35); const flag = (x, z, nx, nz) => { sign(s, x, y - 11, z, nx, nz, 8.5, 8, 0xe32438); const [ux, uz] = [-nz, nx]; s.face([[-2.6, 1.6], [2.8, 4], [-2.6, 6.4]].map(([u, v]) => [x + nx * 0.6 + ux * u, y - 11 + v, z + nz * 0.6 + uz * u]), [nx, 0, nz], C.bulb, 1); };
  flag(b, 0, 1, 0); flag(a, 0, -1, 0); flag(b - 9, d, 0, 1); flag(b - 9, c, 0, -1); sign(s, 60.2, 9, 2, 1, 0, 20, 5, 0xe32438); return s;
}
/** Victoria sur le Parc: a white tower with a balcony line on every floor, on a base of bronze and stone. */
function victoria(ring, blocks) { const s = draw(blocks, (a, b) => (b > 100 ? [0xbcb4d4, 'slabs'] : b > 25 ? [0x8c7a86, 'fins'] : [0x9a7060, 'frames'])); const t = top(blocks); s.prism(t[2], 200, 201.5, 0x8c7a86); line(s, t[2], 201.6, 0xffdca0, 0.35); return s; }
/** Skyla: dark glass in a white frame that wraps over the top. */
function skyla(ring, blocks) { const s = draw(blocks, () => [0x4a4a78, 'frames']); const [, y, g] = blocks[0]; for (const [x, z] of g) s.bar([x, 5, z], [x, y + 3, z], 0.8, C.white); line(s, g, y + 2.6, C.white, 0.9, 0.35); return s; }
/** Maestria: twin towers of blue glass, pale lines climbing across them, joined by a bridge in the sky. */
function maestriaA(ring, blocks) { const s = draw(blocks, () => [0xa8b0dc, 'slant']); line(s, blocks[0][2], blocks[0][1] + 0.3, 0xcfe0ff, 0.4); return s; }
function maestriaB(ring, blocks) {
  const s = maestriaA(ring, blocks); s.light(); s.box(19, 30, 92, 104, -25, -7, 0x4a5a94, C.snow); s.pane(30, 93, -16, 1, 0, 14, 4, C.warm, 0.9); s.pane(30, 98.4, -16, 1, 0, 14, 4, C.warm, 0.75); s.pane(19, 93, -16, -1, 0, 14, 4, C.warm, 0.9); s.pane(19, 98.4, -16, -1, 0, 14, 4, C.warm, 0.75); return s;
}
/** 1 Square Phillips: three thin slabs side by side, each stepping higher than the last. */
function phillips(ring, blocks) { const s = draw(blocks, (a, b) => [b > 195 ? 0xc3bcdc : b > 160 ? 0x8f8ab4 : 0xb0a8cc, b > 160 && b < 195 ? 'glass' : 'slabs']); for (const [, y, g] of blocks) if (y > 100) line(s, g, y + 0.3, 0xd6e4ff, 0.35); return s; }
/** Maison Manuvie: pale glass with a green sign, and a glass box over the entrance. */
function manuvie(ring, blocks) { const s = draw(blocks, (a, b) => (b < 25 ? [0x8790c4, 'glass'] : [0x8fa4dc, 'ice'])); const [, y, g] = top(blocks); const [a, b, c, d] = reach(g); for (const n of [-1, 1]) { sign(s, n > 0 ? b : a, y - 7, c + 9, n, 0, 12, 3.6, 0x35d07c); sign(s, a + 9, y - 7, n > 0 ? d : c, 0, n, 12, 3.6, 0x35d07c); } line(s, g, y + 0.3, 0xbfe0ff, 0.35); return s; }
/** The Deloitte Tower: two leaning halves of ice-blue glass with a dark slit between them, cut at a slant on top. */
function deloitte(ring, blocks) {
  const s = draw(blocks, (a, b) => (a > 100 ? null : b < 25 ? [0x5f6ca4, 'glass'] : [0x6c8cd0, 'ice'])); const wall = 0x6c8cd0;
  for (const [z0, z1, h0, h1] of [[-27, -1.2, 124.5, 130], [1.2, 21.8, 139, 127]]) { const [x0, x1] = [-19, 20.6]; const p = [[x0, z0, h0], [x1, z0, h0], [x1, z1, h1], [x0, z1, h1]]; p.forEach(([x, z, h], i) => { const [q, w, k] = p[(i + 1) % 4]; const o = i === 0 ? [0, 0, -1] : i === 1 ? [1, 0, 0] : i === 2 ? [0, 0, 1] : [-1, 0, 0]; s.face([[x, 123, z], [q, 123, w], [q, k, w], [x, h, z]], o, wall); s.bar([x, h, z], [q, k, w], 0.3, 0xcfe4ff, 1); }); s.face(p.map(([x, z, h]) => [x, h, z]), [0, 1, 0], C.snow); }
  for (const [x, n] of [[21.9, 1], [-21, -1]]) { s.pane(x, 20, 0, n, 0, 2.4, 105, 0x15122e); s.pane(x + n * 0.1, 21, 0, n, 0, 0.5, 103, 0x9fc4ff, 0.9); } s.disc(20.8, 129, 6, 1, 0, 1.6, 0x7ff06a, 1); return s;
}
/** Tour KPMG: rose-coloured glass behind the cathedral, stepping in towards two pointed gables, like a church of its own. */
function kpmg(ring, blocks) {
  const wall = 0xa8748c; const s = draw(blocks, (a, b) => (a > 134 ? null : [wall, a < 5 ? 'grid' : 'glass', 0xc08aa0])); s.light(130, 156, 0.4, 0xffc4a0);
  s.box(-9, 9, 134, 139, -20, 13, wall, 0xc08aa0); s.gable(-9, 9, -20, 13, 139, 152, 'z', 0xc07c94, wall); for (const z of [-12, 5]) s.gable(-14, 14, z - 5, z + 5, 134.8, 148, 'x', 0xc07c94, wall);
  s.light(); for (const [x, n] of [[14, 1], [-14, -1]]) for (const z of [-12, 5]) s.pane(x, 135.4, z, n, 0, 4.4, 9.6, 0xffc4a4, 0.95, 'gothic'); s.bar([0, 151.6, -20], [0, 151.6, 13], 0.35, 0xffd8c0, 1); return s;
}
/** 1501 McGill College: a granite shaft whose shoulders step up to a green pyramid, lit at night. */
function mcgill1501(ring, blocks) {
  const s = draw(blocks, (a, b) => (a < 100 ? [0x857aa0, 'grid'] : null)); const roof = 0x5fae9c; s.light(128, 160, 0.45, 0xe8ffd8); const steps = [[129.3, 134, 17], [134, 139.5, 13.6], [139.5, 144, 10.4]]; for (const [y0, y1, r] of steps) s.box(3 - r, 3 + r, y0, y1, -r, r, 0x9a90b4, roof, 0.06);
  s.lathe(3, 0, [[14.2, 144], [0, 160]], 4, roof); s.light(); for (const [y0, , r] of steps) line(s, rect(3 - r, 3 + r, -r, r), y0 + 0.4, 0xffe6b0, 0.3); mast(s, 3, 0, 158, 168, 0.4); return s;
}
/** Hydro-Québec: green glass between pale stone ends, and the big orange Q that watches over the festival grounds. */
function hydro(ring, blocks) {
  const s = draw(blocks, (a, b, g) => { const [, , c, d] = reach(g); return b > 100 && d - c > 40 && a < 105 ? [0x4f9c94, 'bands'] : [0xa69dbc, 'grid']; }); const main = blocks.filter((q) => { const [, , c, d] = reach(q[2]); return d - c > 45; }).reduce((m, b) => (b[1] > m[1] ? b : m)); const [a, b, c, d] = reach(main[2]); const y = main[1];
  s.box(a - 0.3, b + 0.3, y - 1, y + 9, c + 1, d - 1, 0xb8afcc); for (const n of [-1, 1]) { const x = n > 0 ? b + 0.3 : a - 0.3; s.disc(x, y + 4.2, 0, n, 0, 3.9, 0xff8a24, 1, 18, 0.3); s.disc(x, y + 4.2, 0, n, 0, 2.3, 0x4a3f66, 0, 18, 0.45); s.bar([x + n * 0.6, y + 3, n * -1.4], [x + n * 0.6, y + 0.4, n * -3.6], 0.65, 0xff8a24, 1); } return s;
}
/** Complexe Desjardins: three grey towers with cut corners round a covered square, washed in the bank's green from the top down. */
function desjardins(ring, blocks) {
  const green = 0x24f08a; const tops = [[34, 82, 15, 63, 146.8], [17, 65, -66, -18, 121.4], [-64, -17, -85, -37, 99.3]]; const s = new Shape();
  for (const [a, b, g] of blocks) {
    const [f0, f1, r0, r1] = reach(g); const t = tops.find((q) => Math.abs(q[0] - f0) < 3 && Math.abs(q[3] - r1) < 3 && a > 20); if (!t) { s.facade(g, a, b, b < 30 ? 0x847a9e : 0x91829c, id(b < 30 ? 'bands' : 'grid')); continue; }
    const cut = Math.max(a, t[4] - 46); if (a < cut) s.facade(g, a, Math.min(b, cut), 0x6d6590, id('grid')); if (b > cut) { s.flood = null; s.wash = [t[4] - 46, t[4]]; washed(s, g, cut, b, 0x6d6590, green); }
  }
  for (const [f0, f1, r0, r1, y] of tops) { const g = rect(f0 + 4, f1 - 4, r0 + 4, r1 - 4); s.prism(g, y, y + 4, 0x2fae74, C.snow); line(s, blocks.find((q) => { const e = reach(q[2]); return Math.abs(e[0] - f0) < 3 && Math.abs(e[3] - r1) < 3 && Math.abs(q[1] - y) < 1; })[2], y + 0.5, green, 0.6); for (const n of [-1, 1]) { const m = (r0 + r1) / 2; const x = n > 0 ? f1 - 4 : f0 + 4; const p = (k, u) => Array.from({ length: 6 }, (_, i) => { const q = (i / 6) * TAU + TAU / 12; return [x + n * u, y + 7 + Math.sin(q) * k, m + Math.cos(q) * k]; }); s.face(p(5, 0.3), [n, 0, 0], green, 1); s.face(p(3.4, 0.5), [n, 0, 0], C.bulb, 1); } s.box(f0 + 14, f1 - 14, y + 4, y + 11.6, r0 + 14, r1 - 14, C.dark); }
  return s;
}
/** Walls lit from above in one colour, fading downwards. The floodlight of a Shape fades upwards, so this turns it over. */
function washed(s, ring, y0, y1, hex, lamp) { const [from, to] = s.wash; const mix = (y) => new THREE.Color(hex).lerp(new THREE.Color(lamp), 0.75 * ((y - from) / (to - from)) ** 1.3).getHex(); const n = Math.max(1, Math.round((y1 - y0) / 9)); for (let k = 0; k < n; k++) { const [a, b] = [y0 + ((y1 - y0) * k) / n, y0 + ((y1 - y0) * (k + 1)) / n]; const from0 = s.g.length; s.facade(ring, a, b, mix((a + b) / 2), id('grid'), k === n - 1 ? C.snow : null); const glow = 0.7 * (((a + b) / 2 - from) / (to - from)) ** 1.3; for (let i = from0; i < s.g.length; i++) if (s.w[i * 4 + 2] >= 0) s.g[i] = glow; } }
/** L'Avenue: black glass and white frames beside the arena. */
function avenue(ring, blocks) { const s = draw(blocks, (a, b) => (b < 25 ? [0xa9a0c4, 'frames'] : a > 170 ? [C.white, 'strips'] : [0x3a3860, 'slabs'])); const t = top(blocks); line(s, t[2], t[1] + 0.3, 0xdce8ff, 0.4); return s; }
/** 500 Place d'Armes: the black slab that faces the basilica. */
function placedarmes(ring, blocks) { const s = draw(blocks, () => [0x2b2444, 'fins']); const g = blocks[0][2]; s.prism(g.map(([x, z]) => [x * 1.01, z * 1.01]), 126, 133.2, 0x1a1532); line(s, g, 125.6, 0x8f9cff, 0.3); return s; }
/** The old Royal Bank tower on Saint-Jacques: limestone in steps, with a lit lantern floor on top. */
function royale(ring, blocks) { const s = draw(blocks, (a, b) => [0xa89cb8, a > 90 ? 'frames' : 'grid']); s.light(100, 114, 0.6); s.lathe(0, -1, [[15, 106], [6, 115], [0, 119]], 4, C.copper); s.light(); for (const b of blocks) if (b[1] > 90 && b[1] < 106) line(s, b[2], b[1] + 0.4, C.gold, 0.35); return s; }
/** The old Radio-Canada tower: a brown six-sided shaft with the broadcaster's burst of circles near the top. */
function radiocanada(ring, blocks) {
  const s = draw(blocks, (a) => (a > 90 ? [C.dark, 'fins'] : [0x6c4f5c, 'fins'])); for (const [x, n] of [[20, 1], [-20, -1]]) { const at = (y, z, r, hex) => s.disc(x + n * 3, y, z, n, 0, r, hex, 1, 10, 0.3); s.box(Math.min(x, x + n * 3), Math.max(x, x + n * 3), 85, 101, -8, 8, 0x3a2c44); at(93, 0, 2, 0xff5a3c); for (let k = 0; k < 8; k++) { const a = (k / 8) * TAU; at(93 + Math.sin(a) * 3.9, Math.cos(a) * 3.9, 1.3, 0xff7a44); at(93 + Math.sin(a) * 6.3, Math.cos(a) * 6.3, 0.8, 0xffa860); } } return s;
}
/** The CHUM: blue glass and pale panels over whole blocks, the copper drop of the amphitheatre, a copper bridge, and the church steeple they kept. */
function chum(ring, blocks) {
  const copper = 0xb8683f; const drop = blocks.find(([a, b, g]) => { const r = reach(g); return b < 25 && r[0] > 50 && r[3] > 50; })[2];
  const s = draw(blocks, (a, b, g) => { const [f0, f1, r0] = reach(g); if (g === drop) return null; if (r0 < -78) return [0x9a90a8, 'grid']; if (a === 0 && b < 20) return [0x5f6fa0, 'glass']; if (f0 > 110 || (b > 95 && a > 90)) return [0xb0aacb, 'ward']; if (f0 > 45) return [0x4c74ac, 'ice']; if (f1 < -60) return [0xaaa3c6, 'ward']; return a < 50 ? [0x5b7cb4, 'ice'] : [0xb9b3d2, 'ward']; });
  const grow = (k) => { const [a, b, c, d] = reach(drop); const [m, n] = [(a + b) / 2, (c + d) / 2]; return drop.map(([x, z]) => [m + (x - m) * k, n + (z - n) * k]); };
  s.facade(grow(0.9), 0, 5.4, 0x3a4068, id('glass'), null); s.light(4, 24, 0.55, 0xffa050); s.prism(drop, 5, 19.8, copper, null); s.light(); s.prism(grow(0.97), 19.4, 19.6, copper, 0xa89ac0); s.face([...grow(0.99)].map(([x, z]) => [x, 5, z]), [0, -1, 0], C.dark); line(s, drop, 5.1, 0xffb060, 0.25);
  s.light(6, 13, 0.6, 0xffb060); s.box(48, 62, 7, 12.4, 36, 41, copper); s.box(41, 47, 17, 23, -75, -52, copper); s.light(); for (const n of [-1, 1]) for (let k = 0; k < 6; k++) s.pane(44 + n * 3, 18.4, -56 - k * 3.2, n, 0, 2, 3.2, C.warm, 0.9); for (const [z, n] of [[36, -1], [41, 1]]) s.pane(53, 8.4, z, 0, n, 7, 2.6, C.warm, 0.9);
  for (const [x, z, nx, nz] of [[49.4, -30, 1, 0], [-30, 54, 0, 1], [-49.4, -20, -1, 0]]) { s.pane(x + nx * 0.2, 84, z + nz * 0.2, nx, nz, 13, 13, 0x2f6cff, 1); const q = (u, v, w, h) => s.face([[u, v], [u + w, v], [u + w, v + h], [u, v + h]].map(([a, b]) => [x + nx * 0.6 - nz * a, 84 + b, z + nz * 0.6 + nx * a]), [nx, 0, nz], C.bulb, 1); q(-4, 2.5, 2, 8); q(2, 2.5, 2, 8); q(-2, 5.5, 4, 2); } // the blue H of a hospital
  const [x, z] = [-36.5, 47]; s.light(0, 40, 0.65); s.prism([[x - 3.4, z - 3.4], [x + 3.4, z - 3.4], [x + 3.4, z + 3.4], [x - 3.4, z + 3.4]], 0, 25, C.stone); s.light(); s.box(x - 3.9, x + 3.9, 16, 16.8, z - 3.9, z + 3.9, C.trim); s.box(x - 3.9, x + 3.9, 25, 26, z - 3.9, z + 3.9, C.trim);
  for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { s.pane(x + nx * 3.4, 0.4, z + nz * 3.4, nx, nz, 2.8, 5.6, C.warm, 0.9, 'gothic'); s.pane(x + nx * 3.4, 17.6, z + nz * 3.4, nx, nz, 2.6, 6.6, C.warm, 0.95, 'gothic'); s.pane(x + nx * 3.4, 8.6, z + nz * 3.4, nx, nz, 1.8, 5, C.pane, 0, 'gothic'); s.lathe(x + (nx - nz) * 3.3, z + (nz + nx) * 3.3, [[0.8, 25], [0, 31]], 4, C.trim); }
  s.lathe(x, z, [[3.7, 26], [1.4, 36], [0, 48]], 8, [C.tin, C.tin]); s.bar([x, 47.6, z], [x, 50.4, z], 0.12, C.gold, 0.7); s.bar([x, 49.4, z - 0.8], [x, 49.4, z + 0.8], 0.12, C.gold, 0.7); return s;
}
/** The Ring at Place Ville Marie: a steel hoop between two buildings, lit green. The real one is 30 m across; the gap in the map takes 25. */
export function ringModel() {
  const s = new Shape(); const [R, r, y, n, m] = [12.1, 0.55, 17.4, 48, 8]; const at = (i, k) => { const a = (i / n) * TAU; const b = (k / m) * TAU; const q = R + Math.cos(b) * r; return [Math.sin(b) * r, y + Math.sin(a) * q, Math.cos(a) * q]; };
  for (let i = 0; i < n; i++) for (let k = 0; k < m; k++) { const a = ((i + 0.5) / n) * TAU; const b = ((k + 0.5) / m) * TAU; const inside = Math.cos(b) < -0.3; s.face([at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)], [Math.sin(b), Math.sin(a) * Math.cos(b), Math.cos(a) * Math.cos(b)], inside ? 0x5affb0 : 0x36d98c, inside ? 1 : 0.7); }
  for (const n2 of [-1, 1]) for (const a of [0.5, -0.5]) s.bar([0, y + Math.sin(a) * R, n2 * Math.cos(a) * R], [0, y + Math.sin(a) * (R + 3), n2 * (Math.cos(a) * R + 4)], 0.12, C.steel); return s;
}

export const TOWERS = { gauchetiere, rene1250, bourse, cibc, champlain, canadiens1: canadiens(0xff3c54, 0x37345c, 'slabs'), canadiens2: canadiens(0xf6f3ff, 0x4a4f86, 'glass'), canadiens3: canadiens(0x4f7bff, 0x34315a, 'frames'), nationale, victoria, skyla, maestriaA, maestriaB, phillips, manuvie, deloitte, kpmg, mcgill1501, hydro, desjardins, avenue, placedarmes, royale, radiocanada, chum };
