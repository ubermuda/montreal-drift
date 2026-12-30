// Supply the offline siting tool with the same tile reader, filtered parking,
// stairs and transit entrances as the game. Never write back to the map.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { readTile, UNIT } from '../src/city/format.js';
import { createParking } from '../src/city/parking.js';
import { transit } from '../src/city/transit/network.js';
import { stairs } from '../src/city/stairs.js';
import parking from '../src/city/parking.json' with { type: 'json' };

const filter = createParking(parking);
const pavilions = transit.filter(({info}) => info.mode === 'addition').flatMap(({info}) => {
  const c = Math.cos(info.turn), s = Math.sin(info.turn);
  return info.outlines.map(ring => ring.map(([x,z]) => [info.x+x*c+z*s, info.z+z*c-x*s]));
});
console.log(JSON.stringify({ stairs, pavilions, entrances: transit.map(({ info }) => [info.x, info.z]) }));
for (const { file, x, z } of JSON.parse(readFileSync(0))) {
  const path = join('public/city', file);
  const b = readFileSync(existsSync(path) ? path : join(process.argv[2], file));
  const t = readTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length));
  filter(t, x, z);
  const surfaces = [];
  for (let i = 0; i < t.index.length; i += 3) {
    const k = t.verts[t.index[i] * 4 + 3] >> 8;
    if (k < 0 || k > 7) continue;
    const tri = Array.from(t.index.subarray(i, i+3), n => [x + t.verts[4*n]/UNIT, z + t.verts[4*n+2]/UNIT]);
    surfaces.push([k, tri]);
  }
  const buildings = [];
  let at = 0;
  for (const n of t.ringSizes) buildings.push(Array.from({length:n}, () => [x+t.corners[at++]/UNIT,z+t.corners[at++]/UNIT]));
  const props = t.props.map(p => [p.type, x+p.x, z+p.z, p.scale]);
  console.log(JSON.stringify({ file, surfaces, buildings, props, streets:t.streets }));
}
