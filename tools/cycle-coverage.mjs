// Default to a reproducibility check against only the committed city.
// A refresh requires an explicit full map directory with matching manifest.
import assert from 'node:assert/strict';
import { join } from 'node:path';
import { applyFurniture } from '../src/city/furniture-tiles.js';
import { readTile } from '../src/city/format.js';
import { writeFileSync, readFileSync } from 'node:fs';
import { Group } from 'three';
import { createBixi } from '../src/city/bixi.js';
import { createSolids } from '../src/city/solid.js';
import { createCrossings } from '../src/city/crossings.js';
import { terrain } from '../src/city/elevation.js';
import { createParking } from '../src/city/parking.js';
import { loadCycleNetwork } from '../src/city/cycle-network.js';
import { indexCycles, cycleStrips, reserveCycleLanes } from '../src/city/cycle-layout.js';
import { cycleGeometry } from '../src/city/cycle-tracks.js';

const manifest = readFileSync('public/city/map.json');
const map = JSON.parse(manifest);
const root = process.argv[2];
if (root) assert.ok(readFileSync(join(root,'map.json')).equals(manifest),'Mismatched map manifest');

const read = file => JSON.parse(readFileSync('src/city/'+file));
const rows = await loadCycleNetwork();
const ground = terrain(new Uint16Array(readFileSync('src/city/montreal.bin').buffer));
const bridge = createCrossings(ground,1,read('bridges.json'));
const furniture = read('pilot-furniture-tiles.json');
const parking = createParking(read('parking.json'));
const candidates = indexCycles(rows);
const central = new Set(), present = new Set();
const times = [];
let triangles=0, winter=0, count=0;
for (const info of map.tiles) {
  const outer = info.file.startsWith('outer/');
  if (outer && !root) continue;
  const edges = candidates(info);
  if (!edges) continue;
  const data = readFileSync(join(outer ? root : 'public/city',info.file));
  const tile = readTile(data.buffer.slice(data.byteOffset,data.byteOffset+data.byteLength));
  applyFurniture(tile,info,furniture);
  parking(tile,info.x,info.z);
  reserveCycleLanes(edges,tile,info);
  const solids = createSolids();
  solids.addTile(tile,info.x,info.z);
  createBixi(null,ground,1,solids,new Set()).add(new Group(),info,[]);
  const start = performance.now();
  const strips = cycleStrips(edges,tile,info,(x,z)=>bridge.onDeck(x,z,2)||solids.indoors(x,z));
  const geo = cycleGeometry(strips,info,ground);
  times.push(performance.now()-start);
  if (!geo) continue;
  count++;
  for (const id of geo.userData.ids) {
    present.add(id);
    if (!outer) central.add(id);
  }
  triangles+=geo.index.count/3;
  winter+=geo.userData.winterCount/3;
  geo.dispose();
}
const ids = [...present].sort();
const file = 'src/city/cycle-coverage.json';
const absent = rows.filter(r => !present.has(r.id)).map(r=>r.id).sort();
const coverage = {ids,absent,central:[...central].sort()};
if (root && process.argv[3]==='--write') {
  writeFileSync(file,JSON.stringify(coverage)+'\n');
} else {
  const saved = JSON.parse(readFileSync(file));
  assert.deepEqual(saved.central,coverage.central);
  assert.deepEqual([...saved.ids,...saved.absent].sort(),rows.map(r=>r.id).sort());
  assert.ok(saved.central.every(id=>saved.ids.includes(id)));
  if (root) assert.deepEqual(saved,coverage);
}
times.sort((a,b)=>a-b);
console.log({count,triangles,winter,p50:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)],
  ids:ids.length,absent:root ? absent.length : undefined,central:central.size});
for (const [kind,records] of Object.entries(Object.groupBy(rows.filter(r=>present.has(r.id)),r=>r.kind))) {
  console.log(kind,records.length,records.filter(r=>r.winter).length,records.filter(r=>r.rev).length);
}
