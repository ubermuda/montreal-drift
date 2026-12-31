export default function model({ s, outline, front, C }) {
  tower(s, outline, front, C);
  rig(s, C);
}

function tower(s, outline, R, C) {
  const k = (R * 0.48) / 13.2,
    r = (y) => R - k * y,
    D = [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ];
  s.prism(outline, 0, 13.2, C.pale, null, 0.48);
  // Keep the reveals parallel to the tapered masonry.
  for (const [dx, dz] of D)
    for (const y of [0, 3.5, 6.4, 9.1, 11.45]) {
      const panel = (w, base, h, offset, color, glow = 0) => {
        const point = (a, b) => [dx * (r(b) + offset) - dz * a, b, dz * (r(b) + offset) + dx * a];
        s.face([point(-w, base), point(w, base), point(w, base + h), point(-w, base + h)], [dx, 0, dz], color, glow);
      };
      if (dx === 1 && y < 4) {
        panel(0.94, y, 2.43, 0.07, C.trim);
        panel(0.78, y, 2.25, 0.11, C.wood);
        panel(0.035, y, 2.25, 0.14, C.dark);
      } else {
        const base = y + 0.42,
          lit = dz === 1 || y === 6.4;
        panel(0.54, base, 1.2, 0.07, C.white);
        panel(0.43, base + 0.1, 1, 0.11, lit ? C.warm : C.pane, lit ? 0.68 : 0);
        panel(0.033, base + 0.1, 1, 0.14, C.trim);
        panel(0.45, base + 0.56, 0.065, 0.15, C.trim);
      }
    }
  s.lathe(
    0,
    0,
    [
      [2.7, 13.1],
      [3.32, 13.2],
      [3.32, 13.48],
      [3.1, 14.4],
      [2.6, 15.3],
      [1.65, 16.04],
      [0.55, 16.4],
      [0, 16.45],
    ],
    20,
    [C.wood, C.white, C.slate, C.slate, C.slate, C.tin, C.snow],
  );
  // Rear wheel housing with a rounded shingle hood.
  s.box(-4.6, -2, 13.25, 14.35, -0.85, 0.85, C.wood, null);
  for (let i = 0; i < 8; i++) {
    const point = (x, j) => [x, 14.35 + Math.sin((j * Math.PI) / 8), Math.cos((j * Math.PI) / 8)];
    s.face(
      [point(-4.65, i), point(-2, i), point(-2, i + 1), point(-4.65, i + 1)],
      [0, 1, Math.cos(((i + 0.5) * Math.PI) / 8)],
      C.slate,
    );
    s.face([point(-4.65, i), point(-4.65, i + 1), [-4.65, 14.35, 0]], [-1, 0, 0], C.trim);
  }
}

function rig(s, C) {
  const T = 0.05,
    N = 18,
    G = 6.35,
    TR = 4.99,
    pt = (a, r, y) => [Math.cos(a) * r, y, Math.sin(a) * r];
  s.lathe(
    0,
    0,
    [
      [4.45, 3.32],
      [G, 3.32],
      [G, 3.5],
      [4.45, 3.5],
      [4.45, 3.32],
    ],
    24,
    [C.wood, C.trim, C.snow, C.wood],
  );
  for (let i = 0; i < N; i++) {
    const a = ((i + 0.5) / N) * 2 * Math.PI,
      b = ((i + 1.5) / N) * 2 * Math.PI,
      g = G - 0.16;
    s.bar(pt(a, g, 3.5), pt(a, g, 4.5), T, C.white);
    s.bar(pt(a, g, 4.42), pt(b, g, 4.42), T * 0.8, C.white);
    s.bar(pt(a, g, 3.96), pt(b, g, 3.96), T * 0.7, C.trim);
    s.bar(pt(a, G - 0.18, 3.32), pt(a, TR, 2), T, C.wood);
  }
  s.bar([0, 14.3, 0], [6.78, 14.3, 0], 0.13, C.trim);
  s.box(6.55, 6.96, 14.03, 14.57, -0.27, 0.27, C.wood, null);
  const H = [6.65, 14.3, 0],
    L = 7.8,
    W = 0.675;
  for (let k = 0; k < 4; k++) {
    const a = ((45 + 90 * k) * Math.PI) / 180,
      u = [0, Math.cos(a), Math.sin(a)],
      w = [0, -Math.sin(a), Math.cos(a)];
    const at = (d, s) => [H[0], H[1] + u[1] * d + w[1] * s, H[2] + u[2] * d + w[2] * s];
    s.bar(at(0, 0), at(L, 0), 0.105, C.trim);
    s.bar(at(1.8, W), at(L, W), 0.04, C.white);
    s.bar(at(1.8, -W), at(L, -W), 0.04, C.white);
    for (let j = 0; j < 10; j++) {
      const d = 1.8 + ((L - 1.8) * j) / 9;
      s.bar(at(d, -W), at(d, W), 0.03, C.trim);
    }
  }
}
