export default function model({ s, outline, C }) {
  s.prism(outline, 0, 0.1, C.rubble, C.snow);
  for (let i = 0; i < outline.length; i++) {
    const [x, z] = outline[i],
      [u, v] = outline[(i + 1) % outline.length];
    s.bar([x, 0.08, z], [x, 1.15, z], 0.05, C.dark);
    s.bar([x, 0.45, z], [u, 0.45, v], 0.03, C.steel);
    s.bar([x, 0.92, z], [u, 0.92, v], 0.03, C.steel);
  }
  const ring = outline.map(([x, z]) => [(x / 6.5) * 3.15, (z / 6.5) * 3.15]);
  s.paper(ring, 0.09, 7.5, 'fieldstone', { top: null });
  s.lathe(
    0,
    0,
    [
      [3, 7.45],
      [3.65, 7.5],
      [3.65, 7.7],
      [0.2, 11.38],
      [0, 11.55],
    ],
    20,
    [C.wood, C.dark, C.slate, C.snow],
  );
  s.lathe(
    0,
    0,
    [
      [0.13, 11.3],
      [0.08, 11.94],
      [0, 12.1],
    ],
    8,
    C.tin,
  );
  for (const sign of [-1, 1]) {
    const x = sign * 3.17;
    s.box(x - 0.13, x + 0.13, 2.25, 2.48, -0.86, 0.86, C.pale);
    s.box(x - 0.15, x + 0.15, 0.1, 2.25, -0.68, 0.68, 0x932e40, null);
    for (const h of [0.55, 1.9]) s.box(x - 0.18, x + 0.18, h - 0.04, h + 0.04, -0.65, -0.12, C.dark, null);
  }
  for (const [px, py, pz, nx, nz, hw, hh] of [
    [0, 4.3, 3.15, 0, 1, 1.1, 0.8],
    [0, 4.3, -3.15, 0, -1, 1.1, 0.8],
    [3.15, 4.6, 0, 1, 0, 0.9, 0.7],
  ]) {
    // Panes stand 12 cm off the wall. Separate each layer along its normal.
    const pane = (offset, bottom, width, height, color, glow = 0) =>
      s.pane(px + nx * offset, py + bottom, pz + nz * offset, nx, nz, width, height, color, glow);
    pane(-0.04, -0.09, hw + 0.18, hh + 0.18, C.dark);
    pane(0, 0, hw, hh, C.warm, 0.5);
    pane(0.035, 0, 0.055, hh, C.trim);
    pane(0.04, hh / 2 - 0.03, hw, 0.06, C.trim);
  }
  s.bar([-2.5, 8.45, 0], [3.94, 8.45, 0], 0.19, C.wood);
  s.bar([-2.65, 8.45, 0], [-5.9, 0.12, 1.6], 0.105, C.wood);
  const H = [3.75, 8.45, 0];
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2 + Math.PI / 4,
      ca = Math.cos(a),
      sa = Math.sin(a);
    const d = [0, ca, sa],
      w = [0, -sa, ca];
    const p = (t, o) => [H[0] + d[0] * t + w[0] * o, H[1] + d[1] * t + w[1] * o, H[2] + d[2] * t + w[2] * o];
    s.bar(H, p(6.7, 0), 0.09, C.dark);
    s.bar(p(1.8, -0.45), p(6.7, -0.45), 0.07, C.wood);
    s.bar(p(1.8, 0.45), p(6.7, 0.45), 0.07, C.wood);
    for (let k = 0; k < 9; k++) {
      const t = 1.8 + ((6.7 - 1.8) * k) / 8;
      s.bar(p(t, -0.45), p(t, 0.45), 0.05, C.trim);
    }
  }
  s.box(3.64, 4.01, 8.22, 8.68, -0.23, 0.23, C.wood, null);
}
