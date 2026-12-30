// Plain lettering above a glazed lobby. Each palette supplies the lintel,
// inset trim and cladding. No texture files or new light sources.
const palettes = {
  dawn: [0x313952, 0xaf3944, 0x4a4248],
  garden: [0x116254, 0x80e4ad, 0x54606c],
  rates: [0x457333, 0xdbf59b, 0xb49e81],
  royal: [0x27478a, 0xf5bf65, 0x756e7d],
  penny: [0xb93239, 0xffbf98, 0xd3cac1],
  cent: [0x80224b, 0xffcf8c, 0xc0a788],
  mount: [0x12567e, 0x7fdaff, 0xbda789],
};
const metal = 0x282336,
  cream = 0xffefd8,
  snow = 0xe3ddfa;

// Small illuminated terminal behind the lobby glass. Its position within
// the shopfront is illustrative, not a separate mapped ATM or destination.
function terminal(w, x, span, trim) {
  const scale = Math.min(1, span / 1.32);
  const rect = (a, b, y, t, d, c, g = 0.25) => w.panel(x + a * scale, x + b * scale, y, t, d, c, g);
  rect(-0.58, 0.58, 0.32, 2.23, 0.18, metal);
  rect(-0.51, 0.51, 0.38, 2.16, 0.19, 0x646683);
  rect(-0.48, 0.48, 1.92, 2.13, 0.2, trim, 0.86);
  rect(-0.42, 0.28, 1.24, 1.82, 0.21, metal);
  rect(-0.38, 0.24, 1.3, 1.77, 0.22, 0x77d3dd, 0.84);
  rect(-0.31, 0.07, 1.57, 1.63, 0.23, cream, 0.88);
  rect(0.32, 0.46, 1.43, 1.49, 0.22, 0x7bfdad, 0.9);
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) rect(-0.28 + i * 0.145, -0.18 + i * 0.145, 0.99 + j * 0.08, 1.04 + j * 0.08, 0.23, cream);
  rect(-0.36, 0.35, 0.72, 0.86, 0.22, metal);
  rect(-0.29, 0.28, 0.78, 0.81, 0.23, trim, 0.9);
}

export function drawBank(w, { door, finish, name, atm, steps, entrance, seam }) {
  const [colour, trim, cladding] = palettes[finish];
  const garden = finish === 'garden';
  const brick = entrance === 14429631928;
  const band = brick ? 0x38434b : finish === 'royal' && !seam ? metal : colour;
  const frame = garden ? (brick ? 0x856152 : 0xc4b9ac) : cladding;
  const h = w.half,
    narrow = h < 2,
    edge = 0.1;
  const halfDoor = narrow || finish === 'penny' ? 0.46 : 0.78;
  const glass = finish === 'garden' || finish === 'mount' ? 0xf2b783 : 0xa7cdda;
  w.block(-h, h, 0, 3.89, 0.08, frame);
  if (finish === 'mount') {
    // Sherbrooke's mapped sliding door has a push button.
    w.window(-halfDoor, halfDoor, 0.48, 2.64, glass, 2);
    for (const x of [-2.1, 2.1]) {
      w.window(x - 0.51, x + 0.51, 0.6, 2.8, 0x8496a6);
      if (x > 0) terminal(w, x, 0.91, trim);
    }
    // Original dial over the entry. The hands are fixed.
    const dial = (r, d, c) =>
      w.shape(
        Array.from({ length: 16 }, (_, i) => [r * Math.cos((i * Math.PI) / 8), 3.12 + r * Math.sin((i * Math.PI) / 8)]),
        d,
        c,
        0.6,
      );
    w.panel(-halfDoor, halfDoor, 2.6, 3.59, 0.22, metal);
    dial(0.34, 0.24, metal);
    dial(0.29, 0.26, cream);
    w.panel(-0.018, 0.018, 3.1, 3.35, 0.27, metal);
    w.panel(0, 0.19, 3.1, 3.14, 0.28, metal);
    w.block(door - halfDoor, door + halfDoor, 2.41, 2.54, 0.24, metal);
    w.panel(door - 0.08, door + 0.08, 2.42, 2.49, 0.25, trim, 0.8);
    w.block(door + 0.84, door + 0.99, 1.39, 1.63, 0.25, metal);
    w.panel(door + 0.86, door + 0.97, 1.46, 1.57, 0.26, trim, 0.78);
    w.block(-h, h, 3.57, 3.89, 0.34, band);
    w.block(-h, h, 3.89, 3.94, 0.38, snow);
    w.sign(name, 0, 3.71, 2 * h - 0.5, 0.16, 0.36, cream);
    return;
  } else {
    w.door(door, halfDoor * 2, glass, halfDoor < 0.5 ? 1 : 2);
  }
  const bays = [
    [-h + edge, door - halfDoor - 0.06],
    [door + halfDoor + 0.06, h - edge],
  ];
  const machine = door > 0 ? 0 : 1;
  for (const [side, [a, b]] of bays.entries()) {
    if (b - a < 0.35) continue;
    const count = finish === 'rates' ? (side ? 2 : 1) : Math.max(1, Math.round((b - a) / 1.75)),
      span = (b - a) / count;
    w.window(a, b, 0.26, 2.84, glass, count);
    for (let i = 0; i < count; i++) {
      const x = a + (i + 0.5) * span;
      if (finish === 'rates') {
        // Three shallow arched heads and a red brick plinth at Herron.
        for (const sign of [-1, 1]) {
          const p = x + sign * span * 0.5;
          const q = x + sign * span * 0.24;
          w.shape(
            [
              [p, 2.46],
              [q, 2.73],
              [x, 2.82],
              [p, 2.82],
            ],
            0.175,
            frame,
          );
        }
        w.panel(x - span / 2, x + span / 2, 0.03, 0.35, 0.27, 0x7f473e);
      }
      if (atm && side === machine && i === (side ? 0 : count - 1)) terminal(w, x, span, trim);
      else {
        // Teller counter, inset screen and privacy band.
        w.panel(x - 0.41 * span, x + 0.41 * span, 0.37, 0.94, 0.18, frame, 0.23);
        w.panel(x - 0.42 * span, x + 0.42 * span, 0.94, 1.01, 0.2, cream, 0.47);
        w.panel(x - 0.14 * span, x + 0.14 * span, 1.01, 1.32, 0.19, metal);
        w.panel(x - 0.46 * span, x + 0.46 * span, 1.41, 1.53, 0.2, trim, 0.4);
      }
    }
    w.block(a, b, 0.15, 0.26, 0.24, metal);
    w.block(a, b, 0.26, 0.31, 0.25, snow, 0.18);
  }
  for (const x of [-h + edge / 2, h - edge / 2]) w.block(x - edge / 2, x + edge / 2, 0, 2.9, 0.2, frame);
  for (const s of [-1, 1]) {
    const x = door + s * (halfDoor + 0.025);
    w.block(x - 0.024, x + 0.024, 0, 2.9, 0.21, metal);
  }
  w.block(-h, h, 2.86, 2.94, 0.32, trim);
  w.block(-h, h, 2.94, 3.86, 0.38, band);
  w.block(-h, h, 3.86, 3.94, 0.46, snow);
  if (finish === 'royal') {
    if (seam) w.block(-h, h, 2.82, 2.98, 0.39, 0xbab7b6);
    else for (const x of [-1.23, 1.23]) w.block(x - 0.09, x + 0.09, 0, 2.9, 0.29, 0xbab7b6);
    for (const y of [2.97, 3.8]) w.panel(-h + 0.07, h - 0.07, y, y + 0.03, 0.39, trim, 0.58);
    for (const x of [-h + 0.05, h - 0.05]) {
      for (let y = 0.2; y < 2.8; y += 0.32) w.panel(x - 0.05, x + 0.05, y, y + 0.022, 0.22, trim, 0.34);
    }
  } else if (garden) {
    // Louvered transom and a deeper entry hood over the cooperative doors.
    for (let y = 2.58; y < 2.82; y += 0.09) w.panel(-h + 0.1, h - 0.1, y, y + 0.038, 0.22, band);
    if (steps) for (const x of [-1.13, 1.13]) w.block(x - 0.12, x + 0.12, 0, 2.86, 0.34, frame);
    const reach = 0.37;
    w.block(door - 0.95, door + 0.95, 2.48, 2.58, reach, band);
    w.panel(door - 0.89, door + 0.89, 2.49, 2.53, reach + 0.01, trim, 0.84);
  } else if (finish === 'cent' || finish === 'penny') {
    for (const x of [-h + 0.06, h - 0.06]) w.block(x - 0.04, x + 0.04, 0, 2.86, 0.24, band);
    if (finish === 'penny') {
      for (const x of [-h + 1.45, -h + 1.76, -h + 2.07]) w.block(x, x + 0.13, 2.12, 2.86, 0.27, band);
    } else w.panel(-h + 0.1, h - 0.1, 3.74, 3.79, 0.39, trim, 0.45);
  }
  if (narrow) {
    const [first, last] = name.split(' ');
    w.sign(first, 0, 3.6, 2 * h - 0.2, 0.21, 0.4, cream);
    w.sign(last, 0, 3.17, 2 * h - 0.2, 0.21, 0.4, cream);
  } else {
    w.sign(name, 0, finish === 'royal' ? 3.41 : 3.37, 2 * h - 0.5, finish === 'royal' ? 0.32 : 0.43, 0.4, cream);
  }
}
