// Fat rounded letters for cartoony signs, drawn as strokes with a soft edge, like balloons. Our own shapes, no font file.
// Small letters are 1 tall, capitals 1.5.
const A = (x, y, rx, ry, from, to) => { const n = Math.max(2, Math.round(Math.abs(to - from) / 45)); return Array.from({ length: n + 1 }, (_, i) => { const a = ((from + ((to - from) * i) / n) * Math.PI) / 180; return [x + Math.cos(a) * rx, y + Math.sin(a) * ry]; }); };
const O = (x, y, rx, ry) => Object.assign(A(x, y, rx, ry, 0, 315), { closed: true });
const bowl = () => O(0.42, 0.5, 0.36, 0.45); const hump = (x) => [[x, 0.45], ...A(x + 0.32, 0.58, 0.32, 0.37, 160, 0), [x + 0.64, 0.05]];
const LETTERS = {
  1: [[[0.04, 1.16], [0.33, 1.45], [0.33, 0.05]], [[0.05, 0.05], [0.61, 0.05]]],
  2: [[...A(0.44, 1.08, 0.38, 0.37, 165, -35), [0.06, 0.05], [0.84, 0.05]]],
  5: [[[0.82, 1.45], [0.1, 1.45], [0.08, 0.79], ...A(0.42, 0.46, 0.41, 0.41, 122, -145)]],
  7: [[[0.04, 1.45], [0.91, 1.45], [0.24, 0.05]]],
  a: [bowl(), [[0.8, 0.95], [0.8, 0.05]]], b: [bowl(), [[0.06, 1.5], [0.06, 0.05]]], c: [A(0.42, 0.5, 0.38, 0.45, 50, 310)], d: [bowl(), [[0.8, 1.5], [0.8, 0.05]]], e: [[[0.1, 0.52], ...A(0.42, 0.5, 0.36, 0.45, 5, 315)]],
  f: [[...A(0.52, 1.18, 0.27, 0.3, 60, 180), [0.25, 0.05]], [[0.02, 0.9], [0.55, 0.9]]], g: [bowl(), [[0.8, 0.95], [0.8, -0.1], ...A(0.44, -0.15, 0.36, 0.32, -25, -150)]], h: [[[0.06, 1.5], [0.06, 0.05]], hump(0.06)], i: [[[0.06, 0.95], [0.06, 0.05]], [[0.06, 1.42], [0.06, 1.38]]],
  j: [[[0.3, 0.95], [0.3, -0.2], [0.12, -0.42], [-0.05, -0.42]], [[0.3, 1.42], [0.3, 1.38]]], k: [[[0.06, 1.5], [0.06, 0.05]], [[0.62, 0.95], [0.12, 0.45]], [[0.3, 0.6], [0.68, 0.05]]], l: [[[0.06, 1.5], [0.06, 0.05]]], m: [[[0.06, 0.95], [0.06, 0.05]], hump(0.06), hump(0.7)], n: [[[0.06, 0.95], [0.06, 0.05]], hump(0.06)],
  o: [O(0.44, 0.5, 0.4, 0.45)], p: [bowl(), [[0.06, 0.95], [0.06, -0.5]]], q: [bowl(), [[0.8, 0.95], [0.8, -0.5]]], r: [[[0.06, 0.95], [0.06, 0.05]], [[0.06, 0.5], ...A(0.36, 0.6, 0.28, 0.34, 150, 60)]], s: [[...A(0.36, 0.73, 0.28, 0.23, 40, 230), ...A(0.36, 0.27, 0.3, 0.23, 55, -140)]],
  t: [[[0.28, 1.3], [0.28, 0.25], [0.42, 0.06], [0.62, 0.08]], [[0.02, 0.92], [0.6, 0.92]]], u: [[[0.06, 0.95], [0.06, 0.4], ...A(0.38, 0.4, 0.32, 0.35, 200, 340), [0.7, 0.4], [0.7, 0.95]], [[0.7, 0.6], [0.7, 0.05]]], v: [[[0.04, 0.95], [0.38, 0.08], [0.72, 0.95]]], w: [[[0.04, 0.95], [0.3, 0.08], [0.58, 0.8], [0.86, 0.08], [1.12, 0.95]]],
  x: [[[0.05, 0.95], [0.68, 0.05]], [[0.68, 0.95], [0.05, 0.05]]], y: [[[0.04, 0.95], [0.38, 0.1]], [[0.72, 0.95], [0.38, 0.1], [0.12, -0.5]]], z: [[[0.05, 0.95], [0.66, 0.95], [0.05, 0.05], [0.68, 0.05]]],
  A: [[[0.04, 0.05], [0.5, 1.45], [0.96, 0.05]], [[0.2, 0.5], [0.8, 0.5]]], B: [[[0.08, 0.05], [0.08, 1.45]], [[0.08, 1.45], ...A(0.5, 1.12, 0.3, 0.33, 90, -90), [0.08, 0.79]], [[0.08, 0.79], ...A(0.55, 0.42, 0.35, 0.37, 90, -90), [0.08, 0.05]]], C: [A(0.58, 0.75, 0.52, 0.7, 45, 315)], D: [[[0.08, 0.05], [0.08, 1.45], ...A(0.4, 0.75, 0.55, 0.7, 90, -90), [0.08, 0.05]]],
  E: [[[0.75, 1.45], [0.08, 1.45], [0.08, 0.05], [0.75, 0.05]], [[0.08, 0.77], [0.65, 0.77]]], F: [[[0.75, 1.45], [0.08, 1.45], [0.08, 0.05]], [[0.08, 0.77], [0.65, 0.77]]], G: [[...A(0.58, 0.75, 0.52, 0.7, 45, 330), [1.05, 0.7], [0.65, 0.7]]], H: [[[0.08, 0.05], [0.08, 1.45]], [[0.88, 0.05], [0.88, 1.45]], [[0.08, 0.77], [0.88, 0.77]]], I: [[[0.08, 0.05], [0.08, 1.45]]],
  J: [[[0.62, 1.45], [0.62, 0.45], ...A(0.34, 0.4, 0.28, 0.35, 0, -170)]], K: [[[0.08, 0.05], [0.08, 1.45]], [[0.85, 1.45], [0.12, 0.65]], [[0.35, 0.88], [0.9, 0.05]]], L: [[[0.08, 1.45], [0.08, 0.05], [0.72, 0.05]]], M: [[[0.08, 0.05], [0.14, 1.45], [0.62, 0.5], [1.1, 1.45], [1.16, 0.05]]], N: [[[0.08, 0.05], [0.08, 1.45], [0.92, 0.05], [0.92, 1.45]]],
  O: [O(0.6, 0.75, 0.55, 0.7)], P: [[[0.08, 0.05], [0.08, 1.45], ...A(0.48, 1.05, 0.37, 0.4, 90, -90), [0.08, 0.65]]], Q: [O(0.6, 0.75, 0.55, 0.7), [[0.75, 0.4], [1.12, 0]]], R: [[[0.08, 0.05], [0.08, 1.45], ...A(0.48, 1.08, 0.35, 0.37, 90, -90), [0.08, 0.71]], [[0.45, 0.7], [0.88, 0.05]]], S: [[...A(0.46, 1.09, 0.36, 0.36, 40, 230), ...A(0.46, 0.4, 0.4, 0.36, 55, -145)]],
  T: [[[0.03, 1.45], [0.97, 1.45]], [[0.5, 1.45], [0.5, 0.05]]], U: [[[0.08, 1.45], [0.08, 0.5], ...A(0.5, 0.5, 0.42, 0.45, 200, 340), [0.92, 0.5], [0.92, 1.45]]], V: [[[0.04, 1.45], [0.5, 0.08], [0.96, 1.45]]], W: [[[0.04, 1.45], [0.36, 0.08], [0.72, 1.2], [1.08, 0.08], [1.4, 1.45]]], X: [[[0.06, 1.45], [0.9, 0.05]], [[0.9, 1.45], [0.06, 0.05]]], Y: [[[0.04, 1.45], [0.48, 0.75], [0.92, 1.45]], [[0.48, 0.75], [0.48, 0.05]]], Z: [[[0.06, 1.45], [0.88, 1.45], [0.06, 0.05], [0.9, 0.05]]],
};
const MARKS = { '\u0300': [[-0.18, 0.2], [0.14, 0]], '\u0301': [[-0.14, 0], [0.18, 0.2]], '\u0302': [[-0.24, 0], [0, 0.2], [0.24, 0]] };

/** A word as letters: { letters: [{ x, wide, strokes }], width }. */
export function spell(text) {
  const letters = []; let x = 0;
  for (const ch of text.normalize('NFD')) {
    if (MARKS[ch] && letters.length) { const l = letters.at(-1); l.strokes = [...l.strokes, MARKS[ch].map(([u, y]) => [u + l.wide / 2, y + (l.tall ? 1.82 : 1.28)])]; continue; }
    const strokes = LETTERS[ch]; if (!strokes) { x += 0.55; continue; }
    const wide = Math.max(...strokes.flat().map((p) => p[0])); letters.push({ x, wide, strokes, tall: ch !== ch.toLowerCase() }); x += wide + 0.44;
  }
  return { letters, width: Math.max(0.5, x - 0.44) };
}

/** One stroke with a cut edge: base at d0, straight up to d1, then in to a narrower top at d1 + lift. */
function stroke(b, view, ps, w, d0, d1, lift, hex, glow, edge, edgeGlow) {
  const { closed } = ps; const n = ps.length; const dir = (i, j) => { const l = Math.hypot(ps[j][0] - ps[i][0], ps[j][1] - ps[i][1]) || 1; return [(ps[j][0] - ps[i][0]) / l, (ps[j][1] - ps[i][1]) / l]; };
  const side = ps.map((_, i) => { const t = closed || i > 0 ? dir((i + n - 1) % n, i) : dir(0, 1); const s = closed || i < n - 1 ? dir(i, (i + 1) % n) : t; const m = [-(t[1] + s[1]), t[0] + s[0]]; const k = Math.max(0.45, (m[0] * m[0] + m[1] * m[1]) / 2); return [m[0] / k, m[1] / k]; });
  const p = (i, a, d) => [ps[i][0] + side[i][0] * a, ps[i][1] + side[i][1] * a, d]; const top = w * 0.58;
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const j = (i + 1) % n; b.face(view, [p(i, -top, d1 + lift), p(j, -top, d1 + lift), p(j, top, d1 + lift), p(i, top, d1 + lift)], hex, glow);
    b.face(view, [p(i, -w, d1), p(j, -w, d1), p(j, -top, d1 + lift), p(i, -top, d1 + lift)], edge, edgeGlow); b.face(view, [p(j, w, d1), p(i, w, d1), p(i, top, d1 + lift), p(j, top, d1 + lift)], edge, edgeGlow);
    if (d1 > d0) { b.face(view, [p(i, -w, d0), p(j, -w, d0), p(j, -w, d1), p(i, -w, d1)], edge, edgeGlow); b.face(view, [p(j, w, d0), p(i, w, d0), p(i, w, d1), p(j, w, d1)], edge, edgeGlow); }
  }
  if (closed) return;
  for (const [i, t] of [[0, dir(1, 0)], [n - 1, dir(n - 2, n - 1)]]) { // round ends
    const from = Math.atan2(t[1], t[0]) - Math.PI / 2; const q = (k, r, d) => { const a = from + (k * Math.PI) / 3; return [ps[i][0] + Math.cos(a) * r, ps[i][1] + Math.sin(a) * r, d]; };
    b.face(view, [0, 1, 2, 3].map((k) => q(k, top, d1 + lift)), hex, glow); for (let k = 0; k < 3; k++) { b.face(view, [q(k, w, d1), q(k + 1, w, d1), q(k + 1, top, d1 + lift), q(k, top, d1 + lift)], edge, edgeGlow); if (d1 > d0) b.face(view, [q(k, w, d0), q(k + 1, w, d0), q(k + 1, w, d1), q(k, w, d1)], edge, edgeGlow); }
  }
}

/**
 * Writes a word centred on u, its small letters standing on y. size: metres per small letter. Letters hop and tilt a little.
 * ink, glow: the face. edge: the cut edge. back: a fat dark outline behind, or null. deep: how thick. hop: 0 for a straight line.
 */
export function write(b, view, text, u, y, size, d, { ink = 0xfff4dc, glow = 0.45, edge = ink, back = null, deep = 0.1, hop = 1, fat = 0.17 } = {}) {
  const w = typeof text === 'string' ? spell(text) : text;
  w.letters.forEach((l, i) => {
    const turn = Math.sin(i * 2.4 + 0.6) * 0.075 * hop; const up = Math.cos(i * 1.9) * 0.07 * hop; const [c, s] = [Math.cos(turn), Math.sin(turn)]; const mid = l.wide / 2;
    const put = ([x, q]) => { const [e, f] = [x - mid, q - 0.6]; return [u + (l.x + mid + e * c - f * s - w.width / 2) * size, y + (0.6 + up + e * s + f * c) * size]; };
    for (const st of l.strokes) { const ps = Object.assign(st.map(put), { closed: st.closed }); if (back !== null) stroke(b, view, ps, fat * 1.75 * size, d, d + deep * 0.35, 0.02, back, 0, back, 0); stroke(b, view, ps, fat * size, d, d + deep, 0.09 * size, ink, glow, edge, glow * 0.45); }
  });
  return w.width * size;
}
/** The largest size at which the text fits, over one or two lines. Returns { lines, size }; a line needs about 2.1 x size. */
export function fit(text, wide, high, most = 1, tall = 2) {
  const parts = text.split(' '); let best; for (let cut = 0; cut < (most > 1 ? parts.length : 1); cut++) { const lines = (cut ? [parts.slice(0, cut), parts.slice(cut)] : [parts]).map((p) => spell(p.join(' '))); const size = Math.min(wide / (Math.max(...lines.map((l) => l.width)) + 0.4), high / (lines.length * tall)); if (!best || size > best.size) best = { lines, size }; }
  return best;
}
