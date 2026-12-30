// Distance along the mapped pieces excludes gaps between them.
const round = n => Math.round(n * 10) / 10;
const distance = ([x,z],[u,v]) => Math.hypot(u-x,v-z);

export function lineLocation(parts, id) {
  let metres = 0;
  for (const {points} of parts) {
    for (let i=1; i<points.length; i++) metres += distance(points[i-1],points[i]);
  }
  if (!Number.isFinite(metres) || metres <= 0) throw Error('Invalid line geometry ' + id);
  let remaining = metres / 2;
  for (const {points} of parts) {
    for (let i=1; i<points.length; i++) {
      const length = distance(points[i-1],points[i]);
      if (length >= remaining) {
        const [x,z] = points[i-1], [u,v] = points[i], t = remaining / length;
        return { x:round(x + (u-x)*t), z:round(z + (v-z)*t), metres:round(metres) };
      }
      remaining -= length;
    }
  }
}
