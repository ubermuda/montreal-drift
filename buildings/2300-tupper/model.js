// 2300 rue Tupper. The two low connecting wings have their own map footprints.
export default function model({ s, outline, height, front, back, C, chance }) {
  const graphite = 0x38344c, glass = 0x486080, rail = 0x687fa0;
  const podium = 12.9, roof = height - 5, pitch = (roof - podium) / 25;
  s.prism(outline, 0, roof, graphite, C.snow);

  // Follow the taper of the four long edges, leaving the small corner bevel clear.
  function curtain(i, bays) {
    const [ax, az] = outline[i], [bx, bz] = outline[(i + 1) % outline.length];
    const length = Math.hypot(bx - ax, bz - az), dx = (bx - ax) / length, dz = (bz - az) / length;
    const w = length / bays;
    const panel = (u, y, width, h, colour, glow = 0) =>
      s.pane(ax + u * dx, y, az + u * dz, -dz, dx, width, h, colour, glow);
    for (let j = 0; j < bays; j++) {
      const u = w * (j + 0.5);
      for (let floor = 0; floor < 25; floor++) {
        const y = podium + floor * pitch;
        const light = chance(ax + u, floor, az);
        const lit = light < 0.18;
        panel(u, y + 0.24, w - 0.23, pitch - 0.63,
          lit ? (light < 0.04 ? C.cool : C.warm) : light < 0.57 ? glass : C.slate, lit ? 0.68 : 0);
      }
      if (j && j % 3 === 0) panel(j * w, podium, 0.18, roof - podium, C.trim);
    }
  }
  curtain(0, 7);
  curtain(1, 13);
  curtain(3, 8);
  curtain(4, 13);

  // Staggered balconies on the two narrow ends. Snow caps the slab.
  for (const side of [-1, 1]) {
    const x = side === 1 ? front : back;
    for (let i = 0; i < 25; i++) {
      const y = podium + i * pitch, z = (i % 2 ? 2.5 : -2.5) * side;
      const edge = x + side * 1.48;
      s.box(Math.min(edge, x - side * 0.2), Math.max(edge, x - side * 0.2), y, y + 0.18, z - 6, z + 6, C.pale, C.snow);
      s.pane(edge - side * 0.12, y + 0.18, z, side, 0, 12, 0.98, rail);
      for (const end of [-1, 1]) s.pane(x + side * 0.74, y + 0.18, z + end * 5.88, 0, end, 1.48, 0.98, rail);
    }
  }

  // Three-storey glazed base. Tupper is 40 cm above the centre of the site.
  s.light(0, 7, 0.45);
  for (const side of [-1, 1]) {
    const x = side === 1 ? front : back + 0.16;
    for (let j = 0; j < 12; j++) {
      const z = (j - 5.5) * 1.6;
      for (const y of [0.56, 5.1, 9]) {
        if (side === 1 && y < 1 && Math.abs(z) < 2) continue;
        s.pane(x, y, z, side, 0, 1.46, y < 1 ? 4.05 : 3.47, j % 4 ? glass : C.warm, j % 4 ? 0 : 0.43);
      }
    }
  }
  for (const z of [-9.7, -4.8, 4.8, 9.7]) s.box(front - 0.2, front + 0.3, 0, podium, z - 0.17, z + 0.17, C.steel);
  for (const side of [-1, 1]) {
    s.pane(front, 0.4, side * 0.77, 1, 0, 1.44, 2.75, C.warm, 0.68);
    s.box(front + 0.13, front + 0.23, 1.22, 2.22, side * 0.2 - 0.04, side * 0.2 + 0.04, graphite);
  }
  s.box(front - 0.2, front + 2.35, 3.32, 3.62, -4.5, 4.5, C.dark, C.snow);
  s.pane(front + 2.24, 3.39, 0, 1, 0, 8.8, 0.075, C.bulb, 0.9);
  s.light();

  // Civic number on the transom, drawn with narrow metal strokes.
  const strokes = [[0, 2], [1, 1], [1, 0], [0, 0], [0, 0], [0, 1], [0, 1]];
  ['01643', '01623', '012345', '012345'].forEach((digits, i) => {
    for (const digit of digits) {
      const [a, b] = strokes[digit], across = '036'.includes(digit);
      s.pane(front, 3.89 + b * 0.39, 1.05 - i * 0.7 - (across ? 0.23 : a * 0.46),
        1, 0, across ? 0.46 : 0.065, across ? 0.065 : 0.39, C.bulb, 0.9);
    }
  });
  s.box(-14, 15, roof, height, -6, 6, C.steel, C.snow);
  for (let i = 0; i < 5; i++) s.pane(15, roof + 0.7 + i * 0.75, 0, 1, 0, 10, 0.38, graphite);
}
