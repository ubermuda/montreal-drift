// The city for tests: the tiles that are in git (the middle of the map; the rest is in public/city/outer) and the traffic's streets.
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { readTile } from '../../src/city/format.js';

const read = (f) => JSON.parse(readFileSync(`public/city/${f}`));
export const map = read('map.json');
export const open = (t) => { const b = readFileSync(`public/city/${t.file}`); return readTile(b.buffer.slice(b.byteOffset, b.byteOffset + b.length)); };
export const here = (t) => existsSync(`public/city/${t.file}`);
/** [tile, x, z] for each, as solids.addTile() takes them. */
export const tiles = map.tiles.filter((t) => !t.file.startsWith('outer/')).map((t) => [open(t), t.x, t.z]);
export const squares = readdirSync('public/city/roads').map((f) => ({ name: f.slice(0, -5), part: read(`roads/${f}`) }));
/** All streets as one network. within: only those with an end less than this many metres from the middle. */
export function roads(within = 4000) {
  const all = { junctions: {}, roads: {} };
  for (const { name, part } of squares) { const [i, j] = name.split('_').map(Number); if (Math.hypot(i * 1000 + 500, j * 1000 + 500) > within) continue; for (const k in all) Object.assign(all[k], part[k]); }
  for (const n in all.roads) for (const end of ['from', 'to']) if (!(all.roads[n][end] in all.junctions)) all.roads[n] = { ...all.roads[n], [end]: -1 };
  return all;
}
