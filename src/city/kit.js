// What a contributed building is drawn with: the landmarks' Shape, plus pictures from textures/. No loading and no page in here,
// so that the checks can build a model without a browser.
import { Shape, C, TAU, chance, square, round, rect } from './shape.js';

export const WHITE = 0xffffff;

/** textures: { name: { layer, metres } }, in the order they are packed in (papers.js). */
export class Drawing extends Shape {
  constructor(textures = {}) { super(); this.textures = textures; }

  texture(name) {
    const t = Object.hasOwn(this.textures, name) ? this.textures[name] : null;
    if (!t) throw new Error(`There is no texture "${name}". There are: ${Object.keys(this.textures).join(', ') || 'none'}`); return t;
  }

  /** Straight walls covered with a texture that repeats at its real size. tint colours it; an outline may go either way round. */
  paper(ring, y0, y1, name, { tint = WHITE, top = C.snow } = {}) {
    const { layer, metres } = this.texture(name); const turn = Math.sign(ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return s + x * q - p * z; }, 0));
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 0.02) return; const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      // Seen from outside, the picture runs left to right.
      this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [b[0], y1, b[1]], [a[0], y1, a[1]]], [uz * turn, 0, -ux * turn], tint, 0, ([x, y, z]) => [(((x - a[0]) * ux + (z - a[1]) * uz) * -turn) / metres, y / metres, layer, 0]);
    });
    if (top !== null) this.prism(ring, y1, y1, C.snow, top);
  }

  /** A flat face of any shape covered with a texture: gables, sloping roofs. out: any vector on the side it is seen from. */
  sheet(points, out, name, { tint = WHITE } = {}) {
    const { layer, metres } = this.texture(name); const [ox, oy, oz] = points[0]; const d = Math.hypot(...out); const n = out.map((v) => v / d);
    // Level lines of the picture stay level; its other direction climbs the face.
    const flat = Math.hypot(n[0], n[2]); const r = flat > 1e-3 ? [n[2] / flat, 0, -n[0] / flat] : [1, 0, 0]; const up = [n[1] * r[2] - n[2] * r[1], n[2] * r[0] - n[0] * r[2], n[0] * r[1] - n[1] * r[0]];
    this.face(points, out, tint, 0, ([x, y, z]) => { const p = [x - ox, y - oy, z - oz]; return [(p[0] * r[0] + p[1] * r[1] + p[2] * r[2]) / metres, (p[0] * up[0] + p[1] * up[1] + p[2] * up[2]) / metres, layer, 0]; });
  }

  /** The whole texture once, w metres wide and h high, on a wall that faces (nx, nz): a sign or a mural. Placed like a pane. */
  picture(x, y, z, nx, nz, w, h, name, { tint = WHITE } = {}) {
    const { layer } = this.texture(name); const d = Math.hypot(nx, nz); const [ux, uz] = [nz / d, -nx / d]; const [X, Z] = [x + (nx / d) * 0.14, z + (nz / d) * 0.14];
    const uv = new Map(); const points = [[0, 0], [1, 0], [1, 1], [0, 1]].map(([u, v]) => { const p = [X + ux * (u - 0.5) * w, y + v * h, Z + uz * (u - 0.5) * w]; uv.set(p, [u, v, layer, 0]); return p; });
    const { flood } = this; this.flood = null; this.face(points, [nx, 0, nz], tint, 0, (p) => uv.get(p)); this.flood = flood;
  }
}

/** Runs a model from buildings/. info: its building.json. Returns the finished Drawing. */
export function drawBuilding(model, info, textures) {
  const s = new Drawing(textures); const [outline] = info.outlines; const f = outline.map((p) => p[0]); const r = outline.map((p) => p[1]);
  model({ s, outline, outlines: info.outlines, height: info.height, front: Math.max(...f), back: Math.min(...f), left: Math.min(...r), right: Math.max(...r), C, TAU, chance, square, round, rect });
  return s;
}

/** What stands there if a model cannot be drawn: the plain block, so that nothing is ever missing from a street. */
export const plainBlock = ({ s, outlines, height, C: c }) => { for (const ring of outlines) s.prism(ring, 0, height, c.stone); };
