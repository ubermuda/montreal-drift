import { box, circle, loft, mix } from './toy.js';
import { spell, write } from './puffy.js';

const frame = 0x27243a, brass = 0xe8b781;
export const cream = 0xffebcb, snow = 0xe8e4ff;

// Local coordinates are metres along the wall, up from the pavement and out.
// The base of a shop is a shallow relief. Only signs and canopies project over the sidewalk.
export function shopfront(b, view, width) {
  const half = width / 2;
  const panel = (a, z, bottom, top, d, colour, glow = 0) => b.flat(view, a, z, bottom, top, d, colour, glow);
  function shape(points, d, colour, glow = 0) {
    b.face(view, points.map(([x, y]) => [x, y, d]), colour, glow);
  }
  function block(a, z, bottom, top, d, colour, back = 0.02, glow = 0) {
    const rings = [back, d].map((depth) => box(a, z, bottom, top).map(([x, y]) => [x, y, depth]));
    loft(b, view, rings, colour, { glow, rough: 0 });
  }
  function sign(text, x, y, span, size, d, ink = cream, fat = 0.13) {
    const word = spell(text);
    const scale = Math.min(size, span / (word.width + 0.5));
    write(b, view, word, x, y - 0.62 * scale, scale, d, { ink, fat, hop: 0, deep: 0, glow: 0.94 });
  }
  function lamp(x, y, d, hex = cream) {
    shape(circle(x, y, 0.065, 8), d, hex, 1);
    const { o, r, n } = view;
    b.halos.push({ x: o[0] + r[0] * x + n[0] * d, y, z: o[1] + r[1] * x + n[1] * d, size: 1.65, hex });
  }
  function window(a, z, bottom, top, colour, panes = 1) {
    panel(a, z, bottom, top, 0.11, frame);
    const w = (z - a) / panes;
    for (let i = 0; i < panes; i++) {
      const x = a + i * w;
      panel(x + 0.06, x + w - 0.06, bottom + 0.08, top - 0.08, 0.13, colour, 0.47);
      panel(x + 0.09, x + w - 0.09, top - 0.26, top - 0.14, 0.15, cream, 0.78);
      if (top - bottom > 1.5) {
        const sill = bottom + (top - bottom) * 0.3;
        panel(x + 0.06, x + w - 0.06, bottom + 0.08, sill, 0.14, mix(colour, frame, 0.45), 0.34);
        panel(x + 0.06, x + w - 0.06, sill, sill + 0.08, 0.145, mix(colour, frame, 0.25), 0.5);
        panel(x + w * 0.72, x + w * 0.79, sill, top - 0.28, 0.148, mix(colour, frame, 0.35), 0.4);
      }
      shape([[x + 0.09, bottom + 0.1], [x + w * 0.4, top - 0.32], [x + 0.09, top - 0.32]], 0.155, 0xafa6be, 0.3);
    }
  }
  function door(x, w, colour, count = 2) {
    window(x - w / 2, x + w / 2, 0, 2.92, colour, count);
    for (let i = 0; i < count; i++) {
      const u = x - w / 2 + (i + (i % 2 ? 0.15 : 0.85)) * w / count;
      block(u - 0.035, u + 0.035, 0.8, 1.55, 0.25, brass, 0.16);
    }
    panel(x - w / 2, x + w / 2, 2.32, 2.4, 0.18, frame);
    panel(x - w / 2, x + w / 2, 0.04, 0.18, 0.18, frame);
  }
  // Silhouettes behind the glass, facing the street.
  function coat(x, y, colour) {
    panel(x - 0.18, x + 0.18, y, y + 0.83, 0.17, frame);
    shape(circle(x, y + 1.56, 0.145, 8), 0.18, brass, 0.45);
    shape([[-0.36, 0.62], [0.36, 0.62], [0.27, 1.29], [0, 1.42], [-0.27, 1.29]].map(([u, h]) => [x + u, y + h]), 0.19, colour, 0.48);
    panel(x - 0.02, x + 0.02, y + 0.63, y + 1.35, 0.2, cream, 0.6);
  }
  return { half, panel, shape, block, sign, lamp, window, door, coat };
}
