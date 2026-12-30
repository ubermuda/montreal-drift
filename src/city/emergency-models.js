// Original Montréal liveries. All parts face +x and share traffic's instanced material.
import * as THREE from 'three';
import { box, paint } from './models.js';
import { GLYPHS } from './pixeltext.js';
import { EMERGENCY } from './emergency.js';

const tyre = 0x16152c, glass = 0x27355c, chrome = 0xb6bad1, white = 0xf6f2ff;
const navy = 0x163771, blue = 0x165fbd, yellow = 0xffe742, red = 0xd42839;
const sides = [-1, 1];

// Flat lettering on both sides, one quad per run of lit pixels.
function lettering(word, x, y, z, dot, ink) {
  const vertices = [];
  for (let i = 0; i < word.length; i++) {
    const rows = GLYPHS[word[i]];
    for (let j = 0; j < 7; j++) for (let k = 0; k < 5; k++) {
      const row = parseInt(rows[j], 32);
      if (!(row & (16 >> k))) continue;
      let run = 1;
      while (row & (16 >> (k + run))) run++;
      const u = (i * 6 + k - word.length * 3 + 0.5) * dot, v = y + (3.5 - j) * dot;
      for (const s of sides) {
        const a = x + s * u, b = a + s * dot * run;
        vertices.push(a,v,s*z, a,v-dot,s*z, b,v,s*z, b,v,s*z, a,v-dot,s*z, b,v-dot,s*z);
      }
      k += run - 1;
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
  return paint(g, ink, 0.22);
}

function rearMarkings(x, y, width) {
  const parts = [];
  for (const s of sides) for (let i = 0; i < 3; i++) {
    parts.push(box(0.025, 0.12, width, 0, 0, 0, yellow, 0.28)
      .rotateX(s * 0.37).translate(x, y + i * 0.26, s * width * 0.465));
  }
  return parts;
}

function chassis({ hl, hw }, axles, r) {
  const parts = [box(hl * 2 - 0.08, 0.25, hw * 2 - 0.06, 0, r + 0.12, 0, tyre),
    box(0.1, 0.16, hw * 2, hl - 0.05, r + 0.08, 0, chrome),
    box(0.1, 0.16, hw * 2, -hl + 0.05, r + 0.08, 0, chrome)];
  for (const x of axles) for (const s of sides) {
    const wheel = (radius, z, color) => paint(new THREE.CylinderGeometry(radius, radius, radius === r ? 0.24 : 0.26, 12)
      .rotateX(Math.PI / 2).translate(x, r, s * z), color);
    parts.push(wheel(r, hw - 0.13, tyre), wheel(r * 0.52, hw - 0.13, chrome));
  }
  return parts;
}

function windshield(length, height, width, x, y, slope) {
  const g = new THREE.BoxGeometry(length, height, width);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) if (p.getY(i) > 0) {
    p.setX(i, p.getX(i) - (p.getX(i) > 0 ? slope : -0.1));
    p.setZ(i, p.getZ(i) * 0.91);
  }
  return paint(g.translate(x, y, 0), glass);
}

function police(kind) {
  return [...chassis(kind, [-1.48, 1.53], 0.38),
    box(4.7, 0.62, 1.88, 0, 0.85, 0, navy),
    windshield(3.34, 0.55, 1.8, -0.57, 1.43, 0.71),
    box(2.6, 0.11, 1.67, -0.88, 1.74, 0, navy),
    box(1.22, 0.04, 1.31, -1.39, 1.81, 0, white),
    box(0.09, 0.54, 1.81, -0.25, 1.43, 0, navy),
    box(0.13, 0.54, 1.81, -1.52, 1.43, 0, navy),
    box(2.24, 0.54, 1.9, -0.2, 0.88, 0, white),
    box(4.58, 0.075, 1.92, 0, 1.1, 0, blue),
    lettering('POLICE', -0.21, 0.86, 0.96, 0.045, navy),
    box(0.07, 0.27, 1.02, 2.35, 0.86, 0, tyre),
    lettering('POLICE', 0, 0.87, 0.01, 0.031, white).rotateY(-Math.PI / 2).translate(-2.35, 0, 0),
    ...sides.map(s => box(0.1, 0.57, 0.07, 2.35, 0.78, s * 0.38, tyre))];
}

function ambulance(kind) {
  const parts = [...chassis(kind, [-1.96, 2.12], 0.43),
    box(3.9, 2.07, 2.12, -1.17, 1.7, 0, yellow),
    box(2.35, 0.65, 2, 1.94, 0.99, 0, yellow),
    windshield(1.95, 0.8, 1.95, 1.75, 1.71, 0.64),
    box(1.43, 0.12, 1.82, 1.39, 2.15, 0, yellow),
    box(0.06, 0.37, 1.16, 3.11, 1, 0, tyre),
    box(6.15, 0.35, 2.14, 0, 1.1, 0, white),
    box(6.13, 0.22, 2.16, 0, 1.1, 0, blue),
    box(3.44, 0.065, 1.77, -1.33, 2.76, 0, white),
    lettering('AMBULANCE', -0.69, 1.92, 1.08, 0.046, navy),
    box(0.025, 1.95, 0.035, -3.13, 1.7, 0, navy)];
  for (const s of sides) {
    parts.push(box(0.04, 0.64, 0.56, -3.12, 1.94, s * 0.46, glass),
      box(0.04, 0.16, 0.43, -3.12, 2.53, s * 0.72, red));
    for (const angle of [0, Math.PI / 3, -Math.PI / 3]) {
      parts.push(box(0.21, 0.99, 0.02, 0, 0, 0, blue).rotateZ(angle).translate(-2.52, 1.92, s * 1.07));
    }
  }
  return parts;
}

function fire(kind) {
  const parts = [...chassis(kind, [-2.53, 2.42], 0.52),
    box(7.8, 1.01, 2.28, 0, 1.23, 0, red),
    box(2.77, 0.98, 2.23, 2.51, 2.19, 0, glass),
    box(0.08, 0.98, 2.24, 2.52, 2.19, 0, red),
    box(0.06, 0.98, 0.09, 3.9, 2.19, 0, red),
    box(2.79, 0.27, 2.29, 2.51, 2.8, 0, white),
    box(0.08, 0.73, 1.23, 3.9, 1.25, 0, chrome),
    box(5, 1.01, 2.24, -1.4, 2.19, 0, red),
    box(7.76, 0.14, 2.32, 0, 1.52, 0, white),
    lettering('INCENDIE', 2.52, 1.24, 1.16, 0.047, white),
    ...rearMarkings(-3.916, 1.11, 0.72),
    ...sides.map(s => box(0.04, 0.16, 0.43, -3.9, 2.54, s * 0.86, red)),
    lettering('INCENDIE', 0, 2.16, 0.01, 0.037, white).rotateY(-Math.PI / 2).translate(-3.9, 0, 0),
    box(4.75, 0.1, 1.91, -1.4, 2.74, 0, white)];
  for (const s of sides) {
    parts.push(box(4.9, 0.16, 0.1, -1.4, 2.93, s * 0.43, chrome),
      box(1.3, 0.89, 0.08, 0.32, 2.12, s * 1.12, tyre));
    for (const x of [-3.25, -2.06, -0.87]) parts.push(box(1.05, 0.81, 0.06, x, 2.13, s * 1.13, chrome),
      box(0.42, 0.06, 0.04, x, 1.87, s * 1.16, tyre));
    for (const x of [-0.02, 0.62]) parts.push(paint(new THREE.CylinderGeometry(0.19, 0.19, 0.1, 8)
      .rotateX(Math.PI / 2).translate(x, 2.12, s * 1.14), chrome));
  }
  for (let i = 0; i < 12; i++) parts.push(box(0.07, 0.08, 0.8, -3.6 + i * 0.4, 2.93, 0, chrome));
  for (let i = 0; i < 4; i++) parts.push(box(0.04, 0.065, 1.11, 3.93, 1 + 0.16 * i, 0, tyre));
  return parts;
}

const shapes = { police, ambulance, fire };
function vehicle(kind) {
  const [x,y,z] = kind.bar;
  return [...shapes[kind.name](kind),
    box(0.32, 0.15, z * 2 + 0.38, x, y, 0, tyre),
    ...sides.map(s => box(0.34, 0.16, 0.41, x, y, z * s, s > 0 && kind.name === 'police' ? blue : red))];
}

export const fleetModels = Object.fromEntries(EMERGENCY.map(kind => [
  kind.name, { make: () => vehicle(kind), lamps: kind.lamps },
]));

// Reuse the headlight and halo batches. The roof and rear lenses follow the
// vehicle's full transform, including the slope of the road.
export function createBeacons(lamps, halos) {
  const local = new THREE.Matrix4(), world = new THREE.Matrix4(), color = new THREE.Color();
  function lens(matrix, [x, y, z], side, rear, hex, level) {
    local.makeScale(rear ? 0.9 : 6, 1.1, rear ? 1.25 : 1.2).setPosition(x, y, side * z);
    world.multiplyMatrices(matrix, local);
    lamps.setMatrixAt(lamps.count, world);
    lamps.setColorAt(lamps.count++, color.setHex(hex).multiplyScalar(level));
    const size = 1.5 + level;
    halos.setMatrixAt(halos.count, local.makeScale(size, size, size).copyPosition(world));
    halos.setColorAt(halos.count++, color.setHex(hex, THREE.LinearSRGBColorSpace).multiplyScalar(level));
  }
  return (matrix, kind, time, flash) => {
    const pulse = flash ? Math.sin(2 * Math.PI * 1.4 * time) : 0;
    for (const side of sides) {
      const hex = side > 0 && kind.name === 'police' ? 0x367eff : 0xff2139;
      const level = 0.78 + 0.67 * pulse * side;
      lens(matrix, kind.bar, side, false, hex, level);
      if (kind.rear) lens(matrix, kind.rear, side, true, hex, level);
    }
  };
}
