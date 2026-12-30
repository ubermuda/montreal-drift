// Montréal low-floor hybrid. +X is the nose, +Z the kerb. One merged body per fleet.
import * as THREE from 'three';
import { GLYPHS } from './pixeltext.js';
import { box, paint } from './models.js';

const blue = 0x146ac8, white = 0xf1f2ff, dark = 0x14162b, glass = 0x28365b, steel = 0x9196b2;
const amber = 0xffb342;

// Flat LED quads, using the same lettering as street signs.
function display(label, end, maxStep) {
  const text = label.toUpperCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').slice(0, 19);
  const step = Math.min(maxStep, 2.22 / (text.length * 6));
  const points = [];
  for (const [i, letter] of [...text].entries()) {
    const glyph = GLYPHS[letter];
    if (!glyph) continue;
    for (let j = 0; j < 7; j++) {
      const row = parseInt(glyph[j], 32);
      for (let k = 0; k < 5; k++) if (row & (16 >> k)) {
        const z = end * ((text.length * 6 - 2) / 2 - i * 6 - k) * step;
        const y = 2.7 + (3 - j) * 0.046;
        const a = z + end * step * 0.46, b = z - end * step * 0.46;
        for (const [u, v] of [[a, -1], [b, -1], [b, 1], [a, -1], [b, 1], [a, 1]]) points.push(end * 5.945, y + v * 0.021, u);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(points, 3));
  return paint(g, amber, 1);
}

export function bus({ route = '24', destination = 'SHERBROOKE' } = {}) {
  const parts = [
    box(11.82, 1.04, 2.43, 0, 0.91, 0, white),
    box(11.84, 0.39, 2.45, 0, 0.59, 0, blue),
    box(11.8, 1.5, 2.44, 0, 2.18, 0, dark),
    box(11.84, 0.16, 2.48, 0, 3, 0, white),
    box(8.6, 0.27, 2.04, -0.95, 3.19, 0, steel),
    box(8.45, 0.08, 2, -0.95, 3.35, 0, 0xece8ff),
    box(0.1, 1.53, 2.34, 5.875, 1.74, 0, glass),
    box(0.08, 1.56, 0.055, 5.895, 1.74, 0, dark),
    box(0.09, 0.56, 2.46, 5.88, 0.72, 0, blue),
    box(0.09, 1.7, 2.46, -5.88, 1.63, 0, white),
    box(0.1, 0.87, 2.06, -5.885, 1.95, 0, dark),
    display((route + ' ' + destination).trim(), 1, 0.04), display(route, -1, 0.05),
  ];
  for (const side of [-1, 1]) {
    parts.push(box(0.1, 0.24, 2.5, 5.9 * side, 0.46, 0, dark));
    for (const z of [-0.91, 0, 0.91]) parts.push(box(0.05, 0.07, 0.12, side * 5.91, 3, z, side > 0 ? amber : 0xff483b, 1));
    for (let i = 0; i < 8; i++) {
      const x = -5.075 + 1.45 * i;
      if (side === 1 && (i === 3 || i === 7)) {
        for (const dx of [-0.35, 0.35]) parts.push(box(0.7, 2.42, 0.035, x + dx, 1.58, 1.23, dark),
          box(0.56, 1.99, 0.02, x + dx, 1.64, 1.249, glass));
      } else {
        parts.push(box(1.37, 1.08, 0.025, x, 2.07, side * 1.222, glass),
          box(1.25, 0.08, 0.02, x, 2.51, side * 1.232, 0xffdb9c, 0.72));
      }
    }
    // Swept bands on the rear quarter.
    for (const [x, width, colour] of [[-4.63, 1.94, blue], [-3.36, 0.42, 0x14bce6], [-2.92, 0.32, 0xaccf40]]) {
      const band = box(width, 1.03, 0.028, x, 0.91, side * 1.225, colour);
      const p = band.attributes.position;
      for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + (0.91 - p.getY(i)) * 0.55);
      parts.push(band);
    }
    for (const x of [-3, 3]) {
      const disc = (r, z, d, colour) => paint(new THREE.CylinderGeometry(r, r, d, 12).rotateX(Math.PI / 2).translate(x, 0.5, side * z), colour);
      parts.push(disc(0.5, 1.12, 0.25, dark), disc(0.29, 1.246, 0.02, steel), disc(0.13, 1.257, 0.018, dark));
    }
    parts.push(box(0.18, 0.38, 0.12, 5.62, 2.14, side * 1.36, dark), box(0.08, 0.07, 0.26, 5.62, 2.3, side * 1.31, dark));
  }
  for (let i = 0; i < 5; i++) parts.push(box(0.03, 0.045, 1.47, -5.93, 0.92 + i * 0.1, 0, dark));
  return parts;
}
