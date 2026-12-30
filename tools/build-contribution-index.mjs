// Read a complete map, never fetch, rebuild, or write to public/city.
// node tools/build-contribution-index.mjs /path/to/full/public/city [--check]
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync, gunzipSync } from 'node:zlib';
import { createHash } from 'node:crypto';
import { readTile } from '../src/city/format.js';
import { outside } from '../src/city/plain.js';
import { unpack } from '../src/city/route.js';
import { ROOT, readMap, buildings, readBuilding } from './buildings.mjs';
import { transit } from '../src/city/transit/network.js';
import { tileKey, tileSites, replacements } from './registry-footprints.mjs';

const map = readMap();
const city = join(ROOT, 'public/city');
const input = process.argv.slice(2).find(arg => !arg.startsWith('--')) || city;
const target = join(ROOT, 'src/city/footprints.bin');
const manifest = readFileSync(join(city, 'map.json'));
if (!manifest.equals(readFileSync(join(input, 'map.json')))) throw Error('Expected the same map.json as this checkout');
const gps = readFileSync(join(city, 'gps.json'));
const { streets, names, edges } = unpack(JSON.parse(gps));

// Look up address points by 32 m cell. A street number is a hint only.
// Use one door per footprint even when there is a whole range of apartments.
const cells = new Map();
const cell = a => Math.floor(a/32);
const key = (i,j) => i*4096+j;
streets.forEach(([, , numbers], street) => {
  for (let i=0; i<numbers.length; i+=4) {
    const number = numbers[i], x = numbers[i+2], z = numbers[i+3];
    const id = key(cell(x),cell(z));
    if (!cells.has(id)) cells.set(id, []);
    cells.get(id).push({ street, number, x, z });
  }
});

function address(part) {
  let best = 0, door;
  for (let i=cell(part.left); i<=cell(part.right); i++) for (let j=cell(part.top); j<=cell(part.bottom); j++) {
    for (const d of cells.get(key(i,j)) || []) {
      if (d.x<part.left || d.x>part.right || d.z<part.top || d.z>part.bottom) continue;
      const distance = outside(part.ring,d.x,d.z);
      if (distance < best) { door = d; best = distance; }
    }
  }
  return door;
}

// A named street is a single research task, not one task per routing edge.
const roads = new Map();
for (const { name, line, length } of edges) {
  if (name < 0 || !names[name] || (roads.get(names[name])?.length ?? -1) >= length) continue;
  const i = Math.floor(line.length/4)*2;
  roads.set(names[name], { length, x:Math.round(line[i]), z:Math.round(line[i+1]) });
}
const counts = { tiles:map.tiles.length, sites:0, addresses:0 };
const models = replacements([...transit,...buildings().map(slug=>({ slug, info:readBuilding(slug) }))]);
const coverage = {}, tiles = [], links = {};
// G references are GPS points, not necessarily at the middle of a building.
// Associate only points strictly inside a qualifying ring, never a neighbour.
const points = new Map();
for (const [, , x,z] of JSON.parse(gps).places) {
  const id = key(cell(x),cell(z));
  if (!points.has(id)) points.set(id,[]);
  points.get(id).push([x,z]);
}
const depths = new Map();
for (const info of map.tiles) {
  const bytes = readFileSync(join(input,info.file));
  const tile = readTile(bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length));
  const sites = tileSites(info,tile,map,models,counts);
  if (!sites.length) continue;
  const values = [];
  for (const site of sites) {
    const id = 'fp:'+tileKey(info)+':'+site.key;
    for (const slug of site.covered) (coverage[slug] ??= []).push(id);
    for (let i=cell(site.left); i<=cell(site.right); i++) for (let j=cell(site.top); j<=cell(site.bottom); j++) {
      for (const [x,z] of points.get(key(i,j)) || []) {
        const label = 'G'+x+','+z;
        const distance = outside(site.ring,x,z);
        if (distance < (depths.get(label) ?? 0)) { links[label] = id; depths.set(label,distance); }
      }
    }
    const door = address(site);
    if (door) counts.addresses++;
    counts.sites++;
    values.push(site.key, Math.round(site.x*10), Math.round(site.z*10), door?.street ?? -1, door?.number ?? 0);
  }
  tiles.push([tileKey(info), values]);
}
const header = {
  version:1, counts, coverage, links,
  source:createHash('sha256').update(manifest).update(gps).digest('hex'),
  labels: streets.map(([name])=>name),
  roads: Array.from(roads, ([name,{x,z}])=>[name,x,z])
};
// One JSON line per occupied tile keeps temporary arrays small during decoding.
const data = Buffer.from([header,...tiles].map(v=>JSON.stringify(v)).join('\n'));
if (process.argv.includes('--check')) {
  if (!gunzipSync(readFileSync(target)).equals(data)) throw Error('Stale footprint index');
} else writeFileSync(target, gzipSync(data,{level:9}));
console.log(counts, roads.size, 'named streets');
