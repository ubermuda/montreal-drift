// Tile streets extend 20 m past their edges. Test the full width of major
// roads plus space for a turning car, including on the far side of a seam.
import { PROP, UNIT } from './format.js';

const major = new Set(['tertiary', 'secondary', 'primary', 'trunk', 'motorway']);
function beside(x, z, [, , width, line]) {
  const radius = width / 2 + 6;
  for (let i = 2; i < line.length; i += 2) {
    const dx = line[i] - line[i-2], dz = line[i+1] - line[i-1];
    const px = x - line[i-2], pz = z - line[i-1];
    const t = Math.min(1, Math.max(0, (px*dx + pz*dz) / (dx*dx + dz*dz || 1)));
    if ((px - t*dx)**2 + (pz - t*dz)**2 <= radius**2) return true;
  }
  return false;
}

// Stable across tile reloads, independent of paint colour and city scale.
function fraction(x, z) {
  const h = Math.imul(x * UNIT, 73856093) ^ Math.imul(z * UNIT, 19349663);
  return (Math.imul(h ^ (h >>> 16), 0x45d9f3b) >>> 0) / 4294967296;
}

export function createParking({ stops, junctions }, density = 1) {
  // Index each exclusion in every 50 m square it touches. The moving
  // traffic stream may load after the parked cars or be absent in preview.
  const cells = new Map();
  const cell = v => Math.floor(v / 50);
  const key = (i, j) => i * 65536 + j;
  function reserve(points, radius) {
    for (const [x, z] of points) {
      for (let i = cell(x-radius); i <= cell(x+radius); i++) {
        for (let j = cell(z-radius); j <= cell(z+radius); j++) {
          const k = key(i, j);
          if (!cells.has(k)) cells.set(k, []);
          cells.get(k).push({ x, z, squared: radius**2 });
        }
      }
    }
  }
  reserve(stops, 20);
  reserve(junctions, 18);

  return function parking(tile, cx, cz) {
    const roads = tile.streets.filter(([, kind]) => major.has(kind));
    tile.props = tile.props.filter(p => {
      if (p.type !== PROP.CAR) return true;
      const x = cx + p.x, z = cz + p.z;
      if (density < 1 && fraction(x, z) >= density) return false;
      const near = cells.get(key(cell(x), cell(z)));
      if (near?.some(c => (x-c.x)**2 + (z-c.z)**2 <= c.squared)) return false;
      return !roads.some(r => beside(x, z, r));
    });
  };
}
