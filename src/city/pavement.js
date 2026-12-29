// A connected, single-level interchange has one triangulated road surface.
// Lookup and rail contact use the very same vertices that the renderer sees.
const cell = (x) => Math.floor(x / 32);
const key = (i, j) => i * 2048 + j;

export function pavement({ vertices, faces, rails }) {
  const cells = new Map();
  function index(type, points, margin) {
    const xs = points.map((p) => p[0]), zs = points.map((p) => p[1]);
    for (let i = cell(Math.min(...xs) - margin); i <= cell(Math.max(...xs) + margin); i++) {
      for (let j = cell(Math.min(...zs) - margin); j <= cell(Math.max(...zs) + margin); j++) {
        const k = key(i, j);
        if (!cells.has(k)) cells.set(k, { triangles: [], edges: [] });
        cells.get(k)[type].push(points);
      }
    }
  }
  const triangles = [], edges = [];
  for (let i = 0; i < faces.length; i += 3) {
    const points = [vertices[faces[i]], vertices[faces[i + 1]], vertices[faces[i + 2]]];
    triangles.push(points);
    index('triangles', points, 0);
  }
  for (let i = 0; i < rails.length; i += 2) {
    const points = [vertices[rails[i]], vertices[rails[i + 1]]];
    edges.push(points);
    index('edges', points, 5);
  }

  function height(x, z) {
    const near = cells.get(key(cell(x), cell(z)));
    if (!near) return;
    for (const [a, b, c] of near.triangles) {
      const bx = b[0] - a[0], bz = b[1] - a[1], cx = c[0] - a[0], cz = c[1] - a[1];
      const det = bx * cz - bz * cx;
      if (Math.abs(det) < 1e-9) continue;
      const u = ((x - a[0]) * cz - (z - a[1]) * cx) / det;
      const v = (bx * (z - a[1]) - bz * (x - a[0])) / det;
      if (u >= -1e-7 && v >= -1e-7 && u + v <= 1.0000001) return a[2] + u * (b[2] - a[2]) + v * (c[2] - a[2]);
    }
  }

  // The outside ring runs clockwise in x,z. The road is to the right of
  // each edge, including those around the holes between diverging lanes.
  function constrain(car, scale) {
    const x = car.x / scale, z = car.z / scale;
    const near = cells.get(key(cell(x), cell(z)));
    if (!near) return;
    const radius = 1.1 / scale;
    let closest = Infinity, correction;
    for (const [a, b] of near.edges) {
      const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
      if (!length) continue;
      const t = Math.max(0, Math.min(1, ((x - a[0]) * dx + (z - a[1]) * dz) / (length * length)));
      const rx = x - a[0] - t * dx, rz = z - a[1] - t * dz;
      const d = Math.hypot(rx, rz);
      if (d >= closest || d > radius + 2) continue;
      // At an open ramp end the closest rail may point away from the
      // vehicle. Only recover an overshoot when it actually left the mesh.
      const inward = rx * dz - rz * dx >= 0 || height(x, z) !== undefined;
      closest = d;
      if (inward && d >= radius) { correction = null; continue; }
      const nx = inward && d > 0 ? rx / d : dz / length;
      const nz = inward && d > 0 ? rz / d : -dx / length;
      correction = [radius * nx - rx, radius * nz - rz];
    }
    if (correction) {
      car.x += correction[0] * scale;
      car.z += correction[1] * scale;
      car.speed *= 0.97;
    }
  }
  return { triangles, edges, height, constrain };
}
