// The Olympic Stadium and the leaning Montreal Tower, as they stood with the white fabric roof on.
// Main shapes from the 2023 laser scan (1 m), smoothed by hand; fronts, undersides, windows and lights from photos.
// Both share one origin, the middle of the stadium: +x runs along the axis from the tower's tail over the field, +z to its right.
import { C, TAU, Shape, chance } from './shape.js';

const WHITE = 0xd6cfea; const GLASS = 0x26305e; const GREEN = 0x4fa391;
/** Reads a table [[x, value], ...] with straight lines between, softened a little. */
const read = (table) => {
  const at = (x) => { const i = Math.max(1, Math.min(table.length - 1, table.findIndex((p) => p[0] >= x) < 0 ? table.length - 1 : table.findIndex((p) => p[0] >= x))); const [[a, p], [b, q]] = [table[i - 1], table[i]]; return p + (q - p) * Math.max(0, Math.min(1, (x - a) / (b - a))); };
  return (x, soft = 0) => (soft ? (at(x - soft) + at(x) * 2 + at(x + soft)) / 4 : at(x));
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);

// Height of the stadium's shell by the way in from its edge (0) to the edge of the fabric roof (1), about 60 m.
const SHELL = read([[0, 14], [0.02, 17], [0.05, 20.5], [0.1, 23.5], [0.17, 26.5], [0.27, 30], [0.4, 33.5], [0.6, 37.5], [0.8, 40], [1, 41.5]]);
const ROOF = [[1, 43], [0.93, 46], [0.78, 51], [0.6, 55], [0.4, 57.6], [0.2, 59.3]]; // share of the way to its edge, height
const HOLE = [87, 70]; const BAYS = 38; // 34 ribs stand free, the last four are the feet of the tower
const roofAt = (a, share, y) => [Math.cos(a) * HOLE[0] * share, y, Math.sin(a) * HOLE[1] * share];

export function stadium(ring) {
  const s = new Shape(); const hull = outside(ring);
  const edge = (a) => { // where a line from the middle leaves the outline
    const [c, d] = [Math.cos(a), Math.sin(a)]; let far = 0;
    hull.forEach(([x, z], i) => { const [p, q] = hull[(i + 1) % hull.length]; const [u, w] = [p - x, q - z]; const k = c * w - d * u; if (Math.abs(k) < 1e-9) return; const t = (x * w - z * u) / k; const m = (x * d - z * c) / k; if (m >= -1e-6 && m <= 1 + 1e-6) far = Math.max(far, t); });
    return [c * far, 0, d * far];
  };
  const spokes = Array.from({ length: BAYS }, (_, k) => { const a = ((k + 0.5) / BAYS) * TAU; return { a, out: edge(a), inn: roofAt(a, 1, 0) }; });
  const on = ({ out, inn }, way, y) => { const p = mix(out, inn, way); p[1] = y; return p; };
  const light = (k = 0.3) => s.light(0, 130, k, 0xe6e0ff);
  spokes.forEach((p, k) => {
    const q = spokes[(k + 1) % BAYS]; const mid = (p.a + q.a + (k === BAYS - 1 ? TAU : 0)) / 2; const [c, d] = [Math.cos(mid), Math.sin(mid)];
    const quad = (w0, y0, w1, y1, hex, glow = 0, up = 0.5) => s.face([on(p, w0, y0), on(q, w0, y0), on(q, w1, y1), on(p, w1, y1)], [c, up, d], hex, glow);
    const post = (a, b, w, y0, y1, hex, glow) => { const at = (t, y) => { const e = mix(on(p, w, y), on(q, w, y), t); return [e[0] + c * 0.15, y, e[2] + d * 0.15]; }; s.face([at(a, y0), at(b, y0), at(b, y1), at(a, y1)], [c, 0, d], hex, glow); };
    s.light(); quad(0.022, 0, 0.022, 5, C.dark, 0, 0); // the ground floor, set back under the shell
    for (let i = 0; i < 3; i++) { const lit = chance(k, i, 4) < 0.75; post(0.09 + i * 0.29, 0.33 + i * 0.29, 0.022, 0.5, 4, lit ? C.warm : C.pane, lit ? 0.8 : 0); }
    light(0.4); quad(0.022, 5, 0.004, 5.2, C.trim, 0, -1); quad(0.004, 5.2, 0.004, 7.4, WHITE, 0, 0); quad(0.004, 7.4, 0.03, 8, C.pale);
    s.light(); quad(0.03, 8, 0.03, 13, GLASS, 0.12, 0); for (let i = 0; i < 4; i++) if (chance(k, i, 9) < 0.4) post(0.06 + i * 0.225, 0.26 + i * 0.225, 0.03, 8.6, 12.4, C.cool, 0.5);
    light(0.4); quad(0.03, 13, 0.006, 13, C.stone, 0, -1); quad(0.006, 13, 0.006, 14.6, WHITE, 0, 0);
    const steps = [0.03, 0.09, 0.18, 0.32, 0.5]; quad(0.006, 14.6, steps[0], SHELL(steps[0]) - 2.6, WHITE);
    for (let i = 0; i + 1 < steps.length; i++) quad(steps[i], SHELL(steps[i]) - 2.6, steps[i + 1], SHELL(steps[i + 1]) - 2.6, WHITE);
    s.light(); quad(0.5, SHELL(0.5) - 2.6, 0.52, SHELL(0.52) - 1.6, C.pale); quad(0.52, SHELL(0.52) - 1.6, 0.74, SHELL(0.74) - 2, GREEN, 0.3); quad(0.74, SHELL(0.74) - 2, 0.96, SHELL(0.96) - 2, GREEN, 0.42);
    light(0.3); quad(0.96, SHELL(0.96) - 2, 0.96, 42.6, C.pale, 0, 0); quad(0.96, 42.6, 1.02, 43, C.trim, 0, 1);
  });
  // The ribs: a pointed foot, a bulge over the glass, then a long bend up to the ring.
  const way = [[0.03, 0], [0.012, 5], [0, 10], [0.002, 14.5], ...[0.02, 0.05, 0.11, 0.2, 0.34, 0.52, 0.75, 1].map((w) => [w, SHELL(w)])];
  const thick = [0.9, 1.4, 2.1, 2.2, 2.2, 2.1, 2, 1.9, 1.7, 1.5, 1.4, 1.3];
  spokes.forEach((p, k) => {
    if (Math.abs(p.a - Math.PI) < 0.34) return; const [tx, tz] = [-Math.sin(p.a), Math.cos(p.a)]; light(0.45);
    const at = (i, side, deep) => { const [w, y] = way[i]; const flat = i < 4; const e = on(p, w + (deep && flat ? 0.05 : 0), y - (deep && !flat ? 3.4 : 0)); return [e[0] + tx * side * thick[i], e[1], e[2] + tz * side * thick[i]]; };
    for (let i = 0; i + 1 < way.length; i++) {
      const flat = i < 3; s.face([at(i, -1), at(i, 1), at(i + 1, 1), at(i + 1, -1)], flat ? [Math.cos(p.a), 0, Math.sin(p.a)] : [Math.cos(p.a) * 0.5, 1, Math.sin(p.a) * 0.5], flat ? WHITE : i > 5 ? C.snow : WHITE);
      for (const n of [-1, 1]) s.face([at(i, n), at(i + 1, n), at(i + 1, n, 1), at(i, n, 1)], [tx * n, 0, tz * n], C.pale);
    }
  });
  // The fabric roof: a quilt of little tents, pulled up where the cables hold it.
  light(0.2); const sides = BAYS * 2; const top = (i, j) => { const [r, y] = ROOF[i]; const peak = i && (i % 2 ? j % 4 === 0 : j % 4 === 2); return roofAt(((j + 1) / sides) * TAU, r, y + (peak ? 2 : i ? -0.7 : (j % 2 ? 0.9 : -0.5))); };
  for (let i = 0; i + 1 < ROOF.length; i++) for (let j = 0; j < sides; j += 2) {
    const [a, b, c, d, e, f] = [top(i, j), top(i, j + 1), top(i, j + 2), top(i + 1, j), top(i + 1, j + 1), top(i + 1, j + 2)]; const wide = i < 3;
    if (wide) { s.face([a, b, d], [0, 1, 0], C.snow); s.face([b, c, f], [0, 1, 0], C.snow); s.face([d, b, f], [0, 1, 0], C.snow); } else { s.face([a, c, f], [0, 1, 0], C.snow); s.face([a, f, d], [0, 1, 0], C.snow); }
  }
  for (let j = 0; j < sides; j += 2) s.face([top(ROOF.length - 1, j), top(ROOF.length - 1, j + 2), [0, 60.5, 0]], [0, 1, 0], C.snow);
  return s;
}

/** The outline without the bite that the tower takes out of it. */
function outside(ring) {
  const p = [...ring].sort((a, b) => a[0] - b[0] || a[1] - b[1]); const half = (list) => { const h = []; for (const q of list) { while (h.length > 1 && (h.at(-1)[0] - h.at(-2)[0]) * (q[1] - h.at(-2)[1]) - (h.at(-1)[1] - h.at(-2)[1]) * (q[0] - h.at(-2)[0]) <= 0) h.pop(); h.push(q); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}

// The tower by height: how far back the spine is, how far forward the legs and the head reach, and half the width of each.
const BACK = read([[0, -336.5], [4.5, -334], [12.5, -300], [23.5, -264], [35.5, -234], [44, -211], [52, -198], [61, -186], [70.7, -174], [81, -162], [92.5, -150], [106, -138], [121, -126], [133, -118], [150, -113], [163, -109]]);
const FRONT = read([[0, -156], [30, -150], [55, -143], [75, -134], [95, -122.5], [115, -108.5], [135, -91], [150, -77], [163, -67.5]]);
const SPINE = read([[0, 3], [12, 4], [23, 6], [35, 8.5], [52, 10], [120, 10.5], [150, 9], [163, 9]]);
const REACH = read([[0, 43], [30, 36], [55, 27.5], [75, 20], [95, 15], [115, 13], [135, 15.5], [150, 19.5], [163, 24]]);
const TOP = 163;

export function tower() {
  const s = new Shape(); s.light(0, 330, 0.42, 0xe6e0ff);
  const cut = (h) => { const soft = h > 8 && h < TOP - 6 ? 5 : 0; const b = [BACK(h, soft), SPINE(h, soft)]; const f = [FRONT(h, soft), REACH(h, soft)]; const m = [Math.min(Math.max(-180, b[0] + 5), f[0] - 6), Math.max(b[1], Math.min(12.5, f[1]))]; return { h, b, m, f }; };
  const rows = [0, 4.5, 8]; while (rows.at(-1) < 108) rows.push(rows.at(-1) + 4); rows.push(114, 120, 126, 132, 138, 144, 150, 157, TOP); const cuts = rows.map(cut);
  const flood = s.flood; const quad = (lo, hi, a, b, out, hex, glow = 0) => { s.flood = hex === WHITE || hex === C.snow ? flood : null; s.face([a(lo), b(lo), b(hi), a(hi)], out, hex, glow); s.flood = flood; }; // glass stays dark
  for (let i = 0; i + 1 < cuts.length; i++) {
    const [lo, hi] = [cuts[i], cuts[i + 1]]; const clad = lo.h >= 8 && hi.h <= 104;
    for (const n of [-1, 1]) {
      const P = (k) => (c) => [c[k][0], c.h, c[k][1] * n]; const between = (k, l, t) => (c) => mix(P(k)(c), P(l)(c), typeof t === 'function' ? t(c) : t);
      const rim = (c) => Math.min(1, 9 / Math.max(1, c.m[0] - c.b[0])); // the white edge along the spine
      const leg = (c) => 1 - Math.min(0.75, 6.5 / Math.hypot(c.f[0] - c.m[0], c.f[1] - c.m[1])); const side = [-0.15, 0.12, n]; const wall = [-0.7, 0.05, n];
      if (clad) { // glass and dark panels between the spine and the legs, in level bands
        const hex = i % 2 ? GLASS : 0x39406f; const lit = i % 2 && chance(i, n, 2) < 0.6;
        quad(lo, hi, between('b', 'm', rim), P('m'), side, hex); quad(lo, hi, P('m'), between('m', 'f', leg), wall, hex);
        if (lit) for (let k = 0; k < 3; k++) { const a = 0.12 + chance(i, k, n) * 0.6; const p = (c, d, up, x) => { const e = mix(between('m', 'f', (q) => leg(q) * x)(c), between('m', 'f', (q) => leg(q) * x)(d), up); return [e[0] - 0.3, e[1], e[2] + 0.35 * n]; }; s.face([p(lo, hi, 0.15, a), p(lo, hi, 0.15, a + 0.2), p(lo, hi, 0.85, a + 0.2), p(lo, hi, 0.85, a)], wall, C.warm, 0.7); }
        quad(lo, hi, P('b'), between('b', 'm', rim), side, WHITE); quad(lo, hi, between('m', 'f', leg), P('f'), wall, WHITE);
      } else { quad(lo, hi, P('b'), P('m'), side, WHITE); quad(lo, hi, P('m'), P('f'), wall, WHITE); }
    }
    // The back of the spine, with the track of the funicular sunk in it.
    const B = (t) => (c) => [c.b[0], c.h, c.b[1] * t]; const back = [-1, 0.6, 0];
    if (lo.h >= 35 && hi.h <= 133) { quad(lo, hi, B(-1), B(-0.32), back, C.snow); quad(lo, hi, B(0.32), B(1), back, C.snow); quad(lo, hi, B(-0.32), B(0.32), back, C.dark, i % 3 ? 0 : 0.15); } else quad(lo, hi, B(-1), B(1), back, lo.h < 35 ? C.snow : WHITE);
    // The front: two legs and a white strip between bands of blue glass, closed above the waist.
    const F = (t) => (c) => [c.f[0], c.h, c.f[1] * t]; const front = [1, -0.5, 0];
    if (hi.h <= 100) { for (const n of [-1, 1]) { quad(lo, hi, F(n), F(n * 0.68), front, WHITE); quad(lo, hi, F(n * 0.68), F(n * 0.2), front, i % 2 ? GLASS : 0x2f3f7c, i % 2 ? 0 : 0.18); } quad(lo, hi, F(-0.2), F(0.2), front, WHITE); } else quad(lo, hi, F(-1), F(1), front, WHITE);
  }
  s.light(); const last = cuts.at(-1); const roof = (k, n) => [last[k][0], TOP + (k === 'f' ? 0 : 2), last[k][1] * n]; // the flat top rises a little to the back
  s.face([roof('b', -1), roof('b', 1), roof('m', 1), roof('f', 1), roof('f', -1), roof('m', -1)], [0, 1, 0], C.snow);
  for (const n of [-1, 1]) for (const [k, l, o] of [['b', 'm', [-0.3, 0, n]], ['m', 'f', [-0.3, 0, n]]]) { const low = (q) => [last[q][0], TOP, last[q][1] * n]; if (l === 'm') s.face([low(k), low(l), roof(l, n), roof(k, n)], o, WHITE); else s.face([low(k), low(l), roof(k, n)], o, WHITE); }
  s.face([[last.b[0], TOP, -last.b[1]], [last.b[0], TOP, last.b[1]], roof('b', 1), roof('b', -1)], [-1, 0, 0], WHITE);
  s.box(-107, -97, TOP + 1, TOP + 4.6, -5, 5, WHITE); for (const n of [-1, 1]) s.lathe(-102, n * 3, [[0, TOP + 4.4], [0.9, TOP + 5.3], [0, TOP + 6.2]], 5, 0xff4860, { glow: 1 });
  // On the face that hangs over the field: the deep mouth where the cables come out, three windows, and slits under the top.
  const on = (t, h, out = 0.25) => { const c = cut(h); return [c.f[0] + out, h - out * 0.6, c.f[1] * t]; };
  const plate = (t0, t1, h0, h1, hex, glow, narrow = 0, out = 0.25) => s.face([on(t0 + narrow, h0, out), on(t1 - narrow, h0, out), on(t1, h1, out), on(t0, h1, out)], [1, -0.8, 0], hex, glow);
  for (const [a, b, n] of [[108, 114, 0.06], [114, 120, 0], [120, 126, 0], [126, 132, 0], [132, 137, 0]]) plate(-0.56, 0.56, a, b, C.pane, 0, n);
  for (const t of [-0.46, 0, 0.46]) { plate(t - 0.17, t + 0.17, 143.5, 149.5, C.warm, 0.95); plate(t - 0.17, t + 0.17, 154.5, 156.8, C.warm, 0.7); }
  for (const n of [-1, 1]) for (const h of [151.5, 155, 158.5]) { const c = cut(h), d = cut(h + 1.6); const p = (q, t) => { const e = mix([q.m[0], q.h, q.m[1] * n], [q.f[0], q.h, q.f[1] * n], t); return [e[0] - 0.1, e[1], e[2] + 0.25 * n]; }; s.face([p(c, 0.55), p(c, 0.93), p(d, 0.93), p(d, 0.55)], [-0.5, 0, n], C.warm, 0.75); }
  // The cables that carry the roof.
  for (const [count, share, y] of [[16, 0.78, 52.6], [10, 0.4, 57.2]]) for (let k = 0; k < count; k++) { const a = ((k + 0.5) / count) * TAU; const [x, , z] = roofAt(a, share, y); const t = (z / HOLE[1]) * 0.6; const h = 111 + (k % 5) * 5; s.bar(on(t, h, 0), [x, y, z], 0.17, C.trim, 0.25); }
  // The low white wings over the pools, either side of the tail, with glass under their edges.
  const wing = [[7, -278, -196, 8, 20], [30, -268, -174, 7, 19], [50, -253, -154, 6, 15.5], [70, -232, -164, 5, 11], [85, -215, -186, 3.6, 7], [97, -206, -198, 2.4, 3.6]]; const parts = 7;
  const over = ([r, f0, f1, e, p], t, n) => [f0 + (f1 - f0) * t, e + (p - e) * Math.sin(Math.PI * t), r * n];
  for (const n of [-1, 1]) {
    for (let j = 0; j + 1 < wing.length; j++) {
      const [a, b] = [wing[j], wing[j + 1]]; s.light(0, 60, 0.3, 0xe6e0ff);
      for (let i = 0; i < parts; i++) { const [t, u] = [i / parts, (i + 1) / parts]; s.face([over(a, t, n), over(a, u, n), over(b, u, n), over(b, t, n)], [0, 1, 0], j < 3 && (i === 2 || i === 4) ? C.trim : C.snow); }
      s.light();
      for (const [t, out] of [[0, [-1, 0, n * 0.6]], [1, [1, 0, n * 0.6]]]) { // a white lip, then glass down to the ground
        const [p, q] = [over(a, t, n), over(b, t, n)]; const down = (v, k) => [v[0], v[1] * k, v[2]]; s.face([down(p, 0.7), down(q, 0.7), q, p], out, WHITE); s.face([down(p, 0), down(q, 0), down(q, 0.7), down(p, 0.7)], out, GLASS);
        for (let k = 0; k < 4; k++) if (chance(j, k, t + n) < 0.55) { const [g, h] = [0.05 + k * 0.24, 0.23 + k * 0.24].map((v) => mix(p, q, v)); const o = out[0] * 0.2; s.face([[g[0] + o, 0.4, g[2] + n * 0.1], [h[0] + o, 0.4, h[2] + n * 0.1], [h[0] + o, h[1] * 0.6, h[2] + n * 0.1], [g[0] + o, g[1] * 0.6, g[2] + n * 0.1]], out, C.warm, 0.75); }
      }
    }
    const e = wing.at(-1); s.face([[e[1], 0, e[0] * n], [e[2], 0, e[0] * n], over(e, 1, n), over(e, 0.5, n), over(e, 0, n)], [0, 0, n], WHITE);
  }
  return s;
}

// Use the skyline's distance falloff beyond the detailed streets. A lighter
// coefficient keeps the small Olympic silhouette legible through the haze.
const FALLOFF = .00014;
export function landmarkContrast(distance, streets) {
  return 1 / (1 + FALLOFF * Math.max(0, distance - streets));
}

// Preserve the original material's glow and procedural façades. The skyline stays
// faint at street level and gradually loses contrast and opacity at the horizon.
export function hazeMaterial(material, horizon, prominent = false) {
  const before = material.onBeforeCompile;
  const key = material.customProgramCacheKey();
  material.transparent = true;
  material.onBeforeCompile = shader => {
    before(shader);
    shader.uniforms.skylineRange = horizon;
    shader.uniforms.prominent = { value: prominent };
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', `#include <common>
        varying vec2 vSkyline;`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        vSkyline = vec2(position.y, distance(cameraPosition.xz, modelMatrix[3].xz));`);
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', `#include <common>
        varying vec2 vSkyline;
        uniform float skylineRange;
        uniform bool prominent;`)
      .replace('#include <fog_fragment>', `
        #ifdef USE_FOG
          float nearHaze = smoothstep(fogNear, fogFar, vFogDepth);
          float heightHaze = mix(.94, .48, smoothstep(0., 70., vSkyline.x));
          float range = vSkyline.y / skylineRange;
          // The white Olympic roof and the cross are small in silhouette.
          // Preserve their contrast until the last stretch of the sightline.
          if (prominent) heightHaze = mix(.54, .24, smoothstep(0., 55., vSkyline.x)) * (1. - .55 * vGlow);
          float haze = mix(min(nearHaze, heightHaze), 1., smoothstep(prominent ? .67 : .28, 1., range));
          float contrast = 1. / (1. + ${FALLOFF} * max(0., vSkyline.y - fogFar));
          gl_FragColor.rgb = mix(fogColor, gl_FragColor.rgb, (1. - haze) * contrast);
          gl_FragColor.a *= 1. - smoothstep(.78, 1., range);
        #endif`);
  };
  material.customProgramCacheKey = () => 'skyline-' + key;
  return material;
}
