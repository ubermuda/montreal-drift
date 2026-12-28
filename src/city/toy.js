// Chunky parts for cartoony models: everything has depth, bevels and facets, and leaves the shading to the street's light.
// Points are [u, y, d]: along the wall, up and out of it, as in stores.js. A view may have a `warp` that bends all that is drawn on it.
import * as THREE from 'three';

export const steady = (n) => { const v = Math.sin(n * 91.7) * 43758.5453; return v - Math.floor(v); };
export const mix = (a, b, t) => [16, 8, 0].reduce((n, s) => n | (Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t) << s), 0);
const tint = (hex, k) => mix(hex, k > 0 ? 0xffffff : 0x1a1040, Math.abs(k));
const middle = (ps) => { const c = [0, 0, 0]; for (const p of ps) for (let i = 0; i < 3; i++) c[i] += p[i] / ps.length; return c; };
const SNOW = [0x9088c8, 0xece8ff];

/** One flat face, turned away from `from`, a little lighter or darker than its neighbours. */
function facet(b, view, points, from, hex, glow, rough = 0.07) {
  const m = middle(points); let [x, y, z] = [0, 0, 0];
  for (let i = 0; i < points.length; i++) { const p = points[i]; const q = points[(i + 1) % points.length]; x += (p[1] - q[1]) * (p[2] + q[2]); y += (p[2] - q[2]) * (p[0] + q[0]); z += (p[0] - q[0]) * (p[1] + q[1]); }
  const size = Math.hypot(x, y, z); if (size < 1e-6) return; const away = x * (m[0] - from[0]) + y * (m[1] - from[1]) + z * (m[2] - from[2]);
  if (hex === 'snow') hex = mix(...SNOW, Math.min(1, Math.max(0, ((away < 0 ? -y : y) / size) * 0.75 + 0.45))); // pale on top, violet underneath, like the trees
  b.face(view, away < 0 ? [...points].reverse() : points, rough ? tint(hex, (steady(m[0] * 3.1 + m[1] * 7.7 + m[2] * 5.3) - 0.5) * 2 * rough) : hex, glow);
}

/** Skin between outlines with the same number of points. hex: one colour, or (ring, side) => colour. */
export function loft(b, view, rings, hex, { glow = 0, caps = [true, true], rough } = {}) {
  const colour = typeof hex === 'function' ? hex : () => hex; const n = rings[0].length;
  for (let k = 0; k + 1 < rings.length; k++) { const c = middle([...rings[k], ...rings[k + 1]]); for (let i = 0; i < n; i++) { const j = (i + 1) % n; facet(b, view, [rings[k][i], rings[k][j], rings[k + 1][j], rings[k + 1][i]], c, colour(k, i), glow, rough); } }
  if (caps[0]) facet(b, view, rings[0], middle(rings[1]), colour(0, 0), glow, rough); if (caps[1]) facet(b, view, rings.at(-1), middle(rings.at(-2)), colour(rings.length - 2, 0), glow, rough);
}

/** An outline without dents, made smaller by `by` all round. */
function inset(ps, by) {
  const n = ps.length; let area = 0; for (let i = 0; i < n; i++) { const [p, q] = [ps[i], ps[(i + 1) % n]]; area += p[0] * q[1] - q[0] * p[1]; } const s = Math.sign(area) * by;
  return ps.map((p, i) => { const a = ps[(i + n - 1) % n]; const c = ps[(i + 1) % n]; const [e, f] = [Math.hypot(p[0] - a[0], p[1] - a[1]) || 1, Math.hypot(c[0] - p[0], c[1] - p[1]) || 1]; const m = [-(p[1] - a[1]) / e, (p[0] - a[0]) / e]; const k = [-(c[1] - p[1]) / f, (c[0] - p[0]) / f]; const t = [m[0] + k[0], m[1] + k[1]]; const l = Math.max(0.5, (t[0] * t[0] + t[1] * t[1]) / 2); return [p[0] + (t[0] / l) * s, p[1] + (t[1] / l) * s]; });
}
const at = (ps, d) => ps.map(([u, y]) => [u, y, d]);
/** A thick slab with soft edges, standing on the surface at d0. */
export const puff = (b, view, ps, d0, d1, hex, { bevel = 0.1, glow = 0, face = hex, faceGlow = glow } = {}) => { loft(b, view, [at(ps, d0), at(ps, d1 - bevel), at(inset(ps, bevel), d1)], hex, { glow, caps: [false, false] }); facet(b, view, at(inset(ps, bevel), d1), [0, 0, d0 - 9], face, faceGlow, 0.03); };
/** The same, soft on both sides, around d. */
export const pillow = (b, view, ps, d, half, hex, { bevel = 0.1, glow = 0 } = {}) => loft(b, view, [at(inset(ps, bevel), d - half), at(ps, d - half + bevel), at(ps, d + half - bevel), at(inset(ps, bevel), d + half)], hex, { glow });

export const box = (u0, u1, y0, y1) => [[u0, y0], [u1, y0], [u1, y1], [u0, y1]];
/** A box with cut corners. */
export const plate = (u0, u1, y0, y1, r = 0.2) => [[u0 + r, y0], [u1 - r, y0], [u1, y0 + r], [u1, y1 - r], [u1 - r, y1], [u0 + r, y1], [u0, y1 - r], [u0, y0 + r]];
export const circle = (u, y, r, n = 12, s = 1) => Array.from({ length: n }, (_, i) => { const a = ((i + 0.5) / n) * Math.PI * 2; return [u + Math.cos(a) * r, y + Math.sin(a) * r * s]; });
/** A door or window with a round top. */
export const arch = (u, y0, y1, half) => { const top = Math.min(half, y1 - y0); return [[u - half, y0], [u + half, y0], ...Array.from({ length: 6 }, (_, k) => { const a = (k / 5) * Math.PI; return [u + Math.cos(a) * half, y1 - top + Math.sin(a) * top]; })]; };

/** Something turned on a wheel: profile is [radius, y]. */
export const turned = (b, view, [u, d], profile, hex, { sides = 9, glow = 0, caps } = {}) => loft(b, view, profile.map(([r, y]) => Array.from({ length: sides }, (_, i) => { const a = (i / sides) * Math.PI * 2; return [u + Math.cos(a) * r, y, d + Math.sin(a) * r]; })), hex, { glow, caps });

/** A bent stick. */
export function stick(b, view, points, r, hex, { glow = 0, sides = 5 } = {}) {
  const rings = points.map((p, i) => {
    const a = points[Math.max(0, i - 1)]; const c = points[Math.min(points.length - 1, i + 1)]; const t = new THREE.Vector3(c[0] - a[0], c[1] - a[1], c[2] - a[2]).normalize(); const s = new THREE.Vector3(0, 1, 0); if (Math.abs(t.y) > 0.9) s.set(0, 0, 1); s.cross(t).normalize(); const w = t.clone().cross(s); const q = Array.isArray(r) ? r[i] : r;
    return Array.from({ length: sides }, (_, k) => { const e = (k / sides) * Math.PI * 2; return [0, 1, 2].map((m) => p[m] + (s.getComponent(m) * Math.cos(e) + w.getComponent(m) * Math.sin(e)) * q); });
  });
  loft(b, view, rings, hex, { glow });
}

const BALLS = [0, 1].map((n) => { const p = new THREE.IcosahedronGeometry(1, n).attributes.position; return Array.from({ length: p.count / 3 }, (_, i) => [0, 1, 2].map((k) => [p.getX(i * 3 + k), p.getY(i * 3 + k), p.getZ(i * 3 + k)])); });
/** A faceted lump. size: [across, up, out]. */
export function lump(b, view, [u, y, d], size, hex, { glow = 0, fine = 1, dents = 0 } = {}) {
  const [a, c, e] = Array.isArray(size) ? size : [size, size, size];
  for (const t of BALLS[fine]) facet(b, view, t.map(([p, q, r]) => { const k = 1 - dents * steady(Math.round(p * 9) + Math.round(q * 9) * 3.7 + Math.round(r * 9) * 7.9 + u); return [u + p * a * k, y + q * c * k, d + r * e * k]; }), [u, y, d], hex, glow);
}

/** A thick, uneven load of snow along an edge from u0 to u1, hanging over the front a little. at: y of the edge for each u. */
export function snow(b, view, u0, u1, y, d0, d1, high = 0.4, seed = 0) {
  const n = Math.max(3, Math.round((u1 - u0) / 0.95)); const top = typeof y === 'function' ? y : () => y; const deep = d1 - d0;
  const rings = Array.from({ length: n + 1 }, (_, i) => { const end = i === 0 || i === n; const u = u0 + ((u1 - u0) * (i + (end ? 0 : (steady(seed + i) - 0.5) * 0.5))) / n; const f = top(u); const h = high * (end ? 0.35 : 0.65 + 0.7 * steady(seed * 3 + i * 1.7)); const drip = end ? 0.03 : 0.08 + 0.2 * steady(seed + i * 5.1); return [[u, f, d0], [u, f + h * 0.85, d0], [u, f + h, d0 + deep * 0.5], [u, f + h * 0.7, d1 + 0.05], [u, f + h * 0.15, d1 + 0.16], [u, f - drip, d1 + 0.09], [u, f, d1 - 0.02]]; });
  loft(b, view, rings, 'snow', { rough: 0.03 });
}
