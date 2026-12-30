import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, ONLINE, buildings, readBuilding, readMap } from './buildings.mjs';
import { tileKey, tileSites, replacements } from './registry-footprints.mjs';
import { transit } from '../src/city/transit/network.js';
import { readTile } from '../src/city/format.js';

// Unlike fuzzy street search, an fp: link must never return a neighbour.
// A fresh clone needs at most one outer tile, which stays in memory.
export async function exactSite(query, directory = join(ROOT,'public/city')) {
  const map = readMap();
  const [,key,hash] = /^fp:(-?\d+_-?\d+):([a-z0-9]+)$/.exec(query) || [];
  const info = map.tiles.find(t=>tileKey(t)===key);
  if (!info) throw Error('Unknown footprint tile. Check the registry ID.');
  const path = join(directory,info.file);
  let buffer;
  if (existsSync(path)) {
    const bytes = readFileSync(path);
    buffer = bytes.buffer.slice(bytes.byteOffset,bytes.byteOffset+bytes.length);
  } else {
    const response = await fetch(ONLINE+info.file);
    if (!response.ok) throw Error('Could not load '+info.file);
    buffer = await response.arrayBuffer();
  }
  const tile = readTile(buffer);
  const models = replacements([...transit,...buildings().map(slug=>({slug,info:readBuilding(slug)}))]);
  const sites = tileSites(info,tile,map,models,{});
  const site = sites.find(s=>s.key===hash);
  if (!site) throw Error('Footprint no longer available. Refresh the registry.');
  if (site.covered.length) throw Error('Already covered by '+site.covered.join(', '));
  const { x,z,index } = site;
  const eligible = new Set(sites.filter(s=>!s.covered.length).map(s=>s.index));
  return { eligible, place:{ x,z,label:query,note:'Footprint',street:-1 }, near:[{ info,tile }], index };
}
