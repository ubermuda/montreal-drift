// Offline audit only. Additional tile directories can point at local caches.
import fs from 'node:fs';
import { join } from 'node:path';
import { readTile } from '../src/city/format.js';
import { drape } from '../src/city/elevation.js';
import { loadCycleNetwork } from '../src/city/cycle-network.js';
import { indexCycles, cycleStrips } from '../src/city/cycle-layout.js';
import { roadFinishes, olmstedStrips } from '../src/city/road-surfaces.js';
import map from '../public/city/map.json' with { type:'json' };
import source from '../src/city/road-surfaces.json' with { type:'json' };

const cycles = indexCycles(await loadCycleNetwork());
const seen = new Set();
const finish = roadFinishes(source.ways, map.tileSize, seen);
const dirs = ['public/city', ...process.argv.slice(2)];
const zero = () => 0; // the grid cuts depend on x and z only
let checked = 0, candidates = 0;
for (const tile of map.tiles) {
  if (!finish(tile, [])) continue;
  candidates++;
  const file = dirs.map(d => join(d,tile.file)).find(f => fs.existsSync(f));
  if (!file) continue;
  const bytes = fs.readFileSync(file);
  const raw = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.byteLength));
  const match = finish(tile,raw.streets);
  drape(raw.verts,raw.index,tile.x,tile.z,zero,match);
  if (tile.x === -1875 && (tile.z === 125 || tile.z === 375))
    olmstedStrips(cycleStrips(cycles(tile),raw,tile,()=>false),match);
  checked++;
}
const ids = [...seen].sort((a,b)=>a-b);
console.log({checked,candidates,ways:ids.length,olmsted:source.ways.filter(w=>w[1]==='Chemin Olmsted' && seen.has(w[0])).length});
if (checked !== candidates) throw Error('Missing outer tiles. Supply a tile cache to refresh coverage.');
fs.writeFileSync('src/city/road-coverage.json', JSON.stringify({checked,candidates,ids})+'\n');
