// The tool the landmarks are modelled with: flat faces with a colour and a glow per corner, gathered into one mesh.
import * as THREE from 'three';

export const C = {
  stone: 0x857a9c, pale: 0xa79dbd, trim: 0xc3b8d2, dark: 0x4a3f66, rubble: 0x5d5074, white: 0xcfc6e2, slate: 0x4f4a72, snow: 0xe2ddfa,
  tin: 0x8d93bf, copper: 0x4f9c8c, bronze: 0x8c5f66, rust: 0x5a3048, wood: 0x6a4650, gold: 0xffb45c, pane: 0x1c1738, warm: 0xffc873, cool: 0x9fd8ff, blue: 0x3f6bff, steel: 0x6f6c98, bulb: 0xf6f3ff,
};
export const TAU = Math.PI * 2;

/** Collects flat faces with a colour and a glow (0..1, how much it shines by itself) per corner. */
export class Shape {
  constructor() { this.p = []; this.c = []; this.g = []; this.w = []; this.flood = null; this.colours = new Map(); }

  rgb(hex) { let c = this.colours.get(hex); if (!c) this.colours.set(hex, c = new THREE.Color(hex)); return c; }

  /** A flat face. out: any vector on the side it is seen from. Its corners are lit by the floodlights, if any are on. */
  face(points, out, hex, glow = 0, wall = null) {
    const [a, b, c] = points; const u = b.map((v, i) => v - a[i]); const w = c.map((v, i) => v - a[i]);
    const facing = (u[1] * w[2] - u[2] * w[1]) * out[0] + (u[2] * w[0] - u[0] * w[2]) * out[1] + (u[0] * w[1] - u[1] * w[0]) * out[2];
    const list = facing < 0 ? [...points].reverse() : points; const base = this.rgb(hex);
    const dots = list.map((p) => {
      if (glow || !this.flood) return [p, base.r, base.g, base.b, glow, wall && wall(p)];
      const { from, to, power, hex: lamp } = this.flood; const k = power * Math.min(1, Math.max(0, (to - p[1]) / (to - from))); const l = this.rgb(lamp);
      return [p, base.r + (l.r - base.r) * k, base.g + (l.g - base.g) * k, base.b + (l.b - base.b) * k, k * 0.75, wall && wall(p)];
    });
    for (let i = 1; i + 1 < dots.length; i++) for (const [p, r, g, b2, shine, w4] of [dots[0], dots[i], dots[i + 1]]) { this.p.push(...p); this.c.push(r, g, b2); this.g.push(shine); this.w.push(...(w4 ?? [0, 0, -1, 0])); }
  }

  /** Light from below that fades with height, or none. */
  light(from, to, power = 0.55, hex = C.gold) { this.flood = to === undefined ? null : { from, to, power, hex }; return this; }

  /** Straight walls on an outline [[x, z], ...], with a flat top. An outline may go either way round. */
  prism(ring, y0, y1, hex, top = C.snow, inset = 0) {
    const turn = Math.sign(ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return s + x * q - p * z; }, 0));
    const shrink = ([x, z]) => { if (!inset) return [x, z]; const mx = ring.reduce((s, p) => s + p[0], 0) / ring.length; const mz = ring.reduce((s, p) => s + p[1], 0) / ring.length; return [mx + (x - mx) * (1 - inset), mz + (z - mz) * (1 - inset)]; };
    ring.forEach((a, i) => {
      const b = ring[(i + 1) % ring.length]; const [c, d] = [shrink(b), shrink(a)];
      this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], [(b[1] - a[1]) * turn, 0, (a[0] - b[0]) * turn], hex);
    });
    if (top !== null) for (const t of THREE.ShapeUtils.triangulateShape(ring.map(shrink).map((p) => new THREE.Vector2(...p)), [])) this.face(t.map((i) => { const [x, z] = shrink(ring[i]); return [x, y1, z]; }), [0, 1, 0], top);
  }

  /** Walls with the windows of a skin (towers.js), worked out in the shader, so they cost no triangles. to: the outline at the top, if it leans. */
  facade(ring, y0, y1, hex, skin, top = C.snow, to = ring) {
    const turn = Math.sign(ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return s + x * q - p * z; }, 0));
    ring.forEach((a, i) => {
      const j = (i + 1) % ring.length; const b = ring[j]; const [c, d] = [to[j], to[i]]; const long = Math.hypot(b[0] - a[0], b[1] - a[1]); if (long < 0.05) return; const [ux, uz] = [(b[0] - a[0]) / long, (b[1] - a[1]) / long];
      this.face([[a[0], y0, a[1]], [b[0], y0, b[1]], [c[0], y1, c[1]], [d[0], y1, d[1]]], [uz * turn, 0, -ux * turn], hex, 0, ([x, y, z]) => [(x - a[0]) * ux + (z - a[1]) * uz - long / 2, y, skin, Math.round(chance(a[0], 1, a[1]) * 60)]);
    });
    if (top !== null) this.prism(to, y1, y1, hex, top);
  }

  box(x0, x1, y0, y1, z0, z1, hex, top = C.snow, inset = 0) { this.prism([[x0, z0], [x1, z0], [x1, z1], [x0, z1]], y0, y1, hex, top, inset); }

  /** Round things, turned on a vertical axis: profile is [radius, height] from the bottom up; hex may be a list, one for each step. */
  lathe(x, z, profile, sides, hex, { glow = 0, turn = 0.5, wide = 1 } = {}) {
    const at = (i, [r, y]) => { const a = ((i + turn) / sides) * TAU; return [x + Math.cos(a) * r, y, z + Math.sin(a) * r * wide]; };
    for (let k = 0; k + 1 < profile.length; k++) for (let i = 0; i < sides; i++) {
      const [lo, hi] = [profile[k], profile[k + 1]]; const a = ((i + 0.5 + turn) / sides) * TAU; const rise = hi[1] - lo[1]; const pts = [];
      if (lo[0] > 0) pts.push(at(i, lo), at(i + 1, lo)); else pts.push(at(i, lo));
      if (hi[0] > 0) pts.push(at(i + 1, hi), at(i, hi)); else pts.push(at(i, hi));
      this.face(pts, [Math.cos(a) * rise, lo[0] - hi[0], Math.sin(a) * rise], Array.isArray(hex) ? hex[k] : hex, glow);
    }
  }

  /** A pitched roof over a rectangle. along 'x' or 'z' is the ridge; wall colours the triangles at its ends; hip pulls the ridge in. */
  gable(x0, x1, z0, z1, y0, y1, along, roof, wall, hip = 0) {
    const f = along === 'x' ? (a, y, b) => [a, y, b] : (a, y, b) => [b, y, a]; const [a0, a1, b0, b1] = along === 'x' ? [x0, x1, z0, z1] : [z0, z1, x0, x1]; const m = (b0 + b1) / 2;
    this.face([f(a0, y0, b0), f(a1, y0, b0), f(a1 - hip, y1, m), f(a0 + hip, y1, m)], f(0, 1, -1), roof); this.face([f(a0, y0, b1), f(a1, y0, b1), f(a1 - hip, y1, m), f(a0 + hip, y1, m)], f(0, 1, 1), roof);
    this.face([f(a0, y0, b0), f(a0, y0, b1), f(a0 + hip, y1, m)], f(-1, 0.01, 0), hip ? roof : wall); this.face([f(a1, y0, b0), f(a1, y0, b1), f(a1 - hip, y1, m)], f(1, 0.01, 0), hip ? roof : wall);
  }

  /** A window or door on a wall that faces (nx, nz), centred on (x, z), standing on y. */
  pane(x, y, z, nx, nz, w, h, hex, glow = 0, top = 'flat') {
    const d = Math.hypot(nx, nz); const ux = -nz / d; const uz = nx / d; const X = x + (nx / d) * 0.12; const Z = z + (nz / d) * 0.12; const s = h - w * (top === 'gothic' ? 0.85 : 0.5);
    const outline = { flat: [[-0.5, 0], [0.5, 0], [0.5, h], [-0.5, h]], round: [[-0.5, 0], [0.5, 0], [0.5, s], [0.35, s + w * 0.35], [0, h], [-0.35, s + w * 0.35], [-0.5, s]], gothic: [[-0.5, 0], [0.5, 0], [0.5, s], [0.32, s + w * 0.5], [0, h], [-0.32, s + w * 0.5], [-0.5, s]] }[top];
    const flood = this.flood; if (hex !== C.trim) this.flood = null; // glass stays dark in the floodlights
    this.face(outline.map(([u, v]) => [X + ux * u * w, y + v, Z + uz * u * w]), [nx, 0, nz], hex, glow); this.flood = flood;
  }

  disc(x, y, z, nx, nz, r, hex, glow = 0, sides = 12, off = 0.12) {
    const d = Math.hypot(nx, nz); const pts = Array.from({ length: sides }, (_, i) => { const a = (i / sides) * TAU; return [x + (nx / d) * off - (nz / d) * Math.cos(a) * r, y + Math.sin(a) * r, z + (nz / d) * off + (nx / d) * Math.cos(a) * r]; });
    this.face(pts, [nx, 0, nz], hex, glow);
  }

  /** A clock on a wall, its hands at ten past ten. */
  clock(x, y, z, nx, nz, r) {
    this.disc(x, y, z, nx, nz, r * 1.16, C.dark); this.disc(x, y, z, nx, nz, r, 0xffe9b8, 0.95, 12, 0.24); const d = Math.hypot(nx, nz); const ux = -nz / d; const uz = nx / d;
    for (const [a, long, wide] of [[2.62, 0.55, 0.11], [0.52, 0.82, 0.08]]) {
      const [c, s] = [Math.cos(a), Math.sin(a)]; const at = (l, w) => { const u = (c * l - s * w) * r; return [x + (nx / d) * 0.36 - ux * u, y + (s * l + c * w) * r, z + (nz / d) * 0.36 - uz * u]; };
      this.face([at(-0.1, -wide), at(long, -wide * 0.5), at(long, wide * 0.5), at(-0.1, wide)], [nx, 0, nz], C.pane);
    }
  }

  /** Rows of windows along every wall of an outline that is long enough. rows: [[y, height, top shape], ...] */
  windows(ring, rows, { every = 3.8, w = 1.4, lit = 0.35, skip = () => false, hex = C.warm } = {}) {
    const turn = Math.sign(ring.reduce((s, [x, z], i) => { const [p, q] = ring[(i + 1) % ring.length]; return s + x * q - p * z; }, 0));
    ring.forEach(([ax, az], i) => {
      const [bx, bz] = ring[(i + 1) % ring.length]; const long = Math.hypot(bx - ax, bz - az); const n = Math.floor((long - 0.6) / every); const nx = (bz - az) * turn; const nz = (ax - bx) * turn;
      for (let k = 0; k < n; k++) {
        const t = (k + 0.5) / n; const x = ax + (bx - ax) * t; const z = az + (bz - az) * t; if (skip(x, z, nx, nz)) continue;
        for (const [y, h, top] of rows) { const on = chance(x, y, z) < lit; this.pane(x, y, z, nx, nz, w, h, on ? hex : C.pane, on ? 0.95 : 0, top); }
      }
    });
  }

  /** A thick bar between two points, square in section. */
  bar(a, b, r, hex, glow = 0) {
    const A = new THREE.Vector3(...a); const B = new THREE.Vector3(...b); const dir = B.clone().sub(A).normalize(); const side = new THREE.Vector3(0, 1, 0).cross(dir); if (side.lengthSq() < 1e-4) side.set(1, 0, 0); side.normalize(); const up = dir.clone().cross(side);
    const corner = (p, i) => p.clone().addScaledVector(side, i === 0 || i === 3 ? -r : r).addScaledVector(up, i < 2 ? -r : r).toArray();
    for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; const out = [up.clone().negate(), side, up, side.clone().negate()][i].toArray(); this.face([corner(A, i), corner(A, j), corner(B, j), corner(B, i)], out, hex, glow); }
    this.face([0, 1, 2, 3].map((i) => corner(B, i)), dir.toArray(), hex, glow);
  }

  /** A robed figure facing +x or -x, with its arms up, with wings, or neither. */
  statue(x, y, z, tall, hex, facing = 1, arms = 'up', glow = 0) {
    const t = tall; this.lathe(x, z, [[t * 0.17, y], [t * 0.11, y + t * 0.5], [t * 0.13, y + t * 0.72], [t * 0.04, y + t * 0.82]], 6, hex, { glow }); this.lathe(x, z, [[t * 0.05, y + t * 0.8], [t * 0.075, y + t * 0.89], [0, y + t]], 5, hex, { glow });
    if (arms !== 'none') for (const s of [-1, 1]) {
      if (arms === 'wings') this.face([[x, y + t * 0.45, z], [x - facing * t * 0.1, y + t * 1.05, z + s * t * 0.4], [x, y + t * 0.75, z]], [-facing, 0, 0], hex), this.face([[x, y + t * 0.45, z], [x - facing * t * 0.1, y + t * 1.05, z + s * t * 0.4], [x, y + t * 0.75, z]], [facing, 0, 0], hex);
      else this.bar([x, y + t * 0.7, z], [x + facing * t * 0.2, y + t * 0.98, z + s * t * 0.33], t * 0.04, hex, glow);
    }
  }

  build() {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)).setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)).setAttribute('glow', new THREE.Float32BufferAttribute(this.g, 1));
    if (this.w.some((v, i) => i % 4 === 2 && v >= 0)) g.setAttribute('wall', new THREE.Float32BufferAttribute(this.w, 4)); // only shapes with facades
    g.computeBoundingSphere(); return g;
  }
}

/** Steady pseudo-random 0..1, so the same windows are lit every time. */
export const chance = (x, y, z) => { const n = Math.sin(Math.round(x * 4) * 12.9898 + Math.round(y * 4) * 78.233 + Math.round(z * 4) * 37.719) * 43758.5453; return n - Math.floor(n); };
export const square = (x, z, r, q = r) => [[x - r, z - q], [x + r, z - q], [x + r, z + q], [x - r, z + q]];
/** Points of a round or many-sided outline. */
export const round = (x, z, r, n, turn = 0.5) => Array.from({ length: n }, (_, i) => { const a = ((i + turn) / n) * TAU; return [x + Math.cos(a) * r, z + Math.sin(a) * r]; });

export const rect = (x0, x1, z0, z1) => [[x0, z0], [x1, z0], [x1, z1], [x0, z1]];
