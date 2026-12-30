// Read the same tiles and parking rules as the unmodified driving scene.
import { readFileSync } from 'node:fs';
import { join, basename } from 'node:path';
import { readTile } from '../../src/city/format.js';
import { createParking } from '../../src/city/parking.js';
import clearances from '../../src/city/parking.json' with { type:'json' };

const parking = createParking(clearances);
const infos = JSON.parse(readFileSync(0));
const root = process.argv[2];
for (const { file, x, z } of infos) {
  const buffer = readFileSync(join(root, file));
  const tile = readTile(buffer.buffer.slice(buffer.byteOffset, buffer.byteOffset + buffer.byteLength));
  parking(tile, x, z);
  const rings = [];
  let j = 0;
  for (const size of tile.ringSizes) {
    const ring = [];
    for (let i = 0; i < size; i++) ring.push([x + tile.corners[j++]/64, z + tile.corners[j++]/64]);
    rings.push(ring);
  }
  console.log(JSON.stringify({ file:basename(file), x, z, rings, streets:tile.streets, props:tile.props }));
}
