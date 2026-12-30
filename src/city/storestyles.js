import { arch, circle } from './toy.js';
import { cream, snow } from './shopfront.js';

const iron = 0x201e30, limestone = 0xdecbb9, pine = 0x12634f, cherry = 0xff384a;
const honey = 0xffb677, steel = 0x607294;

function banner(w, x, top, text, colour, spacing) {
  const bottom = top - spacing * text.length;
  w.block(x - 0.5, x + 0.5, bottom, top, 0.55, colour);
  [...text].forEach((c, i) => w.sign(c, x, top - (i + 0.53) * spacing, 0.79, spacing * 0.45, 0.565));
}

function arcade(w, x, radius, top, glass) {
  w.shape(arch(x, 0.32, top, radius), 0.095, iron);
  w.shape(arch(x, 0.42, top - 0.18, radius - 0.17), 0.105, glass, 0.34);
  for (const t of [-0.6, -0.3, 0, 0.3, 0.6]) {
    w.panel(x + t * radius - 0.04, x + t * radius + 0.04, 0.4, top - 0.22 - radius * t * t * 0.6, 0.12, iron);
  }
  w.panel(x - radius, x + radius, top - radius, top - radius + 0.14, 0.125, iron);
}

function tricottard(w, name) {
  const { half: h, block, window, coat, lamp, door, sign } = w;
  block(-h, h, 0, 9.4, 0.08, limestone);
  for (let i = 0; i < 12; i++) w.panel(-h, h, i * 0.8, i * 0.8 + 0.03, 0.09, 0x998383);
  block(-h, h, 0, 0.48, 0.21, 0x77657b);
  for (const x of [-11.6, -5.2, 1.2]) {
    arcade(w, x, 2.53, 8.7, 0x867384);
    window(x - 2.42, x + 2.42, 0.51, 3.95, honey, 3);
    coat(x - 0.7, 0.58, pine);
    coat(x + 0.72, 0.58, 0xac3947);
    banner(w, x + 3.2, 8.9, name.toUpperCase(), pine, 0.7);
  }
  // The glass bows out towards the street between two tall stone piers.
  for (let i = 0; i < 7; i++) {
    const x = 5.5 + i * 1.2;
    const d = 0.34 + 0.065 * (9 - (i - 3) ** 2);
    block(x, x + 1.18, 3, 8.7, d, steel, 0.1, 0.25);
    w.panel(x, x + 0.07, 3.05, 8.7, d + 0.01, iron);
    w.panel(x, x + 1.18, 6.46, 6.54, d + 0.025, iron);
    lamp(x + 0.6, 3.14, d + 0.03);
  }
  block(5.3, 14.1, 2.93, 3, 0.35, iron);
  for (const x of [6.9, 9.7, 12.5]) door(x, 2.72, honey);
  sign(name, 9.7, 5.1, 8, 0.99, 0.99, 0x54ff95);
  block(-h, h, 9.4, 9.55, 0.42, snow);
}

function grosbobo(w, name, main) {
  const { half: h, block, panel, sign, door, window } = w;
  block(-h, h, 0, 7.6, 0.08, 0xcfc1bc);
  for (let y = 0.5; y < 7.6; y += 0.52) panel(-h, h, y, y + 0.027, 0.09, 0x85758c);
  if (main) {
    window(-4, -0.66, 0.36, 3, 0xffebcf, 4);
    door(0.29, 1.8, honey);
    arcade(w, 2.8, 1.25, 6.6, 0x9b6c54);
    door(2.8, 1.98, 0xca9052);
    block(-3.96, -3.23, 4.75, 6.88, 0.65, pine);
    panel(-3.72, -3.47, 5.28, 6.35, 0.67, cream, 1);
    panel(-3.9, -3.29, 5.7, 5.95, 0.68, cream, 1);
  } else {
    for (const x of [-4.6, -1.55, 1.55, 4.6]) arcade(w, x, 1.08, 5.9, 0xbb876a);
  }
  sign(name, main ? -1.36 : 0, main ? 3.87 : 6.74, main ? 5.45 : 8, 0.72, 0.24, cherry, 0.13);
}

function essouffles(w, name, main) {
  const { half: h, block, door, window, panel, sign, coat } = w;
  const x = main ? h - 3.25 : -h + 3.25;
  block(-h, h, 0, 10.2, 0.08, iron);
  window(-h + 0.14, h - 0.14, 4.93, 10.1, 0x435875, main ? 10 : 7);
  window(-h + 0.14, x - 1.6, 0.16, 3.13, steel, main ? 5 : 1);
  window(x + 1.6, h - 0.14, 0.16, 3.13, steel, main ? 1 : 3);
  if (main) door(x, 3.1, 0x34435c);
  else window(x - 1.6, x + 1.6, 0.16, 3.13, 0x34435c, 2);
  for (const u of [x - 2.22, x + 2.22]) {
    panel(u - 0.53, u + 0.53, 0.36, 2.83, 0.16, 0x48baff, 0.65);
    coat(u, 0.54, 0xff603a);
  }
  const [first, last] = name.split(' ');
  sign(first, x, 4.45, 4.4, 0.46, 0.22);
  sign(last, x, 3.61, 4.4, 0.46, 0.22);
  banner(w, main ? x - 3.08 : x + 3.08, 10.5, (main ? first : last).toUpperCase(), iron, 0.98);
}

function piedsgauches(w, name) {
  const { half: h, block, panel, sign, door, window, shape, coat } = w;
  block(-h, h, 0, 5.8, 0.08, limestone);
  door(0, 2.54, steel);
  for (const x of [-3.3, 3.3]) {
    window(x - 1.77, x + 1.77, 0.24, 3.23, 0xffca9f, 2);
    coat(x - 0.72, 0.42, x < 0 ? iron : cherry);
    for (let i = 0; i < 4; i++) {
      const y = 0.58 + 0.54 * i;
      panel(x + 0.12, x + 1.53, y - 0.08, y, 0.22, iron);
      const leather = i % 2 ? cherry : iron;
      shape([[x + 0.3, y], [x + 1.35, y], [x + 1.28, y + 0.15], [x + 0.85, y + 0.23], [x + 0.32, y + 0.21]], 0.24, leather, 0.32);
      panel(x + 0.32, x + 0.67, y + 0.18, y + 0.39, 0.245, leather, 0.32);
      panel(x + 0.71, x + 0.83, y + 0.16, y + 0.24, 0.25, cream, 0.65);
      panel(x + 0.3, x + 1.35, y, y + 0.06, 0.25, cream, 0.7);
    }
  }
  sign(name, 0, 4.38, 9, 0.92, 0.25, cherry, 0.13);
  block(-h, h, 5.73, 5.88, 0.45, snow);
}

function atchoum(w, name) {
  const { block, window, door, panel, lamp, sign } = w;
  block(-3, 3, 0, 7.6, 0.09, iron);
  for (const x of [-2.84, 2.84]) block(x - 0.16, x + 0.16, 0, 7.6, 0.37, 0xbdb6c6);
  window(-2.66, 2.66, 5, 7.55, 0x384365, 3);
  window(-2.66, 2.66, 2.93, 3.61, steel, 3);
  door(0, 2.48, 0xffe3b9);
  for (const x of [-1.94, 1.94]) {
    window(x - 0.69, x + 0.69, 0, 2.92, cream);
    panel(x - 0.54, x + 0.54, 0.62, 2.21, 0.17, x < 0 ? 0xc64e7d : 0x4899bc, 0.7);
    for (let i = 0; i < 3; i++) panel(x - 0.36, x + 0.27, 1.84 - i * 0.15, 1.9 - i * 0.15, 0.18, cream, 1);
  }
  block(-2.68, 2.68, 3.6, 4.82, 0.77, 0x131123);
  sign(name.toUpperCase(), 0, 4.24, 5.1, 0.58, 0.79, 0xfffaff);
  for (const x of [-1.82, 0, 1.82]) lamp(x, 3.68, 0.8);
}

function moudugenou(w, name, main) {
  const { half: h, block, window, door, coat, sign, panel, shape } = w;
  block(-h, h, 0, 7.45, 0.08, 0xb5a090);
  for (const x of [-h / 2, h / 2]) {
    const a = x - h / 2 + 0.34, z = x + h / 2 - 0.34;
    window(a, z, 4.7, 7.3, 0x50435e, 3);
    block(a, z, 3.36, 4.68, 0.46, pine);
    if (x > 0 && main) door(a + 1.31, 2.6, honey);
    const left = x > 0 && main ? a + 2.65 : a;
    window(left, z, 0.4, 3.34, honey, 2);
    block(left, z, 0, 0.39, 0.32, 0x897478);
    const mid = (left + z) / 2;
    coat(mid, 0.42, 0x536364);
    shape(arch(mid, 2.03, 2.27, 0.18), 0.2, cherry, 0.6);
    for (let i = 0; i < 5; i++) panel(mid - 1.66, mid - 0.77, 0.44 + 0.13 * i, 0.55 + 0.13 * i, 0.21, i % 2 ? pine : cream, 0.45);
    if (x > 0) sign(name, x, 3.99, z - a - 0.4, 0.71, 0.48);
  }
  banner(w, -h + 0.61, 7.64, name.split(' ')[0].toUpperCase(), pine, 0.6);
}

function cafefrette(w, name) {
  const { block, panel, window, sign, door, shape, lamp } = w;
  block(-5.5, 5.5, 0, 7, 0.08, limestone);
  for (let i = 1; i < 10; i++) panel(-5.5, 5.5, i * 0.7, i * 0.7 + 0.034, 0.09, 0x957977);
  block(-5.5, -1.63, 0, 0.52, 0.24, 0x49445a);
  window(-5.04, -1.63, 0.54, 3.47, 0xff9349);
  door(-0.3, 2.58, honey);
  panel(-1.59, 1, 2.92, 3.47, 0.18, iron);
  sign('1257', -0.3, 3.16, 1.12, 0.19, 0.2);
  block(-1.59, 1, 0, 0.055, 0.32, steel);
  block(-5.14, 1.1, 3.47, 4.56, 0.43, 0x737180);
  sign(name, -2.35, 4, 4.75, 0.54, 0.47, cherry, 0.13);
  block(-5.44, -4.8, 3.5, 4.55, 1.09, 0x95243a);
  lamp(-5.12, 4.05, 1.13);
  // A steaming paper cup decal and the neighbouring brass portal.
  shape([[-3.72, 1.1], [-2.98, 1.1], [-2.81, 2.13], [-3.89, 2.13]], 0.18, 0xb72a3d, 0.4);
  panel(-3.99, -2.71, 2.14, 2.26, 0.19, cream, 0.8);
  for (const x of [-3.5, -3.22]) panel(x, x + 0.06, 2.37, 2.7, 0.18, cream, 0.75);
  block(2.3, 4.82, 0, 3.52, 0.19, 0xb37b4f);
  panel(3.53, 3.59, 0, 3.52, 0.2, iron);
  shape(circle(3.56, 4.76, 0.94, 20), 0.18, iron);
  for (let i = -3; i <= 3; i++) {
    const y = Math.sqrt(0.84 - (0.23 * i) ** 2);
    panel(3.53 + 0.23 * i, 3.59 + 0.23 * i, 4.76 - y, 4.76 + y, 0.19, honey, 0.45);
  }
}

function cinesieste(w, name) {
  const { block, window, door, panel, lamp, sign } = w;
  block(-8.5, 8.5, 0, 14, 0.08, limestone);
  window(-8.25, 3.05, 0.24, 3.61, 0xd5a886, 7);
  for (let i = 0; i < 14; i++) {
    const x = -8.21 + i * 0.8;
    panel(x, x + 0.045, 2.69, 3.66, 0.19, iron);
    w.shape(circle(x + 0.4, 3.08, 0.27, 8), 0.19, iron);
    w.shape(circle(x + 0.4, 3.08, 0.21, 8), 0.2, steel);
  }
  panel(-8.25, 3.05, 2.62, 2.74, 0.23, iron);
  arcade(w, 5.75, 2.38, 8.46, steel);
  door(5.75, 3.8, honey);
  for (const x of [-4, 0, 5.75]) for (const dx of [-1, 0, 1]) {
    window(x + dx - 0.42, x + dx + 0.42, 9.3, 12.9, 0x41334b);
  }
  block(-8.5, 8.5, 13.6, 14.1, 0.6, iron);
  block(-8.5, 8.5, 14.1, 14.24, 0.64, snow);
  // Perforated ribbon with a scalloped outline in elevation.
  for (let i = 0; i < 23; i++) {
    const x = -8.43 + i * 0.5, y = 4.54 + Math.cos(i * 0.43) * 0.24;
    block(x, x + 0.5, y - 0.88, y + 0.88, 1.23, 0x4a384e, 0.12);
    for (const edge of [y - 0.76, y + 0.76]) {
      panel(x, x + 0.5, edge - 0.12, edge + 0.12, 1.24, cream, 0.75);
      panel(x + 0.1, x + 0.4, edge - 0.064, edge + 0.064, 1.26, iron);
    }
  }
  sign(name, -2.29, 4.5, 10.1, 0.52, 1.29);
  for (let i = 0; i < 14; i++) block(-8.4, -5.68, 5.7 + i * 0.6, 6 + i * 0.6, 1, steel);
  block(-8.04, -6.04, 5.48, 14.5, 1.25, 0xd93420, 0.1, 0.73);
  [...name.split(' ')[0].toUpperCase()].forEach((c, i) => sign(c, -7.04, 13 - i * 1.96, 1.58, 0.96, 1.27));
  for (let i = 0; i < 6; i++) {
    const x = -5.54 + 1.51 * i;
    lamp(x, 3.93 + Math.cos((x + 8.43) * 0.86) * 0.24, 1.31, honey);
  }
}

export const FRONTS = { atchoum, moudugenou, cafefrette, cinesieste, tricottard, grosbobo, essouffles, piedsgauches };
