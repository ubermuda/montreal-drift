// Saint-Denis runs BELOW Rue des Carrières (OSM way 37659015). The 50 m
// grid misses the cutting between the two service roads. Axis estimated
// from the two through carriageways, in map metres. See docs/carrieres.md.
const cx = -1972, cz = -3215, dx = .841, dz = .541;
const along = (x, z) => (x - cx) * dx + (z - cz) * dz;
const across = (x, z) => (z - cz) * dx - (x - cx) * dz;
const depth = 5.2, halfLength = 80, halfWidth = 10, grade = .08, bank = 3;

// Conservative bounds for the rotated 160 × 20 m cut, in unscaled map metres.
export function nearCarrieres(x, z, padding = 0) {
  return Math.abs(x - cx) <= 75 + padding && Math.abs(z - cz) <= 53 + padding;
}

export function carrieresDepth(x, z) {
  if (!nearCarrieres(x, z)) return 0;
  const ramp = (halfLength - Math.abs(along(x, z))) * grade;
  const wall = (halfWidth - Math.abs(across(x, z))) * bank;
  return Math.max(0, Math.min(depth, ramp, wall));
}

// Cut ground triangles where each ramp or retaining bank meets the original
// terrain, the flat bottom or another incline. Each piece is then planar.
const ramps = [-1, 1].map(sign => p => (halfLength + sign * along(p.x, p.z)) * grade);
const walls = [-1, 1].map(sign => p => (halfWidth + sign * across(p.x, p.z)) * bank);
export const carrieresCuts = [
  ...[...ramps, ...walls].flatMap(plane => [plane, p => plane(p) - depth]),
  ...ramps.flatMap(ramp => walls.map(wall => p => ramp(p) - wall(p))),
];
