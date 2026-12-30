// Measure surface geometry built from the bundled tiles without a browser.
// Omit surrounding tiles served only by the optional external map mirror.
import { readFileSync } from 'node:fs';
import { Group } from 'three';
import { createCrossings } from '../src/city/crossings.js';
import { drape, terrain } from '../src/city/elevation.js';
import { readTile } from '../src/city/format.js';
import { loadRailTracks } from '../src/city/rail-tracks.js';
import { surfaceTrack } from '../src/city/rail-presence.js';
import { createRailway } from '../src/city/railway.js';

const read = path => JSON.parse(readFileSync(path));
const map = read('public/city/map.json');
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const bridge = createCrossings(ground,1,read('src/city/bridges.json'));
const rows = await loadRailTracks();
const rails = createRailway(rows,map.tileSize,{});
const ids = new Set(), times = [];
let triangles = 0, tiles = 0;
for (const info of map.tiles) {
  if (info.file.startsWith('outer/')) continue;
  tiles++;
  const buf = readFileSync('public/city/'+info.file);
  const tile = readTile(buf.buffer.slice(buf.byteOffset,buf.byteOffset+buf.byteLength));
  const { data,faces } = drape(tile.verts,tile.index,info.x,info.z,ground);
  bridge.restoreIce(data,info.x,info.z);
  const start = performance.now();
  const geo = rails.add(new Group(),info,data,faces);
  if (!geo) continue;
  times.push(performance.now()-start);
  for (const id of geo.userData.ids) ids.add(id);
  triangles += geo.index.count/3;
  geo.dispose();
}
times.sort((a,b)=>a-b);
console.log({ surfaceWays:rows.filter(surfaceTrack).length, tiles, occupied:times.length, drawnWays:ids.size, triangles,
  medianMs:times[Math.floor(times.length*.5)], p95Ms:times[Math.floor(times.length*.95)] });
