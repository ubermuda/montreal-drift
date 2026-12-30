// node tools/map/skyline.mjs /path/to/complete/city > src/city/skyline.bin
// Read only. Preserve the measured height, centre, principal wall angle and
// extent of tall blocks, from the same CTY1 volumes as the street renderer.
import { readFileSync } from 'node:fs';
import { readTile, UNIT } from '../../src/city/format.js';

const folder = process.argv[2] ?? 'public/city';
const { tiles, landmarks } = JSON.parse(readFileSync(folder + '/map.json'));
const pvm = landmarks.find(l => l.model === 'villemarie');
// One bit per 50 m square. Lets high viewpoints read lower residential
// neighbourhoods without drawing every house, tree and street.
const coverage = Buffer.alloc(816 * 696 / 8);
const out = [coverage];
for (const tile of tiles) {
  const { verts, index } = readTile(Uint8Array.from(readFileSync(folder + '/' + tile.file)).buffer);
  const blocks = [];
  // Each prism stores two consecutive copies of its rings, bottom then
  // top. The first wall triangle identifies the offset between those copies.
  for (let i = 0; i < index.length; i += 3) {
    const [a,b,c] = [index[i],index[i+1],index[i+2]];
    if (verts[4*c+3] < 16*256 || a !== c+1 || b <= a || verts[4*b+1] <= verts[4*c+1]) continue;
    const n = b-a, h = verts[4*b+1]/UNIT;
    i += 6*n-3;
    if (h < 4) continue;
    let longest = 0, angle = 0;
    const points = [];
    for (let j = c; j < c+n; j++) {
      const x = verts[4*j]/UNIT, z = verts[4*j+2]/UNIT;
      const k = j === c ? c+n-1 : j-1;
      const dx = x-verts[4*k]/UNIT, dz = z-verts[4*k+2]/UNIT;
      const length = dx*dx+dz*dz;
      if (length > longest) { angle = Math.atan2(dz,dx); longest = length; }
      points.push([x,z]);
    }
    const u = Math.cos(angle), v = Math.sin(angle);
    const along = points.map(([x,z]) => u*x+v*z), across = points.map(([x,z]) => u*z-v*x);
    const w = Math.max(...along)-Math.min(...along), d = Math.max(...across)-Math.min(...across);
    const mid = Math.min(...along)+w/2, side = Math.min(...across)+d/2;
    const x = Math.round(tile.x + mid*u-side*v), z = Math.round(tile.z + mid*v+side*u);
    const cell = Math.floor((x + 32500)/50) + Math.floor((z + 23000)/50)*816;
    coverage[cell >> 3] |= 1 << (cell & 7);
    if (h < 12) continue;
    // The cross-shaped tower is drawn with its beacon instead.
    if (w*d < 45 || (h > 60 && Math.hypot(x-pvm.x,z-pvm.z) < 60)) continue;
    const bytes = Buffer.alloc(8);
    bytes.writeInt16LE(x,0); bytes.writeInt16LE(z,2);
    bytes[4] = Math.min(255,Math.round(h));
    bytes[5] = Math.min(255,Math.round(w)); bytes[6] = Math.min(255,Math.round(d));
    bytes[7] = Math.round(angle*256/Math.PI) & 255;
    blocks.push(bytes);
  }
  // Cap smaller blocks per tile in dense neighbourhoods.
  blocks.sort((a,b) => b[4]-a[4]);
  out.push(...blocks.filter((b,i) => i<6 || b[4]>=25));
}
process.stdout.write(Buffer.concat(out));
