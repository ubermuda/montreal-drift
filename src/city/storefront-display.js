import { drawGrocery } from './grocery-display.js';
import { circle } from './toy.js';
import { cream, snow } from './shopfront.js';

const ink = 0x28223a, gold = 0xffb661, cherry = 0xc93e54, jade = 0x388974;
const palettes = {
  diner: 0x983740, sushi: 0x3e2944, cafe: 0x693641, pub: 0x1b514e, market: 0x306148,
  pharmacy: 0x235764, bank: 0x343e78, fashion: 0x64365f, jewel: 0x47325a, optics: 0x324858,
  barber: 0x304269, salon: 0xa3406a, ink: 0x37253a, pet: 0x4e537c, cinema: 0x882646,
  art: 0x504490, home: 0x805048, cycle: 0x205168, tools: 0x93482a, tyre: 0x403749,
  fuel: 0x244d83, parcel: 0x593483,
};

function display(w, style, x, span, colour) {
  // Scale the merchandise to the remaining glass on each side of the real door.
  const s = Math.min(1, span / 1.3);
  const rect = (a, b, y, h, d, c) => w.panel(x + a*s, x + b*s, y, y+h, d, c, 0.48);
  const disc = (u, y, r, d, c) => w.shape(circle(x + u*s, y, r*s, 10), d, c, 0.55);
  switch (style) {
    case 'home':
      rect(-0.46, 0.46, 0.75, 0.74, 0.17, colour);
      rect(-0.54, 0.54, 0.75, 0.32, 0.18, ink);
      rect(-0.39, 0.39, 0.93, 0.14, 0.19, gold);
      break;
    case 'tools':
      rect(-0.08, 0.08, 0.79, 1.2, 0.17, gold);
      rect(-0.42, 0.42, 1.82, 0.35, 0.18, ink);
      break;
    case 'parcel':
      rect(-0.48, 0.48, 0.78, 0.86, 0.17, gold);
      rect(-0.09, 0.09, 0.78, 0.86, 0.18, cream);
      break;
    case 'pharmacy':
      rect(-0.46, 0.46, 1.45, 0.26, 0.17, jade);
      rect(-0.14, 0.14, 1.11, 0.94, 0.18, jade);
      break;
    case 'fashion':
      if (span > 0.8) w.coat(x, 0.53, colour);
      break;
    case 'tyre': case 'cycle': case 'optics':
      for (const u of [-0.29, 0.29]) {
        disc(u, 1.4, 0.27, 0.18, ink);
        disc(u, 1.4, style === 'tyre' ? 0.13 : 0.21, 0.19, cream);
      }
      if (style !== 'tyre') rect(-0.18, 0.18, 1.44, 0.06, 0.2, ink);
      if (style === 'cycle') {
        w.shape([[x-0.3*s, 1.46], [x+0.12*s, 1.46], [x-0.11*s, 1.79]], 0.21, cherry, 0.5);
        rect(-0.24, 0, 1.79, 0.06, 0.22, ink);
        rect(0.22, 0.28, 1.4, 0.53, 0.21, ink);
        rect(0.13, 0.32, 1.87, 0.06, 0.22, ink);
      }
      break;
    case 'diner': case 'cafe': case 'pub': case 'sushi':
      rect(-0.6, 0.6, 1.03, 0.1, 0.18, ink);
      if (style === 'sushi') {
        for (const u of [-0.34, 0, 0.34]) {
          disc(u, 1.13 + s*0.16, 0.16, 0.19, ink);
          disc(u, 1.13 + s*0.16, 0.12, 0.2, cream);
          disc(u, 1.13 + s*0.16, 0.07, 0.21, cherry);
        }
      } else if (style === 'diner') {
        w.shape([[x-0.23*s, 1.13], [x+0.23*s, 1.13], [x+0.49*s, 1.52], [x-0.49*s, 1.52]], 0.19, colour, 0.5);
        rect(-0.44, 0.44, 1.44, 0.06, 0.2, cream);
        for (const u of [-0.17, 0.13]) rect(u, u+0.06, 1.6, 0.3, 0.2, cream);
      } else {
        const h = style === 'pub' ? 0.64 : 0.36;
        disc(0.28, 1.13+h/2, 0.16, 0.17, cream);
        disc(0.28, 1.13+h/2, 0.1, 0.18, colour);
        rect(-0.26, 0.26, 1.13, h, 0.19, style === 'pub' ? gold : colour);
        rect(-0.28, 0.28, 1.13+h, 0.08, 0.2, cream);
      }
      break;
    case 'salon': case 'barber':
      for (let i = 0; i < 9; i++) rect(-0.18, 0.18, 0.86+i*0.16, 0.16, 0.18, [cream, cherry, cream, colour][i%4]);
      break;
    case 'pet':
      disc(0, 1.3, 0.29, 0.18, ink);
      for (const u of [-0.36, 0, 0.36]) disc(u, 1.3+s*(u ? 0.33 : 0.49), 0.13, 0.18, ink);
      break;
    case 'bank': case 'fuel':
      rect(-0.48, 0.48, 0.52, 1.45, 0.17, ink);
      rect(-0.35, 0.35, 1.4, 0.4, 0.18, 0x77cccc);
      rect(-0.2, 0.2, 1.1, 0.07, 0.19, cream);
      break;
    case 'jewel':
      disc(0, 1.36, 0.42, 0.17, gold);
      disc(0, 1.36, 0.31, 0.18, colour);
      disc(0, 1.36+s*0.42, 0.17, 0.19, cream);
      break;
    case 'art': case 'cinema': case 'ink':
      rect(-0.5, 0.5, 0.83, 1.5, 0.17, ink);
      rect(-0.43, 0.43, 0.9, 1.35, 0.18, colour);
      disc(0, 1.72, 0.34, 0.19, gold);
      if (style === 'cinema') {
        for (const u of [-0.13, 0.13]) for (const v of [-0.13, 0.13]) disc(u, 1.72+s*v, 0.085, 0.2, ink);
      } else {
        w.shape([[x-0.4*s, 1.28], [x+0.4*s, 1.28], [x+0.16*s, 1.94]], 0.2, jade, 0.45);
      }
      rect(-0.31, 0.31, 1.03, 0.09, 0.2, cream);
      break;
    default:
      for (const y of [0.85, 1.53]) {
        rect(-0.6, 0.6, y, 0.07, 0.17, ink);
        for (let i = 0; i < 3; i++) {
          const u = -0.54 + i*0.37;
          rect(u, u+0.33, y+0.07, 0.37+i*0.06, 0.18, [cherry, jade, gold][i]);
        }
      }
  }
}

export function drawStorefront(w, face) {
  const { style, name } = face;
  if (face.lintel || style === 'corner') return drawGrocery(w, face);
  const h = w.half, colour = palettes[style];
  const glass = ['bank', 'pharmacy', 'optics'].includes(style) ? 0x99cdda : 0xffbc86;
  w.block(-h, h, 0, 3.95, 0.085, colour);
  w.door(0, 1.12, glass, 1);
  for (const side of [-1, 1]) {
    const span = h - 0.76, x = side * (0.62 + span/2);
    if (span < 0.42) {
      w.panel(x-0.06, x+0.06, 0.45, 2.7, 0.13, cream, 0.56);
      continue;
    }
    w.window(x-span/2, x+span/2, 0.4, 2.92, glass);
    display(w, style, x, span, side < 0 ? colour : 0x55456c);
    w.block(x-span/2, x+span/2, 0.32, 0.4, 0.24, ink);
  }
  w.block(-h, h, 2.92, 3.03, 0.29, ink);
  w.block(-h, h, 3.04, 3.93, 0.42, colour);
  w.sign(name, 0, 3.48, 2*h-0.22, 0.34, 0.44);
  w.block(-h, h, 3.94, 4.02, 0.48, snow);
  if (['market', 'cafe', 'diner'].includes(style)) {
    const stripes = 2 * Math.floor(h / 0.31) + 1;
    const step = 2*h / stripes;
    for (let i = 0; i < stripes; i++) {
      w.panel(-h+i*step, -h+(i+1)*step, 2.82, 3.02, 0.31, i%2 ? cream : colour);
    }
  }
  if (style === 'cinema' || style === 'pub') {
    for (let x = -h+0.16; x < h-0.1; x += 0.31) w.shape(circle(x, 3.11, 0.046, 6), 0.45, gold, 1);
  }
}
