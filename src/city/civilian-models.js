// +X faces forward. White panels take the instance paint, snow stays lilac.
import * as THREE from 'three';
import { paint, box, PAINTS, taper } from './models.js';
import { CIVILIANS } from './civilian.js';

const body = 0xffffff, trim = 0x312944, glass = 0x273459, tyre = 0x17162d;
const chrome = 0xa5acc2, snow = 0xeeeaff, sides = [-1, 1];

function wheels({ axle, hw }, r) {
  const parts = [];
  for (const x of [-axle, axle]) for (const s of sides) {
    const wheel = (radius, depth, offset, color) => paint(new THREE.CylinderGeometry(radius, radius, depth, 8)
      .rotateX(Math.PI / 2).translate(x, r, s * (hw - offset)), color);
    parts.push(wheel(r, 0.22, 0.13, tyre), wheel(r * 0.54, 0.03, 0.015, chrome));
  }
  return parts;
}

function chassis(kind, radius, belt, lampY) {
  const { hl, hw } = kind;
  const base = radius + 0.14;
  return [
    box(2 * hl - 0.06, 0.23, 2 * hw - 0.07, 0, base - 0.09, 0, trim),
    box(2 * hl, belt - base, 2 * hw - 0.1, 0, (belt + base) / 2, 0, body),
    box(0.035, 0.18, 0.76, hl - 0.01, lampY, 0, tyre),
    box(0.025, 0.13, 0.34, -hl, base + 0.14, 0, chrome),
    ...wheels(kind, radius),
  ];
}

function cabin(kind, belt, roof, rear, windshield, tail, slope, pillars) {
  const width = 2 * kind.hw - 0.16, back = rear + tail, front = windshield - slope;
  const parts = [
    taper(rear, windshield, belt - 0.01, roof, width, tail, slope, 0.12, glass),
    taper(back - 0.06, front + 0.06, roof - 0.04, roof + 0.055, width - 0.17, 0.04, 0.04, 0.045, body),
    taper(back + 0.06, front - 0.13, roof + 0.05, roof + 0.12, width - 0.43, 0.13, 0.11, 0.09, snow),
  ];
  for (const x of pillars) parts.push(taper(x - 0.052, x + 0.052, belt, roof, width + 0.02, 0, 0, 0.12, trim));
  return parts;
}

function hatchback(k, y) {
  return [...chassis(k, 0.31, 0.94, y), ...cabin(k, 0.94, 1.45, -1.86, 1.24, 0.39, 0.69, [-0.39]),
    box(0.24, 0.07, 1.34, -1.55, 1.47, 0, trim),
    ...sides.map(s => box(0.11, 0.27, 0.15, -1.86, 0.89, s * 0.71, 0xb72c48))];
}

function wagon(k, y) {
  return [...chassis(k, 0.33, 0.93, y), ...cabin(k, 0.93, 1.42, -2.28, 1.27, 0.16, 0.74, [-1.43, -0.3]),
    ...sides.flatMap(s => [
      box(2.43, 0.1, 0.075, -0.86, 1.54, s * 0.655, chrome),
      ...[-1.84, 0.12].map(x => box(0.09, 0.1, 0.09, x, 1.49, s * 0.655, trim)),
      box(4.39, 0.065, 0.04, 0, 0.69, s * 0.867, trim),
    ])];
}

function minivan(k, y) {
  return [...chassis(k, 0.36, 1.08, y), ...cabin(k, 1.08, 1.79, -2.47, 1.86, 0.13, 0.87, [-1.4, 0.16]),
    ...sides.flatMap(s => [
      box(1.78, 0.065, 0.04, -1.31, 1, s * 0.936, trim),
      box(0.22, 0.055, 0.04, -0.08, 0.96, s * 0.936, chrome),
      box(1.95, 0.105, 0.12, 0, 0.4, s * 0.92, chrome),
    ])];
}

function pickup(k, y) {
  const parts = [...chassis(k, 0.41, 1.16, y), ...cabin(k, 1.16, 1.88, -0.61, 1.65, 0.05, 0.6, [0.32]),
    box(1.86, 0.05, 1.73, -1.65, 1.17, 0, trim),
    taper(-2.48, -0.87, 1.19, 1.28, 1.54, 0.14, 0.19, 0.11, snow),
    box(0.14, 0.25, 1.89, -2.63, 1.275, 0, body),
    box(0.05, 0.14, 1.85, 2.69, 0.59, 0, chrome)];
  for (const s of sides) parts.push(box(1.92, 0.25, 0.13, -1.6, 1.275, s * 0.87, body),
    box(1.96, 0.05, 0.14, -1.59, 1.41, s * 0.87, trim));
  return parts;
}

function crossover(k, y) {
  return [...chassis(k, 0.38, 1.14, y), ...cabin(k, 1.14, 1.63, -2.12, 1.33, 0.64, 0.67, [-1.1, -0.14]),
    box(0.33, 0.065, 1.38, -1.58, 1.65, 0, trim),
    box(4.18, 0.16, 1.8, 0, 0.58, 0, trim),
    ...sides.map(s => box(0.88, 0.09, 0.05, -1.67, 1, s * 0.875, 0xb62c40))];
}

function delivery(k, y) {
  return [...chassis(k, 0.34, 1.04, y), ...cabin(k, 1.04, 1.77, 0.04, 1.68, 0.04, 0.68, []),
    taper(-2.24, 0.16, 1.035, 1.99, 1.74, 0, 0.08, 0.07, body),
    taper(-2.16, 0.02, 1.98, 2.1, 1.52, 0.1, 0.15, 0.09, snow),
    box(0.025, 1.2, 0.035, -2.24, 1.3, 0, trim),
    ...sides.flatMap(s => [
      box(2.25, 0.16, 0.075, -1.06, 1.21, s * 0.849, 0xe4873a),
      box(0.025, 0.45, 0.6, -2.24, 1.52, s * 0.4, glass),
    ])];
}

const designs = {
  hatchback: [hatchback, 0.73, 0.59],
  wagon: [wagon, 0.76, 0.64],
  minivan: [minivan, 0.87, 0.72],
  pickup: [pickup, 0.96, 0.74],
  crossover: [crossover, 0.94, 0.66],
  delivery: [delivery, 0.85, 0.69],
};
const courierPaints = [0xeee9ea, 0xcbd2df, 0xe6e0da, 0x63558e, 0x52718b];
export const civilianModels = Object.fromEntries(CIVILIANS.map(kind => {
  const [make, up, side] = designs[kind.name];
  return [kind.name, { make: () => make(kind, up), lamps: [up, side], paints: make === delivery ? courierPaints : PAINTS }];
}));
