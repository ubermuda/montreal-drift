// Fixed liveries, drawn in the same instanced pass as the ordinary cars.
import * as THREE from 'three';
import { box, paint } from './models.js';

const tyre = 0x191630, steel = 0x514d69, glass = 0x26375c, snow = 0xece8ff;
const orange = 0xe66632, gold = 0xffac28, cream = 0xe4deda, green = 0x248277;

export function taxiTrim() {
  const parts = [
    box(0.52, 0.09, 0.97, -0.3, 1.54, 0, tyre),
    box(0.43, 0.27, 0.89, -0.3, 1.71, 0, 0xffcf58, 1),
    box(2.24, 0.24, 1.77, -0.15, 0.74, 0, tyre),
  ];
  for (let i = 0; i < 18; i++) parts.push(box(0.12, 0.12, 1.78, -1.17 + i * 0.12, i % 2 ? 0.8 : 0.68, 0, cream));
  // Block lettering on both faces of the roof light.
  const rows = ['111 010 101 1', '010 101 101 1', '010 111 010 1', '010 101 101 1', '010 101 101 1'];
  rows.forEach((row, j) => {
    for (let i = 0; i < row.length; i++) if (row[i] === '1') {
      for (const side of [-1, 1]) parts.push(paint(new THREE.PlaneGeometry(0.052, 0.04)
        .rotateY(side * Math.PI / 2).translate(-0.3 + side * 0.22, 1.71 + (2 - j) * 0.04, side * (6 - i) * 0.052), tyre));
    }
  });
  return parts;
}

function axles(xs, r, halfWidth) {
  const parts = [];
  for (const x of xs) for (const s of [-1, 1]) {
    const wheel = (radius, width, z, color) => paint(new THREE.CylinderGeometry(radius, radius, width, 10)
      .rotateX(Math.PI / 2).translate(x, r, s * z), color);
    parts.push(wheel(r, r * 0.7, halfWidth - r * 0.39, tyre), wheel(r * 0.5, r * 0.12, halfWidth - r * 0.06, steel));
  }
  return parts;
}

function cab(x, color) {
  return [
    box(1.9, 0.94, 2.18, x, 1.19, 0, color),
    box(1.78, 0.94, 2.11, x - 0.03, 2.1, 0, glass),
    box(0.28, 1, 2.14, x - 0.76, 2.1, 0, color),
    box(1.91, 0.16, 2.2, x - 0.03, 2.62, 0, color),
    box(1.58, 0.1, 1.88, x - 0.08, 2.75, 0, snow),
    box(0.1, 0.7, 1.02, x + 0.95, 1.23, 0, tyre),
    box(0.22, 0.26, 2.24, x + 0.88, 0.75, 0, steel),
    box(0.32, 0.1, 1.42, x, 2.84, 0, tyre),
    ...[-0.52, 0.52].map(z => box(0.27, 0.16, 0.38, x, 2.97, z, gold, 1)),
  ];
}

// Three folded faces, a dark cutting edge and high markers at the tips.
function blade(x, width, h) {
  const parts = [
    box(0.14, 0.15, width, 0.09, 0.12, 0, steel),
    box(0.13, h * 0.48, width, 0, 0.29 * h, 0, orange).rotateZ(0.32).translate(0.09 * h, 0, 0),
    box(0.14, h * 0.53, width, 0, 0, 0, gold).rotateZ(-0.24).translate(-0.02, 0.76 * h, 0),
    ...[-1, 1].map(s => box(0.06, h * 1.22, 0.055, 0, h * 0.68, s * (width / 2 - 0.05), orange)),
  ];
  return parts.map(p => p.rotateY(0.22).translate(x, 0, 0));
}

export const streetPlow = () => [
  ...cab(1.21, orange), ...axles([-2.77, -1.57, 1.44], 0.51, 1.16),
  box(5.84, 0.45, 1.92, -0.87, 0.74, 0, steel),
  box(0.95, 0.32, 1.02, 2.7, 0.55, 0, tyre), ...blade(3.33, 2.64, 1.04),
  box(3.8, 1.23, 2.14, -1.79, 1.67, 0, orange),
  box(3.94, 0.16, 2.28, -1.79, 2.3, 0, gold),
  box(3.69, 0.14, 2, -1.79, 2.42, 0, snow),
  ...[-3.48, -2.35, -1.22, -0.1].map(x => box(0.11, 1.14, 2.2, x, 1.68, 0, 0xa33f32)),
];

export const garbageTruck = () => [
  ...cab(2.89, cream), ...axles([-2.14, -0.97, 2.84], 0.52, 1.17),
  box(7.55, 0.39, 2.06, -0.12, 0.75, 0, steel),
  box(4.58, 2.18, 2.24, -0.52, 2.03, 0, green),
  box(4.42, 0.13, 2.1, -0.52, 3.16, 0, snow),
  box(4.62, 0.36, 2.27, -0.52, 2.08, 0, cream),
  ...[-2.65, -1.24, 0.17, 1.58].map(x => box(0.12, 2.1, 2.31, x, 2.03, 0, 0x185259)),
  // Open hopper, sloping packer and striped rear sill.
  box(0.12, 1.8, 2.02, -2.86, 1.96, 0, tyre),
  box(0.32, 1.25, 2.06, 0, 0, 0, steel).rotateZ(-0.55).translate(-3.28, 2.5, 0),
  ...[-1, 1].map(s => box(1.06, 1.62, 0.19, -3.32, 1.71, s * 1.05, green)),
  box(1.02, 0.36, 2.28, -3.38, 1.03, 0, gold),
  ...[-0.54, 0, 0.54].map(z => box(0.04, 0.35, 0.19, -3.88, 1.03, z, tyre)),
];

export const sidewalkTractor = () => [
  ...axles([-0.96, 0.51], 0.32, 0.58),
  box(2.4, 0.38, 0.95, -0.3, 0.51, 0, steel),
  box(0.78, 0.6, 0.9, -1.1, 0.93, 0, orange),
  box(0.85, 0.08, 0.94, -1.06, 1.25, 0, snow),
  box(1.25, 0.32, 1.03, -0.12, 0.84, 0, orange),
  box(1.15, 0.98, 0.99, -0.12, 1.48, 0, glass),
  box(0.08, 1, 1.02, -0.54, 1.49, 0, tyre),
  box(1.31, 0.12, 1.1, -0.12, 2.01, 0, orange),
  box(1.16, 0.07, 0.98, -0.12, 2.1, 0, snow),
  box(0.19, 0.18, 0.19, -0.12, 2.21, 0, gold, 1),
  box(0.56, 0.17, 0.39, 0.78, 0.36, 0, steel), ...blade(1.18, 1.21, 0.57),
];
